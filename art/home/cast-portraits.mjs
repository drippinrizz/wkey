// Render the original rigs on alpha for browsers using the 2D tour.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sampleToast, slimeEntrance, toastEntrance } from '../../apps/web/src/components/site/intro-motion.ts';
import { introJelly, slimePortraitCamera } from '../../apps/web/src/components/site/intro-studio.ts';
import { buddyStudioLights } from '../../apps/web/src/lib/buddy/studio-lights.ts';

export async function loadCastMember(id, height, mood) {
  const [gltf, meta] = await Promise.all([
    new GLTFLoader().loadAsync('/buddies/'+id+'.glb'),
    fetch('/buddies/'+id+'.json').then(response => response.json()),
  ]);
  const root = gltf.scene;
  root.traverse(node => {
    if (node.name.startsWith('Wear_') || node.name === meta.puppeteer?.node) node.visible = false;
    if (!node.isMesh) return;
    node.frustumCulled = false;
    const materials = [node.material].flat();
    node.castShadow = !materials.some(m => m.transparent || m.transmission > 0);
    node.receiveShadow = true;
    for (const material of materials) {
      if (material.name === 'Jelly') Object.assign(material, {
        transmission: .92, roughness: .095, thickness: .82,
        attenuationColor: new T.Color('#a1c16b'), attenuationDistance: 1.75,
      });
    }
  });
  root.updateMatrixWorld(true);
  const bounds = new T.Box3();
  root.traverseVisible(node => {
    if (!node.isMesh) return;
    const shape = node.isSkinnedMesh ? node : node.geometry;
    shape.computeBoundingBox();
    bounds.union(shape.boundingBox.clone().applyMatrix4(node.matrixWorld));
  });
  const scale = height / (bounds.max.y - bounds.min.y);
  root.scale.setScalar(scale);
  root.position.y = -bounds.min.y * scale + .006;
  const mixer = new T.AnimationMixer(root);
  const clip = T.AnimationClip.findByName(gltf.animations, mood);
  const reaction = mixer.clipAction(clip).play();
  const idle = id === 'toast' ? mixer.clipAction(T.AnimationClip.findByName(gltf.animations, 'idle')) : null;
  return {root, mixer, reaction, idle, duration: clip.duration, scale};
}

const shots = [
  {id:'toast', mood:'grumpy', height:1.78, yaw:.10},
  {id:'paperbag', mood:'wave', height:1.70, yaw:-.19},
  {id:'wireclip', mood:'hype', height:1.85, yaw:.19},
  {id:'gelatinous-slime', mood:'happy', height:1.48, yaw:-.16},
];

export async function portrait(canvas, index) {
  const shot=shots[index], scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(960,576,false);
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const studio=new RoomEnvironment(), gen=new T.PMREMGenerator(renderer);
  scene.environment=gen.fromScene(studio,.025).texture;scene.environmentIntensity=index===3?.82:.59;
  gen.dispose();studio.dispose();
  scene.add(buddyStudioLights().lights);
  const {root,mixer,reaction,idle,duration,scale}=await loadCastMember(shot.id,shot.height,shot.mood);
  if(index===0)idle.reset().setEffectiveWeight(0).play();
  const floorY=root.position.y;
  scene.add(root);
  const camera=new T.PerspectiveCamera(31,5/3,.03,40);
  const dir=index%2?-1:1;
  camera.position.set(.94*dir,1.45,4.85);camera.lookAt(-.58,.94,-.02);
  const jelly=index===3?introJelly(root):null, jellyCamera=slimePortraitCamera();
  jelly?.usePortrait(true);
  return time=>{
    if(index===0)sampleToast(mixer,reaction,idle,time);
    else mixer.setTime(Math.min(time*duration/2.42,duration-.001));
    const kick=Math.exp(-time*6),wobble=Math.sin(time*17)*kick;
    root.position.set(.16,floorY,.13);root.rotation.set(0,shot.yaw,0);
    if(index===0){const pose=toastEntrance(time);root.position.x+=pose.x;root.rotation.z=pose.roll;root.rotation.y+=pose.yaw;}
    if(index===1){root.rotation.y+=.68*Math.sin(time*11)*Math.exp(-time*3.4);root.rotation.z=-.16*wobble;}
    if(index===2){root.position.x+=1.05*Math.cos(time*13)*kick;root.rotation.z=-.55*wobble;}
    if(index===3){
      const {lift,squash}=slimeEntrance(time);
      root.position.y+=lift;
      root.scale.set(scale*(1+squash),scale*(1-squash),scale);
    }
    jelly?.drawDepth(renderer,scene,jellyCamera);
    renderer.render(scene,jelly?jellyCamera:camera);
  };
}
