"""Rebuild the three production rigs with Blender 4.3 (blender -b -P author.py)."""
from pathlib import Path
from math import sin, cos, pi, radians
import json
import bpy
from mathutils import Vector, Matrix

ART = Path(__file__).resolve().parent
PUBLIC = ART.parents[1] / "apps/web/public/buddies"
MOODS = "idle happy hype laugh love surprised think sad grumpy wave dance sleep".split()
COLORS = dict(Ink="23233B", Graphite="494563", Porcelain="FFF3D4", Amber="FFB653",
              Signal="FF766B", Mint="8DF5D1", Primary="A4DC51", Secondary="655589")
PARTS = {}
BONES = {}
GEAR = {}
MATS = {}


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    vals = [int(rgb[i:i+2], 16) / 255 for i in (0, 2, 4)]
    mat.diffuse_color = (*[((v + .055) / 1.055) ** 2.4 if v > .04045 else v/12.92 for v in vals], 1)
    mat.use_nodes = True
    surf = mat.node_tree.nodes.get("Principled BSDF")
    surf.inputs["Base Color"].default_value = mat.diffuse_color
    surf.inputs["Roughness"].default_value = .46
    return mat


def finish(obj, name, mat, bone):
    obj.name = name
    obj.data.materials.append(MATS[mat])
    PARTS.setdefault(bone, []).append(obj)
    return obj


def ball(name, p, size, mat, bone, tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=p)
    obj = bpy.context.object
    obj.scale = size
    obj.rotation_euler.y = radians(tilt)
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, name, mat, bone)


def soft(obj, amount):
    bevel = obj.modifiers.new("Soft molded edges", "BEVEL")
    bevel.width = amount
    bevel.segments = 3
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    normal = obj.modifiers.new("Corner normals", "WEIGHTED_NORMAL")
    bpy.ops.object.modifier_apply(modifier=normal.name)


def block(name, p, size, mat, bone, bevel=.08, tilt=0, taper=1):
    bpy.ops.mesh.primitive_cube_add(size=2, location=p)
    obj = bpy.context.object
    for v in obj.data.vertices:
        v.co.x *= size[0] * (taper if v.co.z > 0 else 1)
        v.co.y *= size[1] * (taper if v.co.z > 0 else 1)
        v.co.z *= size[2]
    soft(obj, bevel)
    obj.rotation_euler.y = radians(tilt)
    return finish(obj, name, mat, bone)


def pipe(name, coords, radius, mat, bone, cyclic=False):
    cv = bpy.data.curves.new(name, 'CURVE')
    cv.dimensions, cv.resolution_u, cv.bevel_depth, cv.bevel_resolution = '3D', 5, radius, 2
    sp = cv.splines.new('BEZIER')
    sp.bezier_points.add(len(coords)-1)
    for point, co in zip(sp.bezier_points, coords):
        point.co = co
        point.handle_left_type = point.handle_right_type = 'AUTO'
    sp.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, cv)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    return finish(obj, name, mat, bone)


