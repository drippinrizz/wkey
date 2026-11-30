// Transparent orthographic loops for the three setup steps. Phase runs from 0 to 1.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadCastMember } from './cast-portraits.mjs';
import { introJelly } from '../../apps/web/src/components/site/intro-studio.ts';

const tau = Math.PI * 2;
const lacquer = (color, metalness, roughness) => new T.MeshStandardMaterial({color, metalness, roughness});
const chrome = lacquer('#ccd2da', .97, .16);
const graphite = lacquer('#24202b', .62, .23);
const rubber = lacquer('#19171d', .05, .80);
const grape = new T.MeshPhysicalMaterial({color:'#492577', metalness:.34, roughness:.17, clearcoat:1, clearcoatRoughness:.12});
const ice = lacquer('#cbc1dd', .58, .32);
const ceramic = lacquer('#eeeee1', .18, .33);
const lime = new T.MeshBasicMaterial({color:'#c6ff3d', toneMapped:false});
const vermilion = new T.MeshBasicMaterial({color:'#ff5133', toneMapped:false});

function mesh(parent, geometry, material, x, y, z) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x,y,z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}
function group(parent, x, y, z) {
  const object = new T.Group();
  object.position.set(x,y,z); parent.add(object);
  return object;
}
function box(p, mat, x,y,z, w,h,d, radius=.035) {
  return mesh(p, new RoundedBoxGeometry(w,h,d,4,Math.min(radius,w/2,h/2,d/2)), mat,x,y,z);
}
function disc(p, mat, x,y,z, radius, height) {
  return mesh(p,new T.CylinderGeometry(radius,radius,height,64),mat,x,y,z);
}
function pipe(p, mat, points, radius) {
  const curve = new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  return mesh(p,new T.TubeGeometry(curve,48,radius,10,false),mat,0,0,0);
}
function ring(p,mat,x,y,z,radius,tube) {
  return mesh(p,new T.TorusGeometry(radius,tube,14,80),mat,x,y,z);
}
function beat(phase, start, peak, end) {
  return phase < peak ? T.MathUtils.smoothstep(phase,start,peak) : 1-T.MathUtils.smoothstep(phase,peak,end);
}
function display(p,x,y,z,w,h) {
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=128;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.NearestFilter;
  const panel=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,toneMapped:false}),x,y,z);
  panel.castShadow=false;
  return {ctx:canvas.getContext('2d'), texture};
}

// A cantilevered examination table with a scanning ring on sliding chrome rails.
function operatingTable(scene) {
  const foot=disc(scene,graphite,-.35,.12,.04,.77,.20);foot.scale.x=1.37;
  disc(scene,chrome,-.38,.32,0,.34,.39);
  disc(scene,grape,-.38,.64,0,.26,.39);
  const springPoints=Array.from({length:65},(_,i)=>{
    const angle=i*tau/16;
    return [-.38+.295*Math.cos(angle),.42+i/142,.295*Math.sin(angle)];
  });
  pipe(scene,chrome,springPoints,.028);
  const bed=group(scene,0,0,0);
  box(bed,chrome,0,.94,0,3.3,.15,1.43,.14);
  box(bed,graphite,0,1.07,0,3.36,.17,1.49,.14);
  for(const [x,w] of [[-1.23,.59],[-.20,1.39],[1.04,.91]]){
    box(bed,grape,x,1.18,0,w,.12,1.25,.084);
  }
  for(let i=0;i<7;i++)box(bed,i===2?lime:ice,-1.27+i*.145,1.055,.747,.072,.039,.014,.007);
  pipe(scene,chrome,[[-1.46,.96,-.42],[-1.7,1.3,-.61],[-1.75,2.49,-.62],[-1.54,2.85,-.57],[-1.02,2.90,-.54]],.065);
  const track=box(scene,graphite,-.53,2.9,-.55,1.53,.12,.19,.06);
  box(track,chrome,0,-.08,0,1.43,.035,.13);
  const scanner=group(scene,-.79,2.81,-.52);
  pipe(scanner,chrome,[[0,0,0],[.08,-.08,.14],[.24,-.14,.40]],.043);
  const iris=group(scanner,.3,-.14,.50);
  iris.rotation.x=1.18;
  ring(iris,chrome,0,0,0,.42,.067);
  ring(iris,graphite,0,0,.026,.337,.048);
  ring(iris,lime,0,0,.068,.349,.019);
  return phase => {
    const scan=beat(phase,.03,.22,.36);
    const impact=beat(phase,.53,.61,.75);
    bed.position.y=-.10*impact;
    scanner.position.x=-.93+.94*scan;
    iris.rotation.z=.14-.29*scan;
    return {scan,bedY:bed.position.y};
  };
}

