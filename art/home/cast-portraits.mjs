// Offline miniature photography. Visitors play the finished shots with the browser's video decoder.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const shots = [
  { id: 'toast', mood: 'grumpy', wall: '#39483c', desk: '#525346', rim: '#ffad60', h: 1.78, station: .12 },
  { id: 'paperbag', mood: 'wave', wall: '#46615e', desk: '#677063', rim: '#c5ecd9', h: 1.7, station: .39 },
  { id: 'wireclip', mood: 'hype', wall: '#663b39', desk: '#5a4141', rim: '#f88368', h: 1.85, station: .63 },
  { id: 'gelatinous-slime', mood: 'happy', wall: '#204942', desk: '#34534e', rim: '#a4ee8c', h: 1.48, station: .88 },
];
const ease = t => { t = T.MathUtils.clamp(t,0,1); return t*t*(3-2*t); };
const mat = (color, metalness=.15, roughness=.65) => new T.MeshStandardMaterial({ color, metalness, roughness });
function add(parent, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function box(parent, m, x,y,z,w,h,d,r=.03) {
  return add(parent,new RoundedBoxGeometry(w,h,d,2,Math.min(r,h*.3,d*.3,w*.3)),m,x,y,z);
}
function cylinder(parent,m,x,y,z,r,h) {
  const o=add(parent,new T.CylinderGeometry(r,r,h,56),m,x,y,z); o.rotation.x=Math.PI/2; return o;
}
function wire(parent, m, points, radius) {
  return add(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),36,radius,8,false),m,0,0,0);
}
function deskGrain(photo) {
  const a=document.createElement('canvas');a.width=768;a.height=192;
  const c=a.getContext('2d');c.filter='grayscale(1) brightness(2.3) contrast(.86)';
  c.drawImage(photo,120,Math.floor(photo.height*.71),photo.width-240,Math.floor(photo.height*.17),0,0,768,192);
  const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.repeat.set(4,5);return tex;
}
function props(scene, i) {
  const brass=mat('#b69b68',.72,.37), dark=mat('#232622',.28,.5), cream=mat('#e1d5af',.08,.68);
  if(i===0){
    const oak=mat('#6b452f',.16,.69);
    box(scene,oak,1.06,1.16,-1.22,1.72,2.32,.64,.09);
    const pulse=cylinder(scene,dark,1.06,1.03,-.84,.61,.12);
    for(let j=0;j<5;j++){
      const ring=add(scene,new T.TorusGeometry(.54-j*.056,.012,8,64),j===0?brass:dark,1.06,1.03,-.76-j*.012);
      ring.receiveShadow=false;
    }
    const dome=add(scene,new T.SphereGeometry(.23,28,18),brass,1.06,1.03,-.78);dome.scale.z=.38;
    cylinder(scene,brass,1.06,1.92,-.87,.19,.11);
    for(const x of [.36,1.77]) for(const y of [.15,2.18]) cylinder(scene,brass,x,y,-.87,.032,.035);
    box(scene,dark,-1.4,.09,.64,1.56,.18,.94,.08);
    const disk=cylinder(scene,dark,-1.45,.198,.59,.44,.04);disk.rotation.x=0;
    const label=cylinder(scene,mat('#b85439'),-1.45,.223,.59,.14,.012); label.rotation.x=0;
    return t=>{pulse.position.z=-.84+.018*Math.sin(13*t);dome.scale.z=.38+.04*Math.sin(13*t);};
  }
  if(i===1){
    const sage=mat('#345752'), kraft=mat('#c1a072',0,.91), folder=mat('#90957c',0,.9);
    box(scene,sage,.87,.88,-1.26,2.45,1.76,.98,.045);
    for(const y of [.46,1.28]){
      box(scene,sage,.87,y,-.727,2.26,.71,.11);
      box(scene,brass,.87,y+.13,-.65,.55,.2,.035);
      box(scene,cream,.87,y+.13,-.626,.46,.127,.012,.006);
      wire(scene,brass,[[.59,y-.14,-.67],[.61,y-.13,-.56],[1.12,y-.13,-.56],[1.15,y-.14,-.67]],.025);
    }
    for(let j=0;j<6;j++){
      const f=box(scene,j%2?kraft:folder,.45+j*.11,1.85,-1.24+j*.061,.88,.56,.044,.013);f.rotation.z=.05*(j-2);
      box(scene,j%2?kraft:folder,.21+j*.12,2.16,-1.24+j*.061,.29,.1,.045);
    }
    const slip=box(scene,cream,-.71,.1,.43,.55,.012,.75,.006);
    for(let j=0;j<4;j++)box(scene,j%2?kraft:cream,-1.0,.022+j*.018,.53,.73,.016,.54).rotation.y=j*.045;
    return t=>{const k=Math.exp(-((t-1.5)**2)/.21);slip.rotation.z=.04+.20*k;slip.position.y=.10+.10*k;};
  }
  if(i===2){
    box(scene,mat('#8b4c3d'),1.05,1.03,-1.15,2.4,1.9,.32,.08);
    for(let j=0;j<6;j++){
      const x=.22+j*.33;
      cylinder(scene,brass,x,1.54,-.94,.096,.08);cylinder(scene,dark,x,1.54,-.86,.051,.09);
      cylinder(scene,dark,x,.66,-.94,.063,.06);
    }
    for(const [x,y,d,color] of [[.22,.52,.0,'#c44a31'],[.54,.28,.08,'#36372e'],[.87,.83,.14,'#e4b661']]){
      wire(scene,mat(color),[[x,1.54,-.78],[x,1.18,-.52+d],[x+.17,y,-.52+d],[x+.75,y+.03,-.51+d],[x+.98,1.16,-.60],[x+.98,1.54,-.78]],.033);
    }
    const plug=box(scene,dark,-.62,.07,.48,.29,.12,.16);
    wire(scene,mat('#a64936'),[[-1.9,.025,1.12],[-1.44,.04,.47],[-1.05,.035,.51],[-.69,.06,.48]],.035);
    return t=>{plug.rotation.z=.13*Math.exp(-((t-1.02)**2)/.09)*Math.sin(t*22);};
  }
  const crt=mat('#637469'), bezel=mat('#132c27'), phosphor=mat('#315946');
  box(scene,crt,1.08,.98,-1.28,1.98,1.72,.89,.17);
  box(scene,bezel,1.00,1.06,-.78,1.50,1.10,.18,.14);
  box(scene,phosphor,1.0,1.06,-.67,1.33,.94,.09,.11);
  const grid=mat('#4c7156');
  for(let j=1;j<9;j++)box(scene,grid,.38+j*.139,1.06,-.617,.006,.74,.006);
  for(let j=1;j<6;j++)box(scene,grid,1,.63+j*.142,-.617,1.15,.006,.006);
  const coords=new Float32Array(72*3), g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(coords,3));const line=new T.Line(g,new T.LineBasicMaterial({color:'#d5ffa2'}));line.frustumCulled=false;scene.add(line);
  for(const y of [.63,1.01]) cylinder(scene,brass,1.87,y,-.77,.071,.12);
  return t=>{for(let j=0;j<72;j++){const x=j/71;coords.set([.43+x*1.14,1.06+Math.sin(x*60+t*6)*(.025+.23*Math.exp(-((x-.54)**2)/.014)),-.60],3*j);}g.attributes.position.needsUpdate=true;};
}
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
  mixer.clipAction(clip).play();
  return {root, mixer, duration: clip.duration, scale};
}

