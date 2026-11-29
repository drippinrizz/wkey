"""Fold a single kraft envelope around the two painted, articulated front panels."""
from studio import *
import bmesh


def fold_shell(lower, upper, project, lower_edges, upper_edges):
    positions, weights, faces, stocks, roof_uv = [], [], [], [], []
    def point(p, groups):
        positions.append(Vector(p))
        weights.append(groups)
        return len(positions)-1

    def boundary(panel, outlines):
        # Pick up every subdivided vertex of the artwork, including its crumpled depth and
        # skin weights. Resampling a smooth outline here would split the same seam on a turn.
        bm=bmesh.new()
        bm.from_mesh(panel.data)
        indices={v.index for e in bm.edges if e.is_boundary for v in e.verts}
        bm.free()
        result={}
        for name,outline in outlines.items():
            path=[]
            for a0,a1 in zip(outline,outline[1:]):
                start=Vector(project(*a0[:2],0)).xz
                end=Vector(project(*a1[:2],0)).xz
                delta=end-start
                segment=[]
                for i in indices:
                    v=panel.data.vertices[i]
                    q=v.co.xz-start
                    t=q.dot(delta)/delta.length_squared
                    if -.00001<=t<=1.00001 and (q-t*delta).length<.00001:
                        segment.append((t,i))
                segment.sort()
                if len(segment)<2: raise ValueError('Incomplete paper edge '+name)
                for _,i in segment:
                    if not path or path[-1]!=i: path.append(i)
            result[name]=path
        used={i for path in result.values() for i in path}
        ids={i:point(panel.data.vertices[i].co,
                     {panel.vertex_groups[g.group].name:g.weight for g in panel.data.vertices[i].groups}) for i in used}
        return {name:[ids[i] for i in path] for name,path in result.items()}

    lo,hi=boundary(lower,lower_edges),boundary(upper,upper_edges)
    def polygon(ids, material, roof=False):
        ids=tuple(dict.fromkeys(ids))
        if len(ids)<3: return
        faces.append(tuple(ids))
        stocks.append(material)
        roof_uv.append(roof)

    def arc(path):
        d=[0.]
        for a,b in zip(path,path[1:]): d.append(d[-1]+(positions[b]-positions[a]).length)
        return [v/d[-1] for v in d]

    def strip(a,b,stock,roof=False):
        # Zipper unequal crease rails, retaining all of the boundary vertices on both sheets.
        da,db=arc(a),arc(b)
        i=j=0
        while i<len(a)-1 or j<len(b)-1:
            if j==len(b)-1 or (i<len(a)-1 and da[i+1]<db[j+1]-.00001):
                polygon((a[i],a[i+1],b[j]),stock,roof)
                i+=1
            elif i==len(a)-1 or db[j+1]<da[i+1]-.00001:
                polygon((a[i],b[j+1],b[j]),stock,roof)
                j+=1
            else:
                polygon((a[i],a[i+1],b[j+1],b[j]),stock,roof)
                i+=1
                j+=1

    def sample(path,t):
        fractions=arc(path)
        for i in range(1,len(path)):
            if fractions[i]>=t-.000001:
                s=(t-fractions[i-1])/(fractions[i]-fractions[i-1])
                return positions[path[i-1]].lerp(positions[path[i]],max(0,min(1,s)))
        return positions[path[-1]]

    def support(z, upper_weight):
        h=fade(z,.84,1.54)
        return {'Spine':(1-upper_weight)*(1-h),'Aim':(1-upper_weight)*h,'UpperJaw':upper_weight}

    back_steps=(0,.19,.38,.53,.555,.75,1)
    def cross_section(left,right,back_left,back_right,jaw,upper_panel):
        bl,br=Vector(back_left),Vector(back_right)
        points=[]
        def side(front,back,sign,reverse=False):
            rails=[]
            for t,depth in ((.24,.038),(.52,.125)):
                p=front.lerp(back,t)
                p.x+=sign*depth
                w=support(p.z,jaw)
                follow=(1-t)**2*(1 if upper_panel else fade(front.z,1.13,1.42))
                joint='UpperJaw' if upper_panel else 'Mouth'
                w={name:v*(1-follow) for name,v in w.items()}
                w[joint]=w.get(joint,0)+follow
                rails.append(point(p,w))
            return rails[::-1] if reverse else rails
        points.extend(side(left,bl,1))
        for t in back_steps:
            p=bl.lerp(br,t)
            p.y+=.011*sin(8*p.z+6*t)*sin(pi*t) + (.016 if t==.53 else 0)
            points.append(point(p,support(p.z,jaw)))
        points.extend(side(right,br,-1,True))
        return points

    def band(edges, back0, back1, levels, jaw0, jaw1):
        rails=[]
        for k in range(levels):
            t=k/(levels-1)
            l,r=sample(edges['left'],t),sample(edges['right'],t)
            bl=Vector(back0[0]).lerp(Vector(back1[0]),t)
            br=Vector(back0[1]).lerp(Vector(back1[1]),t)
            row=cross_section(l,r,bl,br,jaw0+(jaw1-jaw0)*t,edges is hi)
            if not rails: rails=[[] for _ in row]
            for rail,i in zip(rails,row): rail.append(i)
        columns=[edges['left'],*rails,edges['right']]
        for i in range(len(columns)-1):
            strip(columns[i],columns[i+1],'Reverse stock')
        return ([c[0] for c in columns],[c[-1] for c in columns])

    hem_back=[project(1010,727,.31),project(1553,773,.34)]
    lower_back=[project(1040,405,.31),project(1530,311,.30)]
    upper_back=[project(1045,375,.31),project(1530,281,.30)]
    crown_back=[project(1041,190,.31),project(1507,54,.31)]
    hem,lower_ring=band(lo,hem_back,lower_back,15,0,0)
    upper_ring,crown=band(hi,upper_back,crown_back,8,.18,1)
    for j in range(len(lower_ring)-1):
        polygon((lower_ring[j],lower_ring[j+1],upper_ring[j+1],upper_ring[j]),'Reverse stock')

    # Both ends of the mouth pocket taper to the shared side seam, even at maximum jaw travel.
    # A constant-depth pocket pokes through the gusset on a three-quarter view.
    ledges=[]
    for front,joint,dz in [(lo['lip'],'Mouth',-.035),(hi['lip'],'UpperJaw',.035)]:
        row=[]
        for i,t in zip(front,arc(front)):
            if i in (front[0],front[-1]):
                row.append(i)
                continue
            tuck=sin(pi*t)**.86
            p=positions[i].copy()
            p.x+=.106*(1-2*t)*tuck
            p.y+=.46*tuck
            p.z+=dz*tuck
            row.append(point(p,{joint:1.}))
        strip(front,row,'Fold interior')
        ledges.append(row)
    strip(ledges[0],ledges[1],'Fold interior')

    # A pressed ridge divides the complete top into a rolled brow and a rear return.
    # Each end of the ridge folds back into the same pleated side as the torso.
    def top_rail(control):
        return [point(project(x,y,d),{'UpperJaw':1.}) for x,y,d in control]
    brim=top_rail([(984,245,-.665),(1030,235,-.62),(1074,229,-.62),(1124,207,-.59),
                   (1181,198,-.58),(1233,181,-.56),(1262,182,-.59),(1304,164,-.58),
                   (1350,151,-.50),(1393,146,-.50),(1450,136,-.35),(1480,108,-.32)])
    ridge=top_rail([(1068,107,-.33),(1110,101,-.29),(1165,94,-.24),(1246,77,-.12),
                    (1303,63,.00),(1352,58,.05),(1424,42,.13),(1483,33,.23),(1511,32,.285)])
    strip(hi['top'],brim,'Face kraft')
    strip(brim,ridge,'Kraft exterior',roof=True)
    rear=crown[3:-3]
    pressed,lap=[],[]
    for t in [0,.12,.25,.43,.61,.79,.91,1]:
        if t in (0,1):
            end=ridge[0 if t==0 else -1]
            pressed.append(end)
            lap.append(end)
            continue
        p,q=sample(ridge,t),sample(rear,t)
        tongue=min(t,1-t)*2
        width=min(.76,.075+1.55*tongue)
        fold=p.lerp(q,width)
        fold.z-=.042*sin(pi*t)
        pressed.append(point(fold,{'UpperJaw':1.}))
        overlap=fold+.055*(q-p)*sin(pi*t)
        overlap.z+=.016*sin(pi*t)
        lap.append(point(overlap,{'UpperJaw':1.}))
    strip(ridge,pressed,'Reverse stock',roof=True)
    strip(pressed,lap,'Reverse stock',roof=True)
    strip(lap,rear,'Reverse stock',roof=True)
    for end,step in [(0,1),(-1,-1)]:
        # Quad fans close the triangular side of the overhanging flap all the way to its tip.
        polygon((brim[end],crown[end],ridge[end]),'Kraft exterior')
        for j in range(3):
            polygon((crown[end+j*step],crown[end+(j+1)*step],ridge[end]),'Reverse stock')

    mesh=mesh_obj('Pleated sides and pressed top',positions,faces,'Reverse stock','Spine',False)
    P['Spine'].remove(mesh)
    stock_ids={'Reverse stock':0}
    for name in ('Face kraft','Kraft exterior','Fold interior'):
        stock_ids[name]=len(mesh.data.materials)
        mesh.data.materials.append(M[name])
    uv=mesh.data.uv_layers.new(name='UVMap')
    for f,stock,roof in zip(mesh.data.polygons,stocks,roof_uv):
        f.material_index=stock_ids[stock]
        for li in f.loop_indices:
            x,y,z=positions[mesh.data.loops[li].vertex_index]
            # Use the broadest face plane, including the depth axis of the roof.
            axis=max(range(3),key=lambda i:abs(f.normal[i]))
            u,v=(x,y*.87+z*.32) if roof else ((y,z),(x,z),(x,y))[axis]
            uv.data[li].uv=(u*.62+v*.09+.41,v*.69-u*.14+.12)
    for i,w in enumerate(weights):
        for joint,value in w.items():
            if value<=0: continue
            group=mesh.vertex_groups.get(joint) or mesh.vertex_groups.new(name=joint)
            group.add([i],value,'REPLACE')
    obj=a.join([lower,upper,mesh],'Folded kraft envelope')
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    # Compare the actual boundary to the full hand entrance. A crack anywhere else,
    # even close to the hem, is an asset build error.
    def edge_key(a,b):
        return tuple(sorted((tuple(round(x,5) for x in a),tuple(round(x,5) for x in b))))
    entrance=lo['hem']+hem[1:-1][::-1]
    expected={edge_key(positions[i],positions[j]) for i,j in zip(entrance,entrance[1:]+entrance[:1])}
    actual=set()
    for edge in bm.edges:
        if edge.is_boundary: actual.add(edge_key(*(v.co for v in edge.verts)))
        elif not edge.is_manifold: raise ValueError('Non-manifold paper fold')
    if expected!=actual: raise ValueError('Bag shell must have exactly one opening along the cuff')
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj
