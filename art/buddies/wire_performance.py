"""Pose the two free ends of a continuous spring wire against its planted outer loop."""
from math import radians
import bpy


# lift, body bank, head bank, head pitch, free left tine, inner loop, enamel tip
POSES = {
    'rest':     (0,     0,   0,   0,    0,   0,   0),
    'listen':   (0,    -4,  13,   5,   -9,   9,  10),
    'tap':      (0,     3,  -4,   7,    2,  -7, -29),
    'coil':     (0,    17, -21,  20,   34,  -5,  63),
    'leap':     (.30, -12,   3, -12,  -37,  12, -54),
    'land':     (0,    -9,  17,  15,   48, -14,  66),
    'cheer':    (.12,  13, -19, -10,   43,  21,  54),
    'bow':      (0,     3, -24,  32,   13,   6,  36),
    'chuckle':  (.05,  -8,  22,  -7,  -17, -13, -39),
    'reach':    (0,   -15,   8,   5,   32,  25,  69),
    'embrace':  (0,   -11,   1,   9,  -23, -18,  59),
    'recoil':   (.18,  17,  16, -25,   47,  18, -64),
    'inspect':  (0,   -13,  27,  29,   10,  26,  58),
    'slump':    (0,    23, -35,  39,  -14, -23,  42),
    'cross':    (0,    -5,  -9,  13,  -39, -19,  58),
    'salute':   (0,     7, -17,  -5,   56,   2,   8),
    'flick':    (.03,   1, -13,   3,   17,   9, -24),
    'stepL':    (.09, -24,  17,  -5,   41, -16,  48),
    'stepR':    (.13,  23, -19, -13,  -30,  17, -53),
    'doze':     (0,    29, -41,  42,  -15, -25,  38),
    'exhale':   (0,    32, -43,  47,  -18, -29,  31),
}

# Held beats separate a considered gesture from the fast spring return.
SCORES = {
    'idle': [(1,'rest'),(18,'tap'),(24,'rest'),(58,'listen'),(71,'listen'),(86,'rest')],
    'happy': [(1,'rest'),(6,'coil'),(13,'leap'),(17,'leap'),(24,'land'),(33,'bow'),(42,'rest')],
    'hype': [(1,'rest'),(5,'coil'),(11,'leap'),(16,'land'),(21,'stepL'),(27,'cheer'),(34,'stepR'),(42,'rest')],
    'laugh': [(1,'rest'),(7,'bow'),(12,'chuckle'),(17,'bow'),(21,'chuckle'),(27,'bow'),(32,'chuckle'),(43,'rest')],
    'love': [(1,'rest'),(12,'reach'),(21,'embrace'),(36,'embrace'),(46,'listen'),(57,'rest')],
    'surprised': [(1,'rest'),(4,'recoil'),(11,'recoil'),(16,'land'),(23,'inspect'),(34,'rest')],
    'think': [(1,'rest'),(11,'listen'),(21,'inspect'),(39,'inspect'),(44,'tap'),(50,'inspect'),(59,'rest')],
    'sad': [(1,'rest'),(13,'bow'),(27,'slump'),(49,'slump'),(65,'bow')],
    'grumpy': [(1,'rest'),(8,'listen'),(13,'cross'),(30,'cross'),(35,'tap'),(42,'cross'),(52,'cross')],
    'wave': [(1,'rest'),(9,'salute'),(14,'flick'),(20,'salute'),(26,'flick'),(33,'salute'),(43,'bow'),(52,'rest')],
    'dance': [(1,'rest'),(6,'coil'),(13,'stepL'),(20,'land'),(28,'stepR'),(34,'coil'),(42,'cheer'),(49,'rest')],
    'sleep': [(1,'doze'),(36,'exhale'),(54,'exhale'),(97,'doze')],
}


def animate_wire(rig):
    rig.animation_data_create()
    bones = rig.pose.bones
    for mood, beats in SCORES.items():
        action = bpy.data.actions.new(mood)
        action.use_fake_user = True
        rig.animation_data.action = action
        for frame, pose in beats:
            lift, bank, head, pitch, tine, bow, tip = POSES[pose]
            # Counterbalance the cantilever before its free end reaches full extension.
            counterweight = max(0, tine-16)*.009 - max(0, -tine-18)*.004
            bones['Spine'].location = (counterweight, lift, 0)
            bones['Spine'].keyframe_insert('location', frame=frame, group='Spine')
            rotations = {
                'Spine': (0, 0, bank), 'Head': (pitch, head*.37, head),
                'OuterTine': (abs(tine)*.13, 0, tine),
                'InnerBend': (-abs(bow)*.26, 0, bow), 'Tip': (-abs(tip)*.30, 0, tip),
            }
            for name, angles in rotations.items():
                bone = bones[name]
                bone.rotation_euler = tuple(radians(v) for v in angles)
                bone.keyframe_insert('rotation_euler', frame=frame, group=name)
        for curve in action.fcurves:
            for point in curve.keyframe_points:
                point.handle_left_type = point.handle_right_type = 'AUTO_CLAMPED'
    rig.animation_data.action = bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)
