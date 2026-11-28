// Painterly "glowing key in the sky" renderer for W Key Club merch.
// Runs in the browser (served by build.mjs). Exposes window.render(spec).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------- helpers ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + (b - a) * rnd();
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const PALETTES = {
  // Neutral product-shot lighting.
  studio: {
    sky: ['#e9e4d8', '#e9e4d8', '#e9e4d8', '#ffffff'], sun: '#ffffff', glow: '#fff4e2', ray: '255,255,255',
    cloud: '#fff', cloudShade: '#ddd', cloudRim: '255,255,255', specks: ['#fff'], hemi: ['#ffffff', '#b9b2a2'],
  },
  // Matches w.png: teal sky, golden sun behind the key, cream clouds.
  day: {
    sky: ['#1d5f6c', '#2f8590', '#79b9b0', '#f3e7b4'],
    sun: '#fff8dc', glow: '#ffe08a', ray: '255,244,200',
    cloud: '#f6ecd6', cloudShade: '#b9bfae', cloudRim: '255,236,180',
    specks: ['#ffd36b', '#ff9fb2', '#7fe0e6', '#ffffff', '#b8f28c'],
    hemi: ['#cfeeee', '#d9b77a'],
  },
  // The site's own gradient: #667eea -> #764ba2, with a warm sun.
  dusk: {
    sky: ['#4b3a8f', '#667eea', '#8d6cc9', '#ffd9a8'],
    sun: '#fff4e0', glow: '#ffc48a', ray: '255,226,196',
    cloud: '#f3dfe8', cloudShade: '#8c7ab8', cloudRim: '255,214,170',
    specks: ['#ffd36b', '#ff9fd0', '#a9b8ff', '#ffffff'],
    hemi: ['#d8d0ff', '#e0a978'],
  },
  // The site's dark theme: #2d1b4e -> #1a1a2e, starlit.
  night: {
    sky: ['#120f24', '#1a1a2e', '#2d1b4e', '#6c55b8'],
    sun: '#f4efff', glow: '#a993ff', ray: '214,204,255',
    cloud: '#a596dc', cloudShade: '#4a3a7e', cloudRim: '220,205,255',
    specks: ['#ffffff', '#cbbcff', '#ffe7a3', '#9fe7ff'],
    hemi: ['#b5a6ff', '#4a3a7a'],
  },
};

// ---------- 3D keycap ----------
function keycapGeometry() {
  const g = new THREE.SphereGeometry(1, 192, 144);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const H = 0.42;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const k of ['x', 'y', 'z']) if (Math.abs(v[k]) < 1e-6) v[k] = 0; // no crack at the UV seam
    const e = 0.17; // squareness
    let x = Math.sign(v.x) * Math.abs(v.x) ** e;
    let y = Math.sign(v.y) * Math.abs(v.y) ** (e * 1.6);
    let z = Math.sign(v.z) * Math.abs(v.z) ** e;
    y *= H;
    const t = (y + H) / (2 * H);
    const taper = 1 - 0.24 * t;
    x *= taper; z *= taper;
    // dished top
    const top = smooth(0.55, 0.95, v.y);
    const r2 = (x / 0.8) ** 2 + (z / 0.8) ** 2;
    y -= 0.05 * top * Math.max(0, 1 - r2);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  // weld the sphere's UV seam so it shades smoothly
  const nrm = g.attributes.normal, map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  }
  const n = new THREE.Vector3();
  for (const ids of map.values()) {
    if (ids.length < 2) continue;
    n.set(0, 0, 0);
    for (const i of ids) n.add(new THREE.Vector3().fromBufferAttribute(nrm, i));
    n.normalize();
    for (const i of ids) nrm.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

function stoneTexture() {
  const c = canvas(512, 512), x = c.getContext('2d');
  const img = x.createImageData(512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 128 + (rnd() - 0.5) * 70;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = n; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // blur on a 3x3 tiling so the texture still wraps seamlessly
  const big = canvas(1536, 1536), b = big.getContext('2d');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.drawImage(c, i * 512, j * 512);
  const out = canvas(512, 512), o = out.getContext('2d');
  o.filter = 'blur(1.2px)'; o.drawImage(big, -512, -512);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
  return t;
}

function legendTexture(letter, color, font) {
  const c = canvas(1024, 1024), x = c.getContext('2d');
  x.fillStyle = color;
  x.font = font ?? '600px "Archivo Black"';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(letter, 512, 540);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function renderKeycap(px, pal, o = {}) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(px, px);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = o.exposure ?? 0.9;
  r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const bump = stoneTexture();
  const mat = new THREE.MeshPhysicalMaterial({
    color: o.capColor ?? '#e2dac8', roughness: 0.7, bumpMap: bump, bumpScale: 1.2,
    clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: o.sheen ?? 0.3, sheenColor: new THREE.Color(pal.glow),
  });
  const key = new THREE.Group();
  const cap = new THREE.Mesh(keycapGeometry(), mat);
  key.add(cap);

  // legend follows the dish
  const lg = new THREE.PlaneGeometry(1.45, 1.45, 48, 48);
  lg.rotateX(-Math.PI / 2);
  const lp = lg.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = lp.getZ(i);
    const r2 = (x / 0.8) ** 2 + (z / 0.8) ** 2;
    lp.setY(i, 0.42 - 0.05 * Math.max(0, 1 - r2) + 0.03);
  }
  const legend = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({
    map: legendTexture(o.letter ?? 'W', o.legendColor ?? '#26252b', o.legendFont), transparent: true, roughness: 0.8,
    polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false,
  }));
  key.add(legend);
  key.rotation.set(o.rx ?? 0.92, o.ry ?? 0.3, o.rz ?? -0.07);
  scene.add(key);

  scene.add(new THREE.HemisphereLight(pal.hemi[0], pal.hemi[1], 0.7));
  const back = new THREE.DirectionalLight(pal.glow, 4); back.position.set(-0.5, 2.5, -4); scene.add(back);
  const back2 = new THREE.DirectionalLight(pal.sun, 2.5); back2.position.set(2, 0.5, -3); scene.add(back2);
  const fill = new THREE.DirectionalLight('#fff6e6', 1.6); fill.position.set(-3, 4, 4); scene.add(fill);

  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  cam.position.set(0, 2.4, 5.4).multiplyScalar(o.dist ?? 1); cam.lookAt(0, 0.05, 0);
  r.render(scene, cam);
  const out = canvas(px, px);
  out.getContext('2d').drawImage(r.domElement, 0, 0);
  r.dispose(); pm.dispose();
  return out;
}

