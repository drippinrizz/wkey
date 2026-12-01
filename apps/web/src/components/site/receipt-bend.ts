// Rasterize only the paper folds. The surrounding printed matter stays live HTML.
const TAU = Math.PI * 2;
type Vertex = { x: number; y: number; z: number; u: number; v: number; light: number };
type Surface = { pixels: ImageData; depth: Float32Array };
const surfaces = new WeakMap<HTMLCanvasElement, Surface>();

export function receiptStock(grain: HTMLImageElement, stamp: HTMLImageElement, back: boolean) {
  const stock = document.createElement('canvas');
  stock.width = 512; stock.height = 768;
  const ctx = stock.getContext('2d')!;
  ctx.fillStyle = '#eeeade';
  ctx.fillRect(0, 0, stock.width, stock.height);
  const texture = grain.naturalWidth && ctx.createPattern(grain, 'repeat');
  if (texture) {
    ctx.fillStyle = texture;
    ctx.fillRect(0, 0, stock.width, stock.height);
  }
  ctx.globalAlpha = back ? .21 : .84;
  ctx.strokeStyle = '#68604e'; ctx.setLineDash([3, 6]);
  for (const x of [18, 494]) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 768); ctx.stroke();
  }
  if (stamp.naturalWidth) {
    const w = 205, h = w * stamp.naturalHeight / stamp.naturalWidth;
    ctx.save(); ctx.translate(256, 326); ctx.rotate(-.11);
    ctx.drawImage(stamp, -w / 2, -h / 2, w, h); ctx.restore();
  }
  ctx.fillStyle = '#322f29';
  for (let i = 0; i < 37; i++) ctx.fillRect(145 + i * 6, 538, 1 + (i * 17 % 4), 30);
  return ctx.getImageData(0, 0, stock.width, stock.height);
}

function triangle(surface: Surface, a: Vertex, b: Vertex, c: Vertex, stocks: ImageData[]) {
  const area = (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);
  if (Math.abs(area) < .0001) return;
  const tex = stocks[area < 0 ? 1 : 0], ink = tex.data;
  // Interpolate across the actual projected triangle. Per-pixel depth keeps the
  // leading lip clean when the front and reverse of a twist overlap.
  if (a.y > b.y) [a,b] = [b,a];
  if (a.y > c.y) [a,c] = [c,a];
  if (b.y > c.y) [b,c] = [c,b];
  const ab = b.y-a.y, ac = c.y-a.y, bc = c.y-b.y;
  const abSlope = ab ? (b.x-a.x)/ab : 0, acSlope = (c.x-a.x)/ac;
  const bcSlope = bc ? (c.x-b.x)/bc : 0;
  const span = b.x - (a.x + acSlope*ab);
  if (Math.abs(span) < .0001) return;
  const fraction = ab/ac;
  const dx = (p: keyof Vertex) => (b[p]-a[p]-(c[p]-a[p])*fraction)/span;
  const du = dx('u'), dv = dx('v'), dz = dx('z'), dl = dx('light');
  const {pixels,depth} = surface, data = pixels.data, w = pixels.width;
  const end = Math.min(pixels.height, Math.ceil(c.y-.5));
  for (let y = Math.max(0, Math.ceil(a.y-.5)); y < end; y++) {
    const ay = y+.5-a.y, t = ay/ac, x1 = a.x+ay*acSlope;
    const x2 = ay<ab ? a.x+ay*abSlope : b.x+(y+.5-b.y)*bcSlope;
    const x = Math.max(0, Math.ceil(Math.min(x1,x2)-.5));
    const stop = Math.min(w, Math.ceil(Math.max(x1,x2)-.5));
    const offset = x+.5-x1;
    let u = a.u+(c.u-a.u)*t+du*offset, v = a.v+(c.v-a.v)*t+dv*offset;
    let z = a.z+(c.z-a.z)*t+dz*offset, light = a.light+(c.light-a.light)*t+dl*offset;
    for (let pixel = y*w+x, last = y*w+stop; pixel < last; pixel++,u+=du,v+=dv,z+=dz,light+=dl) {
      if (z < depth[pixel]) continue;
      depth[pixel] = z;
      const sample = ((v|0)*tex.width+(u|0))*4, dest = pixel*4;
      data[dest] = ink[sample]*light;
      data[dest+1] = ink[sample+1]*light;
      data[dest+2] = ink[sample+2]*light;
      data[dest+3] = 255;
    }
  }
}

export function drawReceiptBend(canvas: HTMLCanvasElement, paperWidth: number, viewport: number,
  index: number, phase: number, stocks: ImageData[][]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  // Bound the drawing cost independently of display density. The browser
  // composites the camera at native resolution and the type is always sharp.
  const ratio = Math.min(1.2, 790 / viewport, Math.sqrt(810000/(w*h)));
  const width = Math.round(w*ratio), height = Math.round(h*ratio);
  let surface = surfaces.get(canvas);
  if (!surface || canvas.width!==width || canvas.height!==height) {
    canvas.width = width; canvas.height = height;
    surface = {pixels:ctx.createImageData(width,height), depth:new Float32Array(width*height)};
    surfaces.set(canvas,surface);
  } else surface.pixels.data.fill(0);
  surface.depth.fill(-Infinity);
  const dir = index === 1 ? 1 : -1;
  const focal = Math.max(650, viewport*1.35);
  const bands = 76, across = 8, stock = stocks[index];
  let previous: Vertex[] = [];
  for (let i=0; i<=bands; i++) {
    const t = i/bands, envelope = Math.sin(Math.PI*t)**2;
    const tip = index===0 ? (1-t)**2 : 0;
    const gust = Math.sin(TAU*t-phase);
    const twist = dir*(envelope*(2.50+.13*gust)+1.34*tip);
    const bank = dir*(.83*envelope*Math.cos(Math.PI*t)+.33*tip);
    const cx = dir*viewport*(envelope*(.82+.075*Math.sin(TAU*t)+.024*gust)+1.32*tip);
    const cy = h*(t+.19*tip+.085*envelope*Math.sin(TAU*t+.8));
    const cz = viewport*(.16*envelope*Math.sin(TAU*t-.35)-.22*tip);
    const row: Vertex[] = [];
    for (let j=0; j<=across; j++) {
      const u = j/across, side = (u-.5)*paperWidth;
      const z = cz+side*Math.sin(twist), perspective = focal/(focal-z);
      const shade = (envelope+tip)*(.07+.24*Math.sin(twist)**2+.15*(1-Math.cos(TAU*t))*.5+.13*(u-.5)*Math.sin(twist));
      row.push({
        x:(w/2+perspective*(cx+side*Math.cos(twist)*Math.cos(bank)))*width/w,
        y:(h/2+perspective*(cy-h/2+side*Math.cos(twist)*Math.sin(bank)))*height/h,
        z,u:u*(stock[0].width-1),v:t*(stock[0].height-1),light:1-shade,
      });
      if (i && j) {
        triangle(surface,previous[j-1],previous[j],row[j],stock);
        triangle(surface,previous[j-1],row[j],row[j-1],stock);
      }
    }
    previous = row;
  }
  ctx.putImageData(surface.pixels,0,0);
}
