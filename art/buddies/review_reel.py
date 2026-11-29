"""Render exact Blender frame samples through the overlay player into a 24 fps comparison reel."""
import argparse
import base64
import json
import shutil
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


ART = Path(__file__).resolve().parent
ROOT = ART.parents[1]
PUBLIC = ROOT / 'apps/web/public'
PROOF = ROOT / 'docs/studio-proof'


def timeline(source, catalog):
    models = [{'id': item['value'], 'label': item['label']} for item in catalog]
    first = source['models'][models[0]['id']]
    result = {'fps': source['fps'], 'models': models, 'clips': []}
    start = 0
    for mood in first:
        keys = {m['id']: source['models'][m['id']][mood]['frames'] for m in models}
        endings = {model: frames[-1] for model, frames in keys.items()}
        count = max(endings.values())
        result['clips'].append(dict(id=mood, startFrame=start, frameCount=count, keys=keys, endFrames=endings))
        start += count
    return result


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def prepare_assets(directory, source_bake, catalog):
    for folder in ('buddies', 'fonts'):
        (directory / folder).mkdir()
    for model in catalog:
        manifest = PUBLIC / 'buddies' / model['manifest']
        binary = json.loads(manifest.read_text())['asset']
        shutil.copy(manifest, directory / 'buddies')
        shutil.copy(source_bake / binary, directory / 'buddies')
    for font in ('archivo-600.ttf', 'jetbrains-mono-400.ttf'):
        shutil.copy(PUBLIC / 'fonts' / font, directory / 'fonts')
    shutil.copy(ART / 'review_reel.html', directory / 'index.html')
    subprocess.run(['node', 'node_modules/esbuild/bin/esbuild', 'apps/web/src/lib/buddy/player.ts',
                    '--bundle', '--format=iife', '--global-name=Buddy', '--log-level=warning',
                    '--outfile=' + str(directory / 'player.js')], cwd=ROOT, check=True)


def record(directory, catalog, index, chrome, output):
    host = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietServer, directory=str(directory)))
    thread = threading.Thread(target=host.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chrome, args=['--enable-webgl', '--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1180, 'height': 950}, device_scale_factor=1)
            page.goto('http://127.0.0.1:' + str(host.server_port))
            page.evaluate('catalog => loadReview(catalog)', catalog)
            fps = index['fps']
            command = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe',
                       '-framerate', str(fps), '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264',
                       '-preset', 'fast', '-threads', '4', '-crf', '18', '-pix_fmt', 'yuv420p',
                       '-g', str(fps), '-movflags', '+faststart', str(output)]
            with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
                try:
                    for i, clip in enumerate(index['clips']):
                        for frame in range(1, clip['frameCount'] + 1):
                            args = [clip, i, len(index['clips']), frame, fps]
                            image = page.evaluate('args => capturePose(...args)', args)
                            encoder.stdin.write(base64.b64decode(image))
                        print(clip['id'], clip['frameCount'], 'frames', flush=True)
                finally:
                    encoder.stdin.close()
                if encoder.wait():
                    raise RuntimeError('ffmpeg could not encode the review')
            browser.close()
    finally:
        host.shutdown()
        host.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chrome', help='Path to Chrome, or use the Chromium installed by Playwright')
    parser.add_argument('--source-bake', type=Path, default=ROOT / '.data/animation-review/source-bake')
    args = parser.parse_args()
    catalog = json.loads((PUBLIC / 'buddies/catalog.json').read_text())
    source = json.loads((PROOF / 'animation-frames.json').read_text())
    index = timeline(source, catalog)
    with tempfile.TemporaryDirectory() as scratch:
        directory = Path(scratch)
        prepare_assets(directory, args.source_bake, catalog)
        record(directory, catalog, index, args.chrome, directory / 'all-animations.mp4')
        shutil.copy(directory / 'all-animations.mp4', PROOF)
    (PROOF / 'animation-index.js').write_text('window.BUDDY_ANIMATIONS = ' + json.dumps(index, indent=2) + ';\n')
