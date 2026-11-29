"""Build a burnt slice of toast: charred crust, scorched crumb, crust eyelids, hinged lips, butter and smoke."""
from studio import *
import bmesh
from math import hypot
from toast_shape import outline, face_uv, THICKNESS, EDGE, CENTRE, EYES, MOUTH, BUTTER

FRONT = -THICKNESS/2
RIM = 168          # points around the outline
PROFILE = 10       # steps around the rounded crust, front rim to back rim
RINGS = 16         # face rings from the rim to the centre
HINGE = (0, FRONT+.60, MOUTH[1]+.012)   # both lips swing about this axis, well behind the slice


def warp(x, z):
    """The slice curled in the toaster: its sides and heel bow back, away from the viewer."""
    return .05*(x/.8)**2 + .018*((z-.95)/.95)**2


def front(x, z):
    return FRONT + warp(x, z)


def textured(name, image, normal, strength, rough):
    surface(name, 'FFFFFF', 0, rough)
    nt = M[name].node_tree
    shader = nt.nodes.get('Principled BSDF')

    def texture(filename, data=False):
        img = bpy.data.images.load(str(a.ART/'materials'/filename), check_existing=True)
        img.pack()
        if data: img.colorspace_settings.name = 'Non-Color'
        node = nt.nodes.new('ShaderNodeTexImage')
        node.image = img
        return node
    nt.links.new(texture(image).outputs['Color'], shader.inputs['Base Color'])
    relief = nt.nodes.new('ShaderNodeNormalMap')
    relief.inputs['Strength'].default_value = strength
    nt.links.new(texture(normal, True).outputs['Color'], relief.inputs['Color'])
    nt.links.new(relief.outputs['Normal'], shader.inputs['Normal'])


