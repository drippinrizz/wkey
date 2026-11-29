"""Procedurally sculpted viscoelastic gel and folded kraft sack."""
from studio import *
from gel_performance import gel_bones, weight_gel
import numpy as np


def gel_field(x,y,z):
    """A friendly dome of gel: about as tall as it is wide, settled on a short skirt that tucks under.

    Kept round on purpose (Cam 2026-11-29): the earlier slug with a long tail and long fold bands read as a
    flat smeared puddle, and its narrow folds streaked the refraction. Only a faint, broad wobble remains.
    """
    angle=np.arctan2(y,x)
    # A soft, irregular outline: low-order lobes only, so highlights stay broad.
    lobe=1+.035*np.cos(3*angle+.6)+.022*np.sin(2*angle-.4)
    xs,ys=x/lobe,y/lobe
    def blob(cx,cy,cz,sx,sy,sz):
        return (np.sqrt(((xs-cx)/sx)**2+((ys-cy)/sy)**2+((z-cz)/sz)**2)-1)*min(sx,sy,sz)
    body=blob(0,0,.62,.67,.57,.86)       # a gumdrop dome, full to the floor, crown at about 1.48
    skirt=blob(0,0,.21,.71,.61,.15)      # a short skirt tucked just under the dome
    crown=blob(-.04,.02,1.15,.40,.35,.30)  # a gentle rounded crown, slightly off-centre
    d=body
    for part,k in [(skirt,.20),(crown,.16)]:
        h=np.maximum(k-abs(d-part),0)/k
        d=np.minimum(d,part)-h*h*k*.25
    # A faint, broad surface wobble (millimetres), never a fold or a crease.
    d+=.010*np.sin(3.1*x+1.7*y+.4)*np.sin(2.6*z-1.1*y)+.006*np.cos(4.3*y-2.2*x+1.3*z)
    # A curved contact meniscus avoids a razor edge where a hard clipping plane hits the skin.
    floor=.125-z
    return np.maximum(d,floor)+np.maximum(.092-abs(d-floor),0)**2/(4*.092)


def jelly():
    rng=random.Random(207)
    gel_bones()
    def face_point(x,z):
        a0,b=-1.2,0.
        for _ in range(20):
            y=(a0+b)/2
            if gel_field(x,y,z)<0: b=y
            else: a0=y
        return (x,b+.033,z)
    eyes=[(*face_point(-.20,.88),'L'),(*face_point(.19,.90),'R')]
    mouth=face_point(0,.71)
    face_joints(eyes[0][:3],eyes[1][:3],mouth)
    gel=M['Jelly']
    bsdf=gel.node_tree.nodes.get('Principled BSDF')
    for key,value in [('IOR',1.34),('Transmission Weight',.92),('Roughness',.105),('Alpha',1.0),
                      ('Coat Weight',.22),('Coat Roughness',.07),('Base Color',(.66,.81,.31,1))]:
        bsdf.inputs[key].default_value=value
    # Intersect rays with the analytic field for an even, editable quad skin.
    n,rings=150,88
    th=np.tile(np.arange(n)*TAU/n,rings)
    phi=np.repeat(np.linspace(-pi/2+.008,pi/2-.008,rings),n)
    rays=np.array([np.cos(th)*np.cos(phi),np.sin(th)*np.cos(phi),np.sin(phi)])
    start=np.array([0,.0,.58])[:,None]
    lo=np.zeros(n*rings)
    hi=np.full(n*rings,2.6)
    for _ in range(21):
        mid=(lo+hi)/2
        inside=gel_field(*(start+rays*mid))<0
        lo=np.where(inside,mid,lo)
        hi=np.where(inside,hi,mid)
    verts=(start+rays*((lo+hi)/2)).T
    fs=[(k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j) for k in range(rings-1) for j in range(n)]
    fs += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    skin=mesh_obj('Pour • continuous meniscus',verts,fs,'Jelly','Aim')
    P['Aim'].remove(skin)
    weight_gel(skin)
    count=0
    while count<25:
        x,y,z=rng.uniform(-.85,.85),rng.uniform(-.65,.65),rng.uniform(.22,1.36)
        r=.010+.033*rng.random()**3
        if gel_field(x,y,z)>-1.35*r:continue
        ball('Entrained air',(x,y,z),(r,r,r*(.96+.13*rng.random())),'Vesicle','Optics')
        count+=1
    # Two suspended pigment blooms: irregular clusters with depth and gaps between the flecks.
    for material,cx,cy,cz in [('Primary',-.36,-.14,.50),('Secondary',.26,-.10,.40)]:
        for i in range(8):
            t=i/7
            radius=.012+.013*(1-t)
            p=(cx+.16*t+rng.uniform(-.037,.037),cy+.12*t,cz+.145*t+rng.uniform(-.025,.025))
            ball('Pearlescent pigment',p,(radius,radius*.72,radius*.61),material,'Optics')
    inclusions=a.join(P.pop('Optics'),'Entrained bubbles and suspended pigment')
    weight_gel(inclusions)
    # Optical inclusions flatten on a blink and track sideways independently of the body.
    surface('Smoky lens','645F37',.04,.27,.12,.68)
    surface('Dark mica','343629',.12,.30)
    for x,y,z,label in eyes:
        ball('Compressible void',(x,y,z),(.050,.035,.040),'Smoky lens','Lid'+label)
        ball('Suspended mica',(x,y-.029,z),(.022,.009,.025),'Dark mica','Iris'+label)
    arc=[face_point(mouth[0]+dx,mouth[2]+dz) for dx,dz in [(-.094,.012),(-.036,0),(.045,.004),(.09,.02)]]
    hair('Acoustic ripple',arc,[.001,.009,.007,.001],'Smoky lens','Mouth')
    return [skin,inclusions],(.50,1.50,-.56,.89,.195,0.)
