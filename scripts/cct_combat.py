"""Run CCT's live combat engine on the broadcast already opened for this buddy."""
import os
import queue
import tempfile
import threading
import time
import uuid
import wave
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
from pathlib import Path
from urllib.error import HTTPError

from cam_buddy import publish


def now_ms():
    return round(time.time() * 1000)


class CctModel:
    def __init__(self, model):
        import modal
        self.model = model
        self.function = modal.Function.from_name("cct-live-combat-models", "model_json")

    def json(self, prompt, schema, **options):
        try:
            return self.function.remote(self.model, prompt, schema, options)
        except Exception as exc:
            raise RuntimeError("CCT model request failed") from exc


def providers(root, local_env):
    if local_env is None:
        import modal
        asr = modal.Function.from_name("cct-live-combat-models", "transcribe")
        return CctModel("gemma"), CctModel("flash"), lambda wav: asr.remote(wav.read_bytes())

    # Read only the provider settings used by CCT in this worker process.
    from dotenv import dotenv_values
    settings = dotenv_values(local_env, interpolate=False)
    for key in ("GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_API_KEY",
                "GEMINI_API_KEY", "GOOGLE_GENAI_API_KEY", "GOOGLE_API_KEY", "ASSEMBLYAI_KEY"):
        if settings.get(key) and not os.environ.get(key):
            value = settings[key]
            if key == "GOOGLE_APPLICATION_CREDENTIALS":
                value = str((Path(local_env).parent / value).resolve())
            os.environ[key] = value

    from cct_simple import speech
    from cct_simple.live_run import upload
    from cct_simple.llm import Gemma, GeminiFlash, api_key
    api_key()
    if not os.environ.get("ASSEMBLYAI_KEY"):
        raise ValueError("CCT's local AssemblyAI key is missing")
    models = root / "models"

    def transcribe(wav):
        return speech.transcribe(upload(wav), wav.with_suffix(".json"), deadline_s=65)["words"]

    return Gemma(models), GeminiFlash(models, thinking="low"), transcribe


class CombatProcess:
    """Stopping the broadcast stops this session from sampling and publishing."""

    def __init__(self, session, epoch, platform, channel, connection, local_env=None):
        ctx = get_context("spawn")
        self.samples = ctx.Queue(maxsize=6)
        self.messages = ctx.Queue(maxsize=16)
        self.temp = tempfile.TemporaryDirectory(prefix="buddy-cct-")
        self.status = "CCT combat connecting"
        self.process = ctx.Process(target=run, args=(self.samples, self.messages, self.temp.name,
                                   session, epoch, platform, channel, connection, local_env), daemon=True)
        self.process.start()
        self.stopped = False

    def sample(self, sample):
        if self.stopped:
            return
        try:
            self.samples.put_nowait(sample)
        except (queue.Full, ValueError):
            pass

    def read_status(self):
        try:
            while True:
                self.status = self.messages.get_nowait()
        except queue.Empty:
            pass
        return self.status if self.process.is_alive() else "CCT combat unavailable"

    def stop(self):
        if self.stopped:
            return
        self.stopped = True
        self.process.terminate()
        def cleanup():
            self.process.join(3)
            if self.process.is_alive():
                self.process.kill()
                self.process.join()
            for channel in (self.samples, self.messages):
                channel.cancel_join_thread()
                channel.close()
            self.process.close()
            self.temp.cleanup()
        threading.Thread(target=cleanup, daemon=True).start()


def analyze_strip(gemma, flash, frames, cache):
    from cct_simple import observe, runs
    end = frames[-1][0] + 0.01
    lines = observe.describe(gemma, frames, cache, workers=1, end=end)
    if not lines:
        # A missing description can hide even a full-screen victory banner.
        checked = runs.verify(flash, frames, (frames[0][0], end))
        if confirmed_result(checked):
            return {"kind": "screen", "start": frames[0][0], "end": end,
                    "text": checked["shown"], "action": 0}, checked
        return None, None
    line = lines[-1]
    outcome = None
    if runs.RESULT_HINT.search(line["text"]):
        outcome = runs.verify(flash, frames, (line["start"], line["end"]))
    return line, outcome


def confirmed_result(checked):
    return (checked and checked["result"] in ("win", "loss") and checked["shown"]
            and checked["scope"] in ("round", "match"))


