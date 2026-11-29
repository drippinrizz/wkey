"""A skinned liquid cage. Guides are independent world-space displacements in Blender units."""
from dataclasses import dataclass
import numpy as np
from studio import bone, bpy


# Contact, shoulder, waist and crown remain independently editable in the armature.
# Each entry gives a guide's rest centre and the radius of its influence in XYZ. The dome is centred.
GUIDES = {
    'Skirt': ((0, 0, .18), (.70, .58, .20)),
    'ToeL': ((-.72, 0, .22), (.32, .52, .24)),
    'ToeR': (( .72, 0, .22), (.32, .52, .24)),
    'LipFront': ((0, -.58, .22), (.50, .28, .22)),
    'LipRear': ((0, .56, .24), (.50, .28, .24)),
    'MidLeft': ((-.58, 0, .74), (.36, .60, .38)),
    'MidRight': ((.58, 0, .74), (.36, .60, .38)),
    'Waist': ((0, 0, .86), (.30, .60, .42)),
    'Aim': ((0, -.42, .90), (.34, .34, .42)),
    'Crest': ((0, 0, 1.32), (.46, .55, .32)),
}


def gel_bones():
    for name,(center,_) in GUIDES.items():
        if name!='Aim':
            bone(name,center,'Aim' if name=='Crest' else 'Spine')


def weight_gel(obj):
    """The fourth weight fades against the fifth, keeping four continuous GPU influences."""
    vertices=np.array([v.co[:] for v in obj.data.vertices])
    scores=[]
    for name,(center,radius) in GUIDES.items():
        d=(vertices-center)/radius
        w=np.exp(-np.sum(d*d,axis=1)*1.3)
        if name in ('MidLeft','MidRight','Waist','Aim','Crest'):
            contact=np.clip((vertices[:,2]-.16)/.20,0,1)
            w*=contact*contact*(3-2*contact)
        scores.append(w)
    scores=np.array(scores).T
    cut=np.partition(scores,-5,axis=1)[:,-5]
    weights=np.maximum(0,scores-cut[:,None])
    weights/=weights.sum(axis=1)[:,None]
    for j,name in enumerate(GUIDES):
        group=obj.vertex_groups.new(name=name)
        for i in np.flatnonzero(weights[:,j]>0):
            group.add([int(i)],float(weights[i,j]),'REPLACE')


@dataclass(frozen=True)
class Pose:
    # Crown, right shoulder and waist positions control separate masses and the narrow bridge.
    crown: tuple=(0,0)
    shoulder: tuple=(0,0)
    neck: tuple=(0,0)
    # Toe displacement is horizontal. Individual toe lifts peel the contact line off the floor.
    toes: tuple=(0,0)
    lift: tuple=(0,0)
    drift: float=0
    front: float=0
    yaw: float=0
    height: float=1
    # The whole body leaves the floor by this much (a bounce), in Blender units.
    hop: float=0


