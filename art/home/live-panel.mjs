import * as T from 'three';

import { buildSwitch } from './switch-scene.mjs';
const smooth = (a, b, t) => {
  const n = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return n * n * (3 - 2 * n);
};
export async function panel(scene) {
  const cream = new T.MeshPhysicalMaterial({ color: 0xefe9d9, roughness: 0.36, clearcoat: 0.27 });
  const { world, cap, shell, stem, coil, base, board } = await buildSwitch(cream);
  // The Archivo W is geometry laid over the actual key dish. It stays sharp at any camera distance.
  const glyph = [
    [180, 0],
    [7, 687],
    [195, 687],
    [279, 326],
    [297, 229],
    [301, 229],
    [318, 326],
    [397, 687],
    [592, 687],
    [673, 326],
    [692, 229],
    [696, 229],
    [715, 326],
    [796, 687],
    [972, 687],
    [799, 0],
    [599, 0],
    [511, 380],
    [492, 480],
    [488, 480],
    [470, 380],
    [383, 0],
  ].map(([x, y]) => new T.Vector2((x - 490) * 0.00049, (y - 343) * 0.00049));
  const triangles = T.ShapeUtils.triangulateShape(glyph, []),
    vertices = [],
    ray = new T.Raycaster(),
    down = new T.Vector3(0, -1, 0);
  const surface = cap.children[0];
  surface.updateMatrixWorld(true);
  function project(p) {
    ray.set(new T.Vector3(p.x, 1, -p.y - 0.036), down);
    const h = ray.intersectObject(surface, false)[0];
    vertices.push(p.x, (h?.point.y ?? 0.2) + 0.0012, -p.y - 0.036);
  }
  function tile(a, b, c, depth) {
    if (!depth) {
      project(a);
      project(b);
      project(c);
      return;
    }
    const ab = a.clone().lerp(b, 0.5),
      bc = b.clone().lerp(c, 0.5),
      ca = c.clone().lerp(a, 0.5);
    tile(a, ab, ca, depth - 1);
    tile(ab, b, bc, depth - 1);
    tile(ca, bc, c, depth - 1);
    tile(ab, bc, ca, depth - 1);
  }
  for (const [a, b, c] of triangles) tile(glyph[a], glyph[b], glyph[c], 2);
  const print = new T.BufferGeometry();
  print.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  print.computeVertexNormals();
  cap.add(
    new T.Mesh(
      print,
      new T.MeshBasicMaterial({
        color: 0x151613,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    ),
  );
  scene.add(world);
  world.rotation.y = -0.23;
  return {
    cap,
    world,
    pose(t, hover, held) {
      const press = Math.sin(Math.PI * smooth(0.015, 0.19, t)),
        lift = smooth(0.12, 0.45, t),
        clear = smooth(0.3, 0.67, t);
      const dive = smooth(0.48, 0.99, t),
        fly = smooth(0.55, 0.86, t);
      cap.position.set(
        -0.26 * lift - 1.8 * clear,
        0.13 - 0.13 * press + 1.15 * lift + 0.4 * clear,
        -0.3 * clear,
      );
      cap.rotation.set(0.05 + 0.4 * lift, -0.32 * lift, -0.36 * clear);
      shell.position.set(1.25 * clear, -0.16 + 0.62 * lift, 0);
      shell.rotation.set(0.17 * lift, 0.4 * clear, -0.42 * clear);
      stem.position.set(-0.89 * clear, -0.11 + 0.3 * lift, -0.35 * clear);
      stem.rotation.z = 0.8 * clear;
      coil.position.set(0.79 * clear, -0.24 + 0.24 * lift, 0.64 * clear);
      coil.scale.y = 0.43 - 0.19 * press + 0.77 * lift;
      coil.rotation.z = -0.9 * clear;
      base.position.set(-0.97 * clear, -0.34 + 0.12 * lift, 0.72 * clear);
      base.rotation.set(0.25 * clear, -0.4 * clear, 0.2 * clear);
      board.position.set(0.93 * clear, -0.425 - 0.02 * lift, -0.59 * clear);
      board.rotation.set(-0.55 * clear, 0.4 * clear, 0);

      const emerge = smooth(0.07, 0.33, t);
      for (const part of [shell, stem, coil, base, board]) {
        part.visible = emerge > 0.001;
        part.scale.x = part.scale.z = emerge;
        if (part !== coil) part.scale.y = emerge;
        else part.scale.y *= emerge;
      }
      cap.position.y -= 0.046 * hover + 0.07 * held;
      cap.rotation.z -= 0.026 * hover;
    },
  };
}
