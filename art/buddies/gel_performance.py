"""A skinned liquid cage. Guides are independent world-space displacements in Blender units."""
from dataclasses import dataclass
import numpy as np
from studio import bone, bpy


# Contact, shoulder, waist and crown remain independently editable in the armature.
# Each entry gives a guide's rest centre and the radius of its influence in XYZ.
GUIDES = {
    'Skirt': ((-.04, .02, .18), (.69, .52, .20)),
    'ToeL': ((-.91,-.07, .22), (.37, .61, .25)),
    'ToeR': (( .91,-.09, .23), (.36, .59, .26)),
    'LipFront': ((-.06,-.60,.21), (.52,.30,.22)),
    'LipRear': (( .13, .53,.24), (.59,.30,.25)),
    'MidLeft': ((-.60,.01,.70), (.41,.70,.33)),
    'MidRight': ((.58,-.01,.72), (.35,.70,.41)),
    'Waist': ((.17,.05,.91), (.24,.68,.47)),
    'Aim': ((-.13,-.34,.86), (.33,.36,.44)),
    'Crest': ((-.39,.04,1.28), (.38,.65,.31)),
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


rest=Pose()
creep=Pose(crown=(.22,.04),shoulder=(.12,-.12),neck=(.18,-.06),toes=(.07,.14),drift=.03,front=.05)
ebb=Pose(crown=(-.12,-.14),shoulder=(-.18,.15),neck=(-.08,.03),toes=(-.08,-.06),front=-.05)
gather=Pose(crown=(.28,-.25),shoulder=(-.16,-.17),neck=(.03,-.20),toes=(.20,-.14),front=.12)
surge=Pose(crown=(.45,.51),shoulder=(.24,.18),neck=(.28,.17),toes=(.33,-.02),lift=(.14,0),drift=.10,front=-.13)
land=Pose(crown=(.28,-.14),shoulder=(.16,-.06),neck=(.19,-.11),toes=(.13,.16),drift=.11,front=.25,height=.72)
right_wave=Pose(crown=(.43,-.36),shoulder=(.08,.60),neck=(.22,-.18),toes=(.20,.10),lift=(0,.10),front=-.06)
left_wave=Pose(crown=(-.31,.40),shoulder=(-.29,-.24),neck=(-.20,-.14),toes=(-.12,-.23),lift=(.08,0),front=.09)
split=Pose(crown=(-.29,.22),shoulder=(.14,.40),neck=(0,-.43),toes=(-.09,.15),front=.22)
merge=Pose(crown=(.34,.13),shoulder=(-.27,.24),neck=(.02,.30),toes=(.13,-.16),front=-.12)
spout=Pose(crown=(.16,.62),shoulder=(-.26,-.10),neck=(.03,.27),toes=(.22,-.23),front=-.20)
puddle=Pose(crown=(.16,-.06),shoulder=(.12,-.02),neck=(.08,-.11),toes=(-.08,.08),front=.15,height=.54)
curl=Pose(crown=(.49,.22),shoulder=(.17,-.23),neck=(.19,-.12),toes=(.20,-.04),drift=.04,front=-.04,yaw=.13)
withdraw=Pose(crown=(-.33,-.26),shoulder=(-.28,-.21),neck=(-.27,-.08),toes=(-.08,-.22),drift=-.09,front=.15,yaw=-.14)
point=Pose(crown=(-.13,-.32),shoulder=(.30,.05),neck=(.10,-.28),toes=(.10,.21),lift=(.05,.16),drift=-.06,front=.13,yaw=.19)
bow=Pose(crown=(-.25,-.16),shoulder=(-.24,-.07),neck=(-.24,-.13),toes=(-.08,-.13),drift=-.05,front=.16,height=.74)
smoulder=Pose(crown=(-.15,-.13),shoulder=(.12,-.05),neck=(-.06,-.09),toes=(-.09,.08),front=.15,yaw=.11,height=.80)
sleep_in=Pose(crown=(.08,-.02),shoulder=(.10,.02),neck=(.02,-.09),toes=(-.08,.06),front=.12,height=.63)
sleep_out=Pose(crown=(.24,-.06),shoulder=(.02,-.05),neck=(.16,-.14),toes=(-.08,.07),front=.13,height=.56)

# A single line of action for each performance. The wave, doublet, travelling crest and
# recoil all change which part of the surface carries the apparent mass.
CLIPS = {
    'idle':[(1,rest),(25,creep),(50,ebb),(72,rest),(88,ebb),(108,rest)],
    'happy':[(1,rest),(7,gather),(17,surge),(25,land),(34,merge),(45,rest)],
    'hype':[(1,rest),(6,gather),(13,left_wave),(22,right_wave),(29,surge),(35,land),(42,split),(50,rest)],
    'laugh':[(1,rest),(7,bow),(12,merge),(17,land),(24,right_wave),(30,bow),(36,merge),(45,ebb),(54,rest)],
    'love':[(1,rest),(10,gather),(24,split),(40,merge),(52,split),(67,rest)],
    'surprised':[(1,rest),(4,spout),(9,surge),(15,split),(23,puddle),(32,ebb),(41,rest)],
    'think':[(1,rest),(13,gather),(31,curl),(49,curl),(59,creep),(74,rest)],
    'sad':[(1,rest),(14,bow),(33,puddle),(49,sleep_out),(66,bow),(78,rest)],
    'grumpy':[(1,rest),(8,withdraw),(16,point),(25,smoulder),(33,point),(46,withdraw),(60,rest)],
    'wave':[(1,rest),(9,left_wave),(18,merge),(26,right_wave),(34,merge),(42,left_wave),(51,merge),(58,right_wave),(68,rest)],
    'dance':[(1,rest),(7,left_wave),(15,land),(23,right_wave),(30,gather),(37,surge),(44,bow),(54,rest)],
    'sleep':[(1,sleep_in),(34,sleep_out),(60,sleep_in),(83,puddle),(106,sleep_out),(129,sleep_in)],
}

# Contact creeps along the floor before the heavier upper mass follows. These X marks
# are separate from the internal shape poses so each performance has its own path.
TRAVEL = {
    'idle':(0,.15,.22,-.07,-.14,0),
    'happy':(0,-.25,.18,.17,.07,0),
    'hype':(0,-.24,-.28,.21,.09,.17,.08,0),
    'laugh':(0,-.12,.11,.07,.19,-.17,.09,-.04,0),
    'love':(0,-.10,-.18,.17,.06,0),
    'surprised':(0,-.24,.17,.13,.06,-.08,0),
    'think':(0,-.19,.15,.15,.05,0),
    'sad':(0,-.17,-.12,-.10,-.13,0),
    'grumpy':(0,-.18,.16,-.11,.17,-.15,0),
    'wave':(0,-.19,-.05,.19,.04,-.19,-.04,.17,0),
    'dance':(0,-.20,-.12,.20,.05,.16,-.17,0),
    'sleep':(0,.06,0,-.04,.05,0),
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
            move('Spine',(drift,0,0),frame)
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
