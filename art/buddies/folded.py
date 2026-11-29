"""Build a closed, folded puppet from independently skinned sheets, cut eyes and articulated hands."""
from studio import *
import bmesh
from paper_hands import build_arms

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
    def soft_panel(*args,jaw=False,**kwargs):
        ob=sheet(*args,**kwargs)
        P['Spine'].remove(ob)
        for name in ('Aim','Spine','Mouth'):ob.vertex_groups.new(name=name)
        for v in ob.data.vertices:
            x,y,z=v.co
            h=fade(z,.84,1.54)
            w=fade(z,1.13,1.42) if jaw else 0.
            for name,weight in [('Mouth',w),('Aim',h*(1-w)),('Spine',(1-h)*(1-w))]:
                if weight>0:ob.vertex_groups[name].add([v.index],weight,'REPLACE')
        if args[3]=='Reverse stock':
            uv=ob.data.uv_layers.active
            for loop in ob.data.loops:
                x,y,z=ob.data.vertices[loop.vertex_index].co
                u=(x*.53+.52) if args[0]=='Back sheet' else (y+.4)*1.22
                uv.data[loop.index].uv=(u*.71+z*.1, z*.62-u*.14)
        skin.append(ob)
    # The folded side and back enclose a real volume, including the inset gusset under the temple.
    soft_panel('Back sheet',[(1041,213,.31),(1502,42,.32),(1553,773,.34),(1412,811,.31),(1010,727,.31)],
               .32,'Reverse stock','Spine')
    soft_panel('Far gusset',[(1041,216,.31),(1080,252,-.35),(1047,420,-.35),(981,713,-.33),(1010,727,.31)],
               .27,'Reverse stock','Spine')
    soft_panel('Rear folded overlap',[(1265,137,.335),(1300,124,.343),(1320,332,.352),(1315,531,.347),
               (1328,797,.350),(1290,785,.345),(1285,535,.349),(1289,324,.347)],.347,'Reverse stock','Spine',.012)
    # Continuous inner stock closes the envelope behind its articulated outer folds.
    # The centre line on either gusset folds inward, as on a real flat-bottom sack.
    layers=[(.24,-.75,.49),(.43,-.76,.50),(.88,-.70,.53),(1.30,-.64,.56),
            (1.62,-.57,.59),(1.98,-.53,.61),(2.20,-.48,.63),(2.31,-.43,.59)]
    sides=[]
    for z,l,r in layers:
        sides.extend([(l,-.273,z),(r,-.273,z),(r-.10,-.015,z),(r+.12,.286,z),
                      (l+.11,.286,z),(l+.16,-.015,z)])
    ring=6
    fs=[(i*ring+k,i*ring+(k+1)%ring,(i+1)*ring+(k+1)%ring,(i+1)*ring+k)
        for i in range(len(layers)-1) for k in range(ring) if k!=0 or i<2]
    fs += [tuple(range(len(sides)-ring,len(sides)))]
    liner=mesh_obj('Continuous pleated inner envelope',sides,fs,'Reverse stock','Spine',False)
    P['Spine'].remove(liner)
    uv=liner.data.uv_layers.new(name='UVMap')
    for poly in liner.data.polygons:
        for li in poly.loop_indices:
            x,y,z=liner.data.vertices[liner.data.loops[li].vertex_index].co
            u=(x+.8)*.61 if abs(poly.normal.y)>.72 else (y+.30)*1.7
            uv.data[li].uv=(u*.68+.09, z*.64+.18)
    for name in ('Spine','Aim'):liner.vertex_groups.new(name=name)
    for v in liner.data.vertices:
        w=fade(v.co.z,.84,1.54)
        liner.vertex_groups['Spine'].add([v.index],1-w,'REPLACE')
        liner.vertex_groups['Aim'].add([v.index],w,'REPLACE')
    skin.append(liner)
    soft_panel('Near gusset',[(1442,312,-.30),(1531,274,.24),(1548,354,.31),(1513,403,.11),(1540,540,.17),
                              (1556,778,.28),(1400,813,-.29),(1420,631,-.33),(1424,488,-.32)],
               .1,'Kraft exterior','Spine',.039)
    lip=[(1049,394),(1102,390),(1160,380),(1236,359),(1298,349),(1363,329),(1427,310),(1457,305)]
    body=[(x,y+3,-.466) for x,y in lip]+[(1437,411),(1431,499),
          (1423,598),(1402,697),(1404,764),(1397,814),(1313,793),(1211,779),(1130,753),
          (1063,739),(1004,722),(982,705),(995,668),(1007,603),(1021,526),(1032,468)]
    soft_panel('Crushed front wall',body,-.327,'Kraft exterior','Spine',.044,10,jaw=True)
    # The mouth is a small open bellows. Each lip has a folded underside and moves about its own
    # hinge. The unlit depth is actual brown lining several centimetres behind both cut edges.
    for i,((x0,z0),(x1,z1)) in enumerate(zip(lip,lip[1:])):
        top0,top1=(x0,z0,-.474),(x1,z1,-.474)
        low0,low1=(x0,z0+3,-.467),(x1,z1+3,-.467)
        sheet('Upper lip rolled underside',[top0,top1,(x1,z1-17,-.126),(x0,z0-17,-.126)],
              -.35,'Fold interior','UpperJaw',.003,2)
        sheet('Lower lip rolled underside',[low0,low1,(x1,z1+26,-.05),(x0,z0+26,-.05)],
              -.30,'Fold interior','Mouth',.005,2)
        def lining_point(x,z,offset):
            # The back lining cups towards the side pleats. A shallow valley alone catches the
            # fill light across the back of the mouth as the top fold is lifted.
            span=abs((x-1253)/204)
            depth=.22-.21*span**1.8-.11*(abs(offset)/135)**1.4
            return (x,z+offset,depth)
        for high,low in [(-144,-69),(-69,-29),(-29,-17),(-17,27),(27,81),(81,132)]:
            sheet('Hollow cup of lining',[lining_point(x0,z0,high),lining_point(x1,z1,high),
                  lining_point(x1,z1,low),lining_point(x0,z0,low)],
                  .1,'Fold interior','Aim',.005,3)
    for x,z in (lip[0],lip[-1]):
        inside=1 if x==lip[0][0] else -1
        sheet('Pressed side cheek',[(x,z,-.47),(x+inside*21,z-18,-.085),(x+inside*12,z-92,.01),(x-inside*6,z-69,-.19)],
              -.17,'Fold interior','UpperJaw',.01,3)
        sheet('Lower side cheek',[(x,z+3,-.46),(x+inside*18,z+10,-.058),(x+inside*12,z+90,.01),(x-inside*8,z+54,-.20)],
              -.17,'Fold interior','Mouth',.01,3)
        verts,faces=[],[]
        strips=5
        for k in range(strips):
            t=k/(strips-1)
            for j,depth in enumerate([-.468,-.34,-.20,-.05,.10,.25]):
                u=j/5
                inset=inside*(1+u*10+sin(pi*t)*(10+8*(j%2)))
                outer=x+inset-inside*20*u
                height=z+(1-t)*(2+47*u)-t*(2+51*u)
                verts.append(project(outer,height,depth))
        for k in range(strips-1):
            for j in range(5):
                n=k*6+j
                faces.append((n,n+1,n+7,n+6))
        cheek=mesh_obj('Pleated kraft cheek bellows',verts,faces,'Fold interior','Spine',False)
        P['Spine'].remove(cheek)
        g0=cheek.vertex_groups.new(name='Mouth')
        g1=cheek.vertex_groups.new(name='UpperJaw')
        for v in cheek.data.vertices:
            w=(v.index//6)/(strips-1)
            g0.add([v.index],1-w,'REPLACE')
            g1.add([v.index],w,'REPLACE')
        uv=cheek.data.uv_layers.new(name='UVMap')
        for lp in cheek.data.loops:
            i=lp.vertex_index
            uv.data[lp.index].uv=(i%6*.11,i//6*.08+.37)
        skin.append(cheek)
    sheet('Near temple return',[(1509,44,.30),(1531,84,.27),(1542,171,.26),(1552,263,.27),(1543,312,.29),
          (1497,307,.0),(1458,303,-.31),(1469,151,-.36)],.17,'Kraft exterior','UpperJaw')
    face=[(1065,157),(1283,130),(1458,93),(1478,108),(1471,185),(1467,242),(1457,305),
          (1427,310),(1363,329),(1298,349),(1236,359),(1160,380),(1102,390),(1049,394),
          (1062,348),(1068,305),(1072,258)]
    sheet('Folded face and upper lip',face,-.469,'Face kraft','UpperJaw',.027,10)
    # Ragged corner, imperfect top pleat and individually lifted paper fibres.
    eave=[(984,245,-.665),(1008,193,-.57),(1058,118,-.40),(1068,107,-.33),(1110,101,-.29),
          (1165,94,-.24),(1246,77,-.12),(1303,63,.00),(1352,58,.05),(1424,42,.13),(1483,33,.23),(1511,32,.30),
          (1502,56,.17),(1467,106,-.13),(1450,136,-.35),(1393,146,-.50),(1350,151,-.50),(1304,164,-.58),
          (1262,182,-.59),(1233,181,-.56),(1181,198,-.58),(1124,207,-.59),(1074,229,-.62),(1030,235,-.62)]
    sheet('Creased overhanging fold',eave,-.57,'Kraft exterior','UpperJaw',.095,10)
    sheet('Turn-under at left temple',[(984,246,-.66),(1017,253,-.50),(1075,227,-.61),(1072,263,-.38),(1067,298,-.32)],
          -.44,'Kraft exterior','UpperJaw')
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
