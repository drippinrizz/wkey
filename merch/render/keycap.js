// The WKeyClub W keycap, ported from the site (apps/web/src/components/brand/keycap-model.ts
// and keycap-3d.tsx on the creator-commerce branch) so merch renders match the live logo.
import * as THREE from 'three';

function rrect(w, d, r, n) {
  const pts = [];
  const cx = [w / 2 - r, -w / 2 + r, -w / 2 + r, w / 2 - r];
  const cz = [d / 2 - r, d / 2 - r, -d / 2 + r, -d / 2 + r];
  const a0 = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI];
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < n; i++) {
      const a = a0[c] + (i / (n - 1)) * (Math.PI / 2);
      pts.push([cx[c] + r * Math.cos(a), cz[c] + r * Math.sin(a)]);
    }
  return pts;
}
const lerp = (a, b, t) => a + (b - a) * t;

/** Keycap geometry, centred on x/z, standing on y = 0. The front (legend bottom) faces +z. */
export function keycapGeometry(THREE, detail = 14) {
  const base = rrect(1.0, 1.0, 0.11, detail);
  const top = rrect(0.74, 0.7, 0.12, detail);
  const topShiftZ = -0.035;
  const H = 0.4;
  const tilt = 0.08;
  const yTop = (z) => H - tilt * 0.5 * (0.5 - (z - topShiftZ + 0.35) / 0.7) + 0.03;
  const dish = 0.04;
  const rings = [];
  const WALL = 18;
  for (let k = 0; k <= WALL; k++) {
    const t = k / WALL;
    const e = 1 - Math.pow(1 - t, 1.35);
    const bulge = Math.sin(Math.PI * t) * 0.012;
    rings.push(
      base.map((b, i) => {
        const tp = top[i];
        const x = lerp(b[0], tp[0], e);
        const z = lerp(b[1], tp[1] + topShiftZ, e);
        const len = Math.hypot(x, z - topShiftZ * e) || 1;
        return [x + (x / len) * bulge, lerp(0, yTop(tp[1] + topShiftZ), t), z + ((z - topShiftZ * e) / len) * bulge];
      }),
    );
  }
  const DISH = 16;
  for (let k = 1; k <= DISH; k++) {
    const s = 1 - (k / DISH) * 0.999;
    const lip = k <= 3 ? (3 - k) * 0.004 : 0;
    rings.push(
      top.map(([x, z]) => {
        const zz = z * s + topShiftZ;
        return [x * s, yTop(zz) - dish * (1 - s * s) - (k === 1 ? 0.006 : 0) + lip, zz];
      }),
    );
  }
  // bottom face so the cap looks solid when you spin it over
  rings.unshift(base.map(([x, z]) => [x * 0.9, 0.0, z * 0.9]));

  const P = base.length;
  const pos = [];
  for (const ring of rings) for (const p of ring) pos.push(...p);
  const topCenter = rings.length * P;
  pos.push(0, yTop(topShiftZ) - dish, topShiftZ);
  const bottomCenter = topCenter + 1;
  pos.push(0, 0, 0);
  const idx = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < P; i++) {
      const a = r * P + i, b = r * P + ((i + 1) % P), c = (r + 1) * P + i, d = (r + 1) * P + ((i + 1) % P);
      idx.push(a, c, b, b, c, d);
    }
  const last = (rings.length - 1) * P;
  for (let i = 0; i < P; i++) idx.push(last + i, topCenter, last + ((i + 1) % P));
  for (let i = 0; i < P; i++) idx.push(i, (i + 1) % P, bottomCenter);
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 0.74 + 0.5, 1 - ((pos[i + 2] - topShiftZ) / 0.7 + 0.5));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.translate(0, -0.2, 0); // pivot near the middle so it spins in place
  return g;
}


function legend(face, ink) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = face; x.fillRect(0, 0, 1024, 1024);
  x.fillStyle = ink; x.font = '800 690px Archivo'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('W', 520, 568);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Render one keycap to a transparent canvas. face/ink: cap and legend colors. yaw: turn in radians.
export function renderKeycap(px, { face = '#F1ECDF', ink = '#000000', yaw = -0.42, tilt = 0.38, pitch = 0 } = {}) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(px, px);
  r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  cam.position.set(0, 1.25, 3.4); cam.lookAt(0, -0.02, 0);
  scene.add(new THREE.HemisphereLight(0xfffdf6, 0x4d5a2a, 0.8));
  const L = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); };
  L(0xfff4e2, 2.9, -3.6, 6.2, 2.4); L(0xffffff, 1.1, 0, 6, 1); L(0xffffff, 1.3, 2.5, 2.0, -3.5);
  L(0xf3f0e6, 0.9, 0.5, -5, 2); L(0xe8f0ff, 0.45, 3, 1.2, 3);
  const mat = new THREE.MeshPhysicalMaterial({ map: legend(face, ink), roughness: 0.55, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.5 });
  const cap = new THREE.Mesh(keycapGeometry(THREE, 24), mat);
  const spin = new THREE.Group(); spin.add(cap); scene.add(spin);
  spin.rotation.set(tilt + pitch, yaw, 0, 'XYZ');
  r.render(scene, cam);
  const out = document.createElement('canvas'); out.width = out.height = px;
  out.getContext('2d').drawImage(r.domElement, 0, 0);
  r.dispose();
  return trim(out);
}

// Crop transparent margins.
export function trim(c) {
  const x = c.getContext('2d'), { width: w, height: h } = c;
  const d = x.getImageData(0, 0, w, h).data;
  let t = h, l = w, b = 0, rr = 0;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 8) { t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, i); rr = Math.max(rr, i); }
  const o = document.createElement('canvas'); o.width = rr - l + 1; o.height = b - t + 1;
  o.getContext('2d').drawImage(c, -l, -t);
  return o;
}
