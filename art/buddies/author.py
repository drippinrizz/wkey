"""Shared Blender mesh, skin and action primitives for the two material puppets."""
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
