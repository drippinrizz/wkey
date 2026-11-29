export interface ScreenPoint { x:number; y:number }
export interface SpeakerAnchors { crown:ScreenPoint; mouth:ScreenPoint; base:ScreenPoint }
const clamp = (v:number, low:number, high:number) => Math.max(low,Math.min(v,high));

/** Source-local CSS pixels. Each tip terminates at the speaker's projected silhouette. */
export function placeSpeech(anchors:SpeakerAnchors, width:number, height:number, panelW:number, panelH:number) {
  const gap=14, margin=6;
  const above=anchors.crown.y-gap-panelH;
  const below=anchors.base.y+gap;
  const roomBelow=height-margin-below;
  const flip=roomBelow >= panelH && (above < margin || anchors.base.y < height*.39);
  const tip=flip ? anchors.base : anchors.crown;
  const left=clamp(tip.x-panelW/2,margin,width-margin-panelW);
  const top=clamp(flip ? below : above,margin,height-margin-panelH);
  const tailX=clamp(tip.x-left, Math.min(14,panelW/2), Math.max(panelW/2,panelW-14));
  return {left,top,tailX,side:flip?'below':'above'} as const;
}