// ---------- 2D painting ----------
function paintSky(ctx, w, h, cx, cy, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, pal.sky[0]); g.addColorStop(0.45, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const R = Math.max(w, h);
  const s = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.7);
  s.addColorStop(0, pal.sun); s.addColorStop(0.12, pal.glow);
  s.addColorStop(0.35, pal.sky[3] + 'aa'); s.addColorStop(1, pal.sky[3] + '00');
  ctx.fillStyle = s; ctx.fillRect(0, 0, w, h);
}

function paintRays(ctx, w, h, cx, cy, pal, scale) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.globalCompositeOperation = 'lighter';
  const R = Math.hypot(w, h) * 0.75;
  const n = 90;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rr(-0.03, 0.03);
    const len = R * rr(0.35, 1);
    const wid = rr(0.004, 0.022);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, len);
    const al = rr(0.08, 0.32);
    g.addColorStop(0, `rgba(${pal.ray},${al})`); g.addColorStop(1, `rgba(${pal.ray},0)`);
    x.fillStyle = g;
    x.beginPath(); x.moveTo(cx, cy);
    x.lineTo(cx + Math.cos(a - wid) * len, cy + Math.sin(a - wid) * len);
    x.lineTo(cx + Math.cos(a + wid) * len, cy + Math.sin(a + wid) * len);
    x.closePath(); x.fill();
  }
  ctx.save(); ctx.filter = `blur(${6 * scale}px)`; ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(c, 0, 0); ctx.restore();
}

