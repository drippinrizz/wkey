"""Build a sewn kraft envelope with cut-paper eyes, articulated jaws and folded hands."""
from studio import *
import bmesh
from paper_hands import build_arms
from paper_shell import fold_shell

S=.00312
def project(px,py,depth):
    return (S*(px-1254),depth,.13+S*(819-py))

def mapped(name,filename,relief=False):
    surface(name,'FFFFFF',0,.88)
    mat=M[name]
    nt=mat.node_tree
    def texture(filename):
        img=bpy.data.images.load(str(a.ART/'materials'/filename),check_existing=True)
        img.pack()
        node=nt.nodes.new('ShaderNodeTexImage')
        node.image=img
        return node
    sh=nt.nodes.get('Principled BSDF')
    nt.links.new(texture(filename).outputs['Color'],sh.inputs['Base Color'])
    if relief:
        tex=texture('kraft-grain-normal.png')
        tex.image.colorspace_settings.name='Non-Color'
        normal=nt.nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value=.70
        nt.links.new(tex.outputs['Color'],normal.inputs['Color'])
        nt.links.new(normal.outputs['Normal'],sh.inputs['Normal'])

def sheet(name,outline,depth,material,joint,crumple=.015,cuts=6):
    # Outline points carry optical coordinates and optionally depth at a crease or returning edge.
    vs=[project(p[0],p[1],p[2] if len(p)>2 else depth) for p in outline]
    ob=mesh_obj(name,vs,[tuple(range(len(vs)))],material,joint)
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    if cuts:
        bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=cuts,use_grid_fill=True)
    # Keep long folded planes legible in the lighting, from viewpoints on either side.
    for v in bm.verts:
        x,y,z=v.co
        seam=1
        if name=='Crushed front wall':
            seam=fade(1.61+.245*x-z,0,.19)
        grain=.50*sin(6*x-8*z)+.24*cos(16*x+5*z)+.21*sin(11*z-12*x)
        grain+=.52*(abs(sin(8*x-4*z+.5*sin(z*9)))-.5)+.31*abs(sin(12*x+4*z))
        v.co.y+=crumple*grain*seam
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    for f in ob.data.polygons:
        if f.normal.y>0:f.flip()
        f.use_smooth=True
    uv=ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        x,_,z=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(x*.65+z*.19+.43, z*.69-x*.14+.12)
    return ob


def eye(label,cx,cy,tilt):
    """Concentric paper shells. The outer lid swings on the same axis as the curved eyeball."""
    centre=Vector(project(cx,cy,-.468))
    r=.145
    socket=bone('EyeSocket'+label,centre,'UpperJaw')
    bone('LidPose'+label,centre,socket)
    bone('Lid'+label,centre,'LidPose'+label)
    bone('IrisPose'+label,centre,socket)
    bone('Iris'+label,centre,'IrisPose'+label)
    brow_centre=centre+Vector((0,-.125,.138))
    bone('Brow'+label,brow_centre,socket)
    sides,bands=25,24
    for title,mat,joint,bottom,top,offset in [
        ('Curved ivory cutout','Ivory rag paper',socket,-97,102,0),
        ('Creased articulated eyelid','Face kraft','Lid'+label,12+tilt,206,.015)]:
        vs=[]
        for j in range(bands+1):
            progress=j/bands
            for i in range(sides+1):
                angle=-pi/2+.004+(pi-.008)*i/sides
                u=sin(angle)
                lat=radians(bottom+(top-bottom)*progress)
                if title.startswith('Creased'):
                    lat+=radians(6*u+4*u*u)*max(0,1-2*progress)
                radius=r+offset
                # Die-cut edges have a tiny uneven perimeter, enough to break a perfect ellipse.
                v=Vector((radius*u,-radius*cos(angle)*cos(lat),radius*cos(angle)*sin(lat)))
                vs.append(centre+v)
        faces=[(j*(sides+1)+i,j*(sides+1)+i+1,(j+1)*(sides+1)+i+1,(j+1)*(sides+1)+i)
               for j in range(bands) for i in range(sides)]
        ob=mesh_obj(title+' '+label,vs,faces,mat,joint)
        uv=ob.data.uv_layers.new(name='UVMap')
        for loop in ob.data.loops:
            x,y,z=ob.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv=(x*.8+.22,z*.8+.14)
        if title.startswith('Creased'):
            pipe('Rolled lower eyelid edge '+label,vs[:sides+1],.005,'Pressed crease',joint)
    # A bent disk follows the convex profile of the ivory eye, with a slight central ink bloom.
    vs=[]
    for radius in (0,.33,.67,1):
        for i in range(32):
            ang=i*TAU/32
            x,z=-.012+.038*radius*cos(ang),-.021+.055*radius*sin(ang)
            vs.append(centre+Vector((x,-sqrt((r+.0025)**2-x*x-z*z),z)))
    faces=[(k*32+i,k*32+(i+1)%32,(k+1)*32+(i+1)%32,(k+1)*32+i) for k in range(3) for i in range(32)]
    mesh_obj('Carbon ink pupil '+label,vs,faces,'Ink carbon','Iris'+label)
    pts=[brow_centre+Vector((u*.115,-.034*(1-u*u),.020*(1-u*u)+.016*u)) for u in [-1,-.7,-.35,0,.42,.76,1]]
    hair('Folded eyebrow '+label,pts,[.003,.010,.015,.019,.017,.009,.002],'Pressed crease','Brow'+label)