def badge(name, pts, y, thickness, mat, bone, bevel=.04):
    n = len(pts)
    vs = [(x, depth, z) for depth in (y, y+thickness) for x, z in pts]
    faces = [tuple(range(n)), tuple(reversed(range(n, n*2)))]
    faces += [(i, n+i, n+(i+1)%n, (i+1)%n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vs, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    soft(obj, bevel)
    return finish(obj, name, mat, bone)


def bone(name, p, parent=None):
    BONES[name] = (p, parent)
    return name


def face(x, y, z, sleepy=False, digital=False):
    for side in (-1, 1):
        suffix = 'L' if side < 0 else 'R'
        px = side*x
        expr = bone('Expression'+suffix, (px,y,z), 'Aim')
        eye = bone('Lid'+suffix, (px,y,z), expr)
        socket = bone('SideEye'+suffix, (px,y-.1,z), eye) if sleepy else eye
        pupil = bone('Iris'+suffix, (px,y-.1,z), socket)
        brow = bone('Brow'+suffix, (px,y-.035,z+.23), 'Aim')
        h = .145 if sleepy else .205
        if digital:
            block('Phosphor cell', (px,y,z), (.195,.069,h), 'Mint',eye,.068)
        else:
            ball('Eye porcelain', (px,y,z), (.202,.095,h), 'Porcelain', eye)
        ball('Iris ink', (px,y-.084,z), (.089,.031,h*.77), 'Ink', pupil)
        ball('Catchlight', (px-.026,y-.111,z+.040), (.030,.012,.034), 'Porcelain', pupil)
        block('Expression brow', (px,y-.018,z+h+.052), (.16,.048,.040), 'Porcelain',brow,.036,side*(12 if sleepy else -7))
    jaw = bone('Mouth', (0,y,z-.22), 'Aim')
    bone('SmileL',(-.11,y,z-.22),jaw)
    bone('SmileR',(.11,y,z-.22),jaw)
    ball('Mouth lining', (0,y-.008,z-.22), (.152,.049,.058), 'Signal',jaw)
    ball('Mouth interior', (0,y-.045,z-.213), (.126,.023,.038), 'Ink',jaw)


def gremlin():
    block('Rubber switch boot',(0,0,.98),(.75,.46,.46),'Graphite','Spine',.23)
    block('Switch inspection window',(0,-.45,.97),(.46,.044,.176),'Ink','Spine',.066)
    for j in range(3):
        block('Copper spring winding',(0,-.498,.89+j*.077),(.29,.024,.022),'Amber','Spine',.017,-7)
    for s in (-1,1):
        ball('Housing rivet',(s*.58,-.424,.99),(.041,.025,.041),'Porcelain','Spine')
    for s in (-1,1):
        ball('High top sneaker',(s*.44,-.14,.38),(.36,.42,.21),'Ink','Foot'+str(s))
        block('Sole',(s*.44,-.16,.26),(.31,.35,.085),'Porcelain','Foot'+str(s),.083)
        block('Toe tab',(s*.44,-.543,.38),(.13,.035,.038),'Signal','Foot'+str(s),.025)
    block('Mechanical skirt',(0,0,1.40),(1.04,.64,.16),'Secondary','Aim',.14,taper=.96)
    block('PBT key shell',(0,0,1.88),(1.06,.65,.54),'Primary','Aim',.16,taper=.78)
    block('Inset smoked bezel',(0,-.585,1.84),(.79,.098,.375),'Ink','Aim',.16,taper=.93)
    for s in (-1,1):
        badge('Ear fin',[(s*.62,2.21),(s*1.10,2.72),(s*1.16,2.48),(s*.99,2.12)],-.02,.23,'Ink','Ear'+str(s))
        badge('Ear insert',[(s*.80,2.27),(s*1.055,2.55),(s*.99,2.30)],-.049,.035,'Signal','Ear'+str(s),.018)
        ball('Mitten',(s*1.01,-.10,1.04),(.235,.215,.235),'Secondary','Hand'+str(s))
        ball('Thumb',(s*.88,-.25,1.13),(.106,.105,.135),'Primary','Hand'+str(s),s*20)
    # An inset W legend and the status lamp identify the key even without its ears.
    for dx,angle in [(-.12,-21),(-.045,21),(.045,-21),(.12,21)]:
        block('W legend',(dx,-.33,2.424),(.032,.13,.015),'Ink','Aim',.012)
        obj=PARTS['Aim'][-1]
        obj.rotation_euler.z=radians(angle)
    ball('Status LED',(.61,-.512,2.29),(.061,.037,.042),'Amber','Aim')
    face(.34,-.666,1.91)
    return (1.03,2.41,-.72,1.90)


def moth():
    ball('Velvet thorax',(0,0,1.20),(.45,.46,.72),'Secondary','Spine')
    for i in range(3):
        ball('Abdomen ring',(0,.03,.52+i*.18),(.26+i*.052,.31+i*.03,.17),'Graphite' if i%2 else 'Primary','Spine')
    for s in (-1,1):
        wing='Hand'+str(s)
        # Scalloped forewing, hindwing, nested eyespot and convergent veins.
        for title,points,depth,color in [
            ('Hindwing',[(.22,1.60),(1.38,1.56),(1.61,.93),(1.34,.70),(1.01,.75),(.84,.51),(.49,.68)],.17,'Secondary'),
            ('Forewing',[(.25,1.46),(.70,2.13),(1.69,2.50),(1.99,2.48),(1.91,1.94),(1.65,1.59),(1.41,1.58),(1.30,1.38),(.86,1.42),(.55,1.21)],.06,'Ink'),
            ('Silk panel',[(.52,1.49),(.81,2.03),(1.69,2.37),(1.84,2.36),(1.78,1.98),(1.56,1.69),(1.34,1.69),(1.21,1.51)],.008,'Primary')]:
            badge(title,[(s*a,b) for a,b in points],depth,.12,color,wing,.046)
        for size,col,dy in [(1,'Graphite',-.035),(.72,'Amber',-.068),(.39,'Porcelain',-.091)]:
            ball('Lunar ocellus',(s*1.49,dy,1.99),(.206*size,.054,.259*size),col,wing, s*37)
        pipe('Wing rib',[(s*.46,-.02,1.44),(s*.87,-.05,1.74),(s*1.02,-.06,1.98)],.026,'Mint',wing)
        ball('Wing scale',(s*1.16,.12,1.05),(.13,.08,.15),'Signal',wing)
        pipe('Hindwing silk',[(s*.56,.125,1.38),(s*.78,.118,1.03),(s*.84,.118,.72)],.025,'Porcelain',wing)
        for i in range(3):
            ball('Hindwing fleck',(s*(1.02+i*.15),.10,.83+i*.042),(.034,.032,.032),'Porcelain',wing)
        ear='Ear'+str(s)
        pipe('Receiver antenna',[(s*.37,.0,2.23),(s*.59,.02,2.60),(s*.80,.02,2.79)],.049,'Graphite',ear)
        for i in range(3):
            ball('Feather barb',(s*(.55+.095*i),.015,2.60+.10*i),(.066,.062,.161),'Amber',ear,s*42)
        ball('Silk boot',(s*.23,-.14,.44),(.17,.23,.14),'Ink','Foot'+str(s))
    # A cream bezel, thick gasket and convex screen form the CRT head.
    block('Television cabinet',(0,-.12,1.90),(.68,.43,.48),'Porcelain','Aim',.19)
    block('CRT gasket',(0,-.506,1.90),(.615,.131,.40),'Graphite','Aim',.17)
    block('Screen glass',(0,-.603,1.92),(.551,.085,.334),'Ink','Aim',.15)
    for s in (-1,1):
        ball('Fluff ruff',(s*.34,-.22,1.37),(.24,.235,.17),'Porcelain','Aim',s*25)
    face(.245,-.677,1.95,digital=True)
    return (.67,2.36,-.73,1.95)


def ghost():
    # Six scallops with a weighted lower ring let the hem trail the body.
    rings=[(.12,.09,.42),(.69,.48,.35),(.79,.56,.47),(.72,.51,.75),(.64,.47,1.15),(.47,.38,1.55),(.26,.22,1.69)]
    n=48
    verts=[(rx*cos(2*pi*j/n), ry*sin(2*pi*j/n), z+(.122 if k in [0,1,2] else .025)*cos(6*2*pi*j/n+.3))
           for k,(rx,ry,z) in enumerate(rings) for j in range(n)]
    faces=[tuple(reversed(range(n))),tuple(range(n*(len(rings)-1),n*len(rings)))]
    faces += [(k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j) for k in range(len(rings)-1) for j in range(n)]
    mesh=bpy.data.meshes.new('Scalloped fleece')
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new('Scalloped fleece',mesh)
    bpy.context.collection.objects.link(obj)
    for f in mesh.polygons: f.use_smooth=True
    finish(obj,'Scalloped fleece','Primary','Spine')
    ball('Oversize hood',(0,.014,1.86),(.91,.64,.89),'Primary','Aim',-7)
    ball('Hood facing',(0,-.456,1.83),(.74,.293,.62),'Secondary','Aim',-4)
    ball('Velvet mask',(0,-.557,1.85),(.66,.25,.53),'Ink','Aim',-4)
    for s in (-1,1):
        ball('Slouch sleeve',(s*.66,-.015,1.02),(.244,.27,.40),'Primary','Hand'+str(s),-s*24)
        ball('Ribbed cuff',(s*.77,-.10,.81),(.21,.22,.17),'Secondary','Hand'+str(s),-s*25)
        ball('Wisp hand',(s*.80,-.12,.72),(.153,.15,.15),'Porcelain','Hand'+str(s))
        pipe('Drawcord',[(s*.27,-.51,1.42),(s*.31,-.53,1.22),(s*.28,-.54,1.06-.09*(s>0))],.030,'Porcelain','Spine')
        block('Aglet',(s*.28,-.54,1.045-.09*(s>0)),(.041,.048,.063),'Amber','Spine',.025)
    pipe('Kangaroo pocket seam',[(-.35,-.43,.80),(-.25,-.52,.64),(.25,-.52,.64),(.35,-.43,.80)],.026,'Secondary','Spine')
    # Asymmetric embroidered four-point star.
    badge('Shooting star',[(.50,2.32),(.55,2.42),(.58,2.33),(.68,2.30),(.59,2.26),(.55,2.18),(.51,2.27),(.42,2.30)],-.439,.06,'Amber','Aim',.012)
    face(.265,-.789,1.92,sleepy=True)
    return (.88,2.72,-.855,1.92)


def gear(width, top, front, eye):
    round_hood = top > 2.6
    if round_hood: top -= .07
    for name, origin in [('cap',(0,0,top)),('crown',(0,0,top)),('bow',(-width*.64,-.29,top-(.32 if round_hood else .06))),
                         ('glasses',(0,front,eye)),('headphones',(0,0,top-.45))]:
        joint = bone('Socket_'+name,origin,'Aim')
        group = 'Wear_'+name
        GEAR[group] = joint
        if name == 'glasses':
            dx=.34 if width>1 else .25
            for s in (-1,1):
                coords=[(s*dx+.24*cos(i*pi/12),front-.084,eye+.216*sin(i*pi/12)) for i in range(24)]
                pipe('Wire rim',coords,.027,'Amber',group,True)
            pipe('Bridge',[(-dx+.21,front-.08,eye+.03),(0,front-.11,eye+.07),(dx-.21,front-.08,eye+.03)],.028,'Amber',group)
        if name == 'bow':
            x,y,z=origin
            for s in (-1,1):
                badge('Ribbon',[(x,z),(x+s*.24,z+.17),(x+s*.28,z-.12)],y-.23,.16,'Signal',group)
            ball('Knot',(x,y-.20,z),(.10,.095,.11),'Amber',group)
        if name == 'headphones':
            pipe('Padded band',[(width*1.025*cos(i*pi/16),.02,top-.42+.55*sin(i*pi/16)) for i in range(17)],.066,'Graphite',group)
            for s in (-1,1):
                ball('Cup',(s*width,.0,top-.46),(.156,.275,.272),'Ink',group)
                ball('Cup shield',(s*(width+.053),-.063,top-.46),(.139,.232,.201),'Amber',group)
                block('Level marker',(s*(width+.040),-.28,top-.46),(.06,.025,.065),'Porcelain',group,.022)
        if name == 'cap':
            ball('Six panel cap',(0,-.032,top-.015),(.53,.45,.28),'Secondary',group)
            ball('Bill',(.07,-.42,top-.075),(.55,.36,.067),'Amber',group,4)
            ball('Cap pin',(0,-.443,top+.06),(.080,.04,.078),'Porcelain',group)
        if name == 'crown':
            n=48
            rings=[(.34,-.055),(.40,.038),(.43,.13),(.43,None),(.355,None),(.31,-.045)]
            vs=[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),top+(height if height is not None else .19+.17*(.5+.5*cos(i*2*pi/n*6))**2))
                for r,height in rings for i in range(n)]
            fs=[(k*n+i,k*n+(i+1)%n,((k+1)%len(rings))*n+(i+1)%n,((k+1)%len(rings))*n+i) for k in range(len(rings)) for i in range(n)]
            mesh=bpy.data.meshes.new('Crown')
            mesh.from_pydata(vs,[],fs)
            obj=bpy.data.objects.new('Crown',mesh)
            bpy.context.collection.objects.link(obj)
            finish(obj,'Crown','Amber',group)
            ball('Enamel jewel',(0,-.411,top+.13),(.064,.026,.075),'Signal',group)


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs: obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs)>1: bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.name = name
    return obj


