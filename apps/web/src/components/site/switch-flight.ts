// The switch, the hole in the hero, and the camera use the same projection.
// Geometry is small enough to draw as vector paths while the preloaded club plays behind it.
type V = [number, number, number];
type XY = [number, number];
const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
export function ease(a: number, b: number, t: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
function rim(r: number, corner: number): XY[] {
  const points: XY[] = [];
  for (let i = 0; i < 4; i++) {
    const x = [1,-1,-1,1][i] * (r-corner), y = [1,1,-1,-1][i] * (r-corner);
    for (let j = 0; j < 5; j++) {
      const a = (i + j/4) * Math.PI/2;
      points.push([x+corner*Math.cos(a), y+corner*Math.sin(a)]);
    }
  }
  return points;
}
const shape = (pts: XY[]) => 'M' + pts.map(p => p.map(n => n.toFixed(2)).join(' ')).join('L') + 'Z';
const cross: XY[] = [[-3,-11],[3,-11],[3,-3],[11,-3],[11,3],[3,3],[3,11],[-3,11],[-3,3],[-11,3],[-11,-3],[-3,-3]];

export function buildFlight(group: SVGGElement, room: HTMLElement, initialYaw: number, unit: number) {
  const width = room.clientWidth, height = room.clientHeight;
  // Coordinates are in hundredths of one key width, with +z pointing out of the keyboard.
  let yaw=initialYaw, pitch=.89, camera=430, aim=0, bank=0;
  const focal=430, finalDistance=19 * focal * unit / (Math.max(width,height) * .79);
  const project = ([x,y,z]: V): XY => {
    const u=x*Math.cos(yaw)-y*Math.sin(yaw), v=x*Math.sin(yaw)+y*Math.cos(yaw);
    const dz=z-aim, depth=v*Math.sin(pitch)+dz*Math.cos(pitch);
    const scale=focal/Math.max(4,camera-depth);
    const sy=v*Math.cos(pitch)-dz*Math.sin(pitch);
    return [(u*Math.cos(bank)-sy*Math.sin(bank))*scale,(u*Math.sin(bank)+sy*Math.cos(bank))*scale];
  };
  const path = (fill: string, stroke='none', lineWidth=.5) => {
    const el=document.createElementNS(NS,'path');
    el.setAttribute('fill',fill); el.setAttribute('stroke',stroke); el.setAttribute('stroke-width',String(lineWidth));
    el.setAttribute('fill-rule','evenodd'); el.setAttribute('stroke-linejoin','round'); el.setAttribute('stroke-linecap','round');
    group.appendChild(el);return el;
  };
  const outer=rim(40,5), lip=rim(30,4), hole=rim(24,3.2), head=rim(12,2), shieldOuter=rim(32,5),shieldInner=rim(23,3);
  const deepWall=path('#141b19'),deepContact=path('#b48347'),ledge=path('#41534a');
  const tunnel=document.createElementNS(NS,'g'),cut=document.createElementNS(NS,'clipPath'),cutShape=document.createElementNS(NS,'path');
  cut.id=(group.ownerSVGElement?.querySelector('radialGradient')?.id || 'club')+'-throat';
  cut.appendChild(cutShape);tunnel.setAttribute('clip-path',`url(#${cut.id})`);
  tunnel.append(deepWall,deepContact,ledge);group.append(cut,tunnel);
  const plateSides=path('#282f29'),plateFace=path('#566455','#323c34',.8),brass=path('#d4b476','#eed5a0',.42);
  const throat=path('#20251f'), lowerLip=path('#847c5d');
  const pads=Array.from({length:4},()=>path('#b79c68','#ddc797',.32));
  const springBack=path('none','#414943',2.55),springFront=path('none','#c0cdc2',1.25);
  const stemBase=path('#678536','#4b6129'),stemSides=path('#749332'),stemTop=path('#c0e85d','#d9ec8b',.48);
  const clearWall=path('rgba(143,171,152,.66)','#627d70',.55);
  const clearFace=path('rgba(215,230,216,.87)','#eef0df',.68);
  const pins=[path('#d9b66a','#786546',.3),path('#bd9352','#735a38',.3)];
  const map = (pts:XY[],z:number,offset:V=[0,0,0],twist=0,bank=0) => pts.map(([x,y])=>{
    const a=x*Math.cos(twist)-y*Math.sin(twist), b=x*Math.sin(twist)+y*Math.cos(twist);
    return project([a+offset[0],b*Math.cos(bank)-z*Math.sin(bank)+offset[1],b*Math.sin(bank)+z*Math.cos(bank)+offset[2]]);
  });
  const face=(el:SVGPathElement, ...loops:XY[][])=>el.setAttribute('d',loops.map(shape).join(''));
  const wall=(el:SVGPathElement,low:XY[],high:XY[])=>{
    const visible=low.flatMap((a,i)=>{
      const j=(i+1)%low.length,b=low[j],c=high[i];
      return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0 ? [shape([a,b,high[j],c])] : [];
    });el.setAttribute('d',visible.join(''));
  };
  const screw=rim(1.8,.65);
  const curl=Array.from({length:118},(_,i)=>{const u=i/117;return [Math.cos(u*TAU*5)*5.7,Math.sin(u*TAU*5)*5.7,u] as V;});
  return (t:number)=>{
    const dive=ease(.43,.96,t),release=ease(.095,.29,t),throwOut=ease(.25,.62,t);
    const ringTime=Math.max(0,t-.115);
    const bounce=Math.sin(ringTime*43)*Math.exp(-ringTime*10)*release;
    const align=Math.atan2(Math.sin(-.16-initialYaw),Math.cos(-.16-initialYaw));
    yaw=initialYaw+align*ease(.09,.53,t)-.15*Math.sin(dive*Math.PI);
    bank=-.14*Math.sin(dive*Math.PI)+.035*bounce;
    pitch=.89*(1-dive)+.045*bounce;
    aim=-77*dive;camera=focal*Math.pow(finalDistance/focal,dive);
    const back=map(outer,-42),top=map(outer,-33),opening=map(hole,-43),upper=map(lip,-32);
    const born=ease(.025,.15,t);
    group.setAttribute('opacity',String(Math.min(1,born*1.8)));
    const deepest=map(rim(22.8,2.5),-77);
    const aperture=opening.map(([x,y])=>`${50+x*unit/width*100}% ${50+y*unit/height*100}%`).join(',');
    room.style.clipPath=t<.08?'circle(0 at 50% 50%)':`polygon(${aperture})`;
    cutShape.setAttribute('d',shape(opening));
    face(deepWall,opening,deepest);
    face(deepContact,map(rim(24,3),-65),map(rim(23.6,2.9),-67));
    face(ledge,map(rim(24.3,3.2),-52),map(rim(23.6,3),-54));
    room.style.setProperty('--entry-push',String(1+.12*dive));
    wall(plateSides,back,top);
    face(plateFace,top,upper);face(brass,map(rim(34.4,4.3),-32.6),upper);
    face(throat,upper,opening);face(lowerLip,map(rim(25.1,3.35),-42.5),opening);
    for(let i=0;i<4;i++)face(pads[i],map(screw,-32.5,[i%2?34:-34,i<2?-33:33,0]));
    // The coil rebounds before peeling away from the stem; the two silhouettes
    // separate long enough to read during the forward move.
    const spring: V=[-63*throwOut,35*throwOut,-28+18*release];
    const coil=curl.map(([x,y,u])=>project([spring[0]+x+u*24*throwOut,spring[1]+y,spring[2]+u*(12+26*release+19*bounce)]));
    const line='M'+coil.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L');
    springBack.setAttribute('d',line);springFront.setAttribute('d',line);
    const stem:V=[35*throwOut,14*throwOut,-17+29*release];
    face(stemBase,map(head,0,stem,.42*throwOut));const bottom=map(cross,2,stem,.42*throwOut),end=map(cross,9,stem,.42*throwOut);
    wall(stemSides,bottom,end);face(stemTop,end);
    const shell:V=[67*throwOut,-30*throwOut,-14+27*release+6*bounce];
    const low=map(shieldOuter,-5,shell,-.42*throwOut,.48*throwOut),high=map(shieldOuter,1,shell,-.42*throwOut,.48*throwOut);
    wall(clearWall,low,high);face(clearFace,high,map(shieldInner,1,shell,-.42*throwOut,.48*throwOut));
    for(let j=0;j<2;j++){
      const p:V=[(j?26:-26)*(1+throwOut),13+18*throwOut,-24+9*release];
      face(pins[j],map([[-2,-5],[1,-5],[1,3],[4,5],[-2,5]],1,p,j?.31:-.29,.4));
    }
    for(const el of [clearWall,clearFace,stemBase,stemTop,stemSides,springFront,springBack,...pins]){
      el.setAttribute('opacity',String(1-ease(.71,.81,t)));
    }
  };
}
