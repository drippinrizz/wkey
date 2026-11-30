// Render a locked-off group portrait with a whole idle cycle per actor and a seamless loop.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { lineupFraming } from '../../apps/web/src/components/site/lineup-framing.ts';
import { loadCastMember } from './cast-portraits.mjs';

const cast = [
  { id: 'toast', height: 1.84, yaw: .11, phase: .08 },
  { id: 'paperbag', height: 1.74, yaw: -.13, phase: .53 },
  { id: 'wireclip', height: 1.91, yaw: .14, phase: .32 },
  { id: 'gelatinous-slime', height: 1.39, yaw: -.16, phase: .74 },
];
function furnish(scene, portrait) {
  const paint = color => new T.MeshBasicMaterial({color, toneMapped:false});
  const wall=paint('#baf136'), floor=paint('#bff638'), step=paint('#b5eb32');
  function box(material, x, y, z, width, height, depth) {
    const mesh=new T.Mesh(new T.BoxGeometry(width,height,depth),material);
    mesh.position.set(x,y,z);
    scene.add(mesh);
  }
  box(wall,0,3,-3.3,34,10,.1);
  box(floor,0,.1,-.1,34,.2,16);
  if(portrait){
    box(step,0,.88,-2.28,34,1.37,3.92);
    box(floor,0,1.563,-2.28,34,.014,3.92);
  }

  // A shallow ceiling batten and two diffusers pick up just enough light
  // to read from below. The room's paint stays the site green.
  const housing=paint('#a9d734'), diffuser=paint('#ecffbf');
  for(const side of [-1,1]){
    const x=side*(portrait?1.57:2.63), y=portrait?4.05:2.75, z=-1.92;
    const width=portrait?1.16:1.48;
    box(housing,x,y,z,width,.052,.38);
    for(const offset of [-.115,.115])box(diffuser,x,y-.034,z+offset,width-.09,.025,.076);
  }
}

export async function groupPortrait(canvas, portrait, empty = false) {
  const shot=portrait?lineupFraming.tall:lineupFraming.wide;
  const {width:w,height:h}=shot;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(w,h,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), studio=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
  scene.environment=generator.fromScene(studio,.045).texture; scene.environmentIntensity=.56;
  generator.dispose();studio.dispose();
  scene.background=new T.Color('#baf136');
  furnish(scene,portrait);
  scene.add(new T.HemisphereLight('#f5efcd','#465c48',1.1));
  const key=new T.DirectionalLight('#ffe4bb',2.65);
  key.position.set(-3.5,6,4.8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-6,right:6,bottom:-5,top:5,near:.2,far:19});
  key.shadow.normalBias=.009;key.shadow.bias=-.00025;scene.add(key);
  const rim=new T.DirectionalLight('#c1fda3',2.25);rim.position.set(2.8,3,-2.1);scene.add(rim);
  const actors=await Promise.all(cast.map(member=>loadCastMember(member.id,member.height,'idle')));
  actors.forEach(({root},i)=>{
    const [x,y,z]=shot.marks[i];root.position.x=x;root.position.y+=y;root.position.z=z;
    root.rotation.y=cast[i].yaw;scene.add(root);
    root.visible = !empty;
    const contact=new T.Mesh(new T.PlaneGeometry(i===2?1.05:1.81,.91),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;void main(){float d=length(2.*(st-.5));gl_FragColor=vec4(.26,.38,.045,.26*(1.-smoothstep(.0,1.,d)));}',
    }));
    contact.rotation.x=-Math.PI/2;contact.position.set(x,y+.004,z);scene.add(contact);
  });
  const camera=new T.PerspectiveCamera(shot.fov,w/h,.03,40);
  camera.position.set(0,shot.cameraY,shot.cameraZ);
  camera.lookAt(0,shot.lookY,-.10);
  return phase=>{
    actors.forEach(({mixer,duration},i)=>mixer.setTime(((phase+cast[i].phase)%1)*duration));
    renderer.render(scene,camera);
  };
}
