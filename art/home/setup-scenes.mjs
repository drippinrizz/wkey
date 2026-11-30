// Orthographic tabletop films. Only the selected film plays on the homepage.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadCastMember } from './cast-portraits.mjs';

const material = (color, metalness = .1, roughness = .55) =>
  new T.MeshStandardMaterial({color, metalness, roughness});
const ivory = material('#d8cdb4'), shell = material('#b8b5a5'), steel = material('#a6afa4',.55,.40);
const ink = material('#28332f'), rubber = material('#4e544b'), vinyl = material('#798f80',.04,.84);
const maple = material('#bd9b72',.04,.74), blotter = material('#6e8380',.02,.86);
const phosphor = new T.MeshBasicMaterial({color:'#bdf34e',toneMapped:false});
function piece(parent,geometry,mat,x,y,z) {
  const mesh=new T.Mesh(geometry,mat);
  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh);
  return mesh;
}
function box(parent,mat,x,y,z,w,h,d,r=.025) {
  return piece(parent,new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2,h/2,d/2)),mat,x,y,z);
}
function rod(parent,mat,from,to,radius) {
  const a=new T.Vector3(...from), b=new T.Vector3(...to), delta=b.clone().sub(a), center=a.addScaledVector(delta,.5);
  const m=piece(parent,new T.CylinderGeometry(radius,radius,delta.length(),20),mat,center.x,center.y,center.z);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  return m;
}
function cable(parent,points) {
  return piece(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),40,.021,8,false),rubber,0,0,0);
}
function operatingTable(scene) {
  box(scene,shell,-.16,.22,0,2.42,.24,1.03,.11);
  for(const x of [-1.12,.8]) for(const z of [-.41,.41]){
    const wheel=piece(scene,new T.CylinderGeometry(.115,.115,.12,24),rubber,x,.116,z);
    wheel.rotation.x=Math.PI/2;
  }
  box(scene,steel,-.16,.70,0,.73,.92,.55,.06);
  box(scene,ivory,-.16,.60,0,.84,.48,.67,.06);
  box(scene,steel,0,1.19,0,3.63,.12,1.45,.07);
  for(const [x,w] of [[-1.46,.63],[-.18,1.83],[1.29,.99]]) box(scene,vinyl,x,1.32,0,w,.18,1.4,.08);
  for(const z of [-.78,.78]) {
    rod(scene,steel,[-1.6,1.17,z],[1.5,1.17,z],.027);
    for(const x of [-1.4,1.2]) rod(scene,steel,[x,1.17,z],[x,1.17,z*.86],.034);
  }
  box(scene,shell,-1.65,.12,-1.12,.75,.18,.55,.06);
  rod(scene,steel,[-1.65,.2,-1.12],[-1.65,2.88,-1.12],.053);
  rod(scene,ivory,[-1.65,2.88,-1.12],[-.97,3.32,-.94],.064);
  rod(scene,ivory,[-.97,3.32,-.94],[-.38,3.16,-.59],.055);
  const head=new T.Group();scene.add(head);head.position.set(-.38,3.11,-.59);head.rotation.x=-.98;
  piece(head,new T.CylinderGeometry(.38,.42,.11,40),shell,0,0,0);
  for(let i=0;i<5;i++){
    const angle=2*Math.PI*i/5;
    piece(head,new T.CylinderGeometry(.102,.102,.024,20),new T.MeshBasicMaterial({color:'#fff5c9',toneMapped:false}),.22*Math.cos(angle),-.068,.22*Math.sin(angle));
  }
}
function monitor(scene) {
  const crt=new T.Group();scene.add(crt);crt.position.set(-.83,0,-.12);crt.rotation.y=.18;
  box(crt,rubber,0,.11,.04,1.74,.20,1.26,.08);
  box(crt,shell,0,.90,-.10,1.82,1.45,1.38,.18);
  box(crt,ivory,0,.96,.52,1.96,1.54,.56,.14);
  box(crt,ink,-.035,1.04,.80,1.62,1.14,.065,.11);
  const screen=document.createElement('canvas');screen.width=320;screen.height=210;
  const ctx=screen.getContext('2d'),texture=new T.CanvasTexture(screen);texture.colorSpace=T.SRGBColorSpace;
  const tube=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  const glass=piece(crt,new T.PlaneGeometry(1.45,.95),tube,-.035,1.04,.837);
  glass.castShadow=false;
  for(let j=0;j<7;j++)box(crt,rubber,.93,1.22-j*.075,-.13,.019,.022,.6);
  box(crt,ink,.60,.36,.795,.13,.07,.045);
  box(crt,phosphor,-.63,.36,.802,.055,.02,.025);
  cable(scene,[[-1.3,.20,-.72],[-1.74,.06,-1.02],[-2.04,.03,-.68],[-1.86,.03,.29]]);
  return phase=>{
    // One slow phosphor sweep per loop. Only the face of the CRT flickers.
    ctx.fillStyle='#213a20';ctx.fillRect(0,0,320,210);
    ctx.fillStyle='#41683a';for(let y=0;y<210;y+=5)ctx.fillRect(0,y,320,1);
    for(const y of [phase*300-45,phase*300-345]){
      const glow=ctx.createLinearGradient(0,y-27,0,y+27);
      glow.addColorStop(0,'rgba(180,239,102,0)');glow.addColorStop(.62,'rgba(180,239,102,.24)');glow.addColorStop(1,'rgba(180,239,102,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,y-27,320,54);
    }
    ctx.fillStyle='#bdf368';ctx.globalAlpha=.77+.13*Math.sin(2*Math.PI*phase);ctx.fillRect(22,33,17,4);ctx.globalAlpha=1;
    texture.needsUpdate=true;
  };
}
function streamingDesk(scene) {
  box(scene,maple,0,1.16,0,3.8,.14,1.63,.075);
  for(const x of [-1.67,1.67]) for(const z of [-.58,.58]) {
    box(scene,steel,x,.59,z,.095,1.1,.095);
    box(scene,ink,x,.045,z,.10,.09,.10);
  }
  box(scene,rubber,-.95,1.265,-.24,.78,.052,.51,.04);
  box(scene,steel,-.95,1.52,-.30,.12,.53,.10);
  box(scene,ink,-.95,1.98,-.30,1.43,.90,.085,.045);
  box(scene,material('#354538'),-.95,1.99,-.251,1.31,.76,.018);
  box(scene,phosphor,-1.48,2.24,-.237,.07,.031,.012);
  box(scene,blotter,-.73,1.238,.42,1.55,.015,.66,.06);
  box(scene,rubber,-.80,1.265,.47,1.08,.058,.37,.025);
  for(let row=0;row<3;row++) for(let col=0;col<11;col++)
    box(scene,shell,-1.27+col*.093,1.303,.36+row*.105,.073,.026,.071,.008);
  box(scene,ink,1.52,1.265,-.34,.32,.06,.30);
  rod(scene,steel,[1.52,1.29,-.34],[1.52,1.7,-.34],.024);
  const mic=box(scene,rubber,1.52,1.83,-.34,.15,.34,.16,.07);mic.rotation.z=-.32;
  const ceramic=material('#b7825d',.06,.36);
  piece(scene,new T.CylinderGeometry(.105,.085,.19,28,1,true),ceramic,-1.62,1.337,.31);
  piece(scene,new T.CylinderGeometry(.096,.096,.012,28),ink,-1.62,1.414,.31);
  piece(scene,new T.TorusGeometry(.055,.015,10,20),ceramic,-1.73,1.35,.31);
}

export async function setupScene(canvas,step) {
  const scene=new T.Scene(), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(720,480,false);renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  renderer.setClearColor(0,0);
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(studio,.05).texture;scene.environmentIntensity=.57;pmrem.dispose();studio.dispose();
  scene.add(new T.HemisphereLight('#fff3dc','#a4ab99',1.42));
  const key=new T.DirectionalLight('#fff2d9',2.45);key.position.set(-2,9,3.3);key.castShadow=true;
  key.shadow.mapSize.set(768,768);key.shadow.radius=7;key.shadow.blurSamples=12;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:18});key.shadow.normalBias=.012;key.shadow.bias=-.00015;scene.add(key);
  const ground=piece(scene,new T.PlaneGeometry(50,50),new T.ShadowMaterial({color:'#36412f',opacity:.13}),0,0,0);
  ground.rotation.x=-Math.PI/2;ground.castShadow=false;
  let scan;
  if(step==='make')operatingTable(scene);else if(step==='link')scan=monitor(scene);else streamingDesk(scene);
  const [id,size,x,y,z]=step==='make'?['gelatinous-slime',1.04,.10,1.42,.07]:
    step==='link'?['wireclip',1.97,1.19,.015,.12]:['paperbag',1.28,.74,1.24,.08];
  const actor=await loadCastMember(id,size,step==='live'?'wave':'idle');
  actor.root.position.x=x;actor.root.position.y+=y;actor.root.position.z=z;scene.add(actor.root);
  const center=step==='make'?1.72:step==='link'?1.03:1.25;
  const h=step==='make'?4.68:step==='link'?3.36:4.02;
  const camera=new T.OrthographicCamera(-h*.75,h*.75,h/2,-h/2,.1,60);
  camera.position.set(5.2,center+4.9,8.2);camera.lookAt(0,center,0);
  return phase=>{
    const theta=phase*2*Math.PI;
    actor.mixer.setTime(actor.duration*(step==='live'?(1-Math.cos(theta))/2:phase));
    actor.root.rotation.y=.36+(step==='link'?.14:.05)*Math.sin(theta);
    if(step==='make')actor.root.scale.set(actor.scale*(1+.024*Math.sin(theta)),actor.scale*(1-.048*Math.sin(theta)),actor.scale);
    scan?.(phase);renderer.render(scene,camera);
  };
}
