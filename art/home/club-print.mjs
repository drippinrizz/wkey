import * as T from 'three';
import { CENTERLINE, LINE, rows, VB_W, VB_H } from '../../apps/web/src/components/brand/drip-geometry.ts';

// These are inks and foil finishes on the same contour artwork as the entrance.
const editions = {
  toast:   { ink:'#272123', middle:'#454144', flash:'#c99e73', line:'#f0e1bf', shift:-.09 },
  paperbag:{ ink:'#152729', middle:'#3e5b57', flash:'#b4d1be', line:'#e9efd9', shift:.05 },
  wireclip:{ ink:'#202334', middle:'#45475e', flash:'#a7b1df', line:'#e2e1fb', shift:-.02 },
  'gelatinous-slime':{ ink:'#112724', middle:'#295747', flash:'#a4d376', line:'#dbff97', shift:.08 },
  room:    { ink:'#081b17', middle:'#1f4037', flash:'#74a88b', line:'#b9e8a0', shift:0 },
};

function gradient(ctx, x, y, xx, yy, stops) {
  const brush=ctx.createLinearGradient(x,y,xx,yy);
  for(const [at,tint] of stops) brush.addColorStop(at,tint);
  return brush;
}

export function clubPrint(edition, portrait = false) {
  const swatch=editions[edition], canvas=document.createElement('canvas');
  const w=canvas.width=portrait?1152:1920, h=canvas.height=portrait?1280:1000;
  const c=canvas.getContext('2d');
  c.fillStyle=gradient(c,0,h*.8,w,h*.2,[[0,swatch.ink],[.35,swatch.middle],[.52,swatch.ink],[.82,swatch.middle],[1,swatch.ink]]);
  c.fillRect(0,0,w,h);
  // The rim of a lathe-cut optical disc enters the frame from one edge.
  const cx=w*(edition==='wireclip'?-.05:1.05),cy=-h*.62;
  c.save();
  c.translate(cx,cy);c.rotate(-.18);c.scale(1.22,1);
  const r=h*1.27;
  const disc=c.createConicGradient(-.85,0,0);
  for(const [at,tint] of [[0,swatch.ink],[.12,swatch.middle],[.18,'#a8b8ba'],[.205,swatch.flash],[.24,swatch.middle],[.39,swatch.ink],[.55,swatch.flash],[.68,swatch.middle],[.79,'#b3b8b9'],[.825,swatch.middle],[1,swatch.ink]])disc.addColorStop(at,tint);
  c.globalAlpha=.72;c.fillStyle=disc;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();
  for(let i=0;i<34;i++){
    c.lineWidth=i===0?3:1;c.strokeStyle=i%5===0?'#dcebd29c':'#dcebd242';
    c.beginPath();c.arc(0,0,r-i*(i<8?2:4),0,2*Math.PI);c.stroke();
  }
  c.restore();

  // Foil is printed THROUGH the actual hero silhouette. Its brighter edge is
  // offset from a second, translucent impression like a thick acrylic sheet.
  const layer=document.createElement('canvas'); layer.width=w;layer.height=h;
  const f=layer.getContext('2d'), ribbon=new Path2D(CENTERLINE), contour=new Path2D(LINE);
  const sx=w/VB_W*(portrait?1.14:1.04), sy=h/VB_H*(portrait?.78:.83);
  const dx=w*(swatch.shift-(portrait?.08:.028)),dy=h*(portrait?.03:-.01);
  function coordinates(k){k.translate(dx,dy);k.scale(sx,sy);k.lineCap='round';k.lineJoin='round';}
  c.save();coordinates(c);c.translate(-1,9);c.lineWidth=109;c.strokeStyle='#0312108a';c.stroke(ribbon);
  c.translate(0,-5);c.lineWidth=104;c.strokeStyle='#798f807f';c.stroke(ribbon);c.restore();
  f.save();coordinates(f);f.lineWidth=104;
  f.strokeStyle=gradient(f,0,50,VB_W,350,[[0,'#273735'],[.12,swatch.flash],[.235,'#edf3e0'],[.295,'#6b7d78'],[.39,'#263735'],[.53,swatch.flash],[.58,'#d8e7dc'],[.635,'#485955'],[.74,swatch.middle],[.88,swatch.flash],[1,'#446358']]);
  f.stroke(ribbon);
  f.globalCompositeOperation='source-atop';
  f.strokeStyle='#102724c9';f.lineWidth=2.1;
  for(const y of rows){f.save();f.translate(0,y);f.stroke(contour);f.restore();}
  f.strokeStyle=swatch.line;f.globalAlpha=.60;f.lineWidth=1.05;
  for(const y of rows){f.save();f.translate(0,y+2);f.stroke(contour);f.restore();}
  f.restore();c.drawImage(layer,0,0);
  c.save();coordinates(c);c.lineWidth=2;c.strokeStyle=swatch.line;c.globalAlpha=.22;
  c.translate(0,105);c.stroke(ribbon);c.translate(0,12);c.stroke(ribbon);c.restore();

  // Short, seeded hairlines in the brushed coating, printed once into the image.
  let seed=4711;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  c.lineWidth=1;
  for(let i=0;i<11000;i++){
    const x=rand()*w,y=rand()*h;
    c.strokeStyle=i%3?'rgba(220,237,228,.044)':'rgba(2,12,10,.06)';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*24+2,y);c.stroke();
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function printWall(scene, edition, {width,height,x,y,z,portrait=false}) {
  const wall=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshBasicMaterial({map:clubPrint(edition,portrait),toneMapped:false,fog:false}));
  wall.position.set(x,y,z);scene.add(wall);
}
