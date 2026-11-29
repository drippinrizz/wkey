"""Author the studio collection. Run inside Blender 4.3 or its Python module."""
import sys
import json
import random
from pathlib import Path
from math import cos, sin, exp, pi, radians, sqrt
import bpy
from mathutils import Vector, Matrix
sys.path.insert(0, str(Path(__file__).resolve().parent))
import author as a

P = a.PARTS
M = a.MATS
bone, block, ball, pipe = a.bone, a.block, a.ball, a.pipe
TAU = 2*pi


def surface(name, hexcolor, metal=0, rough=.45, coat=0, alpha=1, glow=0):
    mat = a.material(name, hexcolor)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for key, val in [('Metallic',metal), ('Roughness',rough), ('Coat Weight',coat),
                     ('Coat Roughness',max(.08,rough*.7)), ('Alpha',alpha)]:
        shader.inputs[key].default_value = val
    if glow:
        shader.inputs['Emission Color'].default_value = mat.diffuse_color
        shader.inputs['Emission Strength'].default_value = glow
    if alpha < 1:
        mat.surface_render_method = 'BLENDED'
        mat.use_backface_culling = True
    M[name] = mat


def mesh_obj(name, verts, faces, material, joint, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    ob = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    for f in mesh.polygons: f.use_smooth = smooth
    return a.finish(ob,name,material,joint)


def ellipse(name, center, rx, ry, radius, mat, joint):
    x,y,z=center
    return pipe(name,[(x+rx*cos(i*TAU/32),y+ry*sin(i*TAU/32),z) for i in range(32)],radius,mat,joint,True)


def hair(name, path, widths, mat, joint):
    # Taper all the way to the tip. A constant-radius curve reads like wire at this scale.
    verts=[]
    for i,(p,r) in enumerate(zip(path,widths)):
        axis=(Vector(path[min(len(path)-1,i+1)])-Vector(path[max(0,i-1)])).normalized()
        v=axis.cross(Vector((0,0,1)))
        if v.length<.001: v=axis.cross(Vector((1,0,0)))
        v.normalize()
        u=axis.cross(v)
        verts += [Vector(p)+r*(cos(j*TAU/5)*v+sin(j*TAU/5)*u) for j in range(5)]
    faces=[(5*k+j,5*k+(j+1)%5,5*k+5+(j+1)%5,5*k+5+j) for k in range(len(path)-1) for j in range(5)]
    mesh_obj(name,verts,faces,mat,joint)


def markings(text, pos, size, mat='Etch', joint='Aim', spacing=1.05):
    font=bpy.data.curves.new(text,'FONT')
    font.body=text
    font.size=size
    font.space_character=spacing
    font.align_x='CENTER'
    ob=bpy.data.objects.new(text,font)
    bpy.context.collection.objects.link(ob)
    ob.location=pos
    ob.rotation_euler.x=pi/2
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.convert(target='MESH')
    a.finish(ob,text,mat,joint)


def face_joints(left,right,mouth):
    for suffix,p in [('L',left),('R',right)]:
        bone('Lid'+suffix,p,'Aim')
        bone('Iris'+suffix,p,'Lid'+suffix)
    bone('Mouth',mouth,'Aim')
    for i in 'LR': bone('Smile'+i,mouth,'Mouth')


def fade(x,lo,hi):
    t=max(0,min(1,(x-lo)/(hi-lo)))
    return t*t*(3-2*t)
