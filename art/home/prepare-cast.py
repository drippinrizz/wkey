"""Prepare homepage copies of the original rigs. Run with Pillow and gltfpack installed."""
import io
import json
from pathlib import Path
import struct
import subprocess
import tempfile
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / "apps/web/public"
BODIES = ("toast", "paperbag", "wireclip", "gelatinous-slime")


def prepare(name, destination):
    source = (PUBLIC / "buddies" / (name + ".glb")).read_bytes()
    size = struct.unpack_from("<I", source, 12)[0]
    doc = json.loads(source[20:20+size])
    binary = bytearray(source[28+size:])
    for item in doc.get("images", []):
        view = doc["bufferViews"][item["bufferView"]]
        start = view.get("byteOffset", 0)
        image = Image.open(io.BytesIO(binary[start:start+view["byteLength"]]))
        image.thumbnail((512, 512), Image.Resampling.LANCZOS)
        payload = io.BytesIO()
        if "A" in image.getbands() and image.getchannel("A").getextrema()[0] < 255:
            image.save(payload, "PNG", optimize=True)
            item["mimeType"] = "image/png"
        else:
            image.convert("RGB").save(payload, "JPEG", quality=92, subsampling=0)
            item["mimeType"] = "image/jpeg"
        binary.extend(b"\0" * (-len(binary) % 4))
        view.update(byteOffset=len(binary), byteLength=payload.tell())
        binary.extend(payload.getvalue())
    binary.extend(b"\0" * (-len(binary) % 4))
    doc["buffers"][0]["byteLength"] = len(binary)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    destination.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, 28+len(text)+len(binary), len(text), b"JSON")
                            + text + struct.pack("<I4s", len(binary), b"BIN\0") + binary)


if __name__ == "__main__":
    import sys
    packer = sys.argv[1:] or ["gltfpack"]
    with tempfile.TemporaryDirectory() as tmp:
        for name in BODIES:
            source = Path(tmp) / (name + ".glb")
            prepare(name, source)
            output = PUBLIC / "home/club" / (name + "-cast.glb")
            subprocess.run([*packer, "-i", str(source), "-o", str(output), "-cc", "-ce", "ext",
                            "-vpf", "-kn", "-km", "-si", "0.76", "-se", "0.002"], check=True)
