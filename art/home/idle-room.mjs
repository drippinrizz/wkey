// Render a locked-off group portrait with a whole idle cycle per actor and a seamless loop.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { printWall } from './club-print.mjs';
import { loadCastMember } from './cast-portraits.mjs';

const cast = [
  { id: 'toast', height: 1.84, yaw: .11, phase: .08 },
  { id: 'paperbag', height: 1.74, yaw: -.13, phase: .53 },
  { id: 'wireclip', height: 1.91, yaw: .14, phase: .32 },
  { id: 'gelatinous-slime', height: 1.39, yaw: -.16, phase: .74 },
];
const finish = (color, metalness = .14, roughness = .65) =>
  new T.MeshStandardMaterial({color, metalness, roughness});

function furnish(scene, portrait) {
  const pine = finish('#0a211a'), trim = finish('#183b2c');
  const brass = finish('#c1cdc8', .91, .24), black = finish('#13241d'), porcelain = finish('#e9dcc0');
  function piece(geometry, material, x, y, z) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  }
  function panel(mat,x,y,z,w,h,d,r=.035) {
    return piece(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)),mat,x,y,z);
  }
  printWall(scene,'room',{width:portrait?6.25:13.4,height:portrait?5.4:4.8,x:0,y:2.2,z:-2.54,portrait});
  panel(trim,0,.21,-2.48,19,.42,.2);
  panel(brass,0,.44,-2.46,19,.022,.18);
  // Seeded surface grain stays fixed to the paint and felt between rendered frames.
  const fabric=document.createElement('canvas');fabric.width=256;fabric.height=256;
  const context=fabric.getContext('2d'), grain=context.createImageData(256,256);
  let seed=431;
  for(let i=0;i<grain.data.length;i+=4){
    seed=(1664525*seed+1013904223)>>>0;
    const shade=187+Math.floor(seed/4294967296*68);
    grain.data.set([shade,shade,shade,255],i);
  }
  context.putImageData(grain,0,0);
  const texture=new T.CanvasTexture(fabric);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(2,2);
  texture.colorSpace=T.SRGBColorSpace;
  const floor=finish('#132e24', .18, .72);
  floor.map=texture;
  panel(floor,0,-.16,0,20,.32,12);
  const deck=finish('#193831', .48, .39);
  deck.map=texture;deck.bumpMap=texture;deck.bumpScale=.006;
  const platform=(x,y,z,w,h,d)=>{
    panel(trim,x,y-h/2,z,w,h,d,.1);
    panel(brass,x,y-.063,z,w+.01,.025,d+.01);
    panel(deck,x,y-.022,z,w+.015,.044,d+.015);
    for(let i=.15;i<w-.13;i+=.12) panel(black,x-w/2+i,y-h*.56,z+d/2,.031,h*.43,.018);
  };
  platform(0,.2,.18,portrait?4.65:8.8,.2,2.1);
  if(portrait) platform(0,1.57,-1.04,4.48,1.37,1.52);

  for(const side of [-1,1]){
    const x=side*(portrait?2.52:4.82);
    panel(pine,x,1.05,-1.74,1.05,2.13,.66,.085);
    for(const [y,r] of [[.76,.39],[1.63,.21]]){
      const cone=piece(new T.CylinderGeometry(r,r,.1,64),black,x,y,-1.37);cone.rotation.x=Math.PI/2;
      piece(new T.TorusGeometry(r*.88,.014,8,56),brass,x,y,-1.30);
      const dome=piece(new T.SphereGeometry(r*.34,24,12),porcelain,x,y,-1.3);dome.scale.z=.4;
    }
  }
}

export async function groupPortrait(canvas, portrait, empty = false) {
  const [w,h] = portrait ? [864,1152] : [1536,864];
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(w,h,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), studio=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
  scene.environment=generator.fromScene(studio,.045).texture; scene.environmentIntensity=.56;
  generator.dispose();studio.dispose();
  scene.background=new T.Color('#152c24'); scene.fog=new T.FogExp2('#172d24',.040);
  furnish(scene,portrait);
  scene.add(new T.HemisphereLight('#f5efcd','#465c48',1.1));
  const key=new T.DirectionalLight('#ffe4bb',2.65);
  key.position.set(-3.5,6,4.8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-6,right:6,bottom:-5,top:5,near:.2,far:19});
  key.shadow.normalBias=.009;key.shadow.bias=-.00025;scene.add(key);
  const rim=new T.DirectionalLight('#c1fda3',2.25);rim.position.set(2.8,3,-2.1);scene.add(rim);
  const spots=portrait
    ? [[-.91,1.57,-.97],[.89,1.57,-1.05],[-.95,.20,.73],[.87,.20,.69]]
    : [[-2.98,.20,.04],[-.98,.20,-.12],[.96,.20,.18],[2.81,.20,-.03]];
  const actors=await Promise.all(cast.map(member=>loadCastMember(member.id,member.height,'idle')));
  actors.forEach(({root},i)=>{
    const [x,y,z]=spots[i];root.position.x=x;root.position.y+=y;root.position.z=z;
    root.rotation.y=cast[i].yaw;scene.add(root);
    root.visible = !empty;
    const contact=new T.Mesh(new T.PlaneGeometry(i===2?1.05:1.81,.91),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;void main(){float d=length(2.*(st-.5));gl_FragColor=vec4(.015,.031,.02,.44*(1.-smoothstep(.06,1.,d)));}',
    }));
    contact.rotation.x=-Math.PI/2;contact.position.set(x,y+.004,z);scene.add(contact);
  });
  const camera=new T.PerspectiveCamera(portrait?34.7:29.8,w/h,.03,40);
  camera.position.set(0,portrait?3.18:1.69,portrait?7.95:8.78);
  camera.lookAt(0,portrait?1.93:1.49,-.10);
  return phase=>{
    actors.forEach(({mixer,duration},i)=>mixer.setTime(((phase+cast[i].phase)%1)*duration));
    renderer.render(scene,camera);
  };
}
