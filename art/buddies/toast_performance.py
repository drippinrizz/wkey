"""The burnt toast's blocking: a deadpan slice that hops a little, flaps a shoulder to wave and rarely blinks fully.

Motion stays kind: lifts under 0.1 m, leans under 12 degrees, no squash. Dance bounces on every 12th
frame (120 BPM at 24 fps) and dips left and right in between.
"""
from math import radians

import bpy


# lift (m), body pitch/yaw/roll, left/right shoulder lift, left/right brow lift, left/right lid closure,
# eye aim, upper/lower lip opening, smoke sway. Angles in degrees. Rest lids sit half closed: deadpan.
POSES = {
    'rest':    (0,     0,   0,   0,   0,   0,   0,   0,  24, 24,  0,     0,  0,   0),
    'breathe': (.014, -1,   2,   1,   2,   3,   2,   1,  20, 22,  .010,  0,  0,   6),
    'glance':  (0,     1,  -8,  -1,   0,   1,  -2,   5,  27, 22, -.042,  0,  0,  -5),
    'crouch':  (-.025, 5,   0,   0,  -5,  -5,   4,   4,  18, 18,  0,     0,  1,   0),
    'perk':    (.03,  -4,   0,   0,   6,   8,  12,  12,   6,  6,  0,    -1,  3,   4),
    'pleased': (.05,  -3,   4,   3,  10,  12,  14,  10,  14, 12,  .010, -2,  5,  -6),
    'hop':     (.09,  -4,   0,  -2,  13,  15,  16,  16,   4,  4,  0,    -2,  7,   9),
    'land':    (-.015, 4,   0,   1,  -4,  -4,   6,   6,  16, 16,  0,     0,  2,  -8),
    'cheer':   (.07,  -6,  -6,   5,  18,  20,  18,  16,   2,  2, -.010, -3,  8,  11),
    'chuckle': (.02,   5,   3,   4,   4,   6,  10,   8,  40, 42,  0,    -1,  6,   6),
    'snicker': (.035, -3,  -3,  -4,   8,   4,  12,  10,  46, 44,  0,    -2,  8,  -6),
    'fond':    (.02,   2,   6,   7,   8,   4,  10,   6,  30, 28,  .020,  0,  2,   8),
    'melt':    (.01,   4,   8,   9,  10,   6,  12,   8,  42, 40,  .025,  0,  1,  12),
    'gasp':    (.07,  -7,  -4,   2,  15,  17,  20,  20, -14,-14, -.030, -3, 10, -10),
    'stare':   (.035, -4,  -6,   1,   8,  10,  18,  18,  -8, -8, -.035, -2,  7,  -4),
    'ponder':  (0,     3,  10,  -6,   0,  10, -10,  14,  30, 26,  .045,  0,  0,   6),
    'idea':    (.03,  -4,  12,  -5,   4,  14,   6,  18,  12, 10,  .040, -2,  4,  10),
    'sigh':    (-.03,  8,  -4,   4, -10,  -8,  12,  10,  44, 42, -.025,  0,  2, -10),
    'droop':   (-.045,11,  -6,   5, -15, -13,  14,  12,  52, 50, -.030,  0,  0, -12),
    'glare':   (-.02,  4,  12,  -3,  -4,  -6, -20, -22,  36, 34,  .045,  0,  0,   0),
    'scoff':   (0,     2,  16,  -5,  -2, -10, -22, -18,  32, 30,  .045, -2,  4,   8),
    'hello':   (.03,  -2,  -5,  -7,   2,  42,  10,   8,  20, 20, -.015, -1,  3,   6),
    'hello2':  (.03,  -2,  -5,  -3,   2,   2,  10,   8,  20, 20, -.015, -1,  4,  -4),
    'up':      (.05,  -3,   0,   0,   9,   9,  10,  10,  16, 16,  0,    -2,  5,   0),
    'dipL':    (-.01,  3,  -8,   7,  12,  -4,   8,   6,  22, 22, -.030, -1,  3,  10),
    'dipR':    (-.01,  3,   8,  -7,  -4,  12,   6,   8,  22, 22,  .030, -1,  3, -10),
    'doze':    (-.035, 9,   4,   6,  -8,  -8,   2,   2,  82, 80, -.020,  0,  1,   8),
    'snore':   (-.02,  7,   4,   5,  -5,  -5,   2,   2,  85, 84, -.020, -1,  5,  -8),
}

