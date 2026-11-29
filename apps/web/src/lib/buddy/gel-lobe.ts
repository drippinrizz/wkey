import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Mesh, Vector2, Vector3 } from 'three';
import type { Material, OrthographicCamera } from 'three';
import type { SourcePointer } from './pointer';

const RINGS = 33, SIDES = 16;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** A finite parcel of gel that leads a reach. The reservoir catches up, a stretched neck
 * pinches into a drop, and the tip drains back into the pool when the cursor stops. */
export function createGelLobe(material: Material) {
  const coordinates = new Float32Array(RINGS * SIDES * 3);
  const geometry = new BufferGeometry();
  const vertices = new Float32BufferAttribute(coordinates, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  const indices: number[] = [];
  for (let i = 0; i < RINGS-1; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a=i*SIDES+j, b=i*SIDES+(j+1)%SIDES;
      indices.push(a,b,a+SIDES,b,b+SIDES,a+SIDES);
    }
  }
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Leading meniscus';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const tip = new Vector2(), velocity = new Vector2(), goal = new Vector2();
  const base = new Vector3();
  let started = false, phase = 0;
  const ellipse = Array.from({length:SIDES}, (_,j) => {
    const angle = 2*Math.PI*j/SIDES;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });

  function step(dt: number, projectedPool: Vector3, camera: OrthographicCamera, pointer?: SourcePointer) {
    const w=camera.right, h=camera.top;
    const cx=projectedPool.x*w, cy=projectedPool.y*h;
    if (!started) { tip.set(cx,cy); started=true; }
    phase += dt;
    // The tip explores sooner than the bulk moves; at the destination it loses traction.
    if (pointer) {
      goal.set(clamp((pointer.u*2-1)*w,-w,w)-cx, clamp((1-pointer.v*2)*h,-h,h)-cy);
      goal.clampLength(0,1.95);
    } else {
      const pulse = Math.max(0,Math.sin(phase*.69-.7))**3;
      goal.set(1.3*pulse*Math.cos(phase*.43), .84*pulse*Math.sin(phase*.57));
    }
    goal.x += cx; goal.y += cy;
    const steps = Math.max(1, Math.ceil(dt*90));
    const hdt = dt/steps;
    for (let n=0;n<steps;n++) {
      const stiffness = pointer ? 98 : 28;
      const drag = pointer ? 18 : 8;
      velocity.x += ((goal.x-tip.x)*stiffness - drag*velocity.x)*hdt;
      velocity.y += ((goal.y-tip.y)*stiffness - drag*velocity.y)*hdt;
      tip.addScaledVector(velocity,hdt);
    }
    const dx=tip.x-cx, dy=tip.y-cy, distance=Math.hypot(dx,dy);
    const nx=dx/Math.max(.001,distance), ny=dy/Math.max(.001,distance);
    // Start beneath the skin, far enough inside for the join to disappear as the bud drains.
    const inset=.45*nx*nx+.15*ny*ny;
    const length=distance-inset;
    mesh.visible=length>.34;
    if (!mesh.visible) return;
    const bx=cx+nx*inset, by=cy+ny*inset;
    base.set(bx/w,by/h,projectedPool.z).unproject(camera);
    mesh.position.copy(base); mesh.quaternion.copy(camera.quaternion);
    const tension=clamp((length-.83)/.85,0,1);
    const bend=.14*Math.sin(phase*1.5)+.065*(velocity.x*ny-velocity.y*nx);
    const budRadius=.19+.09*tension;
    const joinSize=clamp(length/.60,0,1);
    for (let i=0;i<RINGS;i++) {
      const s=i/(RINGS-1);
      const curve=Math.sin(Math.PI*s)*clamp(bend,-.34,.34);
      const axisX=nx*length*s-ny*curve, axisY=ny*length*s+nx*curve;
      // A broad base, attenuating neck and pear-shaped bead share a single indexed skin.
      const head=clamp((s-.60)/.40,0,1);
      const bead=budRadius*Math.sqrt(Math.max(0,1-(head*2-1)**2));
      const neck=.23*(1-s)**1.5 + .063*(1-tension)*Math.sin(Math.PI*s);
      const pinch=1-tension**4*Math.exp(-(((s-.59)/.075)**2));
      const radius=joinSize*(Math.max(neck,bead)+.18*(1-s)**4)*pinch;
      for (let j=0;j<SIDES;j++) {
        const [lateral,forward]=ellipse[j];
        const breadth=radius*lateral;
        const x=clamp(bx+axisX-ny*breadth,-w+.008,w-.008);
        const y=clamp(by+axisY+nx*breadth,-h+.008,h-.008);
        vertices.setXYZ(i*SIDES+j,x-bx,y-by,radius*forward*.85 - .04 + .08*Math.sin(s*Math.PI));
      }
    }
    vertices.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  return { mesh, step, dispose: () => geometry.dispose() };
}
