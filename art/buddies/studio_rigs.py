"""Deformation, fitted accessories, action library and export for the studio collection."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
from puppets import jelly
from folded import paperbag
from wire import wireclip
from toast import toast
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
            # The dome is centred: gear sits on its crown, the bow on the left shoulder.
            delta={'glasses':(0,-.02,0),'headphones':(0,0,-.02),'cap':(0,0,-.04),'crown':(0,0,-.05),
                   'bow':(.02,-.27,-.10)}[name]
        elif model=='wireclip':
            delta=(.154,0,0) if name=='glasses' else (.215,0,0)
            if name=='bow': delta=(.092,-.04,-.084)
        elif model=='toast':
            delta={'glasses':(0,0,0),'headphones':(0,0,-.02),'cap':(0,0,-.075),'crown':(0,0,-.07),
                   'bow':(.04,-.16,-.12)}[name]
        else:
            delta=(0,-.48,-.23) if name=='bow' else (0,-.08,0) if name=='headphones' else (0,0,0)
        if name=='bow' and model=='paperbag': delta=(-.14,-.48,-.23)
        parent='Crest' if model=='gelatinous-slime' and name!='glasses' else 'Aim'
        if model=='paperbag': parent='UpperJaw'
        a.BONES[a.GEAR[group]]=(Vector(p)+Vector(delta),parent)
        for piece in P[group]:piece.location+=Vector(delta)


def movement(rig,model,skins):
    if model == 'gelatinous-slime':
        from gel_performance import animate_gel
        return animate_gel(rig,skins[0])
    if model == 'wireclip':
        from wire_performance import animate_wire
        return animate_wire(rig)
    if model == 'toast':
        from toast_performance import animate_toast
        return animate_toast(rig)
    from paper_performance import animate_paper
    return animate_paper(rig)


MODELS = {
    'gelatinous-slime': (jelly, .86, 3.56, .11, .032, 0),
    'paperbag': (paperbag, 1.32, 3.08, .74, .047, 0),
    'wireclip': (wireclip, 1.37, 3.22, 1.20, .029, .029),
    'toast': (toast, 1.12, 2.86, .62, .047, 0),
}
# Spine and neck pivots. The toast bends low, so its whole face turns with the gaze.
PIVOTS = {'gelatinous-slime': ((0,0,.15),(0,0,.29)), 'toast': ((0,0,.16),(0,0,.62))}


def build(model):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for pool in [a.PARTS,a.BONES,a.GEAR,a.MATS]:pool.clear()
    for args in [('Ink','24211D',.04,.81),('Graphite','494742',.2,.41),('Nickel','AAB0A9',.91,.26),
                 ('Brass','B4955D',.86,.32),('Primary','6B8872',.08,.49),('Secondary','B29669',.18,.43),
                 ('Jelly','80B598',.04,.14,.84,.73),('Vesicle','A0B5A1',.34,.095,.56,.46),
                 ('Oil','493E2B',.28,.125,.48)]:
        surface(*args)
    fn,center,height,angle,travel,jaw=MODELS[model]
    spine,neck=PIVOTS.get(model,((0,0,.22),(0,0,1.26)))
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
    movement(rig,model,skins)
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
    if model=='paperbag': bpy.data.objects['PuppeteerHand'].hide_set(True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(a.ART/(model+'.blend')),compress=True)
    for name in a.GEAR:bpy.data.objects[name].hide_set(False)
    if model=='paperbag': bpy.data.objects['PuppeteerHand'].hide_set(False)
    bpy.ops.export_scene.gltf(filepath=str(a.PUBLIC/(model+'.glb')),export_animation_mode='ACTIONS',
                              export_force_sampling=True,export_frame_step=1,export_anim_slide_to_zero=True,
                              export_yup=True,export_texcoords=True,export_image_format='AUTO')
    manifest=dict(version=1,id=model,asset=model+'.glb',height=height,centerY=center,
        studio=dict(cameraX=angle,cameraLift=.085,irisTravel=travel,jawDrop=jaw,idleLift=.12),
        speechAnchors=dict(crown='Socket_crown',base='Skirt' if model=='gelatinous-slime' else 'Spine'),
        clips={m:dict(name=m,loop=m in ('idle','sleep','dance')) for m in a.MOODS},
        face=dict(aim='Aim',mouth='Mouth',lids=['LidL','LidR'],irises=['IrisL','IrisR']),
        colors=dict(color='Primary',accent='Secondary'),accessories={
            joint[7:]:dict(anchor=joint,node=group) for group,joint in a.GEAR.items()})
    if model=='gelatinous-slime': manifest['gel']={'surface':'Jelly','resonance':6.8}
    if model=='wireclip':
        manifest['springs']=[dict(node='Tip',frequencyHz=2.0,dampingRatio=.18,gain=1.5)]
    if model=='toast':
        manifest['face']['hinges']=dict(upperJaw='UpperJaw',upperRadians=-.05,lowerRadians=.17,lidRadians=1.64,
                                        lidPoses=['LidPoseL','LidPoseR'],lidLimit=1.64,gazeOrbitRadians=.43)
        manifest['face']['irisLandmark']=[-.012,-.021,sqrt(.1475**2-.012**2-.021**2)]
        manifest['springs']=[dict(node='LobeL',frequencyHz=2.6,dampingRatio=.34,gain=.42),
                             dict(node='LobeR',frequencyHz=2.9,dampingRatio=.36,gain=-.36),
                             dict(node='Smoke',frequencyHz=1.1,dampingRatio=.22,gain=.9)]
    if model=='paperbag':
        manifest['puppeteer']={'node':'PuppeteerHand','height':3.66,'centerY':1.04}
        manifest['face']['hinges']=dict(upperJaw='UpperJaw',upperRadians=-.15,lowerRadians=.39,lidRadians=1.64,
                                        lidPoses=['LidPoseL','LidPoseR'],lidLimit=1.64,gazeOrbitRadians=.43)
        manifest['face']['irisLandmark']=[-.012,-.021,sqrt(.1475**2-.012**2-.021**2)]
        manifest['springs']=[dict(node='FoldL',frequencyHz=2.8,dampingRatio=.32,gain=.81),
                             dict(node='FoldR',frequencyHz=3.1,dampingRatio=.35,gain=-.66)]
    (a.PUBLIC/(model+'.json')).write_text(json.dumps(manifest,indent=2)+'\n')


if __name__=='__main__':
    for model in sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else MODELS:
        build(model)
