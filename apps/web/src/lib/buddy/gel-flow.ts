import { MathUtils, Vector2, Vector4 } from 'three';
import type { SourcePointer } from './pointer';
import type { HomeCorner } from './placement';
import { createDuckReflex } from './gel-lobe';

// Material particles sampled through a frontal section of the artist's volume in camera units.
// The wide lower row carries the skirt. The smaller upper pool feeds the moving crest.
const SECTION = [
  [-1.16,-.55],[-.61,-.65],[.02,-.65],[.63,-.59],[1.17,-.47],
  [-.90,-.12],[-.38,-.14],[.19,-.13],[.79,-.13],
  [-.68,.35],[-.16,.33],[.42,.25],[-.47,.62],[.02,.55],
] as const;

export const GEL_PARTICLES = SECTION.length;
const clamp = MathUtils.clamp;

export interface FlowBounds {
  halfWidth: number;
  halfHeight: number;
  fullSource: boolean;
  sleeping: boolean;
  pointer?: SourcePointer;
  homeCorner?: HomeCorner;
  /** where its legs are taking it along the home row, as a fraction of the source width (locomotion.ts) */
  roamX?: number;
}

/** A driven viscoelastic section. Adjacent particles exchange tension and momentum.
 * The skin uses the same compact influence field as its face landmarks. */
