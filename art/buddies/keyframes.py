"""Index authored Blender frame numbers and the corresponding times in the shipped GLBs.

Run with Blender 4.3: blender -b -P art/buddies/keyframes.py
To also bake and check a full-frame review set, append -- --review-assets DIRECTORY.
"""
import argparse
import json
import struct
import sys
from pathlib import Path

import bpy


ART = Path(__file__).resolve().parent
SITE = ART.parents[1]
ASSETS = SITE / 'apps/web/public/buddies'
OUTPUT = SITE / 'docs/studio-proof/animation-frames.json'


def clip_times(path):
    blob = path.read_bytes()
    json_size = struct.unpack_from('<I', blob, 12)[0]
    document = json.loads(blob[20:20 + json_size])
    binary_offset = 28 + json_size

    def read_times(index):
        accessor = document['accessors'][index]
        assert accessor['componentType'] == 5126 and accessor['type'] == 'SCALAR'
        view = document['bufferViews'][accessor['bufferView']]
        start = binary_offset + view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        stride = view.get('byteStride', 4)
        return [struct.unpack_from('<f', blob, start + i * stride)[0] for i in range(accessor['count'])]

    clips = {}
    for animation in document['animations']:
        times = set()
        for index in {s['input'] for s in animation['samplers']}:
            times.update(read_times(index))
        clips[animation['name']] = sorted(times)
    return clips


def read_model(entry, review_dir):
    model = entry['value']
    bpy.ops.wm.open_mainfile(filepath=str(ART / (model + '.blend')))
    render = bpy.context.scene.render
    fps = render.fps / render.fps_base
    manifest = json.loads((ASSETS / entry['manifest']).read_text())
    clips = clip_times(ASSETS / manifest['asset'])
    if review_dir is not None:
        for accessory in manifest['accessories'].values():
            bpy.data.objects[accessory['node']].hide_set(False)
        path = review_dir / manifest['asset']
        bpy.ops.export_scene.gltf(
            filepath=str(path), export_animation_mode='ACTIONS', export_force_sampling=True,
            export_frame_step=1, export_anim_slide_to_zero=True, export_yup=True,
            export_texcoords=True, export_image_format='AUTO',
        )
        review = clip_times(path)
    rows = {}
    for mood, definition in manifest['clips'].items():
        action = bpy.data.actions[definition['name']]
        keyframes = {point.co.x for curve in action.fcurves for point in curve.keyframe_points}
        assert all(abs(key - round(key)) < 1e-5 for key in keyframes), (model, mood)
        frames = sorted(round(key) for key in keyframes)
        times = clips[definition['name']]
        assert abs(times[0]) < 1e-7, (model, mood)
        start_frame = frames[0]
        baked = [start_frame + round(t * fps) for t in times]
        assert all(abs(t - (key - start_frame) / fps) < 1e-5 for t, key in zip(times, baked))
        duration = times[-1]
        rows[mood] = {
            'frames': frames,
            'duration': duration,
            'times': [min((key - start_frame) / fps, duration) for key in frames],
            'bakedFrames': baked,
        }
        if review_dir is not None:
            samples = review[definition['name']]
            expected = range(frames[0], frames[-1] + 1)
            assert len(samples) == len(expected), (model, mood, 'sample count')
            assert all(abs(t - (key - start_frame) / fps) < 1e-5
                       for t, key in zip(samples, expected)), (model, mood, 'sample timing')
    return fps, rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--review-assets', type=Path, metavar='DIRECTORY')
    args = sys.argv[1:]
    if '--' in args:
        args = args[args.index('--') + 1:]
    elif bpy.app.binary_path:
        args = []  # Blender's own command-line options come before the separator.
    review_dir = parser.parse_args(args).review_assets
    if review_dir is not None:
        review_dir = review_dir.resolve()
        if review_dir == ASSETS.resolve():
            parser.error('Choose a review directory separate from the shipped GLBs')
        review_dir.mkdir(parents=True, exist_ok=True)
    models = {}
    rates = set()
    for entry in json.loads((ASSETS / 'catalog.json').read_text()):
        fps, rows = read_model(entry, review_dir)
        rates.add(fps)
        models[entry['value']] = rows
    assert len(rates) == 1, 'Expected all shipped rigs to share a frame rate'
    fps = rates.pop()
    # Keep each action on a single line so changes to one clip are easy to review.
    lines = ['{', '  "version": 1,', f'  "fps": {fps:g},', '  "models": {']
    for i, (model, moods) in enumerate(models.items()):
        lines.append(f'    {json.dumps(model)}: {{')
        for j, (mood, row) in enumerate(moods.items()):
            comma = ',' if j + 1 < len(moods) else ''
            lines.append(f'      {json.dumps(mood)}: {json.dumps(row, separators=(",", ":"))}{comma}')
        lines.append('    }' + (',' if i + 1 < len(models) else ''))
    lines += ['  }', '}']
    OUTPUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
