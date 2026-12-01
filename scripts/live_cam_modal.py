"""Production CAM host. Deploy with CCT_ROOT pointing at the v10 classifier checkout."""
import hashlib
import hmac
import base64
import json
import os
from pathlib import Path
import sys
import threading
import time

import modal

app = modal.App("wkeyclub-live-cam")
secret = modal.Secret.from_name("wkeyclub-live-cam")
web_image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]")
gpu_image = (
    modal.Image.debian_slim(python_version="3.11")
    .uv_pip_install("torch==2.9.1", "torchvision==0.24.1", index_url="https://download.pytorch.org/whl/cu126")
    .uv_pip_install("timm==1.0.22", "numpy", "Pillow", "av==17.1.0", "streamlink==8.6.3", "requests")
    .env({"HF_HUB_OFFLINE": "1", "HF_HUB_CACHE": "/cam/hub"})
)
if modal.is_local():
    scripts = Path(__file__).resolve().parent
    local = Path(os.environ["CCT_ROOT"]) / "kill_labels/classifier"
    remote = "/cam/cct/kill_labels/classifier/"
    for name in ("audio_embed.py", "embed.py", "embed_hires.py", "live.py", "predict.py", "train.py"):
        gpu_image = gpu_image.add_local_file(local / name, remote + name)
    for name in ["config.json", "metrics.json"] + [f"model_seed{i}.pt" for i in range(7, 12)]:
        rel = "models/v10/" + name
        gpu_image = gpu_image.add_local_file(local / rel, remote + rel)
    model = "models--timm--vit_small_patch14_dinov2.lvd142m"
    cache = Path(os.getenv("HF_HUB_CACHE", Path.home() / ".cache/huggingface/hub")) / model
    revision = (cache / "refs/main").read_text().strip()
    for rel in ("refs/main", f"snapshots/{revision}/model.safetensors"):
        gpu_image = gpu_image.add_local_file((cache / rel).resolve(), f"/cam/hub/{model}/{rel}")
    live_src = Path(os.environ["CCT_LIVE_ROOT"]) / "cct_simple"
    if not (live_src / "live_run.py").is_file():
        raise RuntimeError("CCT_LIVE_ROOT must contain CCT's live combat engine")
    for source in sorted(live_src.glob("*.py")):
        gpu_image = gpu_image.add_local_file(source, "/cam/cct_simple/" + source.name)
    for name in ("cam_buddy.py", "live_cam_worker.py", "cct_combat.py"):
        gpu_image = gpu_image.add_local_file(scripts / name, "/cam/" + name)


@app.cls(image=gpu_image, gpu="L4", cpu=2, memory=4096, max_containers=1,
         min_containers=0, scaledown_window=15, secrets=[secret], timeout=3600)
@modal.concurrent(max_inputs=12)
class Classifier:
    @modal.enter()
    def start(self):
        sys.path.insert(0, "/cam")
        from live_cam_worker import Cam, Worker
        self.worker = Worker(Cam(Path("/cam/cct"), "cuda", 4), os.environ["WKEY_CAM_SECRET"].encode(),
                             "https://wkeyclub.com", 1, ["streamlink"])
        self.held = set()
        self.lock = threading.Lock()

    @modal.method()
    def command(self, cmd):
        if cmd["exp"] < time.time() * 1000:
            return {"status": "Lease expired while the worker was starting"}
        result = self.worker.accept(cmd)
        key = (cmd["sessionId"], cmd["epoch"])
        if cmd["op"] == "watch":
            with self.lock:
                if key not in self.held:
                    self.held.add(key)
                    try:
                        self.hold.spawn(*key)
                    except Exception:
                        self.held.discard(key)
                        raise
        return result

    @modal.method()
    def hold(self, session, epoch):
        # Keep an active GPU invocation between browser beats only while its lease exists.
        try:
            end = time.monotonic() + 3500
            while time.monotonic() < end:
                with self.worker.lock:
                    s = self.worker.streams.get(session)
                    if not s or s.epoch != epoch or s.closed or s.exp < time.time() * 1000:
                        return
                time.sleep(1)
        finally:
            with self.lock:
                self.held.discard((session, epoch))

    @modal.exit()
    def stop(self):
        self.worker.close()


@app.function(image=web_image, secrets=[secret], min_containers=0, max_containers=2)
@modal.concurrent(max_inputs=16)
@modal.asgi_app(label="wkeyclub-live-cam")
def gateway():
    from fastapi import FastAPI, HTTPException, Request

    api = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    key = os.environ["WKEY_CAM_SECRET"].encode()

    @api.post("/control")
    async def control(req: Request):
        body = bytearray()
        async for chunk in req.stream():
            if len(body) + len(chunk) > 1024:
                raise HTTPException(413)
            body.extend(chunk)
        sig = hmac.new(key, b"control:" + body, hashlib.sha256).digest()
        expected = "Bearer " + base64.urlsafe_b64encode(sig).decode().rstrip("=")
        if not hmac.compare_digest(req.headers.get("authorization", ""), expected):
            raise HTTPException(403)
        cmd = json.loads(body)
        if not time.time() * 1000 <= cmd["exp"] <= time.time() * 1000 + 35000:
            raise HTTPException(403)
        return await Classifier().command.remote.aio(cmd)

    return api