export function createGelFlow() {
  const particles = SECTION.map(([x,y])=>({ x, y, vx:0, vy:0, ax:0, ay:0, fill:1, pressure:0, exchanged:0 }));
  const links: {i:number; j:number; length:number}[] = [];
  for (let i=0;i<particles.length;i++) {
    for (let j=i+1;j<particles.length;j++) {
      const length=Math.hypot(SECTION[i][0]-SECTION[j][0], SECTION[i][1]-SECTION[j][1]);
      if (length<.82) links.push({i,j,length});
    }
  }
  const field = SECTION.map(([x,y])=>new Vector4(x,y,0,0));
  const depth = new Float32Array(particles.length).fill(1);
  const center = new Vector2(), limits = new Vector2(100,100);
  const drive = new Vector2(), direction = new Vector2(1,0);
  const reflex=createDuckReflex();
  let started=false, phase=0, kick=0, kickSpeed=0;
  function step(dt:number,energy:number,impulse:boolean,bounds:FlowBounds,resonance:number) {
    const w=bounds.halfWidth, h=bounds.halfHeight;
    limits.set(bounds.fullSource?w:100,bounds.fullSource?h:100);
    const corner=bounds.homeCorner??'bottom-left';
    // Leave breathing room around the actual optical body on a full-game source. The
    // portrait avatar frame retains more vertical padding around the lower third.
    const verticalMargin=.030+.045*(1-MathUtils.smoothstep(w/h,.89,1.75));
    const homeX=!bounds.fullSource?0:bounds.roamX!==undefined?(2*bounds.roamX-1)*w
      :(corner.endsWith('left')?-1:1)*Math.max(0,w*.94-1.26);
    const homeY=bounds.fullSource?(corner.startsWith('top')?1:-1)*Math.max(0,h*(1-2*verticalMargin)-.80):0;
    if (!started) {
      drive.set(homeX,homeY);
      center.copy(drive);
      for (const p of particles) { p.x+=drive.x; p.y+=drive.y; }
      started=true;
    }
    reflex.sense(bounds.sleeping?undefined:bounds.pointer,center,w,h);
    const rate=bounds.sleeping?.28:.82+.37*energy;
    // A reaction nudges the body; it never slams it (Cam 2026-11-29: keep the geometry kind).
    if (impulse) kickSpeed=clamp(kickSpeed+1.5,-2,2.2);
    const steps=Math.max(1,Math.ceil(dt*100)), tick=dt/steps;
    for (let sub=0;sub<steps;sub++) {
      phase+=tick*rate;
      reflex.step(tick);
      kickSpeed-=tick*(resonance*resonance*kick+7*kickSpeed);
      kick+=tick*kickSpeed;
      const t=phase;
      const duck=reflex.strength;
      const gx=homeX+.055*Math.sin(t*.57)+.58*duck*reflex.away.x;
      const gy=homeY+.032*Math.sin(t*.72)+.38*duck*reflex.away.y;
      const travelX=clamp(gx,bounds.fullSource?-w+1.10:-.24,bounds.fullSource?w-1.10:.24)-drive.x;
      const travelY=clamp(gy,bounds.fullSource?-h+.67:-.16,bounds.fullSource?h-.67:.16)-drive.y;
      const distance=Math.hypot(travelX,travelY);
      const maxSpeed=Math.max(1.40,.72*Math.max(w,h))+.65*duck;
      const traction=Math.min(2.1+4.1*duck,maxSpeed/Math.max(.001,distance));
      const dx=traction*travelX, dy=traction*travelY;
      drive.x+=dx*tick; drive.y+=dy*tick;
      const side=bounds.fullSource?clamp((Math.abs(drive.x)+1.2-w)*2.0,0,1):0;
      const cap=bounds.fullSource?clamp((Math.abs(drive.y)+.82-h)*2.5,0,1):0;
      if (distance>.06) {
        const blend=1-Math.exp(-tick*5);
        direction.x+=(travelX/distance-direction.x)*blend;
        direction.y+=(travelY/distance-direction.y)*blend;
      }
      for (let i=0;i<particles.length;i++) {
        const p=particles[i], [x,y]=SECTION[i];
        const front=clamp(.5+.45*(x*direction.x+1.7*y*direction.y),0,1);
        const skirt=clamp((.45-y)/1.05,0,1);
        const wave=Math.sin(.76*t-2.9*x-1.45*y);
        const roll=Math.sin(.68*t+2.2*x-3.1*y);
        const bulge=reflex.shoulder(x);
        // The surface waves are kept small: large ones drag the skin around and smear the refractions.
        const restX=x*(1+.35*cap-.16*side+.10*duck)+(.032+.05*skirt)*wave+.022*Math.sin(2*t+3.8*y)
                    +x*(.028*roll-.16*kick)+.11*bulge*reflex.away.x;
        const restingY=y*(1+.54*side-.21*cap)+(.02+.028*(1-skirt))*roll+.028*Math.sin(2.2*t-3*x)*skirt
                    +(y+.30)*(.12*Math.cos(2.9*x-.74*t)+.45*(p.fill-1))+(.14+y*.45)*kick;
        // Keep the meniscus on its feet while the crest drains into the far shoulder.
        const restY=(restingY+.57)*(1-.24*duck)-.57+.10*bulge;
        // Equal and opposite transfers keep the mass constant as the far shoulder fills.
        p.pressure=p.fill+.34*Math.cos(2.9*x-.74*t+1.2*y)
            +.28*(side*Math.sign(drive.x)*x+cap*Math.sign(drive.y)*y)-.40*bulge;
        p.exchanged=0;
        const elasticity=18+16*front+26*duck, drag=6.1+2.5*front+5*duck;
        const lead=(front*front-.38)*.06;
        p.ax=elasticity*(drive.x+restX+dx*lead-p.x)-drag*p.vx;
        p.ay=elasticity*(drive.y+restY+dy*lead-p.y)-drag*p.vy;
        if (bounds.fullSource) {
          // Rejected normal pressure becomes tangential spreading along each contacted wall.
          const wallX=Math.max(0,Math.abs(p.x)+.18-w);
          const wallY=Math.max(0,Math.abs(p.y)+.15-h);
          // Soft tangential spread only: a stronger spread drags the skirt into a long tail along the floor.
          p.ax+=-Math.sign(p.x)*wallX*125+Math.tanh(x*3)*wallY*18;
          p.ay+=-Math.sign(p.y)*wallY*125+Math.tanh(y*3)*wallX*18;
        }
      }
      for (const link of links) {
        const a=particles[link.i], b=particles[link.j];
        const x=b.x-a.x,y=b.y-a.y,length=Math.max(.001,Math.hypot(x,y));
        // Cohesion is softer under extension. A compressed neighborhood resists losing volume.
        const scale=(length-link.length)*(length<link.length?31:12)/length;
        const fx=x*scale+.9*(b.vx-a.vx),fy=y*scale+.9*(b.vy-a.vy);
        a.ax+=fx; a.ay+=fy; b.ax-=fx; b.ay-=fy;
        const transfer=(a.pressure-b.pressure)*.85*tick;
        a.exchanged-=transfer;b.exchanged+=transfer;
      }
      for (const p of particles) {
        p.fill+=p.exchanged;
        p.vx=clamp(p.vx+tick*p.ax,-9,9); p.vy=clamp(p.vy+tick*p.ay,-9,9);
        p.x+=p.vx*tick; p.y+=p.vy*tick;
      }
    }
    center.set(0,0);
    for (let i=0;i<particles.length;i++) {
      center.x+=particles[i].x-SECTION[i][0];center.y+=particles[i].y-SECTION[i][1];
    }
    center.multiplyScalar(1/particles.length);
    for (let i=0;i<particles.length;i++) {
      field[i].z=particles[i].x-field[i].x-center.x;
      field[i].w=particles[i].y-field[i].y-center.y;
      depth[i]=particles[i].fill;
    }
  }
  function warpLandmark(x:number,y:number,out:Vector2) {
    const localX=x-center.x,localY=y-center.y;
    let sum=0,dx=0,dy=0;
    for (const p of field) {
      const a=localX-p.x,b=localY-p.y;
      const weight=1/(.045+a*a+1.65*b*b)**2;
      sum+=weight;dx+=weight*p.z;dy+=weight*p.w;
    }
    out.set(softBoundary(x+dx/sum,limits.x),softBoundary(y+dy/sum,limits.y));
  }
  return {field,depth,center,limits,step,warpLandmark,get phase(){return phase},get kick(){return kick}};
}

function softBoundary(value:number,limit:number) {
  const edge=limit-.065, band=.33, t=Math.abs(value)-(edge-band);
  return t<=0?value:Math.sign(value)*(edge-band*Math.exp(-t/band));
}
