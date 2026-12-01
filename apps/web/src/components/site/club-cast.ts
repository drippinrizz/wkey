import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { homeModelInstance } from '@/lib/buddy/home-cast';
import { lineupFraming } from './lineup-framing';
import { sampleToast, slimeEntrance, toastEntrance } from './intro-motion';
import { introJelly, slimePortraitCamera } from './intro-studio';
import { buddyStudioLights } from '@/lib/buddy/studio-lights';

const actors = [
  {id:'toast', reaction:'grumpy', close:1.78, group:1.84, yaw:.10, phase:.08},
  {id:'paperbag', reaction:'wave', close:1.70, group:1.74, yaw:-.19, phase:.53},
  {id:'wireclip', reaction:'hype', close:1.85, group:1.91, yaw:.19, phase:.32},
  {id:'gelatinous-slime', reaction:'happy', close:1.48, group:1.39, yaw:-.16, phase:.74},
];
export type Shot = 'waiting' | 'tour' | 'room';

async function puppet(index: number, progress: (fraction:number)=>void) {
  const spec = actors[index];
  const {scene:root, animations} = await homeModelInstance(spec.id, progress);
  root.traverse(node => {
    if (node.name.startsWith('Wear_') || node.name === 'PuppeteerHand') node.visible = false;
    if (!(node instanceof T.Mesh)) return;
    node.frustumCulled = false;
    for (const material of [node.material].flat()) {
      if (material.name === 'Jelly' && material instanceof T.MeshPhysicalMaterial) {
        material.transmission=.92; material.roughness=.095; material.thickness=.82;
        material.attenuationColor.set('#a1c16b'); material.attenuationDistance=1.75;
      }
    }
  });
  root.updateMatrixWorld(true);
  const bounds = new T.Box3();
  root.traverseVisible(node => {
    if (!(node instanceof T.Mesh)) return;
    const shape = node instanceof T.SkinnedMesh ? node : node.geometry;
    shape.computeBoundingBox();
    bounds.union(shape.boundingBox!.clone().applyMatrix4(node.matrixWorld));
  });
  const height = bounds.max.y - bounds.min.y;
  root.position.y -= bounds.min.y;
  const pivot = new T.Group();
  pivot.add(root);
  const mixer = new T.AnimationMixer(root);
  const action = (name:string) => mixer.clipAction(T.AnimationClip.findByName(animations,name));
  return {pivot, mixer, height, idle:action('idle'), reaction:action(spec.reaction), gel:index===3 ? introJelly(root) : undefined};
}

