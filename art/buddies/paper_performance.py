"""The sack puppet's blocking, written in wrist targets, head angles and facial poses."""
from math import radians, sin, cos, sqrt

import bpy
from mathutils import Matrix, Vector
from paper_hands import joints


# Per-side wrist targets are measured from the puppeteer's centreline in the unposed body.
# X is mirrored by side. The last two values are the palm angle and outward elbow preference.
HAND = {
    'rest': (.81,-.33,.49,8,.8), 'breath': (.84,-.34,.52,13,.8),
    'drag': (.75,-.40,.49,-9,.6), 'shrug': (.97,-.50,1.40,78,1.),
    'shy': (.43,-.57,1.05,-134,.34), 'heart': (.23,-.58,1.23,-122,.42),
    'half': (.90,-.51,1.55,153,.88), 'high': (.80,-.39,1.98,173,1.),
    'flag': (1.01,-.37,1.90,143,1.), 'flick': (1.03,-.43,1.85,-151,1.),
    'applause': (.38,-.66,1.36,-152,.85), 'apart': (.71,-.61,1.31,156,.8),
    'belly': (.34,-.60,.89,-113,.42), 'lips': (.29,-.67,1.40,-141,.78),
    'up': (1.04,-.47,1.62,141,.86), 'fling': (1.13,-.39,1.47,112,1.),
    'chin': (.31,-.65,1.41,-113,1.), 'chinTap': (.34,-.64,1.37,-127,1.),
    'akimbo': (.61,-.57,.86,-59,1.5), 'cross': (.20,-.67,1.05,-85,.81),
    'crossTop': (.19,-.73,1.23,-74,.63), 'jab': (.78,-.82,1.37,86,.48),
    'grooveLow': (.95,-.42,.80,48,1.), 'brace': (.89,-.58,.97,65,1.),
    'doze': (.33,-.60,1.55,-151,.77), 'lap': (.36,-.54,.81,-67,.64),
}

# pitch, yaw, roll in local anatomical axes; signed eyebrow angles, lid closures in degrees,
# eye aim in X, upper and lower jaw opening angles, and the vertical lift of the body.
FACE = {
    'listen': (1,-2,0,4,-3,4,5,-.021,0,0,0),
    'scan': (-3,11,-3,9,-9,-8,10,.032,0,0,.007),
    'hush': (5,-9,5,-7,9,15,-2,-.038,0,0,-.015),
    'grin': (-7,-8,6,14,-16,21,15,.015,-5,12,.042),
    'beaming': (-13,7,-6,15,-15,26,23,-.025,-11,19,.068),
    'coil': (13,-7,8,-12,9,26,22,-.025,0,2,-.081),
    'launch': (-20,14,-12,25,-22,-39,-41,.012,-18,32,.116),
    'cheer': (-12,-14,14,23,-19,-19,-16,-.017,-12,24,.083),
    'snort': (14,-14,11,13,-23,42,35,-.027,-2,4,-.055),
    'guffaw': (-18,10,-13,17,-21,27,30,.018,-18,34,.059),
    'recover': (8,-9,4,11,-14,30,24,-.023,-6,12,-.026),
    'fond': (1,9,-11,8,-16,17,11,.020,-3,4,.012),
    'melt': (9,13,-14,14,-19,29,21,.024,-3,8,-.018),
    'shock': (-18,-17,8,21,-24,-44,-42,-.040,-18,37,.080),
    'stare': (-8,-12,6,19,-17,-34,-32,-.037,-12,24,.028),
    'hmm': (5,8,-7,-12,24,22,-17,.045,0,1,-.012),
    'idea': (-8,14,-9,-4,25,8,-22,.042,-3,7,.017),
    'sigh': (15,-6,5,16,-12,44,38,-.027,0,4,-.080),
    'crestfallen': (23,-8,8,17,-17,51,45,-.034,0,0,-.100),
    'glare': (6,17,-6,-24,26,28,24,.044,0,0,-.028),
    'retort': (0,24,-8,-26,24,23,19,.045,-4,10,.005),
    'greet': (-6,-7,-7,18,-12,-5,-8,-.016,-5,9,.027),
    'greetBack': (-3,5,-5,15,-10,-2,-5,.021,-3,5,.011),
    'grooveL': (-8,-15,-15,17,-7,17,3,-.033,-5,14,.064),
    'grooveR': (4,15,14,7,-18,1,16,.037,-7,12,-.002),
    'drowse': (17,8,-10,4,-5,70,66,-.021,0,2,-.062),
    'asleep': (21,11,-14,5,-4,89,87,-.021,-2,7,-.081),
}

