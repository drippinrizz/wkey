"""Procedurally sculpted viscoelastic gel and folded kraft sack."""
from studio import *
from gel_performance import gel_bones, weight_gel
import numpy as np


def gel_field(x,y,z):
    """An overtaking crest pours over a lower shoulder into a thin, scalloped contact line."""
    # Bend the whole sheet into a shallow S. Its lip and underside then share the same curvature.
    angle=np.arctan2(y,x)
    radial=np.sqrt(x*x+y*y)
    skirt=np.exp(-((z-.22)/.21)**2)*np.minimum(1,radial)**2
    stretch=1+skirt*(.073*np.cos(5*angle+.72)+.033*np.sin(8*angle-.30))
    x,y=x/stretch,y/stretch
    x=x+.105*np.sin(2.45*z-.65)+.052*np.sin(3.25*y+.25)
    y=y-.12*np.sin(2.75*x+1.60*z)
    z=z+.045*np.sin(3.6*x+2.0*y)*np.exp(-((z-.62)/.50)**2)
    shapes=[((-.22,.09,.69),(.69,.62,.60)), ((-.43,.08,1.00),(.49,.46,.36)),
            ((.32,-.02,.50),(.62,.55,.39)), ((.68,.14,.35),(.48,.36,.25)),
            ((-.13,-.06,.30),(1.03,.70,.22)), ((-.67,-.23,.25),(.48,.46,.18)),
            ((.58,-.34,.22),(.52,.38,.145)), ((.29,.47,.28),(.52,.43,.22)),
            ((-.59,.34,.29),(.48,.42,.21)), ((.03,-.58,.22),(.47,.31,.15))]
    d=10
    for (cx,cy,cz),(sx,sy,sz) in shapes:
        q=(np.sqrt(((x-cx)/sx)**2+((y-cy)/sy)**2+((z-cz)/sz)**2)-1)*min(sx,sy,sz)
        h=np.maximum(.22-abs(d-q),0)/.22
        d=np.minimum(d,q)-h*h*.055
    # A pair of long rolling compression folds crosses the slope where the crest meets the skirt.
    # Their falloff is continuous all the way around the mass, including the unseen rear.
    band=z-.48+.27*x+.145*np.sin(3.15*x-2.25*y)+.085*np.cos(4.2*y+.5*x)
    relief=np.exp(-((x-.11)/1.02)**4)*np.exp(-((z-.53)/.55)**4)
    d+=relief*(.061*np.exp(-(band/.095)**2)-.039*np.exp(-((band-.13)/.095)**2)
               +.019*np.sin(5.8*x+3.6*y-1.6*z)*np.sin(4.2*z-2.3*y))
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
    eyes=[(*face_point(-.38,.82),'L'),(*face_point(-.055,.84),'R')]
    mouth=face_point(-.18,.69)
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
    start=np.array([-.14,.0,.48])[:,None]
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
        x,y,z=rng.uniform(-1,.85),rng.uniform(-.72,.72),rng.uniform(.23,1.73)
        r=.010+.033*rng.random()**3
        if gel_field(x,y,z)>-1.35*r:continue
        ball('Entrained air',(x,y,z),(r,r,r*(.96+.13*rng.random())),'Vesicle','Optics')
        count+=1
    # Two suspended pigment blooms: irregular clusters with depth and gaps between the flecks.
    for material,cx,cy,cz in [('Primary',-.34,-.16,.59),('Secondary',.32,-.12,.43)]:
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
    return [skin,inclusions],(.49,1.355,-.61,.87,.18,0.)