// The intro canvas is transparent over the hero mark. The lineup reuses the
// four puppets and crops a single room plate to the opening.
export async function prepareCast(canvas:HTMLCanvasElement, progress:(value:number)=>void, signal:AbortSignal) {
  signal.throwIfAborted();
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(31,5/3,.03,40);
  const jellyCamera=slimePortraitCamera();
  const studio=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
  const reflection=generator.fromScene(studio,.025);
  scene.environment=reflection.texture;scene.environmentIntensity=.57;
  generator.dispose();studio.dispose();
  const roomLights=new T.Group(), {lights:portraitLights}=buddyStudioLights();
  scene.add(roomLights,portraitLights);
  roomLights.add(new T.HemisphereLight('#fff4db','#536453',1.12));
  const key=new T.DirectionalLight('#ffe7c1',2.6),rim=new T.DirectionalLight('#c1efae',2.4);
  key.position.set(-3,5,4);rim.position.set(2.8,3,-2.1);roomLights.add(key,rim);
  let raf=0,dead=false, onscreen=false, paused=false, elapsed=0, previous=0, nextFrame=0;
  let mode:Shot='waiting', who=0;
  let firstRoomFrame: (() => void) | undefined;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let roomPlate:T.Texture | undefined;
  const cast:Awaited<ReturnType<typeof puppet>>[]=[];
  const fractions=Array<number>(actors.length+1).fill(0);
  const report=(i:number,f:number)=>{fractions[i]=f;if(!dead)progress(Math.floor(fractions.reduce((a,b)=>a+b,0)*93/fractions.length));};
  const release=(root:T.Object3D)=>{
    const owned=new Set<{dispose():void}>();
    root.traverse(node=>{
      if(!(node instanceof T.Mesh))return;
      owned.add(node.geometry);
      if(node instanceof T.SkinnedMesh)owned.add(node.skeleton);
      for(const m of [node.material].flat()){
        owned.add(m);for(const tex of Object.values(m))if(tex instanceof T.Texture)owned.add(tex);
      }
    });
    owned.forEach(value=>value.dispose());
  };
  function dispose(){
    if(dead)return;
    dead=true;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();
    motion.removeEventListener('change',sync);
    document.removeEventListener('visibilitychange',sync);
    cast.forEach(c=>{c.gel?.dispose();c.mixer.stopAllAction();c.mixer.uncacheRoot(c.mixer.getRoot());release(c.pivot);});
    roomPlate?.dispose();reflection.dispose();renderer.dispose();renderer.forceContextLoss();
  }
  function frame(now:number) {
    raf=0;
    if(dead || document.hidden)return;
    const active=mode==='room' && onscreen && !paused && !motion.matches;
    const interval=1000/(mode==='room'?30:60);
    if(active && now < nextFrame-.6){raf=requestAnimationFrame(frame);return;}
    nextFrame=nextFrame?Math.max(nextFrame+interval,now+interval*.5):now+interval;
    if(previous && active) elapsed+=Math.min((now-previous)/1000,.10);
    previous=now;
    cast.forEach((actor,i)=>{
      const group=mode==='room';
      if(!group && i!==who)return;
      const spec=actors[i], size=(group?spec.group:spec.close)/actor.height;
      const mark=group?lineupFraming.marks[i]:[.16,0,.13];
      const action=group?actor.idle:actor.reaction;
      const duration=action.getClip().duration;
      const t=elapsed;
      if(mode==='tour' && i===0)sampleToast(actor.mixer,actor.reaction,actor.idle,t);
      else actor.mixer.setTime(group?(t+spec.phase*duration)%duration:Math.min(t*duration/2.42,duration-.001));
      actor.pivot.position.set(mark[0],mark[1]+.006,mark[2]);actor.pivot.scale.setScalar(size);
      actor.pivot.rotation.set(0,spec.yaw,0);
      if(!group && !motion.matches){
        const kick=Math.exp(-t*6), wobble=Math.sin(t*17)*kick;
        if(i===0){ const pose=toastEntrance(t);actor.pivot.position.x+=pose.x;actor.pivot.rotation.z=pose.roll;actor.pivot.rotation.y+=pose.yaw; }
        if(i===1){ actor.pivot.rotation.y+=.68*Math.sin(t*11)*Math.exp(-t*3.4);actor.pivot.rotation.z=-.16*wobble; }
        if(i===2){ actor.pivot.position.x+=1.05*Math.cos(t*13)*kick;actor.pivot.rotation.z=-.55*wobble; }
        if(i===3){
          const {lift,squash}=slimeEntrance(t);
          actor.pivot.position.y+=lift;
          actor.pivot.scale.set(size*(1+squash),size*(1-squash),size);
        }
      }
    });
    const jellyShot=mode!=='room' && who===3;
    if(jellyShot)cast[3].gel?.drawDepth(renderer,scene,jellyCamera);
    renderer.render(scene,jellyShot?jellyCamera:camera);
    if (mode === 'room' && firstRoomFrame) {
      firstRoomFrame();
      firstRoomFrame = undefined;
    }
    if(active)raf=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;previous=0;nextFrame=0;
    if(!dead && !document.hidden && onscreen && mode!=='waiting')raf=requestAnimationFrame(frame);
  }
  function layout(){
    if(dead || cast.length!==4 || !roomPlate)return;
    const group=mode==='room';
    const background=roomPlate;
    const ratio=group?background.image.width/background.image.height:5/3;
    const rect=canvas.getBoundingClientRect();
    if(rect.width<1 || rect.height<1)return;
    const coverWidth=Math.max(rect.width,rect.height*ratio), coverHeight=coverWidth/ratio;
    const renderWidth=group?rect.width:coverWidth;
    // The shallow phone opening can spend its pixels on the small faces.
    const maxDensity=group && rect.width<=768 ? 2 : 1.35;
    const scale=Math.min(devicePixelRatio,maxDensity,(group?1280:1152)/renderWidth);
    const width=Math.max(4,Math.round(renderWidth*scale));
    const height=Math.max(4,Math.round((group?rect.height:coverHeight)*scale));
    if(canvas.width!==width || canvas.height!==height)renderer.setSize(width,height,false);
    camera.aspect=ratio;camera.clearViewOffset();
    if(group){
      // Frame the live puppets and the photographed set with the same crop as
      // the fallback film. Only the visible part of the room reaches the GPU.
      const left=(coverWidth-rect.width)*.5, top=(coverHeight-rect.height)*.65;
      camera.setViewOffset(coverWidth,coverHeight,left,top,rect.width,rect.height);
      background.repeat.set(rect.width/coverWidth,rect.height/coverHeight);
      background.offset.set(left/coverWidth,(coverHeight-rect.height-top)/coverHeight);
      const shot=lineupFraming;
      camera.fov=shot.fov;camera.position.set(0,shot.cameraY,shot.cameraZ);
      camera.lookAt(0,shot.lookY,-.1);
    }else{
      const dir=who%2?-1:1, fraction=1/3.2, beat=fraction*fraction*(3-2*fraction);
      camera.fov=31;camera.position.set((.65+.42-beat*.56)*dir,1.31+.18*(1-beat),4.95-.43*beat);
      camera.lookAt(-.58,.94,-.02);
    }
    camera.updateProjectionMatrix();scene.background=group?background:null;
  }
  function setShot(next:Shot,index:number,hold:boolean,onRoomFrame?:()=>void){
    if(dead)return;
    firstRoomFrame = onRoomFrame;
    if(next!==mode || who!==index)elapsed=0;
    mode=next;who=index;paused=hold;
    roomLights.visible=next==='room';portraitLights.visible=!roomLights.visible;
    scene.environmentIntensity=next==='room'?.57:index===3?.82:.59;
    cast[3]?.gel?.usePortrait(next!=='room');
    cast.forEach((c,i)=>{
      c.pivot.visible=mode==='room'||i===who;c.mixer.stopAllAction();
      (mode==='room'?c.idle:c.reaction).reset().setEffectiveWeight(1).play();
      if(mode==='tour' && i===0 && who===0)c.idle.reset().setEffectiveWeight(0).play();
    });
    layout();sync();
    if(mode==='waiting' && !document.hidden)frame(performance.now());
  }
  const observer=new IntersectionObserver(([entry])=>{
    onscreen=entry.isIntersecting && entry.intersectionRatio>.024;
    sync();
  },{threshold:[0,.025],rootMargin:'-64px 0px 0px'});
  const resize=new ResizeObserver(()=>{layout();sync();if(mode==='waiting')frame(performance.now());});
  signal.addEventListener('abort',dispose,{once:true});
  try{
    const loader=new T.TextureLoader();
    await Promise.all([
      ...actors.map(async(_,i)=>{
        const c=await puppet(i,f=>report(i,f));
        if(dead){c.gel?.dispose();release(c.pivot);return;}cast[i]=c;scene.add(c.pivot);
      }),
      loader.loadAsync('/home/club/wide-set.webp').then(tex=>{
        if(dead){tex.dispose();return;}tex.colorSpace=T.SRGBColorSpace;roomPlate=tex;report(actors.length,1);
      }),
    ]);
    signal.throwIfAborted();
    mode='room';layout();await renderer.compileAsync(scene,camera);signal.throwIfAborted();
    setShot('waiting',3,false);await renderer.compileAsync(scene,jellyCamera);signal.throwIfAborted();
    setShot('waiting',0,false);frame(performance.now());progress(100);
    observer.observe(canvas);resize.observe(canvas);
    motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
    function seek(seconds:number) {
      if(dead || mode!=='tour')return;
      elapsed=seconds;
      if(onscreen && !document.hidden && !raf) raf=requestAnimationFrame(frame);
    }
    return {setShot,seek,dispose};
  }catch(error){dispose();throw error;}
}
