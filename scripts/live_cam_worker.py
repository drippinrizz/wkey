"""WKeyClub's Twitch/Kick HLS worker for CCT CAM v10. See docs/LIVE-BUDDY.md."""

import argparse
import base64
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import copy
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
import shutil
import sys
import threading
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from cam_buddy import publish
import uuid

QUEUE = 12
TTL = 1900
clock = lambda: round(time.time() * 1000)


def mac(secret, value):
    digest = hmac.new(secret, value.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode().rstrip("=")


class LivePipe:
    """A live transport cannot seek, even on Windows where FileIO exposes seek()."""

    def __init__(self, pipe):
        self.read = pipe.read

    def seekable(self):
        return False


class Cam:
    def __init__(self, root, device, threads):
        sys.path.insert(0, str(root / "kill_labels" / "classifier"))
        import live
        import torch

        self.live = live
        torch.set_num_threads(threads)
        self.device = torch.device(device)
        self.models, self.cfg, self.metrics = live.load_run(
            root / "kill_labels/classifier/models/v10", self.device
        )
        self.emb = live.Embedder(live.GAMES["valorant"], self.device)
        if device == "cuda":
            self.emb.low.half()
            self.emb.hi.half()

    def open(self, game):
        live = self.live
        emb = copy.copy(self.emb)
        entry = live.GAMES[game.lower()]
        row = {"crops": {"feed": entry[1]} if entry[1] else {}}
        emb.low_boxes = [live.embed.boxes(row)[i] for i in live.LOWRES_KEEP]
        emb.hi_boxes = live.embed_hires.boxes(row)
        return emb, live.Scorer(self.models, self.cfg, self.metrics, self.device)


class Stream:
    def __init__(self, worker, auth):
        self.worker = worker
        self.id = auth["sessionId"]
        self.epoch = auth["epoch"]
        self.game = auth["game"]
        self.exp = auth["exp"]
        self.pending = deque()
        self.busy = False
        self.closed = False
        self.dropped = 0
        self.age = None
        self.observed = False
        self.highest = -1
        self.previous = -1
        self.previous_at = None
        self.last_event = -float("inf")
        self.level = None
        self.times = {}
        self.base = None
        self.history = deque(maxlen=50)
        self.stream_start = clock()
        self.emb, self.scorer = worker.cam.open(self.game)
        self.platform = auth["platform"]
        self.channel = auth["channel"]
        self.status = "Connecting to broadcast HLS"
        self.pictures = deque(maxlen=11)
        self.reader = None
        self.shutdown = threading.Event()
        self.last_decode = None
        self.meter_grant = auth.get("meterGrant")
        self.meter_reader = str(uuid.uuid4())
        self.watched_ms = 0
        self.meter_at = None
        self.last_picture = 0
        self.with_images = auth.get("frames", False)
        self.combat = None
        self.next_combat_frame = 0
        if auth.get("combat") is True:
            from cct_combat import CombatProcess
            connection = {"url": worker.app + "/api/buddy/capture/observation",
                          "key": mac(worker.secret, "publish:" + self.id + ":" + self.epoch)}
            self.combat = CombatProcess(self.id, self.epoch, self.platform, self.channel, connection, worker.local_env)
        self.thread = threading.Thread(target=self.watch, daemon=True)

    def meter_receipt(self):
        if self.meter_grant and self.meter_at is not None:
            return dict(grant=self.meter_grant, reader=self.meter_reader, elapsedMs=self.watched_ms, sampledAt=self.meter_at)

    def flush_meter(self):
        sample = self.meter_receipt()
        if not sample or not self.watched_ms:
            return
        def send():
            payload = dict(sample, sessionId=self.id, gameEpoch=self.epoch)
            key = mac(self.worker.secret, "publish:" + self.id + ":" + self.epoch)
            req = Request(self.worker.app + "/api/buddy/capture/usage", data=json.dumps(payload).encode(),
                          headers={"Authorization":"Bearer " + key, "Content-Type":"application/json"})
            for delay in (0, 1, 3):
                time.sleep(delay)
                try:
                    with urlopen(req, timeout=3):
                        return
                except OSError:
                    continue
        threading.Thread(target=send, daemon=True).start()

    def meter_frame(self, at):
        if self.meter_at is not None and 0 < at-self.meter_at <= 1000:
            self.watched_ms += at-self.meter_at
        self.meter_at = at

    def stop(self):
        if not self.closed:
            self.flush_meter()
        self.closed = True
        self.shutdown.set()
        if self.combat:
            self.combat.stop()
        self.pending.clear()
        self.pictures.clear()
        if self.reader is not None and self.reader.poll() is None:
            self.reader.terminate()

    def watch(self):
        while not self.shutdown.is_set():
            try:
                self.consume()
            except Exception as error:
                print("Broadcast reader", type(error).__name__, file=sys.stderr, flush=True)
            finally:
                process = self.reader
                if process is not None:
                    if process.poll() is None:
                        process.terminate()
                    try:
                        process.wait(timeout=2)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
                    process.stdout.close()
                self.reader = None
            if self.shutdown.is_set():
                break
            self.status = "Broadcast offline or interrupted · retrying"
            self.shutdown.wait(6)

    def consume(self):
        import av

        # Same live HLS boundary as CCT fin5/ingest.py. Only the operator can set a fixture playlist.
        source = self.worker.fixture or (
            "https://" + ("twitch.tv" if self.platform == "twitch" else "kick.com") + "/" + self.channel
        )
        args = self.worker.streamlink + [
            "--stdout",
            "--loglevel",
            "none",
            "--stream-timeout",
            "12",
            "--http-timeout",
            "8",
            "--hls-live-edge",
            "2",
            "--ringbuffer-size",
            "4M",
        ]
        if not self.worker.fixture:
            args.append("--" + self.platform + "-low-latency")
        args += [source, "720p,720p60,best"]
        proc = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=256 * 1024)
        self.reader = proc
        self.last_decode = clock()
        if self.shutdown.is_set():
            proc.terminate()
            return
        self.status = "Opening broadcast playlist"
        live = self.worker.cam.live
        with av.open(
            LivePipe(proc.stdout), mode="r", options={"probesize": "3000000", "analyzeduration": "1400000"}
        ) as media:
            video = media.streams.video[0]
            audio = next(iter(media.streams.audio), None)
            resample = av.AudioResampler(format="flt", layout="mono", rate=16000) if audio else None
            samples = live.Audio() if audio else None
            combat_audio = bytearray()
            first_pts = None
            first_audio = None
            slot = -1
            seq_base = self.highest + 2
            self.status = "HLS connected · waiting for decoded frames"
            for packet in media.demux(*([video, audio] if audio else [video])):
                if self.shutdown.is_set():
                    return
                for frame in packet.decode():
                    if frame.time is None:
                        continue
                    pts = float(frame.time)
                    if packet.stream == audio:
                        if first_audio is None:
                            first_audio = pts
                        for converted in resample.resample(frame):
                            mono = converted.to_ndarray().flatten()
                            samples.feed(mono)
                            if self.combat:
                                combat_audio.extend((mono.clip(-1, 1) * 32767).astype("<i2").tobytes())
                                if len(combat_audio) > 96000:
                                    del combat_audio[:-96000]
                        # Drain even when a broadcaster sends only audio for a stretch.
                        if len(samples.chunks) >= 32:
                            samples.frame(max(0, round((pts - first_audio) * 10)), timeout=0)
                        continue
                    if first_pts is None or pts < first_pts or pts - first_pts - slot / 10 > 2.0:
                        with self.worker.lock:
                            # Do not bill a stalled or reconnected HLS timeline.
                            self.last_decode = None
                        first_pts = pts
                        slot = -1
                        seq_base = self.highest + 2
                        receipt_origin = clock()
                    n = int((pts - first_pts) * 10 + 0.0001)
                    if n <= slot:
                        continue
                    slot = n
                    mel = (
                        samples.frame(max(0, round((pts - first_audio) * 10)), timeout=0)
                        if first_audio is not None
                        else None
                    )
                    wall = clock()
                    # The broadcast is already delayed upstream. Play the incoming HLS timeline
                    # at its native speed. This clock starts at worker ingest, not at the game PC.
                    at = receipt_origin + round((pts - first_pts) * 1000)
                    if wall - at > 2500:
                        raise TimeoutError("stalled HLS edge")
                    if self.shutdown.wait(max(0, (at - wall) / 1000)):
                        return
                    rgb = frame.reformat(width=1280, height=720, format="rgb24").to_ndarray()
                    if self.combat and at >= self.next_combat_frame and not self.closed:
                        from PIL import Image
                        out = BytesIO()
                        Image.fromarray(rgb).resize((480, 270)).save(out, format="JPEG", quality=82)
                        self.combat.sample((at, out.getvalue(), bytes(combat_audio)))
                        combat_audio.clear()
                        self.next_combat_frame = at + 1950
                    with self.worker.lock:
                        if self.closed:
                            return
                        if self.last_decode is None:
                            self.meter_at = None
                        self.meter_frame(at)
                        self.last_decode = wall
                        self.status = "Broadcast frames reaching CAM"
                        if self.with_images and wall - self.last_picture >= 1500:
                            from PIL import Image

                            img = Image.fromarray(rgb).resize((320, 180))
                            out = BytesIO()
                            img.save(out, format="JPEG", quality=65)
                            self.pictures.append((at, base64.b64encode(out.getvalue()).decode()))
                            self.last_picture = wall
                        self.enqueue(seq_base + n, at, (rgb.tobytes(), mel, pts))

    def enqueue(self, seq, at, data):
        if seq <= self.highest:
            return
        self.highest = seq
        if len(self.pending) == QUEUE:
            self.pending.popleft()
            self.dropped += 1
        self.pending.append((seq, at, data))
        if not self.busy:
            self.busy = True
            self.worker.pool.submit(self.drain)

    def drain(self):
        try:
            while True:
                with self.worker.lock:
                    if not self.pending or self.closed:
                        self.busy = False
                        return
                    batch = []
                    while self.pending and len(batch) < 8:
                        frame = self.pending[0]
                        if batch and frame[0] != batch[-1][0] + 1:
                            break
                        batch.append(self.pending.popleft())
                self.score(batch)
        except Exception as error:
            # No request bodies, tokens, images or connection URLs in logs.
            print("CAM stream error", type(error).__name__, file=sys.stderr, flush=True)
            with self.worker.lock:
                self.stop()
                self.busy = False

    def score(self, batch):
        import numpy as np

        first = batch[0][0]
        contiguous = (
            self.base is not None and first == self.previous + 1 and batch[0][1] - self.previous_at <= 220
        )
        if not contiguous or self.scorer.k >= 3000:
            # Rebase the CLI's growing diagnostic arrays. On a continuous feed replay the
            # recent model context, ignoring its already-published detections.
            if not contiguous:
                self.history.clear()
                self.times.clear()
                self.last_event = -float("inf")
            self.emb, self.scorer = self.worker.cam.open(self.game)
            saved = list(self.history)
            self.base = first - len(saved)
            for pos in range(0, len(saved), 8):
                chunk = saved[pos : pos + 8]
                self.scorer.push_many(np.stack([f for f, _ in chunk]), [m for _, m in chunk])
        crops = []
        mels = []
        for seq, at, (rgb, mel, pts) in batch:
            crops.append(self.emb.crops(rgb))
            mels.append(mel)
            self.times[seq] = (at, pts)
        features = self.emb.features_many(np.stack([c[0] for c in crops]), np.stack([c[1] for c in crops]))
        events = self.scorer.push_many(features, mels)
        self.history.extend(zip(features, mels))
        self.previous = batch[-1][0]
        self.previous_at = batch[-1][1]
        final = self.previous - self.scorer.delay
        if final < self.base:
            return
        # v10 is a timed-event detector. Quiet here means no recent detected combat event.
        by_frame = {
            self.base + e["frame"]: e["event"] for e in events if e["event"] in ("kill", "knock", "death")
        }
        for seq in range(max(first - self.scorer.delay, self.base), final + 1):
            at, pts = self.times[seq]
            event = by_frame.get(seq)
            if event:
                self.last_event = at
            level = 3 if at - self.last_event < 1600 else 0
            if event or self.level != level:
                self.publish(at, level, event, pts)
        self.times = {k: v for k, v in self.times.items() if k >= final - 12}

    def publish(self, at, level, event, pts):
        if self.closed:
            return
        self.age = clock() - at
        if self.age > TTL:
            self.dropped += 1
            return
        t = max(0, (at - self.stream_start) / 1000)
        msg = {
            "sessionId": self.id,
            "gameEpoch": self.epoch,
            "id": str(uuid.uuid4()),
            "capturedAt": at,
            "observation": {
                "kind": "screen",
                "action": level,
                "start": t,
                "end": t,
                "mediaTime": max(0, pts),
                "game": self.game,
                "text": ("CAM detected " + event) if event else "No recent CAM combat event",
            },
        }
        key = mac(self.worker.secret, "publish:" + self.id + ":" + self.epoch)
        connection = {"url": self.worker.app + "/api/buddy/capture/observation", "key": key}
        try:
            result = publish(msg["observation"], msg["id"], connection, capture=msg, timeout=1.5)
            self.age = result["ageMs"]
            if result["published"]:
                self.level = level
                self.observed = True
        except HTTPError as exc:
            if exc.code in (403, 409):
                with self.worker.lock:
                    self.stop()
        except OSError:
            pass


