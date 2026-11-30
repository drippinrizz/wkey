import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { panel } from './live-panel.mjs';
import { makeInterior, disposeTree } from './club-interior.mjs';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, t) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const lerp = T.MathUtils.lerp;
export async function mountClub(canvas, asset, onSelection, onFailure) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.autoClear = false;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new T.Scene(),
    environment = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(environment, 0.04);
  pmrem.dispose();
  environment.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.72;
  scene.add(new T.HemisphereLight(0xfff0da, 0x43564e, 0.92));
  const key = new T.DirectionalLight(0xffebd4, 2.9);
  key.position.set(-3.4, 4.8, 2.1);
  scene.add(key);
  const rim = new T.DirectionalLight(0xc8ff9a, 1.4);
  rim.position.set(2, 1, -2);
  scene.add(rim);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -2.0, right: 2.0, top: 2.0, bottom: -2.0, near: 0.2, far: 13 });
  key.shadow.camera.updateProjectionMatrix();
  const hardware = await panel(scene),
    camera = new T.PerspectiveCamera(36, 1, 0.018, 80),
    insideCam = new T.PerspectiveCamera(38, 1, 0.025, 75);
  hardware.world.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const interior = makeInterior(asset, dirty);
  // Project the live room through a small window in the switch. Both views share the same screen coordinates.
  const targetRoom = new T.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const resolution = new T.Vector2();
  const windowMaterial = new T.ShaderMaterial({
    uniforms: { viewMap: { value: targetRoom.texture }, resolution: { value: resolution } },
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform sampler2D viewMap; uniform vec2 resolution; void main(){gl_FragColor=texture2D(viewMap,gl_FragCoord.xy/resolution);\n#include <colorspace_fragment>\n}',
    side: T.DoubleSide,
  });
  const portal = new T.Mesh(new T.PlaneGeometry(1.03, 1.03), windowMaterial);
  portal.rotation.x = -Math.PI / 2;
  portal.position.y = -0.49;
  scene.add(portal);
  interior.scene.environment = reflection.texture;
  interior.scene.environmentIntensity = 0.76;
  const ray = new T.Raycaster(),
    mouse = new T.Vector2(-3, -3);
  let visible = true,
    dead = false,
    raf = 0,
    mode = 'closed',
    entry = 0,
    travel = 0,
    last = 0,
    hover = 0,
    held = 0,
    pointX = 0,
    pointY = 0,
    lookX = 0,
    lookY = 0,
    hoverKey = false,
    down = false,
    over = -1,
    clicked = false;
  let loading = false;
  const cameraPos = new T.Vector3(),
    target = new T.Vector3(),
    roomTarget = new T.Vector3();
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let spin = -0.24;
  const hitBoxes = interior.stations.map(
    (x) => new T.Box3(new T.Vector3(x - 0.73, 0, -0.45), new T.Vector3(x + 0.73, 2.13, 1.0)),
  );
  function dirty() {
    if (!dead && visible && !raf) raf = requestAnimationFrame(draw);
  }
  function measure() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2, renderer.capabilities.maxTextureSize / Math.max(w, h)),
    );
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(resolution);
    targetRoom.setSize(
      Math.min(1536, resolution.x),
      Math.max(1, Math.round((Math.min(1536, resolution.x) * h) / w)),
    );
    camera.aspect = insideCam.aspect = w / h;
    camera.updateProjectionMatrix();
    insideCam.updateProjectionMatrix();
    dirty();
  }
  function roomView() {
    const ratio = insideCam.aspect,
      portrait = ratio < 0.85;
    const shot = (index) => {
      const overview = index === 0,
        x = overview ? (portrait ? -1.9 : 0) : interior.stations[index - 1];
      const distance = overview
        ? portrait
          ? 7.2
          : Math.max(4.5, 13.6 / (2 * Math.tan((38 * Math.PI) / 360) * ratio))
        : portrait
          ? 4.65
          : 4.85;
      const offset = overview
        ? 0
        : portrait
          ? 0
          : [0.17, -0.17, 0.17, -0.17][index - 1] * 2 * distance * Math.tan((38 * Math.PI) / 360) * ratio;
      return [x + offset, distance, overview ? 1.32 : 1.09, overview ? 2.25 : 1.54];
    };
    const a = Math.floor(travel),
      b = Math.min(4, a + 1),
      f = smooth(0.04, 0.94, travel - a),
      l = shot(a),
      r = shot(b);
    const x = lerp(l[0], r[0], f),
      z = lerp(l[1], r[1], f),
      y = lerp(l[2], r[2], f),
      lift = lerp(l[3], r[3], f);
    const trip = mode === 'opening' ? 1 - smooth(0.55, 1, entry) : 0;
    insideCam.position.set(x + lookX * 0.2, z * 0.032 + lift + trip * 1.4 + lookY * 0.075, z + trip * 1.25);
    roomTarget.set(x + lookX * 0.036, y + 0.12 * trip, 0);
    insideCam.lookAt(roomTarget);
  }
  function outsideView() {
    const t = entry,
      dive = smooth(0.47, 1, t),
      ratio = camera.aspect,
      portrait = ratio < 0.88;
    const fit = portrait ? Math.max(1.23, 0.88 / ratio) : 1.23;
    const x = 0.79 * fit,
      z = 2.3 * fit,
      y = 1.69 * fit;
    const ox = 0;
    cameraPos.set(
      (x + lookX * 0.18) * (1 - dive),
      y * (1 - dive) - 1.16 * dive + lookY * 0.055 * (1 - dive),
      z * (1 - dive) + 0.006 * dive,
    );
    target.set(ox * (1 - dive), 0.13 - 0.54 * dive - 0.96 * smooth(0.55, 0.87, t), -0.025);
    camera.position.copy(cameraPos);
    camera.lookAt(target);
    camera.rotateZ(-0.13 * Math.sin(dive * Math.PI));
    camera.fov = 35 + 15 * dive;
    camera.updateProjectionMatrix();
    hardware.pose(t, media.matches ? 0 : hover, held);
    hardware.world.rotation.y = spin * (1 - smooth(0.04, 0.48, t));
    portal.visible = t > 0.24;
    portal.scale.setScalar(smooth(0.24, 0.56, t) + smooth(0.63, 0.86, t) * 0.85);
    hardware.cap.rotation.x += lookY * 0.065 * (1 - dive);
    hardware.cap.rotation.z -= lookX * 0.06 * (1 - dive);
  }
  function draw(now) {
    raf = 0;
    if (dead || !visible) return;
    const dt = Math.min(0.075, (now - (last || now - 16)) / 1000);
    last = now;
    const alpha = 1 - Math.exp(-dt * 10),
      aimX = media.matches ? 0 : pointX,
      aimY = media.matches ? 0 : pointY;
    lookX = lerp(lookX, aimX, alpha);
    lookY = lerp(lookY, aimY, alpha);
    hover = lerp(hover, hoverKey ? 1 : 0, alpha);
    held = lerp(held, down ? 1 : 0, alpha);
    if (mode === 'closed' && !media.matches)
      spin = ((spin + dt * (hoverKey ? 0.23 : 0.72) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    const through = mode === 'inside' || (mode === 'opening' && entry >= 0.78);
    if (through || (mode === 'opening' && entry > 0.24)) {
      roomView();
      interior.update(media.matches ? 0 : now / 1000, media.matches ? 0 : dt, Math.round(travel));
      if (!through) {
        renderer.setRenderTarget(targetRoom);
        renderer.clear(true, true, true);
      }
      renderer.render(interior.scene, insideCam);
      renderer.setRenderTarget(null);
    }
    if (!through) {
      renderer.clearDepth();
      outsideView();
      renderer.render(scene, camera);
    }
    canvas.dataset.surface = mode;
    if (
      ((mode === 'inside' || mode === 'closed') && !media.matches) ||
      mode === 'opening' ||
      Math.abs(lookX - aimX) +
        Math.abs(lookY - aimY) +
        Math.abs(hover - Number(hoverKey)) +
        Math.abs(held - Number(down)) >
        0.002
    )
      dirty();
  }
  function pick(e) {
    const b = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, (-(e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(mouse, mode === 'inside' ? insideCam : camera);
    if (mode === 'closed') return ray.intersectObject(hardware.cap, true).length ? -2 : -1;
    if (mode === 'inside') return hitBoxes.findIndex((box) => ray.ray.intersectsBox(box));
    return -1;
  }
  function move(e) {
    over = pick(e);
    hoverKey = over === -2;
    pointX = clamp(mouse.x, -1, 1);
    pointY = clamp(mouse.y, -1, 1);
    canvas.style.cursor = over !== -1 ? 'pointer' : 'default';
    dirty();
  }
  function reset() {
    hoverKey = down = clicked = false;
    pointX = pointY = 0;
    dirty();
  }
  function start(e) {
    over = pick(e);
    down = over === -2;
    clicked = over !== -1;
    dirty();
  }
  function end(e) {
    const hit = pick(e);
    if (clicked && hit !== -1 && hit === over) onSelection(hit);
    down = clicked = false;
    dirty();
  }
  function lost(e) {
    e.preventDefault();
    onFailure();
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', reset);
  canvas.addEventListener('pointercancel', reset);
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('webglcontextlost', lost);
  const size = new ResizeObserver(measure);
  size.observe(canvas);
  measure();
  const view = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) {
      last = 0;
      dirty();
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  view.observe(canvas);
  const loadCast = () => {
    if (loading || dead) return;
    loading = true;
    Promise.allSettled([0, 1, 2, 3].map((i) => interior.load(i))).then((result) => {
      if (dead) return;
      canvas.dataset.rigs = String(result.filter((r) => r.status === 'fulfilled').length);
      dirty();
    });
  };
  const loadTimer = setTimeout(loadCast, 450);
  return {
    show(next, t, p) {
      mode = next;
      entry = clamp(t);
      travel = clamp(p, 0, 4);
      if (next !== 'closed') loadCast();
      dirty();
    },
    cue(v) {
      hoverKey = v;
      dirty();
    },
    react(i) {
      interior.react(i);
      dirty();
    },
    dispose() {
      dead = true;
      clearTimeout(loadTimer);
      cancelAnimationFrame(raf);
      size.disconnect();
      view.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', reset);
      canvas.removeEventListener('pointercancel', reset);
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('webglcontextlost', lost);
      interior.dispose();
      disposeTree(scene);
      targetRoom.dispose();
      reflection.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
