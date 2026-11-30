import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const stations = [-4.4, -1.42, 1.55, 4.38];
const bodies = ['toast', 'paperbag', 'wireclip', 'gelatinous-slime'];
const reactions = ['grumpy', 'wave', 'hype', 'happy'];
export function makeInterior(asset, onReady) {
  const scene = new T.Scene(),
    set = new T.Group();
  scene.background = new T.Color(0x201814);
  scene.add(set);
  const metal = (color, metalness = 0.45, roughness = 0.46) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const carbon = metal(0x272925),
    ochre = metal(0x9f7950),
    brass = metal(0xb38d4f, 0.7, 0.3),
    board = metal(0x534435, 0.18, 0.62),
    bone = metal(0xc3b39a, 0.23, 0.53),
    red = metal(0xa83a22, 0.14, 0.38),
    green = metal(0x736f4a, 0.24, 0.46),
    black = metal(0x121410, 0.32, 0.42);
  const lit = (color, emissiveIntensity = 1.6) =>
    new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity, roughness: 0.34 });
  const warm = lit(0xffc679),
    phosphor = lit(0x9af045, 1.45);
  function mesh(g, m, x, y, z) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    set.add(o);
    return o;
  }
  function box(x, y, z, w, h, d, m, r = 0.035) {
    return mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), m, x, y, z);
  }
  function round(x, y, z, r, h, m) {
    const o = mesh(new T.CylinderGeometry(r, r, h, 24), m, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function tube(points, radius, material) {
    return mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        32,
        radius,
        8,
        false,
      ),
      material,
      0,
      0,
      0,
    );
  }
  box(0, -0.22, -0.16, 14, 0.42, 3.65, board, 0.13);
  box(0, -0.42, 1.49, 14, 0.16, 0.18, brass);
  box(0, 2.3, -1.65, 14, 5.2, 0.18, carbon);
  box(0, 4.91, -0.2, 14, 0.22, 3.8, carbon);
  for (const x of [-6.65, -3.0, 0.0, 3.05, 6.65]) {
    box(x, 2.25, -1.38, 0.16, 5, 0.31, ochre);
    for (const y of [0.2, 2.2, 4.25]) round(x, y, -1.19, 0.039, 0.045, brass);
  }
  // A slotted speaker grille, brass throw switch and actual concentric speaker cones.
  box(-4.68, 1.42, -1.3, 2.13, 2.54, 0.44, board, 0.18);
  for (const [y, r] of [
    [1.43, 0.73],
    [2.37, 0.18],
  ]) {
    round(-4.68, y, -1.01, r, 0.12, black);
    round(-4.68, y, -0.93, r * 0.72, 0.11, carbon);
    round(-4.68, y, -0.84, r * 0.33, 0.11, brass);
  }
  for (let i = -7; i <= 7; i++)
    box(
      -4.68,
      1.42 + i * 0.115,
      -0.765,
      Math.sqrt(Math.max(0, 1 - (i / 8) ** 2)) * 1.66,
      0.038,
      0.064,
      ochre,
      0.012,
    );
  box(-3.48, 0.87, -1.15, 0.29, 0.77, 0.27, brass);
  tube(
    [
      [-3.48, 0.75, -0.99],
      [-3.47, 1.01, -0.67],
      [-3.48, 1.24, -0.65],
    ],
    0.046,
    carbon,
  );
  mesh(new T.SphereGeometry(0.105, 16, 12), red, -3.48, 1.26, -0.65);
  // Folded cartons, shelf lips, label holders and the jointed desk light.
  for (const y of [0.28, 0.96, 1.69]) box(-1.5, y, -1.0, 2.13, 0.097, 0.8, ochre);
  for (const [x, y, w] of [
    [-2, 0.59, 0.78],
    [-1.06, 0.59, 0.94],
    [-1.8, 1.3, 1.28],
    [-0.87, 1.27, 0.49],
  ]) {
    box(x, y, -0.98, w, 0.52, 0.65, board);
    box(x, y + 0.18, -0.965, w + 0.05, 0.13, 0.69, bone);
    box(x, y, -0.638, 0.3, 0.1, 0.018, brass, 0.01);
  }
  round(-2.55, 2.07, -1.22, 0.13, 0.17, brass);
  tube(
    [
      [-2.55, 2.07, -1.19],
      [-2.35, 2.75, -1.08],
      [-1.69, 3.0, -0.64],
    ],
    0.049,
    brass,
  );
  const shade = mesh(new T.ConeGeometry(0.39, 0.34, 32, 1, true), ochre, -1.66, 2.89, -0.62);
  shade.rotation.z = -0.22;
  mesh(new T.SphereGeometry(0.135, 16, 12), warm, -1.66, 2.74, -0.62);
  // Individually plugged cables sag forward into the room.
  box(1.56, 1.68, -1.28, 2.49, 1.98, 0.31, board, 0.11);
  for (let i = 0; i < 6; i++) {
    const x = 0.61 + i * 0.37;
    round(x, 2.16, -1.07, 0.095, 0.12, brass);
    round(x, 2.16, -0.96, 0.052, 0.16, black);
  }
  for (const [a, b, y, z, m] of [
    [0.62, 1.72, 0.64, -0.63, red],
    [1.0, 2.46, 0.46, -0.75, black],
    [1.38, 2.1, 1.03, -0.53, red],
  ]) {
    tube(
      [
        [a, 2.16, -0.91],
        [a, 1.79, z],
        [a + 0.21, y, z + 0.08],
        [b - 0.12, y + 0.12, z + 0.14],
        [b, 1.7, z],
        [b, 2.16, -0.92],
      ],
      0.04,
      m,
    );
  }
  // A curved-screen oscilloscope; the signal is a dynamic 3D line behind its bezel.
  box(4.37, 1.3, -1.1, 2.2, 1.93, 0.83, green, 0.18);
  box(4.22, 1.46, -0.625, 1.57, 1.28, 0.18, black, 0.14);
  box(4.22, 1.46, -0.511, 1.34, 1.04, 0.08, metal(0x183d20, 0.24, 0.25), 0.12);
  for (let i = 0; i < 7; i++) box(3.68 + i * 0.178, 1.46, -0.466, 0.011, 0.83, 0.009, green);
  for (let i = 0; i < 5; i++) box(4.22, 1.1 + i * 0.178, -0.466, 1.11, 0.011, 0.009, green);
  for (const x of [4.99, 5.19]) {
    round(x, 1.0, -0.62, 0.091, 0.14, black);
    round(x, 0.61, -0.62, 0.067, 0.14, brass);
  }
  round(5.11, 1.93, -0.63, 0.038, 0.04, phosphor);
  box(0, 3.84, -0.95, 9.2, 0.13, 0.33, brass);
  box(0, 3.77, -0.77, 8.97, 0.075, 0.13, warm);
  for (let i = 0; i < 4; i++)
    tube(
      [
        [-6.7, 3.29 + i * 0.085, -1.33],
        [-4.7, 3.3 + i * 0.085, -1.32],
        [-3, 3.11 + i * 0.063, -1.18],
        [0.2, 3.22 + i * 0.082, -1.28],
        [3.3, 3.06 + i * 0.07, -1.18],
        [6.7, 3.38 + i * 0.079, -1.29],
      ],
      0.033,
      i === 1 ? red : black,
    );
  for (const x of [-5.6, -2.8, 0, 2.8, 5.6]) {
    box(x, 4.58, -1.02, 1.83, 0.2, 0.54, brass);
    box(x + 0.79, 4.36, -1.02, 0.25, 0.53, 0.54, brass);
  }
  // Batch the permanent set by material. The puppets and phosphor trace animate independently.
  set.updateMatrixWorld(true);
  const batches = new Map();
  for (const obj of [...set.children]) {
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    if (!batches.has(obj.material)) batches.set(obj.material, []);
    batches.get(obj.material).push(g);
    obj.geometry.dispose();
    set.remove(obj);
  }
  for (const [mat, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    for (const g of geometries) g.dispose();
    const o = new T.Mesh(merged, mat);
    o.receiveShadow = true;
    set.add(o);
  }
  const signal = new Float32Array(54 * 3),
    wave = new T.BufferGeometry();
  wave.setAttribute('position', new T.BufferAttribute(signal, 3));
  const trace = new T.Line(wave, new T.LineBasicMaterial({ color: 0xcbff94 }));
  trace.frustumCulled = false;
  scene.add(trace);
  scene.add(new T.HemisphereLight(0xffebc9, 0x8e735b, 1.3));
  const light = new T.DirectionalLight(0xffe4c3, 2.0);
  light.position.set(-3, 6, 4);
  scene.add(light);
  const back = new T.DirectionalLight(0xa8de99, 1.0);
  back.position.set(4, 4, -3);
  scene.add(back);
  const shadowMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:
      'varying vec2 st;void main(){float r=length((st-.5)*2.);gl_FragColor=vec4(.046,.028,.015,.57*(1.-smoothstep(.05,1.,r)));}',
  });
  for (let i = 0; i < 4; i++) {
    const shadow = new T.Mesh(new T.PlaneGeometry(i === 2 ? 0.85 : 1.6, 0.83), shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(stations[i], 0.001, 0.19 + (i % 2) * 0.12);
    scene.add(shadow);
  }
  const cast = [],
    loader = new GLTFLoader();
  let disposed = false,
    selected = 0;
  async function load(index) {
    const id = bodies[index],
      [gltf, meta] = await Promise.all([
        loader.loadAsync(asset('/buddies/' + id + '.glb')),
        fetch(asset('/buddies/' + id + '.json')).then((r) => r.json()),
      ]);
    if (disposed) {
      disposeTree(gltf.scene);
      return;
    }
    const puppet = gltf.scene;
    puppet.traverse((o) => {
      if (o.name.startsWith('Wear_') || o.name === meta.puppeteer?.node) o.visible = false;
      if (o.isMesh) {
        o.frustumCulled = false;
        for (const m of [o.material].flat()) {
          if (m.name === 'Primary') m.color.set(['#3e6e8e', '#334941', '#9b292b', '#527060'][index]);
          if (m.name === 'Secondary') m.color.set(['#e2be63', '#8a462e', '#c19b71', '#d7b876'][index]);
        }
      }
    });
    const scale = [1.69, 1.78, 1.93, 1.47][index] / meta.height;
    puppet.scale.setScalar(scale);
    puppet.position.set(
      stations[index],
      0.035 - (meta.centerY - meta.height / 2 + 0.09) * scale,
      0.19 + (index % 2) * 0.12,
    );
    puppet.rotation.y = [0.1, -0.11, 0.1, -0.13][index];
    scene.add(puppet);
    const mixer = new T.AnimationMixer(puppet),
      clips = new Map(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
    clips.get('idle')?.play();
    cast[index] = { puppet, mixer, clips };
    if (index + 1 === selected) react(index);
    onReady();
  }
  function react(i) {
    const c = cast[i];
    if (!c) return;
    const action = c.clips.get(reactions[i]);
    if (!action) return;
    action.reset().setLoop(T.LoopOnce, 1).setEffectiveWeight(1).play();
  }
  function update(time, dt, station) {
    if (station !== selected) {
      selected = station;
      if (station > 0) react(station - 1);
    }
    for (const c of cast) if (c) c.mixer.update(dt);
    for (let i = 0; i < 54; i++) {
      const x = i / 53;
      signal[i * 3] = 3.64 + x * 1.16;
      signal[i * 3 + 1] =
        1.46 + Math.sin(x * 65 + time * 5) * (0.025 + 0.16 * Math.exp(-((x - 0.57) ** 2) / 0.012));
      signal[i * 3 + 2] = -0.45;
    }
    wave.attributes.position.needsUpdate = true;
  }
  return {
    scene,
    stations,
    react,
    update,
    load,
    dispose() {
      disposed = true;
      for (const c of cast)
        if (c) {
          c.mixer.stopAllAction();
          c.mixer.uncacheRoot(c.puppet);
        }
      disposeTree(scene);
    },
  };
}
export function disposeTree(root) {
  const seen = new Set();
  root.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry);
      o.geometry.dispose();
    }
    if (o.isSkinnedMesh && !seen.has(o.skeleton)) {
      seen.add(o.skeleton);
      o.skeleton.dispose();
    }
    for (const m of [o.material].flat()) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      for (const tex of Object.values(m))
        if (tex?.isTexture && !seen.has(tex)) {
          seen.add(tex);
          tex.dispose();
        }
      m.dispose();
    }
  });
}