// A cumulus bank: overlapping lobes inside one silhouette, lit toward the sun,
// shaded underneath, softened slightly so it reads painted rather than vector.
function paintCloud(ctx, x0, y0, wid, hgt, pal, sunX, sunY, scale) {
  const pad = hgt;
  const c = canvas(wid + pad * 2, hgt * 2.2 + pad), x = c.getContext('2d');
  const ox = pad, oy = pad + hgt * 1.1; // (ox,oy) = left end of the cloud base
  const puffs = [];
  const n = Math.max(6, Math.round(wid / (hgt * 0.22)));
  for (let i = 0; i < n; i++) {
    const u = rr(0.02, 0.98);
    const mound = Math.sin(Math.PI * u) ** 0.8;
    const r = hgt * rr(0.2, 0.36) * (0.5 + mound * 0.7);
    const lift = mound * hgt * rr(0.3, 0.85);
    puffs.push({ x: ox + u * wid, y: oy - lift - r * 0.2, r });
  }
  for (const p of puffs.slice()) { // small lobes on each crown
    const k = Math.round(rr(3, 6));
    for (let j = 0; j < k; j++) {
      const a = rr(-Math.PI * 0.95, -Math.PI * 0.05);
      const r = p.r * rr(0.28, 0.5);
      puffs.push({ x: p.x + Math.cos(a) * p.r * 0.85, y: p.y + Math.sin(a) * p.r * 0.85, r });
    }
  }
  for (let i = 0; i < n / 2; i++) { // flat base row
    const u = rr(0, 1);
    puffs.push({ x: ox + u * wid, y: oy - hgt * 0.06, r: hgt * rr(0.12, 0.2) });
  }
  puffs.sort((a, b) => a.y - b.y); // back (high) to front (low)
  const sun = (p) => {
    const dx = sunX - (x0 + p.x - ox), dy = sunY - (y0 + p.y - oy), d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  // silhouette
  x.fillStyle = pal.cloud;
  for (const p of puffs) { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-atop';
  // lobes, back to front: bright crown, shaded belly, so each front lobe's lit top
  // separates it from the shadowed lobe behind it
  for (const p of puffs) {
    const g = x.createLinearGradient(0, p.y - p.r, 0, p.y + p.r);
    g.addColorStop(0, pal.cloud); g.addColorStop(0.45, pal.cloud); g.addColorStop(1, pal.cloudShade);
    x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
  }
  // underside shade
  const base = x.createLinearGradient(0, oy - hgt * 0.75, 0, oy + hgt * 0.05);
  base.addColorStop(0, pal.cloudShade + '00'); base.addColorStop(1, pal.cloudShade + '99');
  x.fillStyle = base; x.fillRect(0, 0, c.width, c.height);
  // warm rim along the sun-facing edge
  x.globalCompositeOperation = 'source-atop';
  for (const p of puffs) {
    const [ux, uy] = sun(p);
    const hx = p.x + ux * p.r * 0.8, hy = p.y + uy * p.r * 0.8;
    const g = x.createRadialGradient(hx, hy, 0, hx, hy, p.r * 0.5);
    g.addColorStop(0, `rgba(${pal.cloudRim},0.4)`); g.addColorStop(1, `rgba(${pal.cloudRim},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(hx, hy, p.r * 0.5, 0, 7); x.fill();
  }
  ctx.save(); ctx.filter = `blur(${4 * scale}px)`;
  ctx.drawImage(c, x0 - ox, y0 - oy); ctx.restore();
}

function paintSpecks(ctx, w, h, cx, cy, pal, scale, count) {
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const a = rr(0, Math.PI * 2);
    const d = Math.abs(rr(-1, 1) + rr(-1, 1)) * 0.5 * Math.max(w, h) * 0.7;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9;
    const r = rr(1.2, 4.5) * scale;
    const col = pal.specks[Math.floor(rnd() * pal.specks.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, col); g.addColorStop(0.3, col + 'cc'); g.addColorStop(1, col + '00');
    ctx.globalAlpha = rr(0.4, 1);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function paintStars(ctx, w, h, scale) {
  ctx.save();
  for (let i = 0; i < 260; i++) {
    const x = rr(0, w), y = rr(0, h * 0.8), r = rr(0.6, 2.2) * scale;
    ctx.globalAlpha = rr(0.3, 0.95); ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function paintGrain(ctx, w, h, amount = 0.05) {
  const t = canvas(256, 256), x = t.getContext('2d');
  const img = x.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = rnd() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = n; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = amount;
  ctx.fillStyle = ctx.createPattern(t, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
}

// Key with bloom behind it.
function placeKey(ctx, keyImg, cx, cy, size, pal, scale) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.95);
  g.addColorStop(0, pal.sun); g.addColorStop(0.35, pal.glow + 'cc'); g.addColorStop(1, pal.glow + '00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, size * 0.95, 0, 7); ctx.fill();
  ctx.restore();
  // edge bloom from a blurred, brightened copy
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  ctx.filter = `blur(${26 * scale}px) brightness(1.7)`; ctx.globalAlpha = 0.75;
  ctx.drawImage(keyImg, cx - size / 2, cy - size / 2, size, size); ctx.restore();
  ctx.drawImage(keyImg, cx - size / 2, cy - size / 2, size, size);
}

// ---------- scene ----------
// Paints the full sky scene into ctx at (0,0,w,h). opts: palette, keyX, keyY, keySize (fractions), clouds, seed
export function paintScene(ctx, w, h, o) {
  seed = o.seed ?? 7;
  const pal = PALETTES[o.palette ?? 'day'];
  const scale = w / 1200;
  const cx = w * (o.keyX ?? 0.5), cy = h * (o.keyY ?? 0.45);
  const ks = w * (o.keySize ?? 0.5);
  paintSky(ctx, w, h, cx, cy, pal);
  if (o.palette === 'night') paintStars(ctx, w, h, scale);
  paintRays(ctx, w, h, cx, cy, pal, scale);
  for (const cl of o.clouds ?? []) paintCloud(ctx, cl[0] * w, cl[1] * h, cl[2] * w, cl[3] * w, pal, cx, cy, scale);
  paintSpecks(ctx, w, h, cx, cy, pal, scale, o.specks ?? 220);
  const keyImg = renderKeycap(Math.min(2400, Math.round(ks * 1.4)), pal, o.key ?? {});
  placeKey(ctx, keyImg, cx, cy, ks * 1.4, pal, scale);
  for (const cl of o.frontClouds ?? []) paintCloud(ctx, cl[0] * w, cl[1] * h, cl[2] * w, cl[3] * w, pal, cx, cy, scale);
  paintGrain(ctx, w, h, o.grain ?? 0.06);
  return { pal, cx, cy, ks, scale };
}

export { canvas, rr, rnd };