def slab():
    """One closed skin: crumb face, rounded crust, crumb back, bound to the spine, head and two shoulders."""
    ring = outline(RIM)
    n = len(ring)
    cx, cz = CENTRE
    normals = []
    for i in range(n):
        (x0, z0), (x1, z1) = ring[i-1], ring[(i+1) % n]
        length = hypot(x1-x0, z1-z0)
        normals.append(((z1-z0)/length, -(x1-x0)/length))
    travel = [0.]
    for i in range(n):
        travel.append(travel[-1]+hypot(ring[(i+1) % n][0]-ring[i][0], ring[(i+1) % n][1]-ring[i][1]))

    def inset(i, depth):
        (x, z), (nx, nz) = ring[i], normals[i]
        return x-nx*depth, z-nz*depth

    rim = [inset(i, EDGE) for i in range(n)]
    rings, kinds = [], []
    for k in range(RINGS-1, 0, -1):             # front face, centre outward
        s = 1-k/RINGS
        rings.append([(cx+(x-cx)*s, None, cz+(z-cz)*s) for x, z in rim]); kinds.append(('front', s))
    for j in range(PROFILE+1):                  # the crust, front rim to back rim
        phi = -pi/2+pi*j/PROFILE
        pts = [inset(i, EDGE*(1-cos(phi))) for i in range(n)]
        rings.append([(x, (THICKNESS/2)*sin(phi), z) for x, z in pts]); kinds.append(('crust', j))
    for k in range(1, RINGS):                   # back face, rim inward
        s = 1-k/RINGS
        rings.append([(cx+(x-cx)*s, None, cz+(z-cz)*s) for x, z in rim]); kinds.append(('back', s))
    rng = random.Random(1907)
    pores = [rng.uniform(-1, 1) for _ in range(n)]
    verts = [(cx, front(cx, cz)-.004, cz)]
    for pts, (kind, s) in zip(rings, kinds):
        for i, (x, y, z) in enumerate(pts):
            if kind == 'front':
                y = FRONT-.006*(1-s*s)+.0025*pores[(i*7+int(s*40)) % n]
            elif kind == 'back':
                y = -FRONT+.004*(1-s*s)
            elif 0 < s < PROFILE:
                # A crust is never smooth: small blisters swell along the rounded edge.
                bump = .006*sin(.5*pi*s/PROFILE*2)*(1+.8*pores[i])
                nx, nz = normals[i]
                x, z = x+nx*bump, z+nz*bump
            verts.append((x, y+warp(x, z), z))
    verts.append((cx, -FRONT+warp(cx, cz), cz))
    last = len(verts)-1
    first = lambda r: 1+r*n
    faces, uvs, crust = [], [], []
    for i in range(n):
        faces.append((0, first(0)+i, first(0)+(i+1) % n)); crust.append(False)
    for r in range(len(rings)-1):
        for i in range(n):
            j = (i+1) % n
            faces.append((first(r)+i, first(r+1)+i, first(r+1)+j, first(r)+j))
            crust.append(kinds[r][0] == 'crust' and kinds[r+1][0] == 'crust')
    for i in range(n):
        faces.append((last, first(len(rings)-1)+(i+1) % n, first(len(rings)-1)+i)); crust.append(False)
    ob = mesh_obj('Burnt slice', verts, faces, 'Scorched crumb', 'Spine')
    P['Spine'].remove(ob)
    ob.data.materials.append(M['Charred crust'])
    uv = ob.data.uv_layers.new(name='UVMap')
    ring_of = lambda v: (v-1)//n if 0 < v < last else None
    for poly, is_crust in zip(ob.data.polygons, crust):
        poly.material_index = 1 if is_crust else 0
        indices = [ob.data.loops[li].vertex_index for li in poly.loop_indices]
        for li, v in zip(poly.loop_indices, indices):
            x, y, z = verts[v]
            if is_crust:
                i = (v-1) % n
                # Close the seam: the far column of the last quad continues past the full perimeter.
                if i == 0 and any((w-1) % n == n-1 for w in indices): i = n
                uv.data[li].uv = (travel[i]*1.4, kinds[ring_of(v)][1]/PROFILE*.42)
            else:
                u, w = face_uv(x, z)
                uv.data[li].uv = (u if y < 0 else 1-u, w)
    groups = {name: ob.vertex_groups.new(name=name) for name in ('Spine', 'Aim', 'LobeL', 'LobeR')}
    for v in ob.data.vertices:
        x, y, z = v.co
        shoulder = fade(abs(x), .36, .72)*fade(z, 1.22, 1.58)
        head = fade(z, .06, .62)*(1-shoulder)
        for name, weight in [('LobeL' if x < 0 else 'LobeR', shoulder), ('Aim', head),
                             ('Spine', (1-shoulder)*(1-head))]:
            if weight > 0: groups[name].add([v.index], weight, 'REPLACE')
    return ob


