"""CCT's private model service for Buddy. These functions have no public HTTP endpoint."""
import os
import tempfile
from pathlib import Path

import modal

app = modal.App("cct-live-combat-models")
image = (modal.Image.debian_slim(python_version="3.11")
         .pip_install("Pillow", "requests", "google-auth", "redis")
         .env({"CCT_SIMPLE_GEMMA_TIMEOUT_S": "12", "CCT_SIMPLE_RETRY_BUDGET_S": "15"}))
if modal.is_local():
    src = Path(os.environ["CCT_LIVE_ROOT"]) / "cct_simple"
    for file in ("__init__.py", "llm.py", "throttle.py", "speech.py"):
        image = image.add_local_file(src / file, "/root/cct_simple/" + file)

# Only CCT's private provider service needs these credentials.
gemini_key = modal.Secret.from_name("cct-live-combat-gemini")
speech_key = modal.Secret.from_name("cct-live-combat-transcription")


def vertex_identity():
    from google.auth import identity_pool

    class ModalToken(identity_pool.SubjectTokenSupplier):
        def get_subject_token(self, context, request):
            return os.environ["MODAL_IDENTITY_TOKEN"]

    return identity_pool.Credentials(
        audience=("//iam.googleapis.com/projects/113179344023/locations/global/"
                  "workloadIdentityPools/cct-buddy-models/providers/modal"),
        subject_token_type="urn:ietf:params:oauth:token-type:jwt",
        token_url="https://sts.googleapis.com/v1/token",
        subject_token_supplier=ModalToken(),
        scopes=["https://www.googleapis.com/auth/cloud-platform"],
        quota_project_id="chatclipthat",
    )


@app.function(image=image, secrets=[gemini_key], timeout=100, max_containers=3)
@modal.concurrent(max_inputs=4)
def model_json(model, prompt, schema, options):
    from cct_simple.llm import Gemma, GeminiFlash
    images = options.get("images", ())
    if (model not in ("gemma", "flash") or len(prompt) > 150000 or len(images) > 32
            or any(not isinstance(image, str) or len(image) > 4_000_000 for image in images)
            or not 1 <= options.get("max_tokens", 8192) <= 32768):
        raise ValueError("Invalid combat model request")
    if set(options) - {"images","max_tokens","temperature","think","seed","media"}:
        raise ValueError("Unsupported combat model options")
    try:
        with tempfile.TemporaryDirectory() as name:
            if model == "gemma":
                reader = Gemma(Path(name), credentials=vertex_identity())
            else:
                reader = GeminiFlash(Path(name), thinking="low")
            return reader.json(prompt, schema, **options)
    except Exception as exc:
        # Keep provider diagnostics, request bodies and credentials inside CCT.
        raise RuntimeError("CCT model unavailable: " + type(exc).__name__) from None


@app.function(image=image, secrets=[speech_key], timeout=150, max_containers=2)
def transcribe(wav):
    import requests
    from cct_simple import speech
    if len(wav) > 5_000_000 or wav[:4] != b"RIFF":
        raise ValueError("Invalid broadcast audio")
    try:
        response = requests.post(speech.API + "/upload", data=wav,
                                 headers={"authorization":os.environ["ASSEMBLYAI_KEY"]}, timeout=30)
        response.raise_for_status()
        with tempfile.TemporaryDirectory() as name:
            return speech.transcribe(response.json()["upload_url"], Path(name)/"speech.json", deadline_s=65)["words"]
    except Exception as exc:
        raise RuntimeError("CCT transcription unavailable: " + type(exc).__name__) from None