// A plum CRT with a curved shell, side gills and a pixel-chain on green phosphor.
function linkTerminal(scene) {
  const crt=group(scene,-.77,0,-.13);crt.rotation.y=.22;
  const base=disc(crt,chrome,0,.11,-.01,.75,.17);base.scale.x=1.17;
  disc(crt,rubber,0,.22,-.02,.43,.14);
  const caseBody=group(crt,0,.24,0);
  const dome=mesh(caseBody,new T.SphereGeometry(1,48,32),grape,0,.82,-.36);
  dome.scale.set(1.18,.88,.98);
  box(caseBody,chrome,0,.81,.41,1.97,1.53,.26,.22);
  box(caseBody,graphite,0,.82,.54,1.91,1.46,.29,.20);
  box(caseBody,rubber,0,.86,.695,1.60,1.10,.068,.12);
  const {ctx,texture}=display(caseBody,0,.87,.733,1.46,.98);
  for(let j=0;j<4;j++){
    const z=.18-j*.14;
    pipe(caseBody,ice,[[.86,.48,z],[1.08,.68,z-.02],[1.11,.87,z-.03],[1.00,1.18,z-.04]],.021);
  }
  box(caseBody,lime,-.63,.25,.689,.105,.025,.025);
  const knob=disc(caseBody,chrome,.60,.25,.7,.068,.065);knob.rotation.x=Math.PI/2;
  pipe(scene,rubber,[[-1.05,.29,-.79],[-1.72,.08,-.93],[-1.99,.031,-.48],[-1.71,.029,.33],[-1.92,.033,.61]],.031);
  function link(x,y) {
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(-.58);
    ctx.lineWidth=7;ctx.strokeStyle='#d0ff46';ctx.beginPath();ctx.roundRect(-21,-10,42,20,9);ctx.stroke();ctx.restore();
  }
  return phase=>{
    const connect=beat(phase,.17,.34,.81);
    const hit=beat(phase,.29,.34,.48);
    caseBody.rotation.z=-.079*hit;
    ctx.fillStyle='#101d16';ctx.fillRect(0,0,192,128);
    ctx.strokeStyle='#30452f';ctx.lineWidth=1;
    for(let y=12;y<128;y+=16){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(192,y);ctx.stroke();}
    link(47+39*connect,69-3*connect);link(145-38*connect,53+4*connect);
    ctx.fillStyle='#b8ec62';ctx.globalAlpha=.23;
    ctx.fillRect(0,Math.floor(phase*148)-11,192,5);
    ctx.globalAlpha=1;
    for(let i=0;i<7;i++){ctx.fillStyle=i<2+Math.round(5*connect)?'#abd85a':'#34402b';ctx.fillRect(12+i*6,110,4,3);}
    texture.needsUpdate=true;
    return {hit,connect};
  };
}

// A road-case broadcast desk. The mic swings toward the paper bag as its VU meters jump.
function radioDesk(scene) {
  for(const x of [-1.35,1.35]){
    pipe(scene,chrome,[[x,.89,-.42],[x,.25,-.46],[x,.09,-.2],[x,.09,.35],[x,.24,.5],[x,.89,.5]],.067);
  }
  box(scene,graphite,0,.98,0,3.56,.32,1.55,.13);
  box(scene,chrome,0,1.15,0,3.60,.065,1.58,.05);
  box(scene,grape,0,1.21,0,3.52,.083,1.50,.062);
  for(const x of [-1.65,1.65])box(scene,chrome,x,1.01,.77,.19,.26,.075,.032);
  pipe(scene,chrome,[[-.50,1,.79],[-.46,.88,.91],[-.28,.86,.95],[.28,.86,.95],[.46,.88,.91],[.50,1,.79]],.026);
  const deck=group(scene,-.84,1.27,.03);
  deck.rotation.x=-.12;
  box(deck,graphite,0,.05,0,1.54,.17,1.02,.10);
  const platter=disc(deck,chrome,-.26,.15,.01,.35,.045);
  disc(platter,rubber,0,.034,0,.296,.032);
  disc(platter,ice,0,.060,0,.13,.022);
  box(platter,lime,.225,.055,0,.083,.015,.031,.004);
  for(let i=0;i<3;i++){
    box(deck,rubber,.24+i*.14,.15,.13,.039,.03,.45);
    box(deck,ceramic,.24+i*.14,.19,.05+.09*Math.sin(i*2),.10,.055,.082,.015);
  }
  for(let i=0;i<4;i++)box(deck,i===0?vermilion:ice,-.55+.16*i,.17,.36,.097,.022,.061);
  const vu=group(scene,-.85,1.62,-.49);vu.rotation.x=-.14;
  box(vu,graphite,0,0,0,1.45,.50,.16,.08);
  const screen=display(vu,0,0,.088,1.25,.34);
  const base=group(scene,1.55,1.27,.36);
  disc(base,graphite,0,.04,0,.17,.09);
  pipe(base,chrome,[[0,.05,0],[0,.62,0],[-.10,.76,.02]],.039);
  const arm=group(base,-.10,.76,.02);
  pipe(arm,chrome,[[0,0,0],[-.12,.23,.04],[-.26,.30,.12],[-.37,.26,.19]],.038);
  const capsule=group(arm,-.46,.26,.21);capsule.rotation.z=-1.02;
  box(capsule,graphite,0,0,0,.24,.43,.22,.10);
  for(let i=0;i<6;i++)box(capsule,chrome,0,.016+i*.029,.109,.178,.013,.012,.004);
  box(capsule,vermilion,0,-.11,.109,.038,.028,.014,.005);
  return phase=>{
    const mic=beat(phase,.13,.32,.70);
    const answer=beat(phase,.33,.50,.85);
    arm.rotation.y=-.34*mic;arm.rotation.z=.48*mic;
    platter.rotation.y=-tau*phase;
    const {ctx,texture}=screen;ctx.fillStyle='#111714';ctx.fillRect(0,0,192,128);
    for(let col=0;col<18;col++){
      const level=1+Math.round((.16+answer*.80)*8*(.48+.52*Math.abs(Math.sin(col*.91+phase*tau*3))));
      for(let row=0;row<level;row++){ctx.fillStyle=row>6?'#ff6347':'#c6ff3d';ctx.fillRect(8+col*10,108-row*11,7,8);}
    }
    texture.needsUpdate=true;
    return {mic,answer};
  };
}