def eye(label, cx, cz, tilt):
    """A glossy eyeball under a crust lid; the lid swings on the eyeball's own axis (after the paper bag)."""
    centre = Vector((cx, front(cx, cz)+.022, cz))
    r = .145
    socket = bone('EyeSocket'+label, centre, 'Aim')
    bone('LidPose'+label, centre, socket)
    bone('Lid'+label, centre, 'LidPose'+label)
    bone('IrisPose'+label, centre, socket)
    bone('Iris'+label, centre, 'IrisPose'+label)
    brow_centre = centre+Vector((0, -.032, .225))
    bone('Brow'+label, brow_centre, socket)
    sides, bands = 25, 24
    for title, mat, joint, bottom, top, offset in [
            ('Boiled-white eyeball', 'Eye white', socket, -97, 102, 0),
            ('Crust eyelid', 'Toasted lid', 'Lid'+label, 12+tilt, 206, .016)]:
        vs = []
        for j in range(bands+1):
            progress = j/bands
            for i in range(sides+1):
                angle = -pi/2+.004+(pi-.008)*i/sides
                u = sin(angle)
                lat = radians(bottom+(top-bottom)*progress)
                if title.startswith('Crust'):
                    lat += radians(6*u+4*u*u)*max(0, 1-2*progress)
                radius = r+offset
                vs.append(centre+Vector((radius*u, -radius*cos(angle)*cos(lat), radius*cos(angle)*sin(lat))))
        faces = [(j*(sides+1)+i, j*(sides+1)+i+1, (j+1)*(sides+1)+i+1, (j+1)*(sides+1)+i)
                 for j in range(bands) for i in range(sides)]
        ob = mesh_obj(title+' '+label, vs, faces, mat, joint)
        uv = ob.data.uv_layers.new(name='UVMap')
        for loop in ob.data.loops:
            x, y, z = ob.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (.5+(x-cx)*1.1, .56+(z-cz)*1.1-y*.6)
        if title.startswith('Crust'):
            pipe('Charred lid rim '+label, vs[:sides+1], .0065, 'Soot', joint)
    vs = []
    for radius in (0, .33, .67, 1):
        for i in range(32):
            ang = i*TAU/32
            x, z = -.012+.040*radius*cos(ang), -.021+.056*radius*sin(ang)
            vs.append(centre+Vector((x, -sqrt((r+.0025)**2-x*x-z*z), z)))
    faces = [(k*32+i, k*32+(i+1) % 32, (k+1)*32+(i+1) % 32, (k+1)*32+i) for k in range(3) for i in range(32)]
    mesh_obj('Espresso pupil '+label, vs, faces, 'Pupil', 'Iris'+label)
    glint = centre+Vector((-.03, -sqrt(r*r-.03**2-.012**2)-.004, .012))
    ball('Pupil glint '+label, glint, (.009, .003, .007), 'Glint', 'Iris'+label)
    pts = [brow_centre+Vector((u*.12, -.03*(1-u*u), .02*(1-u*u)+.014*u)) for u in [-1, -.7, -.35, 0, .42, .76, 1]]
    hair('Scorch brow '+label, pts, [.004, .012, .018, .021, .018, .010, .003], 'Soot', 'Brow'+label)


def tube(name, path, widths, mat, joint, sides=10):
    verts = []
    for i, (p, w) in enumerate(zip(path, widths)):
        p = Vector(p)
        axis = (Vector(path[min(len(path)-1, i+1)])-Vector(path[max(0, i-1)])).normalized()
        v = axis.cross(Vector((0, 1, 0)))
        if v.length < .001: v = axis.cross(Vector((1, 0, 0)))
        v.normalize()
        u = axis.cross(v)
        verts += [p+w*(cos(j*TAU/sides)*v+sin(j*TAU/sides)*u) for j in range(sides)]
    faces = [(sides*k+j, sides*k+(j+1) % sides, sides*k+sides+(j+1) % sides, sides*k+sides+j)
             for k in range(len(path)-1) for j in range(sides)]
    ob = mesh_obj(name, verts, faces, mat, joint)
    uv = ob.data.uv_layers.new(name='UVMap')
    for loop in ob.data.loops:
        k, j = divmod(loop.vertex_index, sides)
        uv.data[loop.index].uv = (.45+.1*k/len(path), .5+.08*j/sides)
    return ob


