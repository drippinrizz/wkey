"""Sweep a single length of round steel wire and give it a graded spring rig."""
from studio import *
import numpy as np

def wireclip():
    surface('Satin stainless','C5C9C7',.96,.24,.11)
    surface('Carbon ceramic','50504D',.57,.29,.18)
    surface('Obsidian lens','181817',.39,.15,.56)
    surface('Edge glint','DBD5C8',.76,.21)
    mat=M['Satin stainless']
    nt=mat.node_tree
    # Fine directional drawing lines and isolated tool marks travel along the swept UVs.
    rng=np.random.default_rng(3386)
    h,w=512,256
    striae=rng.normal(0,.039,(1,w))+rng.normal(0,.018,(h,w))
    vals=np.clip(.244+striae,.11,.41)
    pixels=np.ones((h,w,4),np.float32)
    pixels[:,:,:3]=vals[:,:,None]
    img=bpy.data.images.new('Axial finish',width=w,height=h,alpha=False)
    img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.image=img
    nt.links.new(tex.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Roughness'])
    def lean(x,y,z):return Vector((x+.145*(z-1.24),y,z))
    path=[]
    def segment(x1,y1,z1,x2,y2,z2,n):
        for j in range(n):
            t=j/n
            path.append(lean(x1+(x2-x1)*t,y1+(y2-y1)*t,z1+(z2-z1)*t))
    def arc(cx,y,z,r,first,last,n):
        for j in range(n):
            q=first+(last-first)*j/n
            path.append(lean(cx+r*cos(q),y,z+r*sin(q)))
    segment(-.37,.046,1.86,-.37,.055,.50,30)
    arc(0,.055,.50,.37,pi,TAU,54)
    segment(.37,.055,.50,.37,-.03,2.218,46)
    arc(.037,-.03,2.218,.333,0,pi,52)
    segment(-.296,-.03,2.218,-.296,-.072,.68,38)
    arc(-.052,-.072,.68,.244,pi,TAU,44)
    segment(.192,-.072,.68,.192,-.068,1.27,19)
    path.append(lean(.192,-.068,1.27))
    n=32
    vertices=[];travel=[0.]
    for i,p in enumerate(path):
        if i:travel.append(travel[-1]+(p-path[i-1]).length)
        axis=(path[min(len(path)-1,i+1)]-path[max(i-1,0)]).normalized()
        u=axis.cross(Vector((0,1,0))).normalized()
        v=axis.cross(u)
        for k in range(n):
            th=k*TAU/n
            r=.036*(1+.0018*sin(3*th+travel[i]))
            vertices.append(p+r*(cos(th)*u+sin(th)*v))
    faces=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(len(path)-1) for k in range(n)]
    faces += [tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
    outer=mesh_obj('Continuous drawn wire',vertices,faces,'Satin stainless','Spine')
    P['Spine'].remove(outer)
    uv=outer.data.uv_layers.new(name='UVMap')
    for poly in outer.data.polygons:
        for li in poly.loop_indices:
            i,k=divmod(outer.data.loops[li].vertex_index,n)
            uv.data[li].uv=(k/n,travel[i]*.52)
    bone('OuterTine',lean(-.37,.05,.48),'Spine')
    bone('InnerBend',lean(-.296,-.06,1.55),'Spine')
    bone('Tip',lean(.192,-.07,.83),'InnerBend')
    for key in ('Spine','Aim','OuterTine','InnerBend','Tip'):outer.vertex_groups.new(name=key)
    for v in outer.data.vertices:
        i=v.index//n
        t=fade(v.co.z,.76,2.00)
        tip=fade(i,len(path)-29,len(path)-5)
        # The two free ends flex from different bends in the same uninterrupted wire.
        outer_end = 1 - fade(i, 20, 41)
        inner = fade(i, 192, 221)
        torso = (1 - outer_end) * (1 - inner)
        for name,weight in [('Tip',tip),('InnerBend',inner*(1-tip)),('OuterTine',outer_end),
                            ('Aim',t*torso),('Spine',(1-t)*torso)]:
            if weight>0:outer.vertex_groups[name].add([v.index],weight,'REPLACE')
    def rod(name,p,q,r,mat,joint):
        pipe(name,[lean(*p),lean(*q)],r,mat,joint)
    rod('Epoxy dipped tip',(.192,-.068,1.152),(.192,-.068,1.275),.044,'Primary','Tip')
    ball('Dip end',lean(.192,-.068,1.274),(.043,.043,.024),'Primary','Tip')
    rod('Sleeve ferrule',(.192,-.068,1.136),(.192,-.068,1.155),.044,'Secondary','Tip')
    # The cross-pin, two ceramic journals and an independent vibrating central reed create the face.
    lp,rp=lean(-.13,-.054,2.125),lean(.180,-.054,2.119)
    mouth=lean(.024,-.064,2.107)
    face_joints(lp,rp,mouth)
    rod('Left pin',(-.285,-.028,2.12),(-.04,-.047,2.12),.014,'Satin stainless','Aim')
    rod('Right pin',(.070,-.049,2.118),(.362,-.029,2.117),.014,'Satin stainless','Aim')
    rod('Spring voice reed',(-.077,-.048,2.117),(.111,-.050,2.117),.014,'Secondary','Mouth')
    for label,p in [('L',lp),('R',rp)]:
        ball('Graphite eye bearing',p,(.090,.081,.089),'Carbon ceramic','Lid'+label)
        ball('Smoked optical insert',p+Vector((-.018,-.073,.004)),(.041,.017,.043),'Obsidian lens','Iris'+label)
        ball('Lens reflection',p+Vector((-.027,-.087,.017)),(.009,.005,.008),'Edge glint','Iris'+label)
    return [outer],(.346,2.553,-.145,2.12,.157,-.025)