export async function setupScene(canvas,step) {
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(720,480,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(studio,.033).texture;scene.environmentIntensity=.81;
  pmrem.dispose();studio.dispose();
  scene.add(new T.HemisphereLight('#fdf9ef','#a3a1bc',.69));
  const key=new T.DirectionalLight('#fff1db',2.15);key.position.set(-2.1,8,2.7);key.castShadow=true;
  key.shadow.mapSize.set(768,768);key.shadow.radius=6;key.shadow.blurSamples=9;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:18});
  key.shadow.normalBias=.012;key.shadow.bias=-.00015;scene.add(key);
  const rim=new T.DirectionalLight('#d5ceff',1.65);rim.position.set(3,2.5,-2.7);scene.add(rim);
  const ground=mesh(scene,new T.PlaneGeometry(50,50),new T.ShadowMaterial({color:'#373041',opacity:.12}),0,0,0);
  ground.rotation.x=-Math.PI/2;ground.castShadow=false;
  const make=step==='make', link=step==='link';
  const prop=make?operatingTable(scene):link?linkTerminal(scene):radioDesk(scene);
  const id=make?'gelatinous-slime':link?'wireclip':'paperbag';
  const actor=await loadCastMember(id,make?1.23:link?1.96:1.38,make?'happy':link?'hype':'wave');
  const pivot=group(scene,make?.31:link?1.25:.53,make?1.247:link?.013:1.257,make?.05:link?.05:.02);
  pivot.add(actor.root);
  const gel=make?introJelly(actor.root):null;gel?.usePortrait(true);
  const center=make?1.69:link?.97:1.26;
  const height=make?4.19:link?3.20:3.66;
  const camera=new T.OrthographicCamera(-height*.75,height*.75,height/2,-height/2,.1,60);
  camera.position.set(4.4,center+3.9,8.2);camera.lookAt(0,center,0);camera.updateMatrixWorld();
  return phase=>{
    const theta=tau*phase, cue=prop(phase);
    // An authored pose is sampled forward then back across the seam of each loop.
    actor.mixer.setTime(actor.duration*(1-Math.cos(theta))*.5);
    if(make){
      const brace=beat(phase,.08,.25,.34), jump=beat(phase,.27,.42,.58), land=beat(phase,.52,.61,.73);
      const squash=.27*brace+.19*land-.17*jump;
      pivot.position.set(.31+.38*jump,1.247+cue.bedY+.46*jump,.05);
      pivot.scale.set(1+squash*.55,1-squash,1+squash*.46);
      pivot.rotation.z=-.09*jump+.045*land;
      pivot.rotation.y=.26+.15*cue.scan;
      gel.drawDepth(renderer,scene,camera);
    }else if(link){
      const coil=beat(phase,.13,.23,.34),hop=beat(phase,.22,.34,.47);
      pivot.position.set(1.25-.20*hop,.013+.27*hop,.05);
      pivot.rotation.z=.14*coil+.26*hop-.08*beat(phase,.44,.50,.65);
      pivot.rotation.y=.27-.33*cue.connect;
      pivot.scale.set(1,1-.105*coil+.065*hop,1);
    }else{
      const dodge=beat(phase,.18,.34,.46), reply=beat(phase,.39,.58,.81);
      pivot.rotation.z=-.21*dodge+.16*reply;
      pivot.rotation.y=.24+.38*reply;
      pivot.position.y=1.257+.085*reply;
    }
    renderer.render(scene,camera);
  };
}