def bind():
    arm=bpy.data.armatures.new("Body and face controls")
    rig=bpy.data.objects.new("BuddyRig",arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.show_in_front=True
    arm.display_type='STICK'
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(origin,parent) in BONES.items():
        b=arm.edit_bones.new(name)
        b.head=origin
        b.tail=Vector(origin)+Vector((0,0,.15))
        if parent: b.parent=arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    body=[]
    for joint,objs in PARTS.items():
        if joint in GEAR:
            piece=join(objs,joint)
            world=piece.matrix_world.copy()
            piece.parent=rig
            piece.parent_type='BONE'
            piece.parent_bone=GEAR[joint]
            bpy.context.view_layer.update()
            piece.matrix_world=world
            continue
        for obj in objs:
            group=obj.vertex_groups.new(name=joint)
            group.add(range(len(obj.data.vertices)),1,'REPLACE')
            if joint=='Mouth':
                corners=[obj.vertex_groups.new(name=n) for n in ('SmileL','SmileR')]
                for v in obj.data.vertices:
                    x=v.co.x
                    w=min(1,max(0,(abs(x)-.12)/.78))**1.4
                    group.add([v.index],1-w,'REPLACE')
                    corners[int(x>0)].add([v.index],w,'REPLACE')
            if obj.name=='Scalloped fleece':
                hem=obj.vertex_groups.new(name='Hem')
                for v in obj.data.vertices:
                    w=max(0,min(1,(1.12-v.co.z)/.75))
                    group.add([v.index],1-w,'REPLACE')
                    hem.add([v.index],w,'REPLACE')
            body.append(obj)
    mesh=join(body,'Character')
    mesh.parent=rig
    mod=mesh.modifiers.new('Body and face skin','ARMATURE')
    mod.object=rig
    for b in rig.pose.bones: b.rotation_mode='XYZ'
    return rig


# Pose keys: bounce (units), body roll, head nod, head turn, left/right limb lift, brow cant.
# Anticipations and overshoots sit at authored beats, independent of face performance.
NEUTRAL=(0,0,0,0,0,0,0)
BEATS={
 'idle':[(0,NEUTRAL),(.29,(.05,2,-2,3,3,5,1)),(.57,(.015,-1,1,0,-2,1,0)),(.8,(.035,-2,2,-3,1,-3,0)),(1,NEUTRAL)],
 'happy':[(0,NEUTRAL),(.13,(-.09,-3,7,0,-8,-8,0)),(.41,(.19,7,-9,6,42,52,8)),(.68,(.04,2,2,0,24,28,4)),(1,NEUTRAL)],
 'hype':[(0,NEUTRAL),(.12,(-.13,7,12,0,-16,-16,4)),(.32,(.32,-19,-13,5,96,80,13)),(.57,(.02,24,9,-9,38,105,-8)),(.80,(.09,-9,-5,0,54,26,4)),(1,NEUTRAL)],
 'laugh':[(0,NEUTRAL),(.17,(.01,8,17,11,12,27,-10)),(.32,(.10,-7,-12,4,35,29,12)),(.47,(-.05,4,14,0,12,8,-8)),(.60,(.08,-6,-10,-4,32,31,10)),(.78,(-.04,5,10,0,8,13,-5)),(1,NEUTRAL)],
 'love':[(0,NEUTRAL),(.19,(.03,-9,-8,7,12,16,8)),(.44,(.09,-12,3,13,-18,-28,17)),(.76,(.07,-10,1,12,-20,-27,15)),(1,NEUTRAL)],
 'surprised':[(0,NEUTRAL),(.10,(.21,-9,-17,-14,73,79,16)),(.31,(.13,-6,-10,-9,51,63,14)),(.72,(.07,3,-5,-6,28,31,7)),(1,NEUTRAL)],
 'think':[(0,NEUTRAL),(.24,(0,8,6,-19,-9,64,-11)),(.63,(.02,11,3,-25,-6,69,-15)),(.81,(.01,9,6,-19,-7,62,-12)),(1,NEUTRAL)],
 'sad':[(0,NEUTRAL),(.25,(-.09,-5,17,7,-16,-18,19)),(.64,(-.15,-7,23,4,-25,-23,21)),(.84,(-.10,-6,18,2,-19,-21,16)),(1,NEUTRAL)],
 'grumpy':[(0,NEUTRAL),(.13,(-.055,2,5,20,8,5,-21)),(.34,(-.08,-5,8,29,-8,-11,-29)),(.75,(-.075,-5,7,25,-8,-11,-26)),(1,NEUTRAL)],
 'wave':[(0,NEUTRAL),(.15,(.05,-9,-5,5,8,99,8)),(.32,(.07,-7,-3,4,6,128,8)),(.49,(.05,-9,-5,3,7,92,9)),(.65,(.07,-7,-3,4,6,126,8)),(.82,(.04,-7,-4,2,4,90,6)),(1,NEUTRAL)],
 'dance':[(0,NEUTRAL),(.18,(.10,-14,-4,-13,66,7,10)),(.37,(-.035,5,7,3,23,21,3)),(.60,(.13,15,-6,13,10,69,10)),(.82,(-.03,-4,6,-3,24,16,3)),(1,NEUTRAL)],
 'sleep':[(0,(-.09,6,11,4,-8,-5,3)),(.36,(-.04,9,14,5,-5,-2,3)),(.74,(-.11,5,19,6,-9,-8,3)),(1,(-.09,6,11,4,-8,-5,3))],
}
FRAMES=dict(zip(MOODS,[90,36,39,43,56,33,61,64,49,52,43,108]))


def animate(rig, model):
    rig.animation_data_create()
    tempo, jump, limb = {'keycap-gremlin':(.87,1.12,1), 'crt-moth':(1,.74,.43), 'hoodie-ghost':(1.22,.84,.84)}[model]
    for mood,beats in BEATS.items():
        if model=='crt-moth' and mood=='surprised':
            beats=[(0,NEUTRAL),(.09,(.13,2,-15,-20,85,85,16)),(.21,(.10,-4,-8,-16,-17,-17,13)),
                   (.36,(.19,4,-10,-12,58,63,14)),(.65,(.08,0,-7,-8,18,15,8)),(1,NEUTRAL)]
        if model=='hoodie-ghost' and mood=='laugh':
            # A long deadpan take and then one very small involuntary shoulder shake.
            beats=[(0,NEUTRAL),(.18,(.015,-4,3,18,2,3,-8)),(.56,(.015,-4,3,18,2,3,-8)),
                   (.64,(.09,5,-6,12,19,8,3)),(.77,(-.03,-3,6,8,5,3,-5)),(1,NEUTRAL)]
        act=bpy.data.actions.new(mood)
        act.use_fake_user=True
        rig.animation_data.action=act
        for at,(rise,roll,nod,turn,left,right,brow) in beats:
            frame=1+round(at*FRAMES[mood]*tempo)
            def rot(name, x=0,y=0,z=0):
                b=rig.pose.bones[name]
                b.rotation_euler=tuple(map(radians,(x,y,z)))
                b.keyframe_insert('rotation_euler',frame=frame,group=name)
            b=rig.pose.bones['Spine']
            b.location=(.004*roll,rise*jump,0)
            b.scale=(1-rise*.14,1+rise*.24,1-rise*.10)
            for prop in ['location','scale']: b.keyframe_insert(prop,frame=frame,group='Spine')
            rot('Spine',nod*.38,turn*.28,roll)
            rot('Head',nod,turn,roll*(-.55 if model=='hoodie-ghost' else .36))
            rot('Hem',-nod*.48,-turn*.54,-roll*.88)
            for s,lift in [(-1,left),(1,right)]:
                rot('Hand'+str(s),-lift*.22,s*lift*(.72 if model=='crt-moth' else .10),s*lift*limb)
                rot('Ear'+str(s),nod*-.7,turn*.6,-s*(lift*.22+rise*20))
                rot('Foot'+str(s),-rise*46,0,-roll*.65)
                rot('Brow'+('L' if s<0 else 'R'),0,0,s*brow)
                suffix='L' if s<0 else 'R'
                intensity=min(1,at*7,(1-at)*7) if mood not in ('sleep','idle') else 1
                # Keep expression shaping upstream of blink/gaze and downstream of mouth opening.
                # This lets the corners smile on every syllable and lids blink over a squint.
                lid=rig.pose.bones['Expression'+suffix]
                opening={'happy':.66,'hype':1.12,'laugh':.31,'love':.58,'surprised':1.22,
                         'think':.54 if s<0 else 1.08,'sad':.63,'grumpy':.41,'wave':.8,'dance':.74,'sleep':.16}.get(mood,1)
                base=.81 if model=='hoodie-ghost' else 1
                lid.scale=(1,base*(1+(opening-1)*intensity),1)
                lid.keyframe_insert('scale',frame=frame,group=lid.name)
                rot(lid.name,0,0,s*brow*.38)
                corner=rig.pose.bones['Smile'+suffix]
                curl={'happy':.077,'laugh':.101,'love':.071,'hype':.07,'sad':-.056,
                      'grumpy':-.050 if s<0 else .035,'think':.032 if s>0 else -.024,
                      'dance':.048,'wave':.052}.get(mood,0)
                corner.location=(s*max(curl,0)*.65*intensity,curl*intensity,0)
                corner.keyframe_insert('location',frame=frame,group=corner.name)
                if model=='hoodie-ghost':
                    # Authored eye counterturn sits below the independent live gaze target.
                    socket=rig.pose.bones['SideEye'+suffix]
                    socket.location.x={'grumpy':-.034,'think':.037,'laugh':-.028}.get(mood,0)*intensity
                    socket.keyframe_insert('location',frame=frame,group=socket.name)
        for fc in act.fcurves:
            for key in fc.keyframe_points:
                key.handle_left_type=key.handle_right_type='AUTO_CLAMPED'
    rig.animation_data.action=bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)


