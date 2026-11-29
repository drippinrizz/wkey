"""Deformation, fitted accessories, action library and export for the studio collection."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
from puppets import jelly
from folded import paperbag
from wire import wireclip
from math import atan2


def fittings(fit,model):
    width,top,front,eye,dx,offset=fit
    for name,p in [('glasses',(0,front,eye)),('headphones',(0,offset,top-.20)),
                   ('cap',(0,offset,top)),('crown',(0,offset,top)),('bow',(-width*.65,offset-.12,top-.09))]:
        group='Wear_'+name
        a.GEAR[group]=bone('Socket_'+name,p,'Aim')
        if name=='glasses':
            rad=min(width*.39,dx*.94)
            for s in [-1,1]:
                pipe('Fine wire rim',[(s*dx+rad*cos(j*TAU/40),front-.06,eye+.8*rad*sin(j*TAU/40)) for j in range(40)],.009,'Nickel',group,True)
                pipe('Folded temple',[(s*(dx+rad),front-.06,eye+.015),(s*width,front+.08,eye+.03),(s*width,offset+.15,eye-.05)],.009,'Nickel',group)
            pipe('Wire bridge',[(-dx+rad,front-.06,eye),(0,front-.08,eye+.035),(dx-rad,front-.06,eye)],.010,'Nickel',group)
        elif name=='headphones':
            pipe('Spring steel band',[(width*1.04*cos(j*pi/32),offset,top-.29+.40*sin(j*pi/32)) for j in range(33)],.027,'Nickel',group)
            pipe('Stitched head pad',[(width*1.04*cos(j*pi/32),offset,top-.26+.40*sin(j*pi/32)) for j in range(9,24)],.045,'Graphite',group)
            for s in (-1,1):
                ball('Lambskin ear pad',(s*width,offset,top-.25),(.085,.132,.173),'Ink',group)
                ball('Machined ear cup',(s*(width+.052),offset,top-.25),(.070,.123,.158),'Nickel',group)
        elif name=='cap':
            ball('Waxed canvas cap',(0,offset,top),(.59*width,.45*width,.27*width),'Primary',group)
            ball('Visor',(0,offset-.40*width,top-.04),(.58*width,.33*width,.032),'Primary',group)
            ellipse('Bound seam',(0,offset,top-.017),.59*width,.45*width,.011,'Secondary',group)
        elif name=='crown':
            n=80
            rings=[(.39,-.04),(.47,.01),(.46,.085),(.46,None),(.426,None),(.405,.02)]
            verts=[(r*width*cos(j*TAU/n),offset+r*width*sin(j*TAU/n),top+(h if h is not None else .105+.092*(.5+.5*cos(5*j*TAU/n))**2))
                   for r,h in rings for j in range(n)]
            faces=[(k*n+j,k*n+(j+1)%n,((k+1)%len(rings))*n+(j+1)%n,((k+1)%len(rings))*n+j) for k in range(len(rings)) for j in range(n)]
            mesh_obj('Cast crown',verts,faces,'Brass',group)
        else:
            x,y,z=p
            for s in (-1,1):
                loop=[(x,y,z),(x+s*.13,y+.012,z+.097),(x+s*.19,y+.024,z+.07),(x+s*.17,y+.03,z-.064),(x+s*.08,y+.016,z-.048),(x,y,z)]
                pipe('Ribbon selvage',loop,.025,'Secondary',group)
                a.badge('Ribbon weave',[(x,z),(x+s*.16,z+.09),(x+s*.18,z-.052)],y+.011,.04,'Primary',group,.013)
            ball('Silk knot',p,(.045,.045,.055),'Secondary',group)
        if model=='gelatinous-slime':
            delta=(-.09,0,0) if name=='glasses' else (-.39,-.065,.022)
            if name=='bow': delta=(-.30,-.35,-.095)
        elif model=='wireclip':
            delta=(.154,0,0) if name=='glasses' else (.215,0,0)
            if name=='bow': delta=(.092,-.04,-.084)
        else:
            delta=(0,-.48,-.23) if name=='bow' else (0,-.08,0) if name=='headphones' else (0,0,0)
        if name=='bow' and model=='paperbag': delta=(-.14,-.48,-.23)
        if name=='glasses' and model=='gelatinous-slime': delta=(-.09,-.06,0)
        parent='Crest' if model=='gelatinous-slime' and name!='glasses' else 'Aim'
        a.BONES[a.GEAR[group]]=(Vector(p)+Vector(delta),parent)
        for piece in P[group]:piece.location+=Vector(delta)


def movement(rig,model):
    # Separate tracks for the rigid base, neck and appendages keep the face controls additive.
    pb=rig.pose.bones
    rig.animation_data_create()
    tempos={'gelatinous-slime':1.18,'paperbag':1.03,'wireclip':.91}
    for mood,beats in a.BEATS.items():
        act=bpy.data.actions.new(mood)
        act.use_fake_user=True
        rig.animation_data.action=act
        duration=round(a.FRAMES[mood]*tempos[model]) + 1
        def turn(name,pitch,yaw,roll):
            ctrl=pb[name]
            ctrl.rotation_euler=(radians(pitch),radians(yaw),radians(roll))
            ctrl.keyframe_insert('rotation_euler',frame=frame,group=name)
        def stretch(name,s):
            ctrl=pb[name]
            ctrl.scale=(1/sqrt(s),s,1/sqrt(s))
            ctrl.keyframe_insert('scale',frame=frame,group=name)
        for portion,(bounce,roll,nod,yaw,left,right,cant) in beats:
            frame=round(portion*(duration-1))+1
            if model=='gelatinous-slime':
                stretch('Head',1+bounce*.92+nod*.002)
                stretch('Crest',1+bounce*.42)
                turn('Head',nod*.46,yaw*.32,roll*.88)
                turn('Crest',nod*.57+left*.08,yaw*.59,roll*.74+right*.08)
                turn('Skirt',-nod*.24,-yaw*.10,-roll*.52)
                # A second crest key sets the lag between the pooling base and the moving surface.
                if 0<portion<.96:
                    ctrl=pb['Crest']
                    ctrl.location=(roll*.004,bounce*.23,nod*.002)
                    ctrl.keyframe_insert('location',frame=min(frame+3,duration-1),group='Crest')
                elif portion in (0,1):
                    pb['Crest'].location=(0,0,0)
                    pb['Crest'].keyframe_insert('location',frame=frame,group='Crest')
            elif model=='wireclip':
                turn('Spine',nod*.29,yaw*.35,roll*.68)
                turn('Head',nod*.44,yaw*.53,roll*.58+(right-left)*.07)
                turn('Tip',left*.18-right*.10,-yaw*.17,right*.33)
                stretch('Head',1+bounce*.27)
            else:
                turn('Head',nod*.59,yaw*.62,roll*.68)
                turn('Spine',nod*.15,yaw*.07,roll*.14)
                turn('FoldL',-left*.16,left*.12,-left*.67)
                turn('FoldR',-right*.17,-right*.10,right*.78)
                turn('BrowL',0,0,-cant*.63)
                turn('BrowR',0,0,cant*.79)
        for fc in act.fcurves:
            for k in fc.keyframe_points:k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
    rig.animation_data.action=bpy.data.actions['idle']
    bpy.context.scene.frame_set(1)


MODELS = {
    'gelatinous-slime': (jelly, .92, 2.86, .11, .032, 0),
    'paperbag': (paperbag, 1.34, 3.02, .12, .053, .085),
    'wireclip': (wireclip, 1.35, 2.98, 1.20, .029, .029),
}


def build(model):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for pool in [a.PARTS,a.BONES,a.GEAR,a.MATS]:pool.clear()
    for args in [('Ink','24211D',.04,.81),('Graphite','494742',.2,.41),('Nickel','AAB0A9',.91,.26),
                 ('Brass','B4955D',.86,.32),('Primary','6B8872',.08,.49),('Secondary','B29669',.18,.43),
                 ('Jelly','80B598',.04,.14,.84,.73),('Vesicle','A0B5A1',.34,.095,.56,.46),
                 ('Oil','493E2B',.28,.125,.48)]:
        surface(*args)
    fn,center,height,angle,travel,jaw=MODELS[model]
    spine,neck=((0,0,.15),(0,0,.29)) if model=='gelatinous-slime' else ((0,0,.22),(0,0,1.26))
    bone('Spine',spine)
    bone('Head',neck,'Spine')
    bone('Aim',neck,'Head')
    skins,fit=fn()
    fittings(fit,model)
    rig=a.bind()
    if skins:
        for skin in skins if isinstance(skins,list) else [skins]:
            skin.parent=rig
            mod=skin.modifiers.new('Graded soft tissue','ARMATURE')
            mod.object=rig
    movement(rig,model)
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_end=round(bpy.data.actions['idle'].frame_range.y)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_distance=4.6
            view.region_3d.view_location=(0,0,center)
            view.region_3d.view_rotation=Vector((-.14,1,-.08)).to_track_quat('-Z','Y')
            view.shading.color_type='TEXTURE'
    for name in a.GEAR:bpy.data.objects[name].hide_set(True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(a.ART/(model+'.blend')),compress=True)
    for name in a.GEAR:bpy.data.objects[name].hide_set(False)
    bpy.ops.export_scene.gltf(filepath=str(a.PUBLIC/(model+'.glb')),export_animation_mode='ACTIONS',
                              export_force_sampling=True,export_frame_step=2,export_anim_slide_to_zero=True,
                              export_yup=True,export_texcoords=True,export_image_format='AUTO')
    manifest=dict(version=1,id=model,asset=model+'.glb',height=height,centerY=center,
        studio=dict(cameraX=angle,cameraLift=.085,irisTravel=travel,jawDrop=jaw,idleLift=.12),
        clips={m:dict(name=m,loop=m in ('idle','sleep','dance')) for m in a.MOODS},
        face=dict(aim='Aim',mouth='Mouth',lids=['LidL','LidR'],irises=['IrisL','IrisR']),
        colors=dict(color='Primary',accent='Secondary'),accessories={
            joint[7:]:dict(anchor=joint,node=group) for group,joint in a.GEAR.items()})
    if model=='gelatinous-slime': manifest['gel']={'surface':'Jelly','resonance':6.8}
    if model=='wireclip':
        manifest['springs']=[dict(node='Tip',frequencyHz=2.0,dampingRatio=.18,gain=1.5)]
    if model=='paperbag':
        manifest['springs']=[dict(node='FoldL',frequencyHz=2.8,dampingRatio=.32,gain=.81),
                             dict(node='FoldR',frequencyHz=3.1,dampingRatio=.35,gain=-.66)]
    (a.PUBLIC/(model+'.json')).write_text(json.dumps(manifest,indent=2)+'\n')


if __name__=='__main__':
    for model in sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else MODELS:
        build(model)
