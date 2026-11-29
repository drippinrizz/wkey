"""Render a catalog poster through the browser player (its real shader), on a transparent background.

python art/buddies/poster.py gelatinous-slime [--seconds 0.6]
Needs the project's npm dependencies (esbuild) and Python Playwright with Chromium.
Writes apps/web/public/buddies/<model>.webp at 420 x 420 from the authored idle clip.
"""
import argparse
import io
import json
import shutil
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ART = Path(__file__).resolve().parent
ROOT = ART.parents[1]
BUDDIES = ROOT / 'apps/web/public/buddies'
PAGE = """<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}
canvas{width:420px;height:420px;display:block}</style><canvas></canvas><script src="player.js"></script>
<script>window.pose = async (manifest, color, accent, seconds) => {
  const look = {color, accent, accessory: 'none', mood: 'idle', gaze: 'viewer', energy: 0, talking: false};
  const sample = await Buddy.mountPlayer(document.querySelector('canvas'), '/buddies/' + manifest,
    () => look, new AbortController().signal, 'authored');
  sample('idle', seconds); await new Promise(r => requestAnimationFrame(r)); sample('idle', seconds);
};</script>"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model')
    parser.add_argument('--seconds', type=float, default=.6)
    args = parser.parse_args()
    entry = next(e for e in json.loads((BUDDIES / 'catalog.json').read_text()) if e['value'] == args.model)
    with tempfile.TemporaryDirectory() as scratch:
        site = Path(scratch)
        shutil.copytree(BUDDIES, site / 'buddies')
        (site / 'index.html').write_text(PAGE)
        subprocess.run(['node', 'node_modules/esbuild/bin/esbuild', 'apps/web/src/lib/buddy/player.ts', '--bundle',
                        '--format=iife', '--global-name=Buddy', '--log-level=warning',
                        '--outfile=' + str(site / 'player.js')], cwd=ROOT, check=True)
        host = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(site)))
        threading.Thread(target=host.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
                page = browser.new_page(viewport={'width': 420, 'height': 420}, device_scale_factor=2)
                page.goto('http://127.0.0.1:%d/' % host.server_port)
                page.evaluate('a => pose(...a)', [entry['manifest'], entry['color'], entry['accent'], args.seconds])
                png = page.locator('canvas').screenshot(omit_background=True)
                browser.close()
        finally:
            host.shutdown()
    image = Image.open(io.BytesIO(png)).convert('RGBA')
    # Frame the body like the other posters: a square around its silhouette with a little air.
    left, top, right, bottom = image.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    side = int(max(right - left, bottom - top) * 1.3)
    cx, cy = (left + right) // 2, (top + bottom) // 2
    image = image.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)).resize((420, 420), Image.LANCZOS)
    image.save(BUDDIES / (args.model + '.webp'), 'WEBP', quality=90, method=6)
    print('wrote', BUDDIES / (args.model + '.webp'))


if __name__ == '__main__':
    main()
