import { Quaternion, Vector3, type Object3D } from 'three';

export interface BendSpring {
  node: string;
  frequencyHz: number;
  dampingRatio: number;
  gain: number;
}

/** Restore the authored pose before sampling the mixer, then add a damped angular deflection. */
export function secondaryMotion(specs: BendSpring[], resolve: (name:string)=>Object3D) {
  const bends = specs.map(spec => ({
    ...spec, bone:resolve(spec.node), rest:new Quaternion(), angle:0, velocity:0,
    omega:2*Math.PI*spec.frequencyHz,
  }));
  const rotation = new Quaternion(), up = new Vector3(), facing = new Vector3(), perturbation = new Quaternion();
  const axis = new Vector3(0,0,1);
  let lastDrive: number | undefined, lastSpeed=0, applied=false;
  function restore() {
    if (applied) for (const bend of bends) bend.bone.quaternion.copy(bend.rest);
    applied=false;
  }
  function step(driver:Object3D, dt:number, impulse:boolean) {
    driver.getWorldQuaternion(rotation);
    up.set(0,1,0).applyQuaternion(rotation);
    facing.set(0,0,1).applyQuaternion(rotation);
    const drive=Math.atan2(up.x,up.y) + .44*Math.atan2(facing.x,facing.z);
    const speed = lastDrive === undefined || dt<.001 ? 0 : Math.max(-8,Math.min(8,(drive-lastDrive)/dt));
    const acceleration=Math.max(-80,Math.min(80,(speed-lastSpeed)/Math.max(dt,.008)));
    lastDrive=drive;
    lastSpeed=speed;
    const count=Math.max(1,Math.ceil(dt*120)), h=dt/count;
    for (const bend of bends) {
      bend.rest.copy(bend.bone.quaternion);
      if (impulse) bend.velocity+=2.1*bend.gain;
      for (let i=0;i<count;i++) {
        const force=-bend.omega*bend.omega*bend.angle - 2*bend.dampingRatio*bend.omega*bend.velocity;
        bend.velocity+=h*(force-.31*bend.gain*acceleration);
        bend.angle=Math.max(-.45,Math.min(.45,bend.angle+h*bend.velocity));
      }
      perturbation.setFromAxisAngle(axis,bend.angle);
      bend.bone.quaternion.multiply(perturbation);
    }
    applied=true;
  }
  return { restore, step };
}
