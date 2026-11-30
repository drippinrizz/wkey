import { LINE } from '../brand/drip-geometry';

// Sampled from the Archivo 800 W printed by scripts/keycap/keycap.html. All rings of
// the translucent object follow this outline, including the narrower middle notch.
const outline = [
  [180, 0],
  [7, 687],
  [195, 687],
  [279, 326],
  [290.5, 264],
  [297, 229],
  [301, 229],
  [309.5, 279.5],
  [318, 326],
  [397, 687],
  [592, 687],
  [673, 326],
  [685.5, 263],
  [692, 229],
  [696, 229],
  [705.5, 278.5],
  [715, 326],
  [796, 687],
  [972, 687],
  [799, 0],
  [599, 0],
  [511, 380],
  [497.5, 448],
  [492, 480],
  [488, 480],
  [476.5, 412],
  [470, 380],
  [383, 0],
].map(([x, y]) => ({ x: (x - 489.5) / 482.5, y: (343.5 - y) / 482.5 }));
type Point = { x: number; y: number };
type Pen = CanvasRenderingContext2D;
const normals = outline.map((p, i) => {
  const next = outline[(i + 1) % outline.length],
    dx = next.x - p.x,
    dy = next.y - p.y,
    length = Math.hypot(dx, dy);
  return { x: -dy / length, y: dx / length };
});
const inset = outline.map((_, i) => {
  const a = normals[(i + outline.length - 1) % outline.length],
    b = normals[i];
  const divisor = Math.max(0.44, 1 + a.x * b.x + a.y * b.y);
  return { x: (a.x + b.x) / divisor, y: (a.y + b.y) / divisor };
});
let flow: Path2D | undefined;
function polygon(points: Point[]) {
  const p = new Path2D();
  p.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) p.lineTo(points[i].x, points[i].y);
  p.closePath();
  return p;
}
export function drawLegend(
  g: Pen,
  cx: number,
  cy: number,
  r: number,
  time: number,
  station: number,
  travel: number,
) {
  const yaw = -0.25 + 0.19 * Math.sin(time * 0.48 + station * 1.7) + 0.16 * travel;
  const pitch = -0.24 + 0.09 * Math.cos(time * 0.54 - station),
    roll = -0.1 + 0.045 * Math.sin(time * 0.39);
  const sy = Math.sin(yaw),
    cyaw = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch),
    sr = Math.sin(roll),
    cr = Math.cos(roll);
  function project(x: number, y: number, z: number) {
    const u = cyaw * x + sy * z,
      v = sp * sy * x + cp * y - sp * cyaw * z,
      depth = -cp * sy * x + sp * y + cp * cyaw * z;
    const s = (r * 3.9) / (3.9 - depth);
    return { x: cx + (cr * u - sr * v) * s, y: cy + (sr * u + cr * v) * s, depth };
  }
  const profile = [
    [-0.28, 0.025],
    [-0.255, 0],
    [-0.19, 0],
    [-0.178, 0.008],
    [-0.12, 0],
    [-0.108, 0.007],
    [-0.026, 0],
    [0, 0.025],
  ];
  const rings = profile.map(([z, d]) =>
    outline.map((p, i) => project(p.x + inset[i].x * d, p.y + inset[i].y * d, z)),
  );
  const faces: { path: Path2D; depth: number; ink: string }[] = [];
  for (let n = 1; n < rings.length; n++)
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length,
        points = [rings[n - 1][i], rings[n - 1][j], rings[n][j], rings[n][i]];
      const normal = normals[i];
      const lit = 0.5 + 0.5 * (normal.x * Math.cos(yaw + 1.3) + normal.y * Math.sin(yaw + 1.3));
      const spec = n === 1 || n === 7 ? 0.85 : n === 3 || n === 5 ? 0.53 : 0.15;
      const tint = lit * 0.48 + spec;
      faces.push({
        path: polygon(points),
        depth: points.reduce((v, p) => v + p.depth, 0) / 4,
        ink:
          'rgb(' +
          Math.round(12 + 90 * tint) +
          ',' +
          Math.round(27 + 123 * tint) +
          ',' +
          Math.round(46 + 72 * lit + 33 * spec) +
          ')',
      });
    }
  faces.sort((a, b) => a.depth - b.depth);
  for (const f of faces) {
    g.fillStyle = f.ink;
    g.fill(f.path);
  }
  const face = polygon(rings[rings.length - 1]);
  g.save();
  g.clip(face);
  const coat = g.createLinearGradient(cx - r * 0.74, cy - r, cx + r * 0.72, cy + r);
  coat.addColorStop(0, '#d0ed9f');
  coat.addColorStop(0.19, '#79aa89');
  coat.addColorStop(0.4, '#294e4d');
  coat.addColorStop(0.57, '#48725d');
  coat.addColorStop(0.72, '#9fc8a1');
  coat.addColorStop(1, '#65628a');
  g.fillStyle = coat;
  g.globalAlpha *= 0.93;
  g.fill(face);
  // The hero's actual topographic line is etched into the face of the key legend.
  flow ??= new Path2D(LINE);
  g.save();
  g.translate(cx - r * 1.3, cy - r * 1.5);
  g.scale((r * 2.7) / 1153, (r * 2.7) / 1153);
  g.strokeStyle = 'rgba(18,53,48,.65)';
  g.lineWidth = 2.4;
  for (let j = -2; j < 28; j++) {
    g.save();
    g.translate(0, j * 43 + ((time * 13) % 43));
    g.stroke(flow);
    g.restore();
  }
  g.restore();
  const reflect = g.createLinearGradient(cx - r, cy + r * 0.4, cx + r, cy - r * 0.4);
  const at = 0.49 + 0.13 * Math.sin(time * 0.62 + station);
  reflect.addColorStop(0, 'transparent');
  reflect.addColorStop(at - 0.09, 'transparent');
  reflect.addColorStop(at, 'rgba(223,249,221,.39)');
  reflect.addColorStop(at + 0.035, 'rgba(217,245,232,.15)');
  reflect.addColorStop(at + 0.12, 'transparent');
  reflect.addColorStop(1, 'transparent');
  g.fillStyle = reflect;
  g.fill(face);
  g.restore();
  g.strokeStyle = 'rgba(213,243,185,.84)';
  g.lineWidth = Math.max(0.65, r * 0.006);
  g.stroke(face);
}
