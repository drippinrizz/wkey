"""Procedurally sculpted viscoelastic gel and folded kraft sack."""
from studio import *
import numpy as np


def gel_field(x,y,z):
    """Smooth union of a gravity-settled mass, an off-centre crest and pooling lobes."""
    shapes=[((-.14,.04,.77),(.77,.69,.79)), ((-.29,.03,1.28),(.59,.55,.54)),
            ((.32,.09,.56),(.57,.63,.47)), ((-.56,-.20,.27),(.57,.49,.22)),
            ((.58,-.34,.27),(.48,.38,.21)), ((.29,.49,.30),(.50,.47,.25)),
            ((-.65,.31,.30),(.42,.43,.24)), ((.07,-.52,.30),(.45,.43,.26))]
    d=10
    for (cx,cy,cz),(sx,sy,sz) in shapes:
        q=(np.sqrt(((x-cx)/sx)**2+((y-cy)/sy)**2+((z-cz)/sz)**2)-1)*min(sx,sy,sz)
        h=np.maximum(.18-abs(d-q),0)/.18
        d=np.minimum(d,q)-h*h*.045
    d+=.017*np.sin(5.3*x+1.8*z)*np.sin(4*y-3*z)+.008*np.sin(10*z+4*y)
    return np.maximum(d,.134-z)


def jelly():
    rng=random.Random(207)
    bone('Crest',(-.26,0,1.32),'Aim')
    bone('Skirt',(0,0,.23),'Aim')
    face_joints((-.30,-.55,1.03),(.12,-.57,1.08),(-.04,-.65,.84))
    from folded import mapped
    mapped('Caustic transport','gel-caustics.jpg')
    gel=M['Jelly']
    nt=gel.node_tree
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.get('gel-caustics.jpg')
    nt.links.new(tex.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])
    # Intersect rays with the analytic field for an even, editable quad skin.
    n,rings=120,75
    th=np.tile(np.arange(n)*TAU/n,rings)
    phi=np.repeat(np.linspace(-pi/2+.008,pi/2-.008,rings),n)
    rays=np.array([np.cos(th)*np.cos(phi),np.sin(th)*np.cos(phi),np.sin(phi)])
    start=np.array([-.08,.0,.64])[:,None]
    lo=np.zeros(n*rings)
    hi=np.full(n*rings,2.6)
    for _ in range(21):
        mid=(lo+hi)/2
        inside=gel_field(*(start+rays*mid))<0
        lo=np.where(inside,mid,lo)
        hi=np.where(inside,hi,mid)
    verts=(start+rays*((lo+hi)/2)).T
    # Register the caustic field to the three-dimensional sculpt by its frontal outline.
    bounds=np.load(a.ART/'materials/gel-outline.npz')
    px=np.interp(verts[:,0],[verts[:,0].min(),verts[:,0].max()],[27,925])
    top=np.interp(px,*bounds['top'].T)
    bottom=np.interp(px,*bounds['bottom'].T)
    bins=np.arange(18,948,12)
    edges=np.digitize(px,bins)
    ceiling=np.array([max(verts[edges==i,2],default=.16) for i in range(len(bins)+1)])
    floor=np.array([min(verts[edges==i,2],default=.13) for i in range(len(bins)+1)])
    rr=np.maximum(.015,np.interp(px,bins+6,ceiling[1:])-np.interp(px,bins+6,floor[1:]))
    normalised=np.clip((verts[:,2]-np.interp(px,bins+6,floor[1:]))/rr,0,1)
    py=bottom-(bottom-top)*normalised
    verts[:,0]=(px-475)*.0028
    verts[:,2]=.14+(550-py)*.0028
    verts[:,1] += .048*np.sin(px*.017+py*.019)*np.sin(np.pi*normalised)
    # A few pixels of inset keep the tabletop outside the gel's optical field.
    photo_uv=np.column_stack((px/950,1-(py*.975+.025*(top+bottom)*.5)/565))
    fs=[(k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j) for k in range(rings-1) for j in range(n)]
    fs += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    skin=mesh_obj('Pour • continuous meniscus',verts,fs,'Jelly','Aim')
    uv=skin.data.uv_layers.new(name='Internal light field')
    for loop in skin.data.loops: uv.data[loop.index].uv=photo_uv[loop.vertex_index]
    P['Aim'].remove(skin)
    for key in ('Aim','Skirt','Crest'):skin.vertex_groups.new(name=key)
    for v in skin.data.vertices:
        x,y,z=v.co
        upper=fade(z,.60,1.73)*.92
        lower=(1-fade(z,.19,.80))*.99
        for name,w in [('Aim',1-upper-lower),('Skirt',lower),('Crest',upper)]:
            if w>0:skin.vertex_groups[name].add([v.index],w,'REPLACE')
    count=0
    while count<37:
        x,y,z=rng.uniform(-1,.85),rng.uniform(-.72,.72),rng.uniform(.23,1.73)
        r=.006+.029*rng.random()**3
        if gel_field(x,y,z)>-1.35*r:continue
        ball('Entrained air',(x*.68,y*.71,.63+.59*(z-.85)),(r,r,r*(.96+.13*rng.random())),'Vesicle','Crest' if z>.94 else 'Skirt')
        count+=1
    for idx in range(4):
        pts=[]
        for k in range(23):
            t=k/22
            ang=idx*1.77+3*t
            pts.append((-.28*t+.31*cos(ang),.32*sin(ang),.40+1.03*t+.07*sin(4*t+idx)))
        hair('Suspended pigment',pts,[.001+.017*sin(pi*k/22)**2 for k in range(23)],
             'Primary' if idx%2 else 'Secondary','Crest')
    # Optical inclusions flatten on a blink and track sideways independently of the body.
    for x,y,z,label in [(-.30,-.55,1.03,'L'),(.12,-.57,1.08,'R')]:
        ball('Compressible void',(x,y+.04,z),(.067,.043,.030),'Vesicle','Lid'+label)
        ball('Suspended mica',(x,y+.014,z),(.022,.01,.009),'Secondary','Iris'+label)
    hair('Acoustic ripple',[(-.19,-.62,.853),(-.05,-.65,.867),(.08,-.655,.879),(.18,-.628,.91)],
         [.001,.008,.006,.001],'Vesicle','Mouth')
    return [skin],(.53,1.565,-.61,.98,.20,0.)
