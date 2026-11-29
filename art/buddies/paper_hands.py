"""Shoulder, elbow and wrist folds cut from a single sheet of kraft."""
from studio import *


def joints(side):
    s = -1 if side == 'L' else 1
    shoulder = Vector((-.64 if s < 0 else .598, -.19, 1.235 if s < 0 else 1.29))
    elbow = shoulder + Vector((s*.167, -.072, -.352))
    wrist = elbow + Vector((s*.049, -.068, -.408))
    return shoulder, elbow, wrist


def ribbon(name, a0, a1, w0, w1, material, joint):
    """A hollow four-sided folded strip with a pinched middle and an overlapping seam."""
    chord = a1-a0
    width = Vector((-chord.z, 0, chord.x)).normalized()
    vs = []
    for t, width_scale in ((-.033,.77),(.05,1.),(.33,.79),(.66,.86),(.94,1.),(1.034,.73)):
        w = (w0 + (w1-w0)*t)*width_scale
        axis = a0 + t*chord
        for u,v in [(-1.,0.),(-.18,-.041),(1.,-.004),(.49,.036),(-.62,.027)]:
            vs.append(axis + u*w*width + Vector((0,v,0)))
    fs = [(5*k+j,5*k+(j+1)%5,5*(k+1)+(j+1)%5,5*(k+1)+j) for k in range(5) for j in range(5)]
    fs += [tuple(reversed(range(5))), tuple(range(25,30))]
    ob = mesh_obj(name,vs,fs,material,joint,False)
    uv = ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        x,y,z=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(x*.72+z*.21+.14,z*.72-y*.3)


def palm(s, wrist, joint):
    # Four stepped fingertips and an opposing folded thumb. The paper is folded across the palm
    # so that an edge-on hand still shows mass.
    outline=[(-.064,.025),(.055,.026),(.068,-.045),(.110,-.105),(.139,-.197),(.135,-.215),
             (.121,-.225),(.100,-.212),(.078,-.155),(.097,-.254),(.089,-.269),(.074,-.270),
             (.054,-.250),(.034,-.182),(.039,-.285),(.026,-.298),(.011,-.293),(-.001,-.269),
             (-.014,-.185),(-.031,-.262),(-.048,-.269),(-.062,-.256),(-.064,-.231),
             (-.052,-.147),(-.072,-.128),(-.112,-.169),(-.132,-.166),(-.142,-.148),
             (-.136,-.128),(-.104,-.067),(-.071,-.033)]
    verts=[]
    for offset in (0,.014):
        for x,z in outline:
            verts.append(wrist+Vector((s*x, -.026-abs(x)*.17+offset, z)))
    n=len(outline)
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    ob=mesh_obj('Die-cut folded palm',verts,faces,'Cut kraft',joint,False)
    uv=ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        x,y,z=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(x*.67+z*.26+.04,z*.77+.47)
    for x0,z0,x1,z1 in [(-.055,-.012,.033,-.125),(.044,-.060,-.038,-.149)]:
        a0=wrist+Vector((s*x0,-.031,z0)); a1=wrist+Vector((s*x1,-.038,z1))
        hair('Palm score',[a0,(a0+a1)*.5+Vector((0,-.003,.008)),a1],[.001,.003,.0005],'Pressed crease',joint)


def build_arms():
    for side,s in [('L',-1),('R',1)]:
        sh,el,wr=joints(side)
        upper=bone('Shoulder'+side,sh,'Spine')
        fore=bone('Elbow'+side,el,upper)
        hand=bone('Wrist'+side,wr,fore)
        ribbon('Upper paper sleeve '+side,sh,el,.095,.063,'Kraft exterior',upper)
        ribbon('Folded forearm '+side,el,wr,.084,.061,'Kraft exterior',fore)
        crease=bone('Fold'+side,wr,hand)
        palm(s,wr,crease)