# Blender frames at 24 fps. Looping clips (idle, dance, sleep) end on their first pose.
SCORES = {
    'idle': [(1, 'rest'), (30, 'breathe'), (50, 'glance'), (70, 'glance'), (84, 'breathe'), (97, 'rest')],
    'happy': [(1, 'rest'), (6, 'crouch'), (12, 'perk'), (20, 'pleased'), (28, 'perk'), (40, 'pleased')],
    'hype': [(1, 'rest'), (6, 'crouch'), (12, 'hop'), (18, 'land'), (24, 'hop'), (30, 'land'), (37, 'cheer'), (45, 'cheer')],
    'laugh': [(1, 'rest'), (7, 'chuckle'), (13, 'snicker'), (19, 'chuckle'), (25, 'snicker'), (31, 'chuckle'),
              (40, 'snicker'), (49, 'chuckle')],
    'love': [(1, 'rest'), (12, 'fond'), (26, 'melt'), (40, 'fond'), (50, 'melt'), (61, 'fond')],
    'surprised': [(1, 'rest'), (4, 'gasp'), (10, 'stare'), (22, 'stare'), (36, 'stare')],
    'think': [(1, 'rest'), (12, 'ponder'), (28, 'ponder'), (38, 'idea'), (48, 'ponder'), (64, 'ponder')],
    'sad': [(1, 'rest'), (14, 'sigh'), (30, 'droop'), (48, 'droop'), (64, 'sigh')],
    'grumpy': [(1, 'rest'), (8, 'glare'), (18, 'scoff'), (28, 'glare'), (42, 'glare'), (52, 'glare')],
    'wave': [(1, 'rest'), (7, 'hello2'), (13, 'hello'), (19, 'hello2'), (25, 'hello'), (31, 'hello2'),
             (37, 'hello'), (46, 'hello2'), (56, 'hello2')],
    'dance': [(1, 'up'), (7, 'dipL'), (13, 'up'), (19, 'dipR'), (25, 'up'), (31, 'dipL'), (37, 'up'),
              (43, 'dipR'), (49, 'up')],
    'sleep': [(1, 'doze'), (40, 'snore'), (62, 'snore'), (100, 'doze'), (113, 'doze')],
}


def animate_toast(rig):
    bones = rig.pose.bones
    for side in 'LR':
        bones['EyeSocket'+side].scale = (1.32, 1, .47)
    rig.animation_data_create()
    for mood, beats in SCORES.items():
        action = bpy.data.actions.new(mood)
        action.use_fake_user = True
        rig.animation_data.action = action
        for frame, pose in beats:
            lift, pitch, yaw, roll, lobe_l, lobe_r, brow_l, brow_r, lid_l, lid_r, eye, upper, lower, smoke = POSES[pose]

            def rotation(name, angles):
                bones[name].rotation_euler = tuple(radians(v) for v in angles)
                bones[name].keyframe_insert('rotation_euler', frame=frame, group=name)

            def position(name, xyz):
                bones[name].location = xyz
                bones[name].keyframe_insert('location', frame=frame, group=name)

            position('Spine', (0, lift, 0))
            rotation('Spine', (pitch*.3, yaw*.3, roll*.45))
            rotation('Head', (pitch*.7, yaw*.7, roll*.55))
            # A shoulder lifts by bending outward and curling slightly toward the viewer.
            rotation('LobeL', (-abs(lobe_l)*.25, 0, -lobe_l))
            rotation('LobeR', (-abs(lobe_r)*.25, 0, lobe_r))
            rotation('UpperJawPose', (upper, 0, 0))
            rotation('MouthPose', (lower, 0, 0))
            rotation('Smoke', (abs(smoke)*.2, 0, smoke))
            for side, brow, lid, sign in [('L', brow_l, lid_l, 1), ('R', brow_r, lid_r, -1)]:
                rotation('Brow'+side, (0, 0, sign*brow*.6))
                position('Brow'+side, (0, brow*.0012-max(lid, 0)*.0005, 0))
                rotation('LidPose'+side, (lid, 0, 0))
                rotation('IrisPose'+side, (max(lid, 0)*.024, eye*190, 0))
        for curve in action.fcurves:
            for key in curve.keyframe_points:
                key.handle_left_type = key.handle_right_type = 'AUTO_CLAMPED'
    rig.animation_data.action = bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)
