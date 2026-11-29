"""Build a closed, folded puppet from independently skinned sheets, cut eyes and articulated hands."""
from studio import *
import bmesh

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
        tex=texture('paper-relief.png')
        tex.image.colorspace_settings.name='Non-Color'
        normal=nt.nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value=.57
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
        v.co.y+=crumple*(.7*sin(6*x-8*z)+.25*cos(16*x+5*z)+.21*sin(11*z-12*x))
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    for f in ob.data.polygons:
        if f.normal.y>0:f.flip()
        f.use_smooth=True
    uv=ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        x,_,z=ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=((1254+x/S-880)/792,1-(819-(z-.13)/S)/941)
    return ob

def paperbag():
    mapped('Kraft exterior','paper-stock.jpg',True)
    mapped('Die-cut stock','cut-paper.jpg')
    surface('Unprinted kraft','855D38',0,.89)
    mapped('Reverse stock','paper-stock.jpg',True)
    surface('Ink carbon','302A20',0,.87)
    surface('Fold interior','563B24',0,.96)
    face_joints(project(1162,249,-.524),project(1337,218,-.501),project(1250,388,-.323))
    for label,x,y in [('L',1147,208),('R',1325,168)]:
        bone('Brow'+label,project(x,y,-.55),'Aim')
    for label,x,y in [('L',1042,484),('R',1437,520)]:
        bone('Fold'+label,project(x,y,0),'Spine')
    skin=[]
    def soft_panel(*args,jaw=False,**kwargs):
        ob=sheet(*args,**kwargs)
        P['Spine'].remove(ob)
        for name in ('Aim','Spine','Mouth'):ob.vertex_groups.new(name=name)
        for v in ob.data.vertices:
            x,y,z=v.co
            h=fade(z,.84,1.54)
            w=fade(z,1.27,1.52)*.9 if jaw else 0.
            for name,weight in [('Mouth',w),('Aim',h*(1-w)),('Spine',(1-h)*(1-w))]:
                if weight>0:ob.vertex_groups[name].add([v.index],weight,'REPLACE')
        if args[3]=='Reverse stock':
            uv=ob.data.uv_layers.active
            for loop in ob.data.loops:
                x,y,z=ob.data.vertices[loop.vertex_index].co
                u=(x*.53+.52) if args[0]=='Back sheet' else (y+.4)*1.22
                uv.data[loop.index].uv=((1160+170*u-880)/792,1-(695-92*z)/941)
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
        for i in range(len(layers)-1) for k in range(ring)]
    fs += [tuple(reversed(range(ring))),tuple(range(len(sides)-ring,len(sides)))]
    liner=mesh_obj('Continuous pleated inner envelope',sides,fs,'Reverse stock','Spine',False)
    P['Spine'].remove(liner)
    uv=liner.data.uv_layers.new(name='UVMap')
    for poly in liner.data.polygons:
        for li in poly.loop_indices:
            x,y,z=liner.data.vertices[liner.data.loops[li].vertex_index].co
            u=(x+.8)*.61 if abs(poly.normal.y)>.72 else (y+.30)*1.7
            uv.data[li].uv=((1080+260*u-880)/792,1-(722-112*z)/941)
    for name in ('Spine','Aim'):liner.vertex_groups.new(name=name)
    for v in liner.data.vertices:
        w=fade(v.co.z,.84,1.54)
        liner.vertex_groups['Spine'].add([v.index],1-w,'REPLACE')
        liner.vertex_groups['Aim'].add([v.index],w,'REPLACE')
    skin.append(liner)
    soft_panel('Near gusset',[(1442,312,-.30),(1531,274,.24),(1548,354,.31),(1513,403,.11),(1540,540,.17),
                              (1556,778,.28),(1400,813,-.29),(1420,631,-.33),(1424,488,-.32)],
               .1,'Kraft exterior','Spine',.039)
    body=[(1053,404),(1130,398),(1223,408),(1270,410),(1343,391),(1440,350),(1437,411),(1431,499),
          (1423,598),(1402,697),(1404,764),(1397,814),(1313,793),(1211,779),(1130,753),
          (1063,739),(1004,722),(982,705),(995,668),(1007,603),(1021,526),(1032,468)]
    soft_panel('Crushed front wall',body,-.327,'Kraft exterior','Spine',.044,10,jaw=True)
    # Deep pleat and underside stay visible as the jaw opens or the viewer sees it obliquely.
    sheet('Mouth lining',[(1048,373,-.40),(1429,279,-.36),(1467,317,-.25),(1435,366,-.33),
          (1280,409,-.26),(1205,414,-.29),(1060,402,-.34)],-.25,'Fold interior','Aim')
    sheet('Near temple return',[(1509,44,.30),(1531,84,.27),(1542,171,.26),(1552,263,.27),(1543,312,.29),
          (1497,307,.0),(1458,303,-.31),(1469,151,-.36)],.17,'Kraft exterior','Aim')
    face=[(1065,157),(1283,130),(1458,93),(1478,108),(1471,185),(1467,242),(1457,305),
          (1427,310),(1363,329),(1298,349),(1236,359),(1160,380),(1102,390),(1049,394),
          (1062,348),(1068,305),(1072,258)]
    sheet('Folded face and upper lip',face,-.469,'Kraft exterior','Aim',.017,10)
    # Ragged corner, imperfect top pleat and individually lifted paper fibres.
    eave=[(984,245,-.665),(1008,193,-.57),(1058,118,-.40),(1068,107,-.33),(1110,101,-.29),
          (1165,94,-.24),(1246,77,-.12),(1303,63,.00),(1352,58,.05),(1424,42,.13),(1483,33,.23),(1511,32,.30),
          (1502,56,.17),(1467,106,-.13),(1450,136,-.35),(1393,146,-.50),(1350,151,-.50),(1304,164,-.58),
          (1262,182,-.59),(1233,181,-.56),(1181,198,-.58),(1124,207,-.59),(1074,229,-.62),(1030,235,-.62)]
    sheet('Creased overhanging fold',eave,-.57,'Kraft exterior','Aim',.030,8)
    sheet('Turn-under at left temple',[(984,246,-.66),(1017,253,-.50),(1075,227,-.61),(1072,263,-.38),(1067,298,-.32)],
          -.44,'Kraft exterior','Aim')
    for label,contour,lid,pupil in [
        ('L',[(1103,236),(1110,220),(1142,206),(1191,200),(1220,209),(1230,230),(1222,252),(1208,270),(1173,291),(1141,296),(1117,287),(1107,266)],
         [(1096,241),(1104,219),(1127,207),(1166,197),(1203,193),(1226,204),(1235,223),(1192,228),(1148,235)],(1129,248)),
        ('R',[(1271,194),(1283,173),(1317,158),(1350,158),(1383,173),(1397,200),(1394,221),(1377,238),(1348,254),(1322,258),(1293,250),(1278,229)],
         [(1266,205),(1279,179),(1304,164),(1336,156),(1353,156),(1381,168),(1397,194),(1401,217),(1364,207),(1305,199)],(1295,219))]:
        sheet('Hand-cut paper eye',contour,-.522,'Die-cut stock','Lid'+label,.004,4)
        # Carbon bleeds slightly into the paper. The moving disc sits under a separate folded lid.
        x,y=pupil
        outline=[(x+15*cos(i*TAU/36)*(1+.017*sin(i*1.7)),y+19*sin(i*TAU/36)) for i in range(36)]
        sheet('Printed carbon pupil',outline,-.541,'Ink carbon','Iris'+label,0,0)
        sheet('Half-lidded folded brow',lid,-.551,'Die-cut stock','Brow'+label,.005,4)
    for label,arm,hand in [
        ('L',[(1048,472,-.07),(1041,525,-.04),(1013,541,-.09),(990,527,-.11),(973,455,-.21),
              (983,427,-.24),(1007,401,-.22),(1025,420,-.16)],[(1030,421),(1014,432),(986,453),(970,461),
              (945,458),(915,448),(901,437),(908,429),(899,424),(901,416),(934,410),(945,406),(935,390),
              (938,380),(946,370),(958,370),(982,380),(1008,391)]),
        ('R',[(1431,530,-.055),(1452,514,-.12),(1498,482,-.23),(1514,477,-.24),(1526,511,-.22),
              (1480,558,-.16),(1448,573,-.10),(1411,570,-.04)],[(1491,488),(1515,467),(1542,445),
              (1566,431),(1580,435),(1585,443),(1573,462),(1560,479),(1593,492),(1622,508),(1628,521),
              (1622,530),(1585,518),(1616,539),(1612,549),(1602,554),(1577,538),(1597,555),
              (1586,566),(1574,565),(1558,551),(1540,547),(1518,538)])]:
        sheet('Folded forearm',arm,-.15,'Kraft exterior','Fold'+label,.021,5)
        sheet('Scissor-cut hand',hand,-.25,'Kraft exterior','Fold'+label,.007,4)
    rng=random.Random(608)
    for i in range(68):
        t=rng.random()
        x=1052+402*t
        y=394-90*t+4*sin(t*17)
        p=Vector(project(x,y,-.478))
        hair('Frayed pulp',[p,p+Vector((.003,-.004,-.007)),p+Vector((rng.uniform(-.009,.010),-.006,-rng.uniform(.008,.027)))],
             [.0016,.0011,.0001],'Unprinted kraft','Aim')
    # Two unobtrusive printer's register marks on the gusset stay independent of the face stock.
    for i,material in enumerate(['Primary','Secondary']):
        x,y,z=project(1098+i*15,681,-.398)
        ball('Printer register dot',(x,y,z),(.015,.004,.015),material,'Spine')
    return skin,(.70,2.47,-.58,1.92,.28,-.02)
