"""Loopback MiniLM encoder. Indexes saved Buddy episodes outside chat and CAM requests."""
import argparse
import json
import logging
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import onnxruntime as ort
import psycopg
from tokenizers import Tokenizer

MODEL_REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"


class Encoder:
    def __init__(self, directory):
        self.tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=192)
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.session = ort.InferenceSession(str(directory / "onnx/model_quint8_avx2.onnx"), options,
                                           providers=["CPUExecutionProvider"])

    def encode(self, texts):
        tokens = self.tokenizer.encode_batch(texts)
        ids = np.array([t.ids for t in tokens], dtype=np.int64)
        mask = np.array([t.attention_mask for t in tokens], dtype=np.int64)
        output = self.session.run(None, {"input_ids": ids, "attention_mask": mask,
                                         "token_type_ids": np.zeros_like(ids)})[0]
        pooled = (output * mask[:, :, None]).sum(axis=1) / mask.sum(axis=1, keepdims=True)
        return (pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9)).tolist()


def index(encoder, stopped):
    while not stopped.is_set():
        try:
            with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as db:
                while not stopped.is_set():
                    rows = db.execute("select id,story from buddy_memories where embedding is null "
                                      "order by happened_at limit 8").fetchall()
                    if not rows:
                        stopped.wait(1)
                        continue
                    vectors = encoder.encode([r[1] for r in rows])
                    with db.transaction():
                        for (ident, _), vec in zip(rows, vectors):
                            db.execute("update buddy_memories set embedding=%s::real[] "
                                       "where id=%s and embedding is null", (vec, ident))
        except Exception as error:
            logging.warning("Memory index paused (%s)", type(error).__name__)
            stopped.wait(3)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != "/embed" or self.headers.get("Origin"):
            self.send_error(403)
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096:
                raise ValueError()
            text = json.loads(self.rfile.read(size))["text"]
            if not isinstance(text, str) or not 0 < len(text) <= 600:
                raise ValueError()
        except (KeyError, ValueError, TypeError):
            self.send_error(400)
            return
        if not self.server.slots.acquire(blocking=False):
            self.send_error(503)
            return
        try:
            data = json.dumps(self.server.encoder.encode([text])[0]).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except (ConnectionResetError, BrokenPipeError):
            pass
        finally:
            self.server.slots.release()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path, required=True)
    parser.add_argument("--port", type=int, default=8796)
    parser.add_argument("--download", action="store_true")
    args = parser.parse_args()
    if args.download:
        from huggingface_hub import snapshot_download
        snapshot_download("sentence-transformers/all-MiniLM-L6-v2", revision=MODEL_REVISION,
                          allow_patterns=["tokenizer.json", "onnx/model_quint8_avx2.onnx"], local_dir=args.model_dir)
    encoder = Encoder(args.model_dir)
    encoder.encode(["Ready"])
    stopped = threading.Event()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.encoder = encoder
        server.slots = threading.BoundedSemaphore(4)
        threading.Thread(target=index, args=(encoder, stopped), daemon=True).start()
        print("Buddy memory encoder ready", flush=True)
        try:
            server.serve_forever()
        finally:
            stopped.set()