# Kind by construction (Cam 2026-11-29: "keyframes less jarring and the geometry more kind"):
# no pose below 0.87 height, no forward/back `front` rocking, small crown travel, and at least
# ten frames between the large poses. The dance bounces on every 12th frame (120 BPM at 24 fps)
# and shuffles left and right in between.
rest=Pose()
creep=Pose(crown=(.08,.03),shoulder=(.04,0),neck=(.05,.01),toes=(-.02,.04),yaw=.04)
ebb=Pose(crown=(-.08,.02),shoulder=(-.04,.02),neck=(-.05,.01),toes=(-.04,.02),yaw=-.04)
gather=Pose(crown=(0,-.08),neck=(0,-.05),toes=(-.05,.05),height=.92)
surge=Pose(crown=(.02,.12),shoulder=(.03,.06),neck=(.01,.08),height=1.05,hop=.10)
land=Pose(crown=(0,-.05),neck=(0,-.04),toes=(-.05,.05),height=.91)
merge=Pose(crown=(0,.06),shoulder=(0,.04),neck=(0,.04),height=1.03)
giggle_dn=Pose(crown=(.03,-.07),neck=(.02,-.05),toes=(-.03,.03),height=.91)
giggle_up=Pose(crown=(-.03,.07),neck=(-.02,.05),height=1.03,hop=.03)
sway_l=Pose(crown=(-.14,.03),shoulder=(-.06,.02),neck=(-.08,.02),toes=(-.04,-.02),yaw=-.05)
sway_r=Pose(crown=(.14,.03),shoulder=(.08,.04),neck=(.08,.02),toes=(.02,.04),yaw=.05)
swell=Pose(crown=(0,.10),shoulder=(0,.06),neck=(0,.06),height=1.05)
spout=Pose(crown=(0,.13),shoulder=(.02,.07),neck=(0,.09),height=1.06,hop=.06)
stare=Pose(crown=(0,.09),shoulder=(0,.05),neck=(0,.06),height=1.04)
curl=Pose(crown=(.16,.02),shoulder=(.06,-.03),neck=(.08,-.02),yaw=.08)
curl2=Pose(crown=(.19,.05),shoulder=(.08,-.02),neck=(.10,0),yaw=.10)
droop=Pose(crown=(-.04,-.10),shoulder=(-.02,-.06),neck=(-.03,-.07),toes=(-.04,.04),height=.89)
droop2=Pose(crown=(-.06,-.12),shoulder=(-.03,-.07),neck=(-.04,-.08),toes=(-.05,.05),height=.87)
withdraw=Pose(crown=(-.12,-.06),shoulder=(-.06,-.04),neck=(-.08,-.04),toes=(-.04,-.04),height=.92,yaw=-.06)
point=Pose(crown=(.12,-.02),shoulder=(.14,.06),neck=(.06,-.02),toes=(.03,.05),height=.95,yaw=.07)
smoulder=Pose(crown=(-.04,-.07),neck=(-.03,-.05),height=.90,yaw=.05)
right_wave=Pose(crown=(.08,.04),shoulder=(.10,.24),neck=(.04,0),lift=(0,.05))
right_wave2=Pose(crown=(.10,.02),shoulder=(.16,.12),neck=(.05,0),lift=(0,.02))
up=Pose(crown=(0,.06),shoulder=(0,.03),neck=(0,.04),height=1.03,hop=.07)
dip_l=Pose(crown=(-.08,-.04),shoulder=(-.03,-.02),neck=(-.05,-.03),toes=(-.06,.02),height=.92)
dip_r=Pose(crown=(.08,-.04),shoulder=(.05,-.01),neck=(.05,-.03),toes=(-.02,.06),height=.92)
sleep_in=Pose(crown=(0,-.06),neck=(0,-.05),toes=(-.03,.03),height=.90)
sleep_out=Pose(crown=(.02,-.09),neck=(.01,-.07),toes=(-.04,.04),height=.88)

CLIPS = {
    'idle':[(1,rest),(28,creep),(54,rest),(80,ebb),(108,rest)],
    'happy':[(1,rest),(10,gather),(21,surge),(32,land),(44,merge),(56,rest)],
    'hype':[(1,rest),(9,gather),(20,surge),(31,land),(42,surge),(53,land),(64,rest)],
    'laugh':[(1,rest),(9,giggle_dn),(19,giggle_up),(29,giggle_dn),(39,giggle_up),(51,rest)],
    'love':[(1,rest),(12,sway_l),(26,swell),(40,sway_r),(54,swell),(68,rest)],
    'surprised':[(1,rest),(10,spout),(22,stare),(36,rest)],
    'think':[(1,rest),(14,curl),(32,curl2),(50,curl),(66,rest)],
    'sad':[(1,rest),(16,droop),(36,droop2),(56,droop),(76,rest)],
    'grumpy':[(1,rest),(10,withdraw),(22,point),(34,smoulder),(46,point),(60,rest)],
    'wave':[(1,rest),(10,right_wave),(20,right_wave2),(30,right_wave),(40,right_wave2),(52,rest)],
    'dance':[(1,up),(7,dip_l),(13,up),(19,dip_r),(25,up),(31,dip_l),(37,up),(43,dip_r),(49,up)],
    'sleep':[(1,sleep_in),(36,sleep_out),(72,sleep_in)],
}

# Contact creeps along the floor before the heavier upper mass follows. These X marks
# are separate from the internal shape poses so each performance has its own path.
TRAVEL = {
    'idle':(0,.08,0,-.08,0),
    'happy':(0,-.03,.05,.06,.02,0),
    'hype':(0,-.04,.07,.09,.02,-.05,0),
    'laugh':(0,.02,-.02,.02,-.02,0),
    'love':(0,-.06,0,.06,0,0),
    'surprised':(0,-.04,-.03,0),
    'think':(0,.05,.07,.05,0),
    'sad':(0,-.03,-.04,-.03,0),
    'grumpy':(0,-.05,.05,-.03,.05,0),
    'wave':(0,.03,.04,.03,.04,0),
    'dance':(0,-.08,0,.08,0,-.08,0,.08,0),
    'sleep':(0,.02,0),
}


