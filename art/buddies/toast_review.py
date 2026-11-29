"""Render the toast's key poses, accessories and the catalog poster from its packed Blender source.

blender -b -P art/buddies/toast_review.py -- OUTPUT_DIR [--poster]
Writes one PNG per (clip, frame) listed in SHOTS plus an accessory sheet; --poster also writes
apps/web/public/buddies/toast.webp (420 x 420, transparent) from the idle rest pose.
"""
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Vector

ART = Path(__file__).resolve().parent
PUBLIC = ART.parents[1] / 'apps/web/public/buddies'
SHOTS = [('idle', 1), ('happy', 20), ('hype', 12), ('laugh', 13), ('love', 26), ('surprised', 10),
         ('think', 38), ('sad', 30), ('grumpy', 18), ('wave', 13), ('dance', 7), ('sleep', 40)]


def stage(size):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.view_settings.view_transform = 'AgX'
    cam = bpy.data.objects.new('Review camera', bpy.data.cameras.new('Review camera'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.86
    target = Vector((0, 0, 1.12))
    cam.location = target + Vector((-.62*2, -8, .6))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    for name, energy, rot in [('Key', 4.2, (52, 0, -34)), ('Fill', 1.4, (70, 0, 48)), ('Rim', 2.6, (120, 0, 170))]:
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        light.data.energy = energy
        light.rotation_euler = tuple(radians(v) for v in rot)
        scene.collection.objects.link(light)
    world = bpy.data.worlds.new('Review') if not scene.world else scene.world
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = .5
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (.6, .6, .62, 1)


def wear(gear):
    for ob in bpy.data.objects:
        if ob.name.startswith('Wear_'):
            ob.hide_render = ob.name != 'Wear_' + gear


def shoot(path, clip, frame):
    rig = bpy.data.objects['BuddyRig']
    rig.animation_data.action = bpy.data.actions[clip]
    bpy.context.scene.frame_set(frame)
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    out = Path(args[0]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(ART / 'toast.blend'))
    if '--poster' in args:
        stage(840)
        wear('none')
        shoot(out / 'poster.png', 'idle', 1)
        return
    stage(360)
    wear('none')
    for clip, frame in SHOTS:
        shoot(out / f'{clip}-{frame:03d}.png', clip, frame)
    for gear in ('glasses', 'headphones', 'cap', 'crown', 'bow'):
        wear(gear)
        shoot(out / f'gear-{gear}.png', 'idle', 1)


if __name__ == '__main__':
    main()