def paperbag():
    mapped('Kraft exterior','kraft-grain.jpg',True)
    mapped('Face kraft','kraft-flap.jpg',True)
    mapped('Cut kraft','kraft-cut.jpg',True)
    surface('Unprinted kraft','855D38',0,.89)
    mapped('Reverse stock','kraft-grain.jpg',True)
    surface('Ivory rag paper','ECE1CC',0,.96)
    surface('Ink carbon','25221D',0,.94)
    surface('Pressed crease','745034',0,.94)
    mapped('Fold interior','kraft-lining.jpg',True)
    for name,p in [('UpperJaw',(0,.105,1.64)),('Mouth',(0,.055,1.48))]:
        bone(name+'Pose',p,'Aim')
        bone(name,p,name+'Pose')
    build_arms()
    skin=[]
    lip=[(1049,394),(1102,390),(1160,380),(1236,359),(1298,349),(1363,329),(1427,310),(1457,305)]
    body=[(x,y+3,-.466) for x,y in lip]+[(1437,411),(1431,499),
          (1423,598),(1402,697),(1404,764),(1397,814),(1313,793),(1211,779),(1130,753),
          (1063,739),(1004,722),(982,705),(995,668),(1007,603),(1021,526),(1032,468)]
    lower=sheet('Crushed front wall',body,-.327,'Kraft exterior','Spine',.044,10)
    P['Spine'].remove(lower)
    for joint in ('Spine','Aim','Mouth'): lower.vertex_groups.new(name=joint)
    for v in lower.data.vertices:
        z=v.co.z
        h=fade(z,.84,1.54)
        w=fade(z,1.13,1.42)
        for name,weight in [('Mouth',w),('Aim',h*(1-w)),('Spine',(1-h)*(1-w))]:
            if weight>0: lower.vertex_groups[name].add([v.index],weight,'REPLACE')
    face=[(1065,157),(1283,130),(1458,93),(1478,108),(1471,185),(1467,242),(1457,305),
          (1427,310),(1363,329),(1298,349),(1236,359),(1160,380),(1102,390),(1049,394),
          (1062,348),(1068,305),(1072,258)]
    upper=sheet('Folded face and upper lip',face,-.469,'Face kraft','UpperJaw',.027,10)
    P['UpperJaw'].remove(upper)
    jaw=upper.vertex_groups.new(name='UpperJaw')
    jaw.add(list(range(len(upper.data.vertices))),1.,'REPLACE')
    br,bl=body.index((1397,814)),body.index((982,705))
    lo_edges={'left':body[bl:]+body[:1], 'right':body[len(lip)-1:br+1][::-1], 'lip':body[:len(lip)],
              'hem':body[br:bl+1][::-1]}
    hi_edges={'left':face[face.index(lip[0]):]+face[:1], 'right':face[3:face.index(lip[-1])+1][::-1],
              'lip':lip, 'top':face[:4]}
    skin.append(fold_shell(lower,upper,project,lo_edges,hi_edges))
    eye('L',1161,249,4)
    eye('R',1333,213,0)
    rng=random.Random(608)
    for i in range(68):
        t=rng.random()
        x=1052+402*t
        y=next(y0+(x-x0)/(x1-x0)*(y1-y0) for (x0,y0),(x1,y1) in zip(lip,lip[1:]) if x0<=x<=x1)
        p=Vector(project(x,y,-.478))
        hair('Frayed pulp',[p,p+Vector((.003,-.004,-.007)),p+Vector((rng.uniform(-.009,.010),-.006,-rng.uniform(.008,.027)))],
             [.0016,.0011,.0001],'Unprinted kraft','UpperJaw')
    # Two unobtrusive printer's register marks on the gusset stay independent of the face stock.
    for i,material in enumerate(['Primary','Secondary']):
        x,y,z=project(1098+i*15,681,-.398)
        ball('Printer register dot',(x,y,z),(.015,.004,.015),material,'Spine')
    from puppeteer import puppeteer
    # A gusset stretches only between the moving lips. The inserted hand remains behind
    # the puppeteer's mouth pocket, including when an extreme authored pose opens the jaw.
    verts=[]
    for k in range(5):
        t=k/4
        for x,y in lip:
            span=abs((x-1253)/204)
            verts.append(project(x,y+6-11*t,-.406+.036*(1-span)*sin(pi*t)))
    n=len(lip)
    faces=[(k*n+j,k*n+j+1,(k+1)*n+j+1,(k+1)*n+j) for k in range(4) for j in range(n-1)]
    lining=mesh_obj('Puppeteer mouth pocket',verts,faces,'Fold interior','Spine',False)
    P['Spine'].remove(lining)
    lower=lining.vertex_groups.new(name='Mouth')
    upper=lining.vertex_groups.new(name='UpperJaw')
    for v in lining.data.vertices:
        t=(v.index//n)/4
        lower.add([v.index],1-t,'REPLACE')
        upper.add([v.index],t,'REPLACE')
    uv=lining.data.uv_layers.new(name='UVMap')
    for loop in lining.data.loops:
        i=loop.vertex_index
        uv.data[loop.index].uv=(.1+.7*(i%n)/(n-1),.29+.14*(i//n)/4)
    skin.append(a.join([puppeteer(),lining],'PuppeteerHand'))
    return skin,(.70,2.47,-.58,1.92,.28,-.02)
