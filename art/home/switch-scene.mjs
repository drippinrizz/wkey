// The mechanical pass for the homepage Lottie. Render against transparency so the
// original buddy portraits and all editorial type can be placed independently.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { keycapGeometry, keycapMaterial } from '../../apps/web/src/components/brand/keycap-model';

export async function switchScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(720, 720, false);
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  const scene = new T.Scene(),
    studio = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(studio, 0.035);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.54;
  scene.add(new T.HemisphereLight(0xfff5d9, 0x4e5740, 0.56));
  for (const [x, y, z, power, color] of [
    [-4, 7, 5, 2.65, 0xfff1d7],
    [4, 3, -3, 1.3, 0xe5f4ff],
    [1, -2, 3, 0.27, 0xc5e5aa],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
  camera.position.set(1.5, 2.6, 5.8);
  camera.lookAt(0, 0, 0);
  const { world, cap, shell, stem, coil, base, board } = await buildSwitch();
  scene.add(world);
  const ease = (a, b, t) => {
    const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return v * v * (3 - 2 * v);
  };
  return function draw(t) {
    const pop = ease(0.08, 0.5, t),
      fan = ease(0.48, 1, t);
    const press = 0.085 * Math.sin(Math.PI * ease(0, 0.17, t));
    world.rotation.set(0.12 - 0.08 * pop, -0.57 + 0.5 * pop - 0.2 * fan, -0.08 + 0.04 * pop);
    cap.position.set(-0.05 * pop - 1.1 * fan, 0.15 - press + 0.69 * pop + 0.2 * fan, -0.1 * fan);
    cap.rotation.set(0.19 + 0.16 * pop + 0.05 * fan, -0.29 * pop - 0.48 * fan, -0.12 * pop + 0.28 * fan);
    shell.position.set(0.04 * pop + 0.93 * fan, -0.17 + 0.53 * pop + 0.38 * fan, 0);
    shell.rotation.set(0.09 * pop, 0.24 * pop + 0.3 * fan, 0.26 * fan);
    stem.position.set(-0.01 * pop - 0.98 * fan, -0.13 + 0.25 * pop - 0.33 * fan, 0.01);
    stem.rotation.set(0.13 * fan, -0.26 * pop, 0.49 * fan);
    coil.position.set(0.99 * fan, -0.23 + 0.02 * pop - 0.16 * fan, 0);
    coil.scale.y = 0.48 + 0.72 * pop + 0.32 * fan;
    coil.rotation.set(0.15 * pop, 0.34 * pop, -0.79 * fan);
    base.position.set(0, -0.33 - 0.15 * pop - 0.25 * fan, 0);
    base.rotation.y = -0.18 * fan;
    board.position.set(0.04 * pop + 0.21 * fan, -0.45 - 0.39 * pop - 0.24 * fan, 0);
    board.rotation.y = 0.24 * pop + 0.14 * fan;
    const half = 0.86 + 0.57 * pop + 0.4 * fan;
    camera.left = camera.bottom = -half;
    camera.right = camera.top = half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
}

export async function buildSwitch(capMaterial) {
  const world = new T.Group();

  const material = (c, metalness = 0, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color: c, metalness, roughness });
  const graphite = material(0x292d28, 0.42, 0.27),
    black = material(0x111510, 0.15, 0.36);
  const clear = new T.MeshPhysicalMaterial({
    color: 0xd8e9de,
    metalness: 0.16,
    roughness: 0.14,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    clearcoat: 0.9,
  });
  const lip = material(0xb7c8b9, 0.62, 0.23),
    lime = material(0x99e126, 0.1, 0.32);
  const gold = material(0xb69855, 0.84, 0.23),
    silver = material(0xc1c7be, 0.93, 0.2),
    pcb = material(0x283e30, 0.3, 0.45);
  function group() {
    const g = new T.Group();
    world.add(g);
    return g;
  }
  function box(parent, m, x, y, z, w, h, d, r = 0.018) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function ring(parent, m, w, d, h, t, y) {
    const shape = new T.Shape(),
      hole = new T.Path();
    function rounded(path, a, b, r) {
      path.moveTo(-a + r, -b);
      path.lineTo(a - r, -b);
      path.quadraticCurveTo(a, -b, a, -b + r);
      path.lineTo(a, b - r);
      path.quadraticCurveTo(a, b, a - r, b);
      path.lineTo(-a + r, b);
      path.quadraticCurveTo(-a, b, -a, b - r);
      path.lineTo(-a, -b + r);
      path.quadraticCurveTo(-a, -b, -a + r, -b);
    }
    rounded(shape, w / 2, d / 2, 0.065);
    rounded(hole, w / 2 - t, d / 2 - t, 0.035);
    shape.holes.push(hole);
    const geo = new T.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.009,
      bevelThickness: 0.009,
      curveSegments: 8,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geo, m);
    mesh.position.y = y;
    parent.add(mesh);
  }
  const cap = group();
  cap.add(new T.Mesh(keycapGeometry(T), capMaterial ?? (await keycapMaterial(T))));
  const shell = group();
  ring(shell, clear, 0.82, 0.79, 0.09, 0.115, 0);
  ring(shell, lip, 0.83, 0.8, 0.016, 0.035, -0.006);
  for (const s of [-1, 1])
    for (const z of [-1, 1]) {
      box(shell, clear, s * 0.31, -0.048, z * 0.28, 0.11, 0.135, 0.13);
      box(shell, lip, s * 0.31, -0.108, z * 0.28, 0.115, 0.025, 0.14, 0.004);
    }
  const stem = group();
  box(stem, lime, 0, -0.045, 0, 0.3, 0.1, 0.3, 0.026);
  box(stem, lime, 0, 0.038, 0, 0.25, 0.12, 0.077, 0.009);
  box(stem, lime, 0, 0.038, 0, 0.08, 0.12, 0.25, 0.009);
  for (const s of [-1, 1]) box(stem, lime, s * 0.166, -0.094, 0, 0.035, 0.19, 0.14, 0.008);
  const coil = group(),
    points = [];
  for (let n = 0; n <= 240; n++) {
    const t = n / 240,
      a = t * 7.4 * Math.PI * 2;
    points.push(new T.Vector3(0.112 * Math.cos(a), t * 0.32 - 0.16, 0.112 * Math.sin(a)));
  }
  coil.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 240, 0.011, 10, false), silver));
  const base = group();
  box(base, black, 0, -0.037, 0, 0.8, 0.073, 0.77, 0.045);
  ring(base, graphite, 0.82, 0.79, 0.1, 0.071, -0.01);
  for (const s of [-1, 1]) {
    box(base, gold, s * 0.19, 0.08, -0.12, 0.036, 0.12, 0.19, 0.004);
    box(base, gold, s * 0.19, 0.125, -0.026, 0.044, 0.023, 0.095, 0.006);
    box(base, graphite, s * 0.33, 0.062, 0.02, 0.075, 0.12, 0.25, 0.012);
  }
  const board = group();
  box(board, pcb, 0, 0, 0, 0.95, 0.044, 0.91, 0.046);
  for (const s of [-1, 1])
    for (const z of [-1, 1]) {
      const pad = new T.Mesh(new T.TorusGeometry(0.04, 0.008, 8, 24), gold);
      pad.rotation.x = Math.PI / 2;
      pad.position.set(s * 0.37, 0.029, z * 0.34);
      board.add(pad);
      box(board, gold, s * 0.29, 0.025, z * 0.31, 0.15, 0.003, 0.009, 0.001);
    }
  box(board, gold, -0.19, -0.094, 0.07, 0.028, 0.18, 0.049, 0.004);
  box(board, gold, 0.18, -0.094, -0.08, 0.028, 0.18, 0.049, 0.004);
  for (let i = 0; i < 5; i++) {
    const x = -0.24 + i * 0.055,
      z = 0.18 + i * 0.027;
    box(board, gold, x, 0.025, z, 0.009, 0.003, 0.12, 0.001);
    box(board, gold, x + 0.055, 0.025, z - 0.06, 0.119, 0.003, 0.009, 0.001);
    box(board, graphite, 0.28, 0.04, -0.2 + i * 0.065, 0.068, 0.024, 0.033, 0.004);
  }
  return { world, cap, shell, stem, coil, base, board };
}
