import { MathUtils, Vector2, Vector4 } from 'three';
import type { SourcePointer } from './pointer';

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
  roaming: boolean;
  sleeping: boolean;
  pointer?: SourcePointer;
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
  let started=false, phase=0, kick=0, kickSpeed=0, reachAge=3, lastPointerX=NaN, lastPointerY=NaN;
  let leader=0, reachX=0,reachY=0;
  function step(dt:number,energy:number,impulse:boolean,bounds:FlowBounds,resonance:number) {
    const w=bounds.halfWidth, h=bounds.halfHeight;
    limits.set(bounds.roaming?w:100,bounds.roaming?h:100);
    if (!started) {
      drive.set(bounds.roaming?-.08*w:0,bounds.roaming?-.44*h:0);
      for (const p of particles) { p.x+=drive.x; p.y+=drive.y; }
      started=true;
    }
    const pointer=bounds.sleeping?undefined:bounds.pointer;
    if (pointer && bounds.roaming) {
      const x=clamp(2*pointer.u-1,-1,1)*w,y=clamp(1-2*pointer.v,-1,1)*h;
      if (!Number.isFinite(lastPointerX)||Math.hypot(x-lastPointerX,y-lastPointerY)>.85) {
        reachX=x-drive.x;reachY=y-drive.y;
        const d=Math.hypot(reachX,reachY),scale=Math.min(2.45,d)/Math.max(d,.001);
        reachX*=scale;reachY*=scale;
        let best=-Infinity;
        for (let i=0;i<SECTION.length;i++) {
          const projection=SECTION[i][0]*reachX+1.3*SECTION[i][1]*reachY;
          if (projection>best) { best=projection;leader=i; }
        }
        lastPointerX=x;lastPointerY=y;reachAge=0;
      }
    } else lastPointerX=NaN;
    const rate=bounds.sleeping?.28:.82+.37*energy;
    if (impulse) kickSpeed=clamp(kickSpeed+3.8,-4,5);
    const steps=Math.max(1,Math.ceil(dt*100)), tick=dt/steps;
    for (let sub=0;sub<steps;sub++) {
      phase+=tick*rate;
      reachAge+=tick;
      kickSpeed-=tick*(resonance*resonance*kick+4.5*kickSpeed);
      kick+=tick*kickSpeed;
      const t=phase;
      // The free crawl alternates a leading shoulder, then transfers material forward from the tail.
      const homeX=bounds.roaming?w*(-.08+.54*Math.sin(t*.070)+.09*Math.sin(t*.095)):0;
      const homeY=bounds.roaming?h*(-.44+.22*Math.sin(t*.079)+.08*Math.sin(t*.085)):0;
      const gx=pointer?clamp((2*pointer.u-1)*w,-w,w):homeX;
      const gy=pointer?clamp((1-2*pointer.v)*h,-h,h):homeY;
      const travelX=clamp(gx,bounds.roaming?-w+.63:-.12,bounds.roaming?w-.63:.12)-drive.x;
      const travelY=clamp(gy,bounds.roaming?-h+.36:-.08,bounds.roaming?h-.36:.08)-drive.y;
      const distance=Math.hypot(travelX,travelY), maxSpeed=pointer?4.4+.08*w:1.8;
      const traction=Math.min(pointer?4.2:2.1,maxSpeed/Math.max(.001,distance))
        *(pointer?MathUtils.smoothstep(reachAge,.18,.82):1);
      const dx=traction*travelX, dy=traction*travelY;
      drive.x+=dx*tick; drive.y+=dy*tick;
      const side=bounds.roaming?clamp((Math.abs(drive.x)+1.2-w)*2.0,0,1):0;
      const cap=bounds.roaming?clamp((Math.abs(drive.y)+.82-h)*2.5,0,1):0;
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
        const nearLeader=(x-SECTION[leader][0])**2+1.4*(y-SECTION[leader][1])**2;
        const extension=pointer?Math.exp(-nearLeader/.21)*MathUtils.smoothstep(reachAge,0,.28)
                          *(1-MathUtils.smoothstep(reachAge,.70,1.6)):0;
        const restX=x*(1+.35*cap-.16*side) + (.12+.18*skirt)*wave + .09*Math.sin(2*t+3.8*y)
                    + x*(.09*roll-.25*kick)+reachX*extension;
        const restY=y*(1+.54*side-.21*cap) + (.06+.09*(1-skirt))*roll + .10*Math.sin(2.2*t-3*x)*skirt
                    +(y+.30)*(.50*Math.cos(2.9*x-.74*t)+.54*(p.fill-1))
                    + (.22+y*.7)*kick+reachY*extension;
        // A travelling compression pushes material into neighboring reservoirs. Every transfer
        // is equal and opposite, allowing a broad lobe to inflate while its trailing neck thins.
        p.pressure=p.fill+.52*Math.cos(2.9*x-.74*t+1.2*y)
            +.28*(side*Math.sign(drive.x)*x+cap*Math.sign(drive.y)*y);
        p.exchanged=0;
        // Differential drag advances a thin leading lobe while the rear mass is still anchored.
        const elasticity=10+24*front+36*extension, drag=4.5+3.6*front+2*extension;
        const lead=(front*front-.38)*.42;
        p.ax=elasticity*(drive.x+restX+dx*lead-p.x)-drag*p.vx;
        p.ay=elasticity*(drive.y+restY+dy*lead-p.y)-drag*p.vy;
        if (bounds.roaming) {
          // Rejected normal pressure becomes tangential spreading along each contacted wall.
          const wallX=Math.max(0,Math.abs(p.x)+.18-w);
          const wallY=Math.max(0,Math.abs(p.y)+.15-h);
          p.ax+=-Math.sign(p.x)*wallX*125+Math.tanh(x*3)*wallY*63;
          p.ay+=-Math.sign(p.y)*wallY*125+Math.tanh(y*3)*wallX*63;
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
    out.set(clamp(x+dx/sum,-limits.x+.008,limits.x-.008),clamp(y+dy/sum,-limits.y+.008,limits.y-.008));
  }
  return {field,depth,center,limits,step,warpLandmark,get phase(){return phase},get kick(){return kick}};
}