export async function portrait(canvas,index, empty = false) {
  const shot=shots[index],scene=new T.Scene(), renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(1280,768,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const studio=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer),env=gen.fromScene(studio,.035);
  gen.dispose();studio.dispose();scene.environment=env.texture;scene.environmentIntensity=.66;
  scene.background=new T.Color(shot.wall);scene.fog=new T.Fog(shot.wall,5.4,13);
  const [actor,room]=await Promise.all([loadCastMember(shot.id,shot.h,shot.mood),new T.TextureLoader().loadAsync('/home/club/room.webp')]);
  const plate=document.createElement('canvas');plate.width=900;plate.height=510;
  const ctx=plate.getContext('2d'),im=room.image,win=im.width*.49,srcX=T.MathUtils.clamp(im.width*shot.station-win/2,0,im.width-win);
  ctx.filter='blur(4px) saturate(.48)';ctx.drawImage(im,srcX,125,win,545,-5,-5,910,520);ctx.filter='none';ctx.globalAlpha=.37;ctx.fillStyle=shot.wall;ctx.fillRect(0,0,900,510);
  const bg=new T.CanvasTexture(plate);bg.colorSpace=T.SRGBColorSpace;
  add(scene,new T.PlaneGeometry(13.7,7.76),new T.MeshBasicMaterial({map:bg}),-.1,2.0,-4.1);
  const desk=mat(shot.desk,.12,.79);desk.map=deskGrain(im);desk.bumpMap=desk.map;desk.bumpScale=.012;
  box(scene,desk,0,-.10,-.05,15,.20,8,.035);
  scene.add(new T.HemisphereLight('#fff4db','#5e6766',1.15));
  const key=new T.DirectionalLight('#ffe7c1',2.65);key.position.set(-3,5,3);key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:.3,far:13});
  key.shadow.normalBias=.008;key.shadow.bias=-.00025;scene.add(key);
  const rim=new T.DirectionalLight(shot.rim,2.9);rim.position.set(2.2,2.9,-2.1);scene.add(rim);
  const animateProps=props(scene,index), {root, mixer, duration, scale}=actor;
  root.position.x=.16;root.position.z=.13;scene.add(root);
  root.visible = !empty;
  const camera=new T.PerspectiveCamera(31,1280/768,.03,40);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.65,.88),new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'varying vec2 st;void main(){float r=length((st-.5)*2.);gl_FragColor=vec4(.03,.025,.02,.44*(1.-smoothstep(.02,1.,r)));}'}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(.16,.003,.13);scene.add(shadow);
  return function draw(time){
    const beat=ease(time/3.2), breath=Math.sin(time*2.3);
    mixer.setTime(Math.min(duration-.008,Math.max(0,time-.16)*duration/2.78));
    root.rotation.y=[.10,-.19,.19,-.16][index]+.09*Math.sin(time*1.27+.4*index);
    root.rotation.z=[.012,.022,.04,.019][index]*breath;
    if(index===3){root.scale.set(scale*(1+.024*breath),scale*(1-.035*breath),scale*(1+.018*breath));}
    animateProps(time);
    const dir=index%2?-1:1;
    camera.position.set(.65*dir+(.42-beat*.56)*dir,1.31+.18*(1-beat),4.95-.43*beat);
    camera.lookAt(-.58,.94,-.02);
    renderer.render(scene,camera);
  };
}
