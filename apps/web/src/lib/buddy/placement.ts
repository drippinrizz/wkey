export type HomeCorner = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
export interface HudRegion { x:number; y:number; w:number; h:number; confidence?:number; label?:string }
const corners: HomeCorner[] = ['bottom-left','bottom-right','top-left','top-right'];
export const homeForGameplay = (side?:'left'|'right'): HomeCorner => side === 'left' ? 'bottom-right' : 'bottom-left';
/** On-stream body size of the roaming gel in source pixels (Cam 2026-11-29: a third bigger than the first tuning). */
export const gelBodyPixels = (width:number, height:number) => Math.min(.52*width,.76*height,202+.14*width);

// Use the same world-to-source scale as the live orthographic camera, with room for a duck.
function obstruction(corner:HomeCorner, regions:HudRegion[], width:number, height:number) {
  const pixels = gelBodyPixels(width,height);
  const w = pixels/width + .025, h = pixels*.85/height + .035, inset = .023;
  const x = corner.endsWith('left') ? inset : 1-inset-w;
  const y = corner.startsWith('top') ? inset : 1-inset-h;
  let score = 0;
  for (const r of regions) {
    const confidence = r.confidence ?? 1;
    if (confidence < .4) continue;
    const overlap = Math.max(0, Math.min(x+w,r.x+r.w)-Math.max(x,r.x)) *
      Math.max(0, Math.min(y+h,r.y+r.h)-Math.max(y,r.y));
    score = Math.max(score, confidence * overlap / Math.max(.0015,Math.min(w*h,r.w*r.h)));
  }
  return score;
}

/** A clear corner stays home until a more readable location is observed. Times are receipt ms. */
export function createCornerPlanner(initial:HomeCorner = 'bottom-left') {
  let corner = initial, lastMove = -Infinity, latest = -Infinity;
  let pending: HomeCorner | undefined, since = 0;
  return {
    get corner() { return corner; },
    observe(regions:HudRegion[], atMs:number, width=1920, height=1080): HomeCorner {
      if (atMs < latest || width <= 0 || height <= 0) return corner;
      latest = atMs;
      const current = obstruction(corner, regions, width, height);
      if (current < .4 || atMs-lastMove < 3000) { pending=undefined; return corner; }
      const scores = corners.map(to => ({to, score:obstruction(to,regions,width,height),
        distance:Number(to.startsWith('top') !== corner.startsWith('top')) +
          Number(to.endsWith('left') !== corner.endsWith('left'))}));
      scores.sort((a,b) => a.score-b.score || a.distance-b.distance);
      const best = scores[0];
      if (current-best.score < .25) { pending=undefined; return corner; }
      if (current < .78) {
        if (pending !== best.to || atMs-since > 5000) { pending=best.to; since=atMs; return corner; }
        if (atMs-since < 200) return corner;
      }
      corner=best.to; lastMove=atMs; pending=undefined;
      return corner;
    },
  };
}