def build(model,make):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.fps=24
    sc.unit_settings.system='METRIC'
    PARTS.clear(); BONES.clear(); GEAR.clear(); MATS.clear()
    palette={**COLORS,**{'crt-moth':{'Primary':'84CCB8','Secondary':'9089C8'},'hoodie-ghost':{'Primary':'ADA0DB','Secondary':'6D658F'}}.get(model,{})}
    MATS.update({k:material(k,v) for k,v in palette.items()})
    bone('Spine',(0,0,.91))
    bone('Head',(0,0,1.42),'Spine')
    bone('Aim',(0,0,1.68),'Head')
    bone('Hem',(0,0,.85),'Spine')
    for s in (-1,1):
        bone('Hand'+str(s),(s*(.39 if model=='crt-moth' else .75),0,1.47 if model=='crt-moth' else 1.22),'Spine')
        bone('Ear'+str(s),(s*.53,0,2.20),'Aim')
        bone('Foot'+str(s),(s*.35,0,.53),'Spine')
    fit=make()
    gear(*fit)
    rig=bind()
    animate(rig,model)
    # Artists open onto the face with material colors and the idle action selected.
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_distance=5.6
            view.region_3d.view_location=(0,0,1.43)
            view.region_3d.view_rotation=Vector((0,1,-.08)).to_track_quat('-Z','Y')
            view.shading.color_type='MATERIAL'
    for name in GEAR: bpy.data.objects[name].hide_set(True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ART/(model+'.blend')),compress=True)
    for name in GEAR: bpy.data.objects[name].hide_set(False)
    PUBLIC.mkdir(exist_ok=True,parents=True)
    bpy.ops.export_scene.gltf(filepath=str(PUBLIC/(model+'.glb')),export_animation_mode='ACTIONS',
                               export_force_sampling=True,export_frame_step=2,export_anim_slide_to_zero=True,
                               export_yup=True,export_texcoords=False)
    manifest=dict(version=1,id=model,asset=model+'.glb',height=4.45 if model=='crt-moth' else 3.75,
                  centerY=1.53, clips={m:dict(name=m,loop=m in ['idle','sleep','dance']) for m in MOODS},
                  face=dict(aim='Aim',mouth='Mouth',lids=['LidL','LidR'],irises=['IrisL','IrisR']),
                  colors=dict(color='Primary',accent='Secondary'),
                  accessories={joint[7:]:dict(anchor=joint,node=group) for group,joint in GEAR.items()})
    (PUBLIC/(model+'.json')).write_text(json.dumps(manifest,indent=2)+'\n')

if __name__=='__main__':
    for key,maker in [('keycap-gremlin',gremlin),('crt-moth',moth),('hoodie-ghost',ghost)]:
        build(key,maker)
