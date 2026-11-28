/**
 * The W keycap model (Cherry-ish profile): tapered, slightly convex walls, a dished top and a printed W.
 * Shared by the live 3D logo and scripts/keycap (static renders). Pure: takes the THREE namespace.
 */
import type * as THREE_NS from 'three';

type Three = typeof THREE_NS;

function rrect(w: number, d: number, r: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Keycap geometry, centred on x/z, standing on y = 0. The front (legend bottom) faces +z. */
export function keycapGeometry(THREE: Three, detail = 14): THREE_NS.BufferGeometry {
  const base = rrect(1.0, 1.0, 0.11, detail);
  const top = rrect(0.74, 0.7, 0.12, detail);
  const topShiftZ = -0.035;
  const H = 0.4;
  const tilt = 0.08;
  const yTop = (z: number) => H - tilt * 0.5 * (0.5 - (z - topShiftZ + 0.35) / 0.7) + 0.03;
  const dish = 0.04;
  const rings: [number, number, number][][] = [];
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
  const pos: number[] = [];
  for (const ring of rings) for (const p of ring) pos.push(...p);
  const topCenter = rings.length * P;
  pos.push(0, yTop(topShiftZ) - dish, topShiftZ);
  const bottomCenter = topCenter + 1;
  pos.push(0, 0, 0);
  const idx: number[] = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < P; i++) {
      const a = r * P + i, b = r * P + ((i + 1) % P), c = (r + 1) * P + i, d = (r + 1) * P + ((i + 1) % P);
      idx.push(a, c, b, b, c, d);
    }
  const last = (rings.length - 1) * P;
  for (let i = 0; i < P; i++) idx.push(last + i, topCenter, last + ((i + 1) % P));
  for (let i = 0; i < P; i++) idx.push(i, (i + 1) % P, bottomCenter);
  const uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 0.74 + 0.5, 1 - ((pos[i + 2] - topShiftZ) / 0.7 + 0.5));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.translate(0, -0.2, 0); // pivot near the middle so it spins in place
  return g;
}

/** Cream plastic with a black W printed on the top (needs Archivo 800 loaded for the canvas). */
export async function keycapMaterial(THREE: Three, fontUrl = '/fonts/archivo-800.ttf'): Promise<THREE_NS.MeshPhysicalMaterial> {
  try {
    const face = new FontFace('KeycapArchivo', `url(${fontUrl})`, { weight: '800' });
    await face.load();
    document.fonts.add(face);
  } catch {
    /* falls back to the system sans */
  }
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d')!;
  x.fillStyle = '#F1ECDF';
  x.fillRect(0, 0, 1024, 1024);
  x.fillStyle = '#000000';
  x.font = '800 690px KeycapArchivo, Archivo, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('W', 520, 568);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.5 });
}