def run(samples, messages, directory, session, epoch, platform, channel, connection, local_env=None):
    # Import the actual engine from the CCT live checkout included in the deployment.
    from cct_simple import live, live_twitch, observe, signals, speech
    from cct_simple.timeline import STEP_S, WINDOW_S

    def status(message):
        try:
            messages.put_nowait(message)
        except queue.Full:
            pass

    root = Path(directory)
    gemma, flash, transcribe = providers(root, local_env)
    chat = None
    if platform == "twitch":
        chat = live_twitch.Chat(channel, root)
        chat.start()
    recognitions = deque(maxlen=160)
    pictures = deque(maxlen=160)
    audio = deque(maxlen=66)
    timeline = live.Stream()
    origin = None
    last_window = 0
    last_result = None
    last_result_at = -1000
    last_result_visible = -1000
    recognition_lock = threading.Lock()
    expired = threading.Event()
    engine = live.Engine(timeline, live.real_models(gemma, flash, "combat", workers=2), live.TARGETS["own"])

    def deliver(line, captured, kind, result=None):
        obs = {**line, "text": line["text"][:512], "game": line.get("game", "")[:100], "analysis": kind}
        if result:
            obs["outcome"] = result
        try:
            receipt = publish(obs, str(uuid.uuid4()), connection,
                              capture={"sessionId":session, "gameEpoch":epoch, "capturedAt":captured}, timeout=3)
            return receipt.get("published", False)
        except HTTPError as error:
            if error.code in (403, 409):
                expired.set()
        except OSError:
            pass
        return False

    def window(edge, frames, lines, audio_packets):
        # Keep this window's files alive while the screen reader advances to new frames.
        with tempfile.TemporaryDirectory(dir=root) as name:
            work = Path(name)
            paths = []
            for t, jpeg in frames:
                path = work / f"{t:.3f}.jpg"
                path.write_bytes(jpeg)
                paths.append((t, path))
            start = max(0, edge - STEP_S)
            path = work / "broadcast.wav"
            pcm = bytearray(round((edge - start) * 16000) * 2)
            have_audio = False
            for end, block in audio_packets:
                pos = round((end - start) * 16000) * 2 - len(block)
                a, b = max(0, pos), min(len(pcm), pos + len(block))
                if b > a:
                    pcm[a:b] = block[a-pos:b-pos]
                    have_audio = True
            if have_audio:
                with wave.open(str(path), "wb") as wav:
                    wav.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
                    wav.writeframes(pcm)
                try:
                    raw = {"words": transcribe(path) or []}
                except Exception:
                    raw = {"words": []}
                    status("CCT combat broadcast transcription unavailable")
                timeline.words = [w for w in timeline.words if w["end"] >= edge-WINDOW_S]
                timeline.words = live.merge_words(timeline.words, speech.words(raw, start), start)
                # live.Stream indexes loudness from stream second zero.
                seconds = int(start)
                timeline.db = (timeline.db + [0.] * max(0, seconds-len(timeline.db)))[:seconds]
                timeline.db.extend(signals.loudness(path).tolist())
            timeline.frames = paths
            timeline.screen = lines
            if chat:
                with chat.lock:
                    chat.messages = [(s, text) for s, text in chat.messages if s >= origin/1000 + edge-WINDOW_S]
                    timeline.chat = [(round(s-origin/1000, 3), text) for s, text in chat.messages]
            for clip in engine.step(edge):
                description = clip.get("description") or clip.get("title")
                if description:
                    deliver({"kind":"screen","action":3,"start":clip["start_time"],"end":clip["end_time"],
                             "text":description}, round(origin + 1000*clip["end_time"]), "cct-highlight")
            # The native engine's diagnostic log isn't needed in the live overlay.
            engine.log.clear()

    def read_screen(strip, captured):
        nonlocal last_result, last_result_at, last_result_visible
        with tempfile.TemporaryDirectory(dir=root) as name:
            path = Path(name)
            frames = []
            for index, (stamp, data) in enumerate(strip):
                frame = path / f"{index}.jpg"
                frame.write_bytes(data)
                frames.append((stamp, frame))
            line, checked = analyze_strip(gemma, flash, frames, path/"screen.json")
        if not line:
            status("CCT combat waiting for a screen reading")
            return
        with recognition_lock:
            recognitions.append(line)
        t = strip[-1][0]
        outcome = None
        if confirmed_result(checked):
            result = (checked["result"], checked["scope"])
            if result != last_result or (t-last_result_visible > 9 and t-last_result_at >= 15):
                outcome = {"result":result[0], "scope":result[1]}
                stamp = min(t, max(strip[0][0], checked["t"]))
                captured = round(origin + 1000*stamp)
            last_result_visible = t
        # Match confirmation can outlast an ordinary screen read. Keep the original
        # capture timestamp so the server still rejects old or disconnected sessions.
        ttl = 90_000 if outcome and outcome["scope"] == "match" else 20_000
        if now_ms()-captured < ttl and deliver(line, captured, "cct-screen", outcome):
            if outcome:
                last_result, last_result_at = result, t
            status("CCT combat watching · " + (outcome["scope"]+" "+outcome["result"] if outcome else "screen read"))

    strip = []
    screen_job = window_job = None
    status("CCT combat waiting for broadcast frames")
    with ThreadPoolExecutor(max_workers=1) as screens, ThreadPoolExecutor(max_workers=1) as windows:
        while not expired.is_set():
            sample = samples.get()
            if sample is None:
                break
            captured, jpeg, pcm = sample
            if origin is None:
                origin = captured
            t = (captured-origin)/1000
            pictures.append((t, jpeg))
            audio.append((t, pcm))
            if strip and t-strip[-1][0] > observe.STEP_S + 1:
                strip.clear()
            strip.append((t, jpeg))
            if screen_job and screen_job.done():
                try:
                    screen_job.result()
                except Exception:
                    status("CCT combat screen read interrupted · retrying")
                screen_job = None
            if len(strip) >= observe.STRIP and screen_job is None and now_ms()-captured < 20000:
                screen_job = screens.submit(read_screen, strip[-observe.STRIP:], captured)
                strip.clear()
            else:
                strip = strip[-observe.STRIP:]
            if window_job and window_job.done():
                try:
                    window_job.result()
                except Exception:
                    status("CCT combat highlight analysis interrupted")
                window_job = None
            if t-last_window >= STEP_S and window_job is None and now_ms()-captured < 20000:
                with recognition_lock:
                    lines = list(recognitions)
                window_job = windows.submit(window, t, [(s, j) for s, j in pictures if s >= t-WINDOW_S], lines, list(audio))
                last_window = t
    if chat:
        chat.stop.set()
