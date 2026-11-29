"""A right hand inside a sack puppet. The closed fingers and opposing thumb operate its jaws."""
from studio import *
import numpy as np
from mathutils.kdtree import KDTree


def loft(name, sections, material, weights):
    # Each section is a centre and two radii. Cross-sections follow the centreline even
    # where the fingertips turn from upright to nearly horizontal beneath the flap.
    vertices,faces,groups=[],[],[]
    segments=32
    points=np.asarray(sections,dtype=float)
    for row in range(4*(len(points)-1)+1):
        k=min(row//4,len(points)-2)
        t=row/4-k
        a,b,c,d=[points[max(0,min(len(points)-1,i))] for i in (k-1,k,k+1,k+2)]
        v=.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
        dv=.5*((-a+c)+2*(2*a-5*b+4*c-d)*t+3*(-a+3*b-3*c+d)*t*t)
        center=Vector(v[:3])
        axis=Vector(dv[:3]).normalized()
        across=Vector((1,0,0))-axis*axis.x
        across.normalize()
        deep=axis.cross(across).normalized()
        for j in range(segments):
            angle=j*TAU/segments
            # The ulnar styloid is a one-sided prominence. Dorsal extensor tendons run
            # longitudinally towards the knuckles and fade as they approach the forearm.
            radius=1.
            if name.startswith('Forearm'):
                z=center.z
                radius+=.095*exp(-((z-.06)/.15)**2)*max(0,cos(angle))**5
                radius+=.048*exp(-((z-.29)/.54)**2)*max(0,-sin(angle))**3*cos(11*angle+.8*z)
            p=center+radius*(across*(max(.001,v[3])*cos(angle))+deep*(max(.001,v[4])*sin(angle)))
            vertices.append(p)
            groups.append(weights(p.z))
        if row:
            n=(row-1)*segments
            faces.extend((n+j,n+(j+1)%segments,n+segments+(j+1)%segments,n+segments+j) for j in range(segments))
    faces.extend([tuple(reversed(range(segments))),tuple(range(len(vertices)-segments,len(vertices)))])
    mesh=mesh_obj(name,vertices,faces,material,'Spine')
    P['Spine'].remove(mesh)
    for i,values in enumerate(groups):
        for joint,weight in values.items():
            if weight==0: continue
            group=mesh.vertex_groups.get(joint) or mesh.vertex_groups.new(name=joint)
            group.add([i],weight,'REPLACE')
    return mesh


def weld_skin(pieces):
    raw=a.join(pieces,'Palm and fingers')
    tree=KDTree(len(raw.data.vertices))
    for v in raw.data.vertices: tree.insert(v.co,v.index)
    tree.balance()
    # Remesh the union in its neutral pose, then return skin weights from the sculpt.
    raw.data.remesh_voxel_size=.014
    skin=raw.copy()
    skin.data=raw.data.copy()
    bpy.context.collection.objects.link(skin)
    bpy.ops.object.select_all(action='DESELECT')
    skin.select_set(True)
    bpy.context.view_layer.objects.active=skin
    bpy.ops.object.voxel_remesh()
    soften=skin.modifiers.new('Webs and knuckle transitions','SMOOTH')
    soften.factor=.9
    soften.iterations=5
    bpy.ops.object.modifier_apply(modifier=soften.name)
    simplify=skin.modifiers.new('Retain curvature','DECIMATE')
    simplify.ratio=.42
    bpy.ops.object.modifier_apply(modifier=simplify.name)
    skin.vertex_groups.clear()
    groups={g.index:skin.vertex_groups.new(name=g.name) for g in raw.vertex_groups}
    for v in skin.data.vertices:
        hits=tree.find_n(v.co,4)
        total=sum(1/(r+.0005)**2 for _,__,r in hits)
        weights={}
        for _,index,r in hits:
            weight=1/((r+.0005)**2*total)
            for group in raw.data.vertices[index].groups:
                weights[group.group]=weights.get(group.group,0)+group.weight*weight
        for index,value in weights.items():
            groups[index].add([v.index],value,'REPLACE')
    bpy.data.objects.remove(raw,do_unlink=True)
    for poly in skin.data.polygons: poly.use_smooth=True
    return skin


def skin_maps(skin):
    # Wrap a seamless cylindrical pigment and pore field around the arm in its rest pose.
    # The maps are packed in both deliverables and stay fixed to the hand during a turn.
    n=512
    u,v=np.meshgrid(np.arange(n)/n,np.arange(n)/n)
    t=u*TAU
    rng=np.random.default_rng(371)
    coarse=.5*np.sin(3*t+7*v)+.25*np.cos(7*t-19*v)+.25*np.sin(9*t+31*v)
    grain=rng.standard_normal((n,n))
    vein=np.zeros((n,n))
    for offset,rate,width in [(.18,9,.014),(.65,7,.011),(.79,18,.006)]:
        line=offset+.065*np.sin(rate*v)+.018*np.cos(23*v)
        dist=abs((u-line+.5)%1-.5)
        vein+=np.exp(-(dist/width)**2)*(.4+.6*np.cos(4*v+.5)**2)
    freckles=np.maximum(0,grain-2.25)*np.maximum(0,coarse+.40)
    color=np.stack([.67+.033*coarse-.025*vein,.466+.024*coarse-.007*vein,.365+.018*coarse+.002*vein],axis=-1)
    color+=(.005*grain-.046*freckles)[:,:,None]
    h=.32*np.sin(24*t+17*v+.6*np.sin(48*v))+.20*np.cos(34*t-46*v)+.35*grain
    normal=np.stack([.5-.045*(np.roll(h,-1,1)-np.roll(h,1,1)),
                     .5-.045*(np.roll(h,-1,0)-np.roll(h,1,0)),np.ones_like(h)],axis=-1)
    nt=M['Human skin'].node_tree
    shader=nt.nodes.get('Principled BSDF')
    for label,rgb in [('Wrist pigment',color),('Skin microrelief',normal)]:
        img=bpy.data.images.new(label,n,n,alpha=False)
        if label=='Skin microrelief': img.colorspace_settings.name='Non-Color'
        rgba=np.dstack([np.clip(rgb,0,1),np.ones_like(h)]).astype('float32')
        img.pixels.foreach_set(rgba.ravel())
        img.pack()
        tex=nt.nodes.new('ShaderNodeTexImage')
        tex.image=img
        if label=='Wrist pigment': nt.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
        else:
            bump=nt.nodes.new('ShaderNodeNormalMap')
            bump.inputs['Strength'].default_value=.44
            nt.links.new(tex.outputs['Color'],bump.inputs['Color'])
            nt.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    uv=skin.data.uv_layers.new(name='Skin grain')
    for poly in skin.data.polygons:
        coords=[]
        for i in poly.loop_indices:
            x,y,z=skin.data.vertices[skin.data.loops[i].vertex_index].co
            center_x=np.interp(z,[-1.22,-.43,0,.56,1.1],[.49,.33,.23,.073,0])
            coords.append((np.arctan2(y-.04,x-center_x)/TAU+.5,(z+1.25)/3.1))
        seam=max(u for u,v in coords)-min(u for u,v in coords)>.5
        for i,(x,y) in zip(poly.loop_indices,coords): uv.data[i].uv=(x+int(seam and x<.5),y)


def puppeteer():
    surface('Human skin','B97F60',0,.54)
    skin=M['Human skin'].node_tree.nodes.get('Principled BSDF')
    skin.inputs['Subsurface Weight'].default_value=.085
    skin.inputs['Specular IOR Level'].default_value=.21
    skin.inputs['Roughness'].default_value=.67
    skin.inputs['Subsurface Scale'].default_value=.035
    surface('Natural nail','C99580',0,.36)
    def palm(z):
        h=fade(z,.33,1.12)
        return {'Spine':1-h,'Aim':h}
    def jaw(joint):
        def weights(z):
            w=fade(z,1.09,1.52)
            return {'Aim':1-w,joint:w}
        return weights
    # Two close folds and a narrow ulnar prominence give the emerging wrist its landmarks.
    hand=[loft('Forearm, wrist and palm',[
        (.49,.105,-1.22,.282,.234),(.40,.079,-.77,.259,.207),(.33,.063,-.43,.224,.169),
        (.29,.046,-.25,.202,.153),(.258,.037,-.092,.183,.143),
        (.249,.032,-.054,.183,.142),(.244,.030,-.028,.183,.142),
        (.233,.024,.006,.185,.144),(.224,.020,.043,.188,.146),
        (.200,.014,.12,.204,.159),(.136,.012,.31,.246,.169),
        (.073,.024,.56,.287,.171),(.019,.052,.84,.305,.164),
        (-.009,.095,1.095,.298,.148),(-.015,.11,1.20,.264,.10),
    ],'Human skin',palm)]
    nails=[]
    for i,(x,length,wide) in enumerate([(-.225,.51,.077),(-.077,.59,.086),(.079,.54,.081),(.221,.40,.066)]):
        z=1.11+length
        tip=(x-.017,-.25+.019*i,z+.022)
        hand.append(loft('Curled finger '+str(i+1),[
            (x*.94,.095,1.065,wide,.087),(x,.121,1.21,wide*1.06,.091),
            (x+.015,.137,z-.108,wide*.89,.082),(x+.020,.101,z-.015,wide*.96,.078),
            (x+.008,.018,z+.038,wide*.85,.066),(x-.001,-.122,z+.046,wide*.78,.058),
            (*tip,wide*.62,.047),(tip[0],tip[1]-.046,tip[2]-.013,.006,.010),
        ],'Human skin',jaw('UpperJaw')))
        nails.append(loft('Finger nail '+str(i+1),[
            (x-.003,-.135,z+.097,.012,.002),(x-.009,-.169,z+.096,wide*.52,.006),
            (x-.017,-.218+.014*i,z+.076,wide*.45,.004),(x-.017,tip[1],z+.061,.016,.002)
        ],'Natural nail',jaw('UpperJaw')))
    hand.append(loft('Opposed thumb',[
        (-.11,-.008,.69,.131,.119),(-.196,-.02,.845,.129,.117),(-.276,-.029,1.02,.105,.105),
        (-.331,-.082,1.19,.100,.089),(-.305,-.16,1.29,.086,.081),
        (-.232,-.226,1.335,.087,.074),(-.143,-.276,1.349,.075,.066),
        (-.092,-.30,1.345,.054,.050),(-.069,-.311,1.337,.008,.010),
    ],'Human skin',jaw('Mouth')))
    # Merge after skin weighting to keep appearance independent of the five gear sockets.
    skin=weld_skin(hand)
    skin_maps(skin)
    return a.join([skin,*nails],'PuppeteerHand')