def mouth():
    """Two crisp crumb lips over a dark slot. Each lip rides its own hinge; the slot stretches between them."""
    for name in ('UpperJaw', 'Mouth'):
        bone(name+'Pose', HINGE, 'Aim')
        bone(name, HINGE, name+'Pose')
    mx, mz = MOUTH
    line = [(-.215, .010), (-.13, -.004), (-.04, 0), (.06, .009), (.15, .002), (.235, .014)]
    def lip(dz, depth):
        pts = []
        for x, z in line:
            x, z = mx+x, mz+z+dz
            pts.append((x, front(x, z)-depth, z))
        return pts
    tube('Upper crumb lip', lip(.011, .020), [.006, .015, .018, .018, .015, .006], 'Toasted lid', 'UpperJaw')
    tube('Lower crumb lip', lip(-.013, .022), [.006, .017, .021, .021, .017, .006], 'Toasted lid', 'Mouth')
    rows = 5
    verts = []
    for k in range(rows):
        t = k/(rows-1)
        for x, z in line:
            x, z = mx+x*1.02, mz+z+.010-.020*t
            verts.append((x, front(x, z)-.017, z))
    m = len(line)
    faces = [(k*m+j, k*m+j+1, (k+1)*m+j+1, (k+1)*m+j) for k in range(rows-1) for j in range(m-1)]
    slot = mesh_obj('Mouth slot', verts, faces, 'Mouth shadow', 'Spine', False)
    P['Spine'].remove(slot)
    upper, lower = slot.vertex_groups.new(name='UpperJaw'), slot.vertex_groups.new(name='Mouth')
    for v in slot.data.vertices:
        t = (v.index//m)/(rows-1)
        upper.add([v.index], 1-t, 'REPLACE')
        lower.add([v.index], t, 'REPLACE')
    return slot


def butter():
    bx, bz = BUTTER
    block('Butter pat', (bx, front(bx, bz)-.045, bz), (.125, .042, .088), 'Butter', 'Aim', bevel=.03, tilt=-14)
    ball('Butter melt', (bx+.01, front(bx, bz-.05)-.008, bz-.055), (.15, .012, .07), 'Melted butter', 'Aim', tilt=-10)
    path = [(bx+.07, bz-.08), (bx+.085, bz-.16), (bx+.075, bz-.25), (bx+.08, bz-.31)]
    tube('Butter drip', [(x, front(x, z)-.008, z) for x, z in path], [.022, .016, .013, .016], 'Melted butter', 'Aim', 8)


def smoke():
    bone('Smoke', (.02, 0, 1.86), 'Aim')
    for name, base, sway, rise, width in [('Smoke curl', (.10, 1.85), .09, .62, .040),
                                          ('Smoke thread', (-.30, 1.82), -.06, .40, .026)]:
        x0, z0 = base
        path, widths = [], []
        for k in range(14):
            t = k/13
            path.append((x0+sway*sin(t*3.4)+.05*t, .015*sin(t*5), z0+rise*t))
            widths.append(width*(.35+1.1*t)*(1-t)**.6+.003)
        tube(name, path, widths, 'Smoke', 'Smoke', 12)


def crumbs():
    rng = random.Random(44)
    for i, (x, z) in enumerate([(-.50, .05), (-.18, .03), (.36, .04), (.58, .10), (-.62, .30)]):
        r = rng.uniform(.018, .03)
        ball('Charred crumb', (x, front(x, z)-.018, z), (r, r*.8, r*.7), 'Charred crust', 'Spine', tilt=rng.uniform(0, 90))


def toast():
    textured('Scorched crumb', 'toast-face.jpg', 'toast-face-normal.png', .85, .83)
    textured('Charred crust', 'toast-crust.jpg', 'toast-crust-normal.png', 1.1, .9)
    textured('Toasted lid', 'toast-face.jpg', 'toast-face-normal.png', .7, .78)
    surface('Eye white', 'F0E6D3', 0, .36, .35)
    surface('Pupil', '1D1510', 0, .22, .6)
    surface('Glint', 'FFFFFF', 0, .1, 0, 1, .6)
    surface('Soot', '120D0A', 0, .95)
    surface('Mouth shadow', '140C08', 0, .9)
    surface('Butter', 'F4DB8C', 0, .32, .35)
    surface('Melted butter', 'E8C25E', 0, .12, .6)
    surface('Smoke', 'B8B2AA', 0, .9, 0, .22)
    for side in 'LR':
        bone('Lobe'+side, ((-1 if side == 'L' else 1)*.60, 0, 1.36), 'Aim')
    body = slab()
    slot = mouth()
    eye('L', *EYES['L'], 4)
    eye('R', *EYES['R'], 0)
    butter()
    smoke()
    crumbs()
    # The bread-bag clip still pinched on the crust carries the user's two colours.
    block('Bread bag clip', (-.74, warp(-.75, .52), .52), (.075, .011, .062), 'Primary', 'Spine', bevel=.01, tilt=-8)
    block('Best-by stripe', (-.77, warp(-.75, .52)-.013, .522), (.032, .003, .016), 'Secondary', 'Spine', bevel=.002, tilt=-8)
    eye_z = (EYES['L'][1]+EYES['R'][1])/2
    return [body, slot], (.80, 1.90, -.30, eye_z, .30, 0)