def offsets(p):
    cx,cz=p.crown
    rx,rz=p.shoulder
    nx,nz=p.neck
    l,r=p.toes
    return {
        'Crest':(cx,-.3*p.front,cz),
        'MidLeft':(.65*cx+.2*l,-.18*p.yaw,.49*cz),
        'MidRight':(rx,.36*p.yaw,rz),
        'Waist':(nx,.12*p.front,nz),
        'Aim':(.58*cx+.24*nx,-.32*p.front,.53*cz+.16*nz),
        'Skirt':(.20*(l+r),-.14*p.front,0),
        'ToeL':(l,p.yaw,p.lift[0]),'ToeR':(r,-p.yaw,p.lift[1]),
        'LipFront':(.35*(nx+l+r),-p.front,0),
        'LipRear':(.25*(cx+rx),.58*p.front,0),
    }


def volume(vertices,triangles):
    a,b,c=vertices[triangles].transpose(1,0,2)
    return abs(np.einsum('ij,ij->',a,np.cross(b,c)))/6


def animate_gel(rig,skin):
    data=skin.data
    data.calc_loop_triangles()
    triangles=np.array([tuple(t.vertices) for t in data.loop_triangles])
    verts=np.array([v.co[:] for v in data.vertices])
    guide_names=list(GUIDES)
    weights=np.zeros((len(verts),len(guide_names)))
    for v in data.vertices:
        for g in v.groups:
            weights[v.index,guide_names.index(skin.vertex_groups[g.group].name)]=g.weight
    reference_volume=volume(verts,triangles)
    rig.animation_data_create()
    bones=rig.pose.bones
    # Match each live face pivot to the nearest skin patch across the authored flow.
    face_patch={}
    for name in ('LidL','LidR','Mouth'):
        origin=np.array(rig.data.bones[name].head_local)
        face_patch[name]=weights[np.sum((verts-origin)**2,axis=1).argmin()]
    def move(name,xyz,frame):
        # Every guide's Blender bone Y points up, so world (X,Y,Z) is local (X,Z,-Y).
        x,y,z=xyz
        ctrl=bones[name]
        ctrl.location=(x,z,-y)
        ctrl.keyframe_insert('location',frame=frame,group=name)
    for mood,beats in CLIPS.items():
        action=bpy.data.actions.new(mood)
        action.use_fake_user=True
        rig.animation_data.action=action
        assert len(TRAVEL[mood])==len(beats)
        for (frame,pose),travel in zip(beats,TRAVEL[mood]):
            delta=offsets(pose)
            shifts=np.array([delta[name] for name in guide_names])
            # Use the signed tetrahedra of the actual closed skin, including its underside.
            # Pooling sideways draws material from depth; lifted crests borrow it from the skirt.
            shape=verts+weights@shifts
            spread=reference_volume/(volume(shape,triangles)*pose.height)
            width=min(spread**.40,1.50/max(abs(shape[:,0].min()),shape[:,0].max()))
            depth=spread/width
            bones['Spine'].scale=(width,pose.height,depth)
            bones['Spine'].keyframe_insert('scale',frame=frame,group='Spine')
            drift=np.clip(travel+pose.drift,-1.53-width*shape[:,0].min(),1.53-width*shape[:,0].max())
            move('Spine',(drift,0,pose.hop),frame)
            move('Head',delta['Aim'],frame)
            for name,influence in face_patch.items():
                move(name,influence@shifts-delta['Aim'],frame)
            for name in guide_names:
                if name=='Aim': continue
                local=np.array(delta[name])-delta['Aim'] if name=='Crest' else delta[name]
                move(name,local,frame)
        for curve in action.fcurves:
            for k in curve.keyframe_points:k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
        # Compensation is sampled data, separate from the animator's editable pose keys.
        # Solving at each delivery frame also preserves volume between the cubic guides.
        def curve(name,field,axis):
            return action.fcurves.find('pose.bones["'+name+'"].'+field,index=axis)
        channels={name:[curve('Head' if name=='Aim' else name,'location',i) for i in range(3)] for name in guide_names}
        width_curve=curve('Spine','scale',0)
        height_curve=curve('Spine','scale',1)
        depth_curve=curve('Spine','scale',2)
        action.fcurves.remove(depth_curve)
        depth_curve=action.fcurves.new('pose.bones["Spine"].scale',index=2,action_group='Spine')
        count=beats[-1][0]
        depth_curve.keyframe_points.add(count)
        for frame in range(1,count+1):
            shift=[]
            for name in guide_names:
                x,z,minus_y=(c.evaluate(frame) for c in channels[name])
                shift.append(np.array((x,-minus_y,z)))
            shift[guide_names.index('Crest')]+=shift[guide_names.index('Aim')]
            shape=verts+weights@np.array(shift)
            xy=width_curve.evaluate(frame)*height_curve.evaluate(frame)
            depth_curve.keyframe_points[frame-1].co=(frame,reference_volume/(volume(shape,triangles)*xy))
        depth_curve.update()
        depth_curve.convert_to_samples(1,count+1)
    rig.animation_data.action=bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)
