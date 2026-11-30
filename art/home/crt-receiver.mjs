// Offline product shot. The site ships the lit shell and four projection vectors.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createReceiver(orbit = false) {
  const width = orbit ? 832 : 1040,
    height = orbit ? 648 : 810;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  scene.background = new T.Color(0);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = orbit ? 0.22 : 0.58;
  const camera = new T.OrthographicCamera(
    -2.85,
    2.85,
    (2.85 * height) / width,
    (-2.85 * height) / width,
    0.1,
    60,
  );
  camera.position.set(4.0, 2.5, 16);
  camera.lookAt(0, -0.025, 0.13);
  camera.updateMatrixWorld();
  function lamp(x, y, z, color, intensity) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  lamp(-3, 6, 5, '#ffefd5', orbit ? 1.1 : 2.9);
  lamp(4, 3, -3, '#cad7f2', orbit ? 3.6 : 2.2);
  lamp(2, -2, 4, '#d9d1bb', orbit ? 0.12 : 0.32);
  const plastic = (color, roughness = 0.56, metalness = 0.12) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const shell = plastic('#363b3d'),
    bezel = plastic('#2d3232'),
    lip = plastic('#191d1e');
  // Fine pebbled ABS. The normal perturbation catches only the grazing studio light.
  const grain = new Uint8Array(128 * 128);
  let seed = 1249;
  for (let i = 0; i < grain.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain[i] = seed >>> 24;
  }
  const bump = new T.DataTexture(grain, 128, 128, T.RedFormat);
  bump.wrapS = bump.wrapT = T.RepeatWrapping;
  bump.repeat.set(9, 9);
  bump.minFilter = T.LinearMipmapLinearFilter;
  bump.magFilter = T.LinearFilter;
  bump.generateMipmaps = true;
  bump.needsUpdate = true;
  shell.bumpMap = bump;
  shell.bumpScale = 0.003;
  const gum = plastic('#141614', 0.86),
    rail = plastic('#797974', 0.45, 0.43);
  const nickel = plastic('#a7a69a', 0.34, 0.75),
    dark = plastic('#232522');
  function part(geometry, material, x = 0, y = 0, z = 0) {
    const item = new T.Mesh(geometry, material);
    item.position.set(x, y, z);
    scene.add(item);
    return item;
  }
  function box(mat, x, y, z, w, h, d, r = 0.03) {
    return part(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.48, h * 0.48, d * 0.48)), mat, x, y, z);
  }
  // Injection-moulded front, case seam, tapered rear bucket and rubber feet.
  box(shell, 0, 0.03, -0.25, 4.56, 3.48, 1.85, 0.21);
  box(gum, 0, 0.03, 0.65, 4.59, 3.5, 0.17, 0.08);
  box(shell, 0, 0, 0.88, 4.66, 3.59, 0.51, 0.16);
  box(bezel, 0, 0.06, -1.21, 3.98, 2.94, 0.63, 0.26);
  for (const x of [-1.67, 1.67])
    for (const z of [-0.68, 0.77]) box(gum, x, -1.81, z, 0.62, 0.18, 0.45, 0.054);

  // Loft the bezel between successively recessed superellipses.
  const glassY = 0.205;
  const profiles = [
    [2.18, 1.48, 0.222, 1.124, 12],
    [2.155, 1.455, 0.222, 1.174, 11],
    [2.096, 1.404, 0.222, 1.182, 9.5],
    [2.065, 1.372, 0.222, 1.166, 8.3],
    [1.954, 1.302, glassY, 1.141, 7],
    [1.94, 1.29, glassY, 1.145, 7],
  ];
  function rim(a, b, mat) {
    const coords = [],
      indices = [],
      count = 160;
    for (const [rx, ry, cy, z, exp] of [a, b]) {
      for (let i = 0; i < count; i++) {
        const theta = (i * 2 * Math.PI) / count,
          x = Math.cos(theta),
          y = Math.sin(theta);
        coords.push(
          rx * Math.sign(x) * Math.abs(x) ** (2 / exp),
          cy + ry * Math.sign(y) * Math.abs(y) ** (2 / exp),
          z,
        );
      }
    }
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      indices.push(i, j, count + i, j, count + j, count + i);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mat.side = T.DoubleSide;
    part(geometry, mat);
  }
  profiles.slice(1).forEach((p, i) => rim(profiles[i], p, [rail, bezel, lip, dark, gum][i]));
  const [rx, ry, , z] = profiles.at(-1);
  const glassShape = new T.Shape();
  for (let i = 0; i <= 256; i++) {
    const a = (i * Math.PI) / 128,
      c = Math.cos(a),
      s = Math.sin(a);
    const x = rx * Math.sign(c) * Math.abs(c) ** (2 / 7),
      y = ry * Math.sign(s) * Math.abs(s) ** (2 / 7);
    if (i === 0) glassShape.moveTo(x, y);
    else glassShape.lineTo(x, y);
  }
  const glassMaterial = orbit
    ? new T.MeshPhysicalMaterial({
        color: '#0b0f0e',
        metalness: 0.36,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.45,
      })
    : new T.MeshBasicMaterial({ color: '#090e10' });
  part(new T.ShapeGeometry(glassShape), glassMaterial, 0, glassY, z);
  // The receiver controls are real solids with lathed edges, knurling and engraved legends.
  function wheel(mat, x, y, z, r, length) {
    const points = [
      [0, -0.5],
      [0.93, -0.5],
      [1, -0.37],
      [1, 0.28],
      [0.93, 0.5],
      [0, 0.5],
    ].map(([s, t]) => new T.Vector2(s * r, t * length));
    const o = part(new T.LatheGeometry(points, 64), mat, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function ink(x, y, z, w, h, paint) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * 600);
    c.height = Math.round(h * 600);
    const g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    paint(g);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    part(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      x,
      y,
      z,
    );
  }
  ink(-1.41, -1.412, 1.139, 1.16, 0.25, (g) => {
    g.fillStyle = orbit ? '#898c82' : '#dedbc9';
    g.scale(0.001, 0.001);
    g.font = 'italic 900 170px Arial';
    g.fillText('W KEYCLUB', 10, 180, 1120);
  });
  const dialX = 1.78,
    dialY = -1.408;
  wheel(gum, dialX, dialY, 1.144, 0.209, 0.036);
  wheel(rail, dialX, dialY, 1.202, 0.153, 0.122);
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18;
    const ridge = box(
      dark,
      dialX + 0.152 * Math.sin(a),
      dialY + 0.152 * Math.cos(a),
      1.212,
      0.009,
      0.009,
      0.062,
      0.003,
    );
    ridge.rotation.z = -a;
  }
  wheel(bezel, dialX, dialY, 1.267, 0.12, 0.01);
  box(nickel, dialX, dialY + 0.074, 1.277, 0.017, 0.06, 0.013, 0.003);
  // Closely spaced holes punched into both metal speaker panels.
  function grille(rows, cols, location, side = false) {
    const geom = new T.CircleGeometry(1, 12),
      m = new T.InstancedMesh(geom, gum, rows * cols);
    const dummy = new T.Object3D();
    if (side) dummy.rotation.y = Math.PI / 2;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        dummy.position.set(...location(i + (j % 2) * 0.5, j));
        dummy.scale.set(0.017, 0.017, 1);
        dummy.updateMatrix();
        m.setMatrixAt(j * cols + i, dummy.matrix);
      }
    scene.add(m);
  }
  grille(5, 23, (i, j) => [-0.65 + i * 0.05, -1.56 + j * 0.054, 1.137]);
  for (const [i, color] of ['#d5ab49', '#b9b8ad', '#aa4e39'].entries()) {
    const x = 0.625 + i * 0.18,
      y = -1.46;
    wheel(gum, x, y, 1.145, 0.072, 0.026);
    wheel(plastic(color, 0.4), x, y, 1.167, 0.054, 0.032);
    wheel(nickel, x, y, 1.188, 0.037, 0.015);
    wheel(gum, x, y, 1.199, 0.025, 0.006);
  }
  grille(37, 14, (i, j) => [2.283, -1.05 + j * 0.059, -0.85 + i * 0.075], true);
  for (let i = 0; i < 31; i++) {
    box(gum, -1.75 + i * 0.11, 1.774, -0.44, 0.046, 0.008, 0.79, 0.003);
  }
  wheel(gum, 1.239, -1.46, 1.14, 0.05, 0.02);
  wheel(new T.MeshBasicMaterial({ color: '#cdff64' }), 1.239, -1.46, 1.162, 0.024, 0.018);
  ink(1.62, -1.635, 1.139, 0.92, 0.102, (g) => {
    g.scale(0.001, 0.001);
    g.fillStyle = '#d6d4c1';
    g.font = '500 63px Arial';
    g.fillText('POWER      CHANNEL', 4, 72);
  });
  const project = (x, y, z) => {
    const p = new T.Vector3(x, y, z).project(camera);
    return [((p.x + 1) * width) / 2, ((1 - p.y) * height) / 2];
  };
  return (turn = 0) => {
    if (orbit) {
      const yaw = ((1 - turn) * 72 * Math.PI) / 180;
      const pitch = ((19 * (1 - turn) + 2 * Math.sin(turn * Math.PI)) * Math.PI) / 180;
      camera.position.set(16 * Math.sin(yaw) * Math.cos(pitch), 16 * Math.sin(pitch), 16 * Math.cos(yaw));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
    }
    const center = project(0, glassY, z);
    const delta = (x, y, z) =>
      project(x, glassY + y, profiles.at(-1)[3] + z).map((v, i) => +(v - center[i]).toFixed(3));
    renderer.render(scene, camera);
    return {
      image: renderer.domElement.toDataURL('image/webp', 0.94),
      tube: {
        width,
        height,
        center: center.map((v) => +v.toFixed(3)),
        right: delta(rx, 0, 0),
        down: delta(0, -ry, 0),
        bulge: delta(0, 0, 0.21),
        exponent: 7,
      },
    };
  };
}

export function renderReceiver() {
  return createReceiver()();
}