# Each row is a hand-blocked beat in Blender frames. Ends of one-shots hold in character.
BEATS = {
    'idle': [(1,'listen','rest','rest'),(29,'listen','breath','rest'),(51,'scan','breath','breath'),
             (69,'scan','rest','breath'),(91,'listen','rest','rest')],
    'happy': [(1,'listen','rest','rest'),(6,'hush','apart','apart'),(12,'grin','applause','applause'),
              (19,'beaming','apart','apart'),(25,'grin','applause','applause'),(39,'grin','shrug','apart')],
    'hype': [(1,'listen','rest','rest'),(6,'coil','belly','belly'),(12,'launch','high','flag'),
             (20,'cheer','flag','high'),(28,'launch','high','flick'),(41,'cheer','up','high')],
    'laugh': [(1,'hush','rest','shy'),(8,'snort','belly','lips'),(15,'guffaw','belly','fling'),
              (22,'snort','belly','lips'),(29,'guffaw','belly','half'),(36,'recover','belly','lips'),
              (48,'recover','belly','shy')],
    'love': [(1,'hush','rest','shy'),(11,'fond','shy','heart'),(22,'fond','heart','heart'),
             (36,'melt','heart','heart'),(50,'fond','heart','shy'),(60,'fond','heart','heart')],
    'surprised': [(1,'listen','rest','rest'),(4,'shock','fling','up'),(8,'shock','up','fling'),
                  (17,'stare','half','half'),(29,'stare','brace','half'),(39,'stare','brace','shrug')],
    'think': [(1,'listen','rest','rest'),(12,'hmm','akimbo','chinTap'),(22,'hmm','akimbo','chin'),
              (38,'idea','akimbo','chin'),(47,'hmm','akimbo','chinTap'),(65,'hmm','akimbo','chin')],
    'sad': [(1,'listen','rest','rest'),(12,'sigh','drag','lap'),(28,'crestfallen','drag','drag'),
            (48,'crestfallen','lap','drag'),(64,'sigh','drag','drag')],
    'grumpy': [(1,'hush','rest','rest'),(8,'glare','akimbo','jab'),(17,'retort','cross','jab'),
               (26,'glare','cross','crossTop'),(43,'glare','cross','crossTop'),(55,'glare','cross','crossTop')],
    'wave': [(1,'listen','rest','rest'),(8,'greet','rest','half'),(15,'greet','breath','flag'),
             (22,'greetBack','breath','flick'),(29,'greet','rest','flag'),(36,'greetBack','breath','flick'),
             (44,'greet','rest','flag'),(54,'greetBack','rest','half')],
    'dance': [(1,'grooveL','up','grooveLow'),(8,'coil','brace','belly'),(16,'grooveR','grooveLow','up'),
              (24,'grin','apart','apart'),(32,'grooveL','up','grooveLow'),(40,'hush','brace','brace'),
              (49,'grooveL','up','grooveLow')],
    'sleep': [(1,'asleep','lap','doze'),(36,'drowse','lap','doze'),(56,'asleep','lap','doze'),
              (78,'asleep','lap','chinTap'),(94,'drowse','lap','doze'),(113,'asleep','lap','doze')],
}


def orientation(direction):
    vertical=direction.normalized()
    across=vertical.cross(Vector((0,-1,0))).normalized()
    return Matrix((across,vertical.cross(across),vertical)).transposed().to_quaternion()


def animate_paper(rig):
    bones=rig.pose.bones
    for side in 'LR':
        bones['EyeSocket'+side].scale=(1.32,1,.47)
    basis=rig.data.bones['Spine'].matrix_local.to_quaternion()
    rig.animation_data_create()
    for mood,beats in BEATS.items():
        action=bpy.data.actions.new(mood)
        action.use_fake_user=True
        rig.animation_data.action=action
        previous={}
        for frame,expression,left,right in beats:
            def rotation(name,angles):
                node=bones[name]
                assert node.rotation_mode=='XYZ', (name,node.rotation_mode)
                node.rotation_euler=tuple(radians(v) for v in angles)
                node.keyframe_insert('rotation_euler',frame=frame,group=name)

            def position(name,xyz):
                bones[name].location=xyz
                bones[name].keyframe_insert('location',frame=frame,group=name)

            pitch,yaw,roll,bl,br,ll,lr,eye,upper,lower,lift=FACE[expression]
            rotation('Spine',(pitch*.20,yaw*.14,roll*.31))
            rotation('Head',(pitch*.80,yaw*.86,roll*.69))
            position('Spine',(0,lift,0))
            rotation('UpperJawPose',(upper,0,0))
            rotation('MouthPose',(lower,0,0))
            for side,brow,lid,hand,s in [('L',bl,ll,left,-1),('R',br,lr,right,1)]:
                rotation('Brow'+side,(0,0,brow))
                position('Brow'+side,(0,-lid*.0008,0))
                rotation('LidPose'+side,(lid,0,0))
                rotation('IrisPose'+side,(max(lid,0)*.024,eye*190,0))
                sh,el,wr=joints(side)
                x,y,z,palm_angle,pole=HAND[hand]
                target=Vector((x*s,y,z))
                length0,length1=(el-sh).length,(wr-el).length
                direction=(target-sh).normalized()
                distance=min(length0+length1-.0003,(target-sh).length)
                target=sh+direction*distance
                along=(length0**2-length1**2+distance**2)/(2*distance)
                perp=Vector((s*pole,.28,-.35))
                perp=(perp-perp.dot(direction)*direction).normalized()
                bend=sh+along*direction+sqrt(max(0,length0**2-along**2))*perp
                palm_target=Vector((s*sin(radians(palm_angle)),-.15,-cos(radians(palm_angle))))
                parent=Matrix.Identity(3).to_quaternion()
                for name,rest,posed in [('Shoulder',el-sh,bend-sh),('Elbow',wr-el,target-bend),
                                        ('Wrist',Vector((0,0,-1)),palm_target)]:
                    global_q=orientation(posed) @ orientation(rest).inverted()
                    local=basis.inverted() @ parent.inverted() @ global_q @ basis
                    joint=name+side
                    angles=local.to_euler('XYZ',previous[joint]) if joint in previous else local.to_euler('XYZ')
                    previous[joint]=angles.copy()
                    bones[joint].rotation_euler=angles
                    bones[joint].keyframe_insert('rotation_euler',frame=frame,group=joint)
                    parent=global_q
        for curve in action.fcurves:
            for key in curve.keyframe_points:
                key.handle_left_type=key.handle_right_type='AUTO_CLAMPED'
    rig.animation_data.action=bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)
