import { MathUtils, Vector2 } from 'three';
import type { SourcePointer } from './pointer';

/** A nearby pointer depresses the crest and pushes a broad lobe out on the opposite side.
 * Remember where the animal was approached, so its own retreat cannot repeatedly retrigger it. */
export function createDuckReflex() {
  const approachedAt = new Vector2();
  const away = new Vector2();
  let hovering = false, strength = 0, target = 0;

  function sense(pointer:SourcePointer | undefined, center:Vector2, halfWidth:number, halfHeight:number) {
    target=0;
    if (!pointer) { hovering=false; return; }
    if (hovering && center.distanceToSquared(approachedAt)>1.8**2) hovering=false;
    const origin=hovering?approachedAt:center;
    const dx=(pointer.u*2-1)*halfWidth-origin.x;
    const dy=(1-pointer.v*2)*halfHeight-(origin.y-.08);
    const proximity=Math.hypot(dx/1.50,dy/.96);
    if (proximity>(hovering?1.22:1.0)) { hovering=false; return; }
    if (!hovering) {
      approachedAt.copy(center);
      // For a pointer squarely over the crest, recoil toward the available space.
      away.set(center.x<0?1:-1,center.y<0?.35:-.35).normalize();
      hovering=true;
    }
    const distance=Math.hypot(dx,dy);
    if (distance>.10) away.set(-dx/distance,-dy/distance);
    target=.54+.46*(1-MathUtils.smoothstep(proximity,.18,1.22));
  }
  function step(dt:number) {
    // ease into the duck instead of snapping flat the instant a cursor arrives
    strength=MathUtils.damp(strength,target,target>strength?5:1.75,dt);
  }
  // Smooth lift along the retreating shoulder, sampled across the original continuous skin.
  function shoulder(x:number) {
    const lateral=Math.abs(away.x)>.20?Math.sign(away.x):.25;
    return strength*Math.exp(-((x-lateral*.72)**2)/.29);
  }
  return {sense,step,shoulder,away,get strength(){return strength}};
}