class Worker:
    def __init__(self, cam, secret, app, capacity, streamlink, fixture=None, *, local_env=None):
        self.cam, self.secret, self.app, self.capacity = cam, secret, app.rstrip("/"), capacity
        self.streamlink, self.fixture = streamlink, fixture
        self.local_env = local_env
        self.lock = threading.Lock()
        self.streams = {}
        self.stopped = {}
        self.pool = ThreadPoolExecutor(max_workers=capacity)
        self.closed = threading.Event()
        threading.Thread(target=self.reap, daemon=True).start()

    def reap(self):
        while not self.closed.wait(0.5):
            with self.lock:
                self.stopped = {k: until for k, until in self.stopped.items() if until >= clock()}
                for key, s in list(self.streams.items()):
                    if s.closed or s.exp < clock():
                        s.stop()
                        if not s.busy and not s.thread.is_alive():
                            self.streams.pop(key, None)
                    elif s.last_decode and clock() - s.last_decode > 12000 and s.reader:
                        if s.reader.poll() is None:
                            s.reader.terminate()
                        s.last_decode = None

    def accept(self, cmd):
        uid, epoch = cmd["sessionId"], cmd["epoch"]
        uuid.UUID(uid)
        uuid.UUID(epoch)
        with self.lock:
            s = self.streams.get(uid)
            if cmd["op"] == "stop":
                self.stopped[(uid, epoch)] = cmd["exp"]
                if s and s.epoch == epoch:
                    s.stop()
                    return {"status": "Broadcast disconnected", "meter": s.meter_receipt()}
                return {"status": "Broadcast disconnected"}
            if cmd["op"] == "context":
                images = []
                if s and not s.closed and s.epoch == epoch:
                    window = [
                        (at, jpeg) for at, jpeg in s.pictures if cmd["end"] - 15000 <= at <= cmd["end"]
                    ]
                    if window:
                        images = [
                            {"at": at, "jpeg": img}
                            for at, img in dict.fromkeys((window[0], window[len(window) // 2], window[-1]))
                        ]
                return {"status": "ok", "images": images}
            if (
                cmd["op"] != "watch"
                or cmd["platform"] not in ("twitch", "kick")
                or not re.fullmatch(r"[a-z0-9_][a-z0-9_-]{0,29}", cmd["channel"])
            ):
                raise ValueError("invalid source")
            if (uid, epoch) in self.stopped:
                return {"status":"Broadcast disconnected"}
            if s and s.epoch != epoch:
                if cmd["exp"] > s.exp:
                    self.stopped[(uid,s.epoch)] = s.exp
                    s.stop()
                return {"status": "Reconnecting to broadcast"}
            if not s:
                if len(self.streams) >= self.capacity:
                    return {"status": "CAM worker at capacity · retrying"}
                s = self.streams[uid] = Stream(self, cmd)
                s.thread.start()
            s.exp = min(max(s.exp, cmd["exp"]), cmd.get("validUntil", float("inf")))
            if s.meter_grant != cmd.get("meterGrant"):
                s.flush_meter()
                s.meter_grant = cmd.get("meterGrant")
                s.meter_reader = str(uuid.uuid4())
                s.watched_ms = 0
                s.meter_at = None
            s.with_images = cmd.get("frames", False)
            if not s.with_images:
                s.pictures.clear()
            state = s.status
            if s.observed and state == "Broadcast frames reaching CAM":
                state = "Broadcast frames reaching CAM · first observation received"
            if s.age is not None:
                state += f" · {s.dropped} dropped · {s.age} ms from ingest"
            if s.combat and not s.closed:
                state += " · " + s.combat.read_status()
            return {"status": state, "meterVersion": 1, "meter": s.meter_receipt()}

    def close(self):
        self.closed.set()
        with self.lock:
            for s in self.streams.values():
                s.stop()
        self.pool.shutdown()


class Server(ThreadingHTTPServer):
    slots = threading.BoundedSemaphore(12)

    def process_request(self, request, address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        super().process_request(request, address)

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(3)

    def reply(self, status, obj=None):
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        if obj is not None:
            self.wfile.write(json.dumps(obj).encode())

    def do_POST(self):
        w = self.server.worker
        if self.path != "/control":
            self.reply(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 1024:
                self.reply(413)
                return
            raw = self.rfile.read(length).decode()
            auth = self.headers.get("Authorization", "")
            if not hmac.compare_digest(auth, "Bearer " + mac(w.secret, "control:" + raw)):
                self.reply(403)
                return
            cmd = json.loads(raw)
            if not clock() <= cmd["exp"] <= clock() + 35000:
                self.reply(403)
                return
            self.reply(200, w.accept(cmd))
        except (ValueError, KeyError, TypeError):
            self.reply(400)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cct", type=Path, required=True)
    ap.add_argument("--cct-env", type=Path, help="Use CCT's local provider configuration for combat mode")
    ap.add_argument("--cct-live-root", type=Path, help="Checkout containing cct_simple/live_run.py")
    ap.add_argument("--app", required=True, help="Creator site origin. Use HTTPS outside localhost.")
    ap.add_argument("--listen", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8791)
    ap.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--capacity", type=int, default=1)
    ap.add_argument("--streamlink", default="streamlink", help="Installed Streamlink executable")
    ap.add_argument("--fixture-playlist", help="Operator-only loopback HLS replay for verification")
    args = ap.parse_args()
    if args.cct_env is not None or args.cct_live_root is not None:
        if not (args.cct_env and args.cct_env.is_file() and args.cct_live_root and
                (args.cct_live_root / "cct_simple/live_run.py").is_file()):
            ap.error("local combat needs both --cct-env and --cct-live-root")
        sys.path.insert(0, str(args.cct_live_root.resolve()))
        args.cct_env = args.cct_env.resolve()
    fixture = args.fixture_playlist
    if fixture and not re.fullmatch(r"http://127\.0\.0\.1:[0-9]+/[a-zA-Z0-9_./-]+\.m3u8", fixture):
        ap.error("fixture playlist must be a loopback HLS URL")
    if not shutil.which(args.streamlink):
        ap.error("Streamlink executable not found")
    import av  # fail startup if the HLS decoder dependency is missing

    secret = os.environ["WKEY_CAM_SECRET"].encode()
    if len(secret) < 32:
        raise SystemExit("WKEY_CAM_SECRET needs at least 32 characters")
    cam = Cam(args.cct.resolve(), args.device, args.threads)
    worker = Worker(
        cam, secret, args.app, args.capacity, [args.streamlink], "hls://" + fixture if fixture else None,
        local_env=args.cct_env,
    )
    with Server((args.listen, args.port), Handler) as server:
        server.worker = worker
        print("CAM v10 ready", args.device, "· CCT providers", "local" if args.cct_env else "Modal", flush=True)
        try:
            server.serve_forever()
        finally:
            worker.close()


if __name__ == "__main__":
    main()
