"""Author the After Hours miniature and export a batched, self-contained web copy with Blender 4.3."""
from pathlib import Path
from math import pi, sin, cos, radians
import random

import bpy
from mathutils import Vector
import numpy as np

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "apps/web/public/buddies"
rng = random.Random(21)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1440, 810
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Twilight")
scene.world.color = (.055, .043, .072)


def group(name):
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[name]


def material(name, hexcode, rough=.58, metal=0, glow=0):
    rgb = [int(hexcode[i:i+2], 16)/255 for i in (0, 2, 4)]
    color = tuple(((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in rgb) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in (("Base Color", color), ("Roughness", rough), ("Metallic", metal),
                       ("Emission Color", color), ("Emission Strength", glow)):
        bsdf.inputs[key].default_value = value
    return mat


wood = material("Oiled walnut", "986348")
# A packed grain texture makes the desktop usable both in Blender and in glTF.
u, v = np.meshgrid(np.arange(512)/512, np.arange(256)/256)
wave = np.sin(2*pi*(v*34 + .32*np.sin(2*pi*u) + .13*np.sin(6*pi*u+v*6)))
grain = 1 + .052*wave + .032*np.sin(2*pi*(v*87 + .8*np.sin(2*pi*u))) + np.random.default_rng(4).normal(0,.018,wave.shape)
pixels = np.ones((256,512,4),dtype=np.float32)
pixels[:,:,:3] = np.clip(grain[:,:,None]*[.53,.31,.187],0,1)
texture = bpy.data.images.new("Walnut veneer",512,256,alpha=False)
texture.pixels.foreach_set(pixels.ravel())
texture.pack()
node = wood.node_tree.nodes.new('ShaderNodeTexImage')
node.image = texture
wood.node_tree.links.new(node.outputs['Color'],wood.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
ink = material("Enamel / petrol", "273d40", .34)
iron = material("Iron / midnight", "26262f", .45,.22)
brass = material("Brushed brass", "c79053", .38,.53)
cream = material("Ivory", "e8cda0")
plum = material("Wine felt", "833c50")
teal = material("Sage", "65958a")
leaf = material("Leaf / fern", "638451",.45)
leaf2 = material("Leaf / new growth", "9ba663",.48)
clay = material("Terracotta", "b56448")
glow = material("Lamp / opal glass", "ffcf87",.32,0,2.4)
lime = material("Tuning dial", "d1db8b",.36,0,.7)


def finish(name, mat):
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def box(name,p,size,mat,r=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    obj = finish(name,mat)
    # Change geometry dimensions before adding the bevel so its radius is in metres.
    for vert in obj.data.vertices:
        for i in range(3):
            vert.co[i] *= size[i]
    if r:
        mod = obj.modifiers.new("Soft edges","BEVEL")
        mod.width = min(r,min(size)*.42)
        mod.segments = 2
        obj.modifiers.new("Face normals","WEIGHTED_NORMAL")
    return obj


def disc(name,p,bottom,top,height,mat,axis=(0,0,1), sides=32):
    bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=bottom,radius2=top,depth=height,location=p)
    obj = finish(name,mat)
    obj.rotation_euler = Vector(axis).to_track_quat('Z','Y').to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return obj


def rod(name,a,b,r,mat):
    a,b = Vector(a),Vector(b)
    return disc(name,(a+b)*.5,r,r,(b-a).length,mat,b-a,12)


def wire(name,points,r,mat):
    curve = bpy.data.curves.new(name,"CURVE")
    curve.dimensions = '3D'
    curve.resolution_u = 8
    curve.bevel_depth = r
    curve.bevel_resolution = 2
    s = curve.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for vert,p in zip(s.bezier_points,points):
        vert.co = p
        vert.handle_left_type = vert.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name,curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(mat)
    return obj


def mesh(name,points,faces,mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points,[],faces)
    data.materials.append(mat)
    obj = bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    return obj


group("Loft shell")
box("Floating plinth",(0,0,-.18),(6.6,4.6,.34),iron,.09)
for i in range(12):
    box("Walnut floorboard",(0,-2.07+i*.378,.005),(6.42,.371,.095),wood,.011)
box("Painted brick wall",(0,2.21,2.07),(6.6,.18,4.3),material("Plum mortar","513e46"))
bricks=[material("Brick / "+str(i),c) for i,c in enumerate(("946655","896055","986d60","80594e"))]
for row in range(15):
    for col in range(-1,10):
        x=-3.26+col*.72+(row%2)*.36
        left,right=max(-3.24,x),min(3.24,x+.694)
        if right>left+.03:
            box("Brick",((left+right)/2,2.09,.18+row*.278),(right-left,.10,.256),rng.choice(bricks),.014)
box("Pine panelled side wall",(-3.22,0,1.99),(.17,4.51,4.1),ink,.04)
for i in range(13):
    box("Wall batten",(-3.114,-2.11+i*.347,2.01),(.035,.022,3.94),teal,.007)
box("Crown moulding / side",(-3.19,0,4.07),(.26,4.54,.13),wood)
box("Crown moulding / back",(0,2.16,4.2),(6.62,.26,.14),wood)
box("Side skirting",(-3.09,0,.165),(.14,4.4,.23),wood)
box("Back skirting",(0,1.99,.16),(6.35,.12,.22),wood)

group("Window and distant city")
# A framed relief city gives the window real layers of depth without extending outside the set.
sky = material("Dusky violet sky","68659e",.88,0,.42)
box("Window recess",(-.27,1.99,2.73),(4.05,.18,2.32),iron,.035)
box("Sky",(-.27,1.889,2.73),(3.91,.016,2.18),sky,.008)
city=[material("City silhouette / "+str(i),c,.9,0,.08) for i,c in enumerate(("514f78","3d4262","30384e"))]
lit = material("Windows / honey", "f3b577",.7,0,1.1)
cool = material("Windows / dusk", "b3aed0",.65,0,.5)
for layer in range(2):
    x=-2.20
    while x<1.66:
        w=min(rng.uniform(.14,.32),1.68-x)
        if w<.028: break
        h=rng.uniform(.44,1.42) * (1.18 if layer==0 else .72)
        y=1.86-layer*.044
        box("City rooftop",(x+w/2,y,1.65+h/2),(w,.035,h),city[layer+1],.004)
        for row in range(int((h-.10)/.11)):
            for col in range(int((w-.03)/.065)):
                if rng.random()<.26:
                    box("Lit apartment",(x+.043+col*.065,y-.024,1.72+row*.11),(.027,.006,.046),rng.choice([lit,cool]),0)
        x+=w+.013
for x in (-2.29,-1.27,-.27,.73,1.75):
    box("Iron mullion",(x,1.77,2.73),(.065,.115,2.30),iron,.008)
for z in (1.58,2.67,3.88):
    box("Window crossbar",(-.27,1.76,z),(4.09,.14,.074),iron,.009)
box("Deep walnut sill",(-.27,1.69,1.56),(4.34,.48,.12),wood)

group("Desk and rug")
box("Woven rug",(.02,-.32,.069),(4.95,2.76,.035),plum,.014)
for y in (-1.55,.91):
    for offset in (0,.08):
        box("Rug border",(.02,y+offset,.09),(4.77,.035,.012),cream,.003)
for x in (-2.02,2.02):
    for y in (-1.15,.68):
        box("Tapered desk leg",(x,y,.70),(.145,.145,1.26),wood)
        box("Leg ferrule",(x,y,.15),(.151,.151,.15),brass)
    box("End stretcher",(x,-.23,.43),(.088,1.91,.09),wood)
box("Desk apron",(0,-1.15,1.22),(4.18,.14,.24),wood)
box("Desktop",(0,-.22,1.40),(4.71,2.28,.16),wood,.065)
box("Desk drawer face",(-1.16,-1.235,1.21),(1.38,.08,.225),ink)
rod("Brass drawer pull",(-1.37,-1.305,1.21),(-.95,-1.305,1.21),.022,brass)

group("Anglepoise")
disc("Weighted lamp base",(1.67,.45,1.525),.28,.245,.09,ink)
disc("Brass base ring",(1.67,.45,1.571),.214,.214,.018,brass)
joint=(1.94,.54,2.24)
end=(1.46,.36,2.67)
for dx in (-.045,.045):
    rod("Lower arm",(1.67+dx,.45,1.60),(joint[0]+dx,joint[1],joint[2]),.021,brass)
    rod("Upper arm",(joint[0]+dx,joint[1],joint[2]),(end[0]+dx,end[1],end[2]),.021,ink)
disc("Hinge",joint,.083,.083,.14,brass,(1,0,0))
axis=Vector((.38,.29,.89)).normalized()
cap=Vector(end)
disc("Enamel shade",cap-axis*.17,.275,.087,.34,ink,axis)
disc("Shade brass lip",cap-axis*.34,.28,.28,.028,brass,axis)
disc("Lit diffuser",cap-axis*.36,.247,.247,.012,glow,axis)
wire("Lamp cable",[(1.67,.52,1.5),(1.92,.75,1.49),(2.00,.91,1.36),(2.05,1.02,.46)],.014,iron)

group("Radio and records")
box("Radio case",(-1.49,.36,1.80),(1.03,.49,.63),wood,.08)
box("Radio face",(-1.49,.099,1.80),(.94,.045,.52),ink,.035)
for i in range(10):
    box("Speaker grille",(-1.74+i*.039,.069,1.81),(.016,.018,.35),brass,.006)
box("Frequency display",(-1.28,.065,1.91),(.35,.015,.10),lime,.01)
for i in range(8):
    box("Tuner tick",(-1.42+i*.04,.053,1.92),(.007,.006,.047),iron,0)
for x in (-1.4,-1.16):
    disc("Tuning knob",(x,.055,1.70),.069,.069,.05,brass,(0,-1,0))
rod("Aerial",(-1.86,.52,2.10),(-1.62,.58,2.91),.012,brass)
box("Record crate",(-2.48,1.00,.35),(.78,.82,.55),wood)
for i in range(6):
    album=box("LP sleeve",(-2.48,.78+.081*i,.78),(.67,.057,.68),[plum,cream,teal,ink][i%4])
    album.rotation_euler.x=radians(-8)
disc("Sleeve label",(-2.48,.73,.82),.17,.17,.012,cream,(0,-1,0))

group("Books and ceramics")
for i,(x,y,z,w,d,h,c) in enumerate([(1.10,-.74,1.52,.60,.39,.08,plum),(1.09,-.73,1.61,.53,.35,.09,teal)]):
    box("Clothbound folio",(x,y,z),(w,d,h),c,.015)
    box("Paper edges",(x+.013,y-.008,z),(w-.03,d-.02,h*.59),cream,.007)
disc("Coffee cup",(-1.58,-.73,1.62),.112,.14,.28,teal)
disc("Glazed rim",(-1.58,-.73,1.76),.142,.142,.015,cream)
disc("Coffee",(-1.58,-.73,1.77),.121,.121,.008,iron)
wire("Mug handle",[(-1.46,-.73,1.72),(-1.31,-.73,1.69),(-1.33,-.73,1.57),(-1.47,-.73,1.56)],.024,teal)
box("Loose W keycap",(-1.05,-.94,1.545),(.28,.26,.13),cream,.035)
keymark=[(-1.14,-.88),(-1.095,-1.00),(-1.052,-.93),(-1.012,-1.00),(-.972,-.88)]
for a,b in zip(keymark,keymark[1:]):
    rod("Keycap legend",(*a,1.613),(*b,1.613),.009,ink)

group("Plant and shelves")
box("Display shelf",(-2.90,.05,2.62),(.61,2.65,.12),wood)
for y in (-.90,.94):
    rod("Shelf bracket",(-3.07,y,2.17),(-2.67,y,2.59),.033,brass)
for i in range(8):
    h=rng.uniform(.36,.64)
    box("Shelf book",(-2.89,-1.04+i*.105,2.68+h/2),(.38,.093,h),[teal,cream,plum,iron,clay][i%5])
    box("Spine band",(-2.694,-1.04+i*.105,2.76),(.012,.077,.025),brass,.002)
def planter(x,y,z,scale):
    def at(a,b,c): return Vector((x+a*scale,y+b*scale,z+c*scale))
    disc("Stoneware planter",at(0,0,.175),.20*scale,.27*scale,.35*scale,clay)
    disc("Planter lip",at(0,0,.34),.284*scale,.284*scale,.067*scale,clay)
    disc("Potting soil",at(0,0,.374),.25*scale,.25*scale,.012*scale,iron)
    for i in range(18):
        a=2*pi*i/18+rng.uniform(-.2,.2)
        radius=rng.uniform(.25,.46)
        height=rng.uniform(.55,1.08)
        tip=at(radius*cos(a),radius*sin(a),height)
        stem=at(.035*cos(a),.035*sin(a),.37)
        middle=stem.lerp(tip,.53)+Vector((0,0,.07*scale))
        rod("Leaf stem",stem,middle,.008*scale,leaf)
        side=Vector((-sin(a),cos(a),0))*.098*scale
        fold=middle.lerp(tip,.45)+Vector((0,0,.076*scale))
        mesh("Folded leaf",[middle,fold+side,fold+Vector((0,0,.045*scale)),fold-side,tip],[(0,2,1),(0,3,2),(2,4,1),(3,4,2)],leaf if i%3 else leaf2)
planter(-2.87,.91,2.68,.82)
planter(2.55,1.43,.07,1.35)

group("Headphone peg")
rod("Headphone hook",(-3.10,-1.39,2.43),(-2.86,-1.39,2.43),.038,brass)
wire("Leather headband",[(-2.87,-1.66,2.11),(-2.87,-1.58,2.38),(-2.87,-1.39,2.48),
                        (-2.87,-1.19,2.38),(-2.87,-1.12,2.11)],.039,iron)
for y in (-1.65,-1.13):
    disc("Headphone shell",(-2.86,y,2.07),.14,.14,.09,brass,(0,1,0))
    disc("Ear cushion",(-2.86,y+(.052 if y<-1.39 else -.052),2.07),.132,.132,.05,iron,(0,1,0))
wire("Headphone lead",[(-2.86,-1.65,1.99),(-2.91,-1.69,1.44),(-3.04,-1.60,.88),
                       (-3.07,-1.82,.64),(-3.08,-1.93,.81)],.012,iron)

group("WKey pennant")
mesh("Felt pennant",[(1.97,1.98,3.62),(3.00,1.98,3.38),(1.97,1.98,3.07)],[(0,2,1)],plum)
rod("Pennant binding",(1.97,1.96,3.07),(1.97,1.96,3.62),.016,cream)
for a,b in zip([(2.08,3.47),(2.16,3.23),(2.25,3.41),(2.33,3.26)],[(2.16,3.23),(2.25,3.41),(2.33,3.26),(2.42,3.45)]):
    rod("Embroidered W",(a[0],1.947,a[1]),(b[0],1.947,b[1]),.016,lime)

group("Camera and practical lighting")
def aim(obj, target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,p,power,color,size,target):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=size
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location=p
    aim(obj,target)
light("Warm key",(3,-4,6.8),500,(1,.76,.53),4,(0,0,1.4))
light("Window spill",(-2.2,1.5,4.2),240,(.53,.62,1),2.3,(0,-.5,1.6))
light("Task lamp",cap-axis*.39,19,(1,.62,.29),.34,(.6,-.2,1.46))
bpy.ops.object.camera_add(location=(12*sin(radians(24)),.06-12*cos(radians(24)),8.03))
camera=bpy.context.object
camera.name="After Hours | three-quarter"
camera.data.type='ORTHO'
camera.data.ortho_scale=11.2
aim(camera,(0,.06,2.23))
scene.camera=camera
scene.render.film_transparent=False
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=88
scene.render.filepath='//../../apps/web/public/buddies/clubroom.webp'
scene['buddy_anchor']='Desk surface at (0, -0.38, 1.48), Blender coordinates'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.shading.show_cavity=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'after-hours.blend'),compress=True)
bpy.ops.render.render(write_still=True)

# Keep individual props in the source. Join the static broadcast copy by material to limit draw calls.
bpy.ops.object.select_all(action='DESELECT')
parts=[o for o in scene.objects if o.type in ('MESH','CURVE')]
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.object.name='After Hours'
bpy.ops.export_scene.gltf(filepath=str(PUBLIC/'after-hours.glb'),export_format='GLB',use_selection=True,
                          export_cameras=False,export_lights=False,export_animations=False,export_extras=False)
