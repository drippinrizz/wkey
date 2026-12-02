import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gelSurface } from './gel';
import { buddyStudioLights } from './studio-lights';
import { frameAfterHours, loadAfterHours } from './after-hours';
import { gelPoseSoftener } from './gel-pose';
import { gelBodyPixels, homeForGameplay, type HomeCorner } from './placement';
import type { SpeakerAnchors } from './speech-placement';
import { secondaryMotion, type BendSpring } from './springs';
import { pointerInCanvas, type SourcePointer } from './pointer';
import { BUDDY_MOODS, type BuddyMood } from './schema';

/** Cross-fade between performances, in seconds. */
const CLIP_BLEND_S = .4;
/** World-to-pixel zoom of a roaming gel on a full source (smaller = bigger on screen). */
const GEL_ROAM_ZOOM = .94;

export type Gaze = 'viewer' | 'chat' | 'gameplay';
export interface PerformanceState {
  mood: BuddyMood;
  /** The owner's room frames the model from above the desk. */
  roomPortrait?: boolean;
  /** Defined when the rig stands inside the Blender set. Degrees from the default view. */
  roomOrbit?: number;
  /** A studio replay request can restart the same clip. */
  take?: number;
  talking: boolean;
  /** Jaw opening from the currently typed character, before smoothing. */
  speechOpen?: number;
  energy: number;
  gaze: Gaze;
  gameplaySide?: 'left' | 'right';
  homeCorner?: HomeCorner;
  pinnedCorner?: HomeCorner;
  pointer?: SourcePointer;
  /** Optional fractional eyelid closure. Unset lets the rig blink naturally. */
  blink?: number;
  color: string;
  accent: string;
  accessory: string;
  puppeteerHand?: boolean;
  cue?: { id: string; source: 'twitch' | 'cam' | 'owner' | 'mic' | 'session' | 'commentary'; receivedAt: number; capturedAt?:number };
  /** Live position from the legs (locomotion.ts), mutated every frame by the stage. The gel follows its x. */
  roam?: { x: number };
}

interface Manifest {
  id: string;
  version: 1;
  asset: string;
  height: number;
  centerY: number;
  studio?: { cameraX: number; cameraLift?: number; irisTravel: number; jawDrop: number; idleLift: number };
  gel?: { surface: string; resonance: number };
  puppeteer?: { node:string; height:number; centerY:number };
  speechAnchors?: { crown:string; base:string };
  springs?: BendSpring[];
  clips: Record<BuddyMood, { name: string; loop: boolean }>;
  face: { aim: string; mouth: string; lids: string[]; irises: string[];
    irisLandmark?: [number, number, number];
    hinges?: { upperJaw: string; upperRadians: number; lowerRadians: number; lidRadians: number;
      lidPoses?: string[]; lidLimit?: number; gazeOrbitRadians?: number } };
  colors: { color: string; accent: string };
  accessories: Record<string, { anchor: string; node: string }>;
}

function disposeScene(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  const skeletons = new Set<THREE.Skeleton>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of [node.material].flat()) materials.add(material);
    if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}

/** The renderer owns one transparent canvas. Application state is sampled once per frame. */
export async function mountPlayer(canvas: HTMLCanvasElement, manifestUrl: string, read: () => PerformanceState,
  signal: AbortSignal, playback: 'live' | 'authored' = 'live',
  onAnchors?: (points:SpeakerAnchors, canvas:HTMLCanvasElement) => void, homepage = false) {
  const res = await fetch(manifestUrl, { signal });
  if (!res.ok) throw new Error('Buddy manifest unavailable');
  const m: Manifest = await res.json();
  if (m.version !== 1) throw new Error('Unsupported buddy manifest');
  const asset = new URL(m.asset, res.url);
  const gltf = homepage
    ? await (await import('./home-cast')).homeModelInstance(m.id)
    : await fetch(asset, { signal }).then(async binary => {
        if (!binary.ok) throw new Error('Buddy asset unavailable');
        return new GLTFLoader().parseAsync(await binary.arrayBuffer(), new URL('.', asset).href);
      });
  const root = gltf.scene;
  if (signal.aborted) { disposeScene(root); return; }

  const scene = new THREE.Scene();
  const pivot = new THREE.Group();
  pivot.add(root);
  scene.add(pivot);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 25);
  const roomPortrait = read().roomPortrait === true;
  let roomOrbit = read().roomOrbit;
  const roomScale = m.height / 1.72;
  let roomSet: THREE.Group | undefined;
  const cameraX = roomPortrait ? 3.2 : (m.studio?.cameraX ?? .58);
  const cameraLift = roomPortrait ? 2.9 : (m.studio?.cameraLift ?? .73);
  const { lights, key } = buddyStudioLights(!!m.studio);
  scene.add(lights);
  if (roomPortrait) {
    key.position.set(2.8, 7.2, 3.4);
    key.color.set(0xffe2ba);
  }
  // Receive the moving rig's shadow on the photographed tabletop. The liquid body
  // uses its own transmission pass and gets a soft contact shadow in the stage.
  const desk = roomPortrait && roomOrbit === undefined && m.studio && !m.gel
    ? new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: .23, depthWrite: false }))
    : undefined;
  if (desk) {
    desk.rotation.x = -Math.PI / 2;
    desk.receiveShadow = true;
    scene.add(desk);
  }
  const mixer = new THREE.AnimationMixer(root);
  let renderer: THREE.WebGLRenderer | undefined;
  let reflections: THREE.WebGLRenderTarget | undefined;
  let gel: ReturnType<typeof gelSurface> | undefined;
  let resize: ResizeObserver | undefined;
  let raf = 0;
  function dispose() {
    cancelAnimationFrame(raf);
    resize?.disconnect();
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    disposeScene(root);
    if (roomSet) disposeScene(roomSet);
    desk?.geometry.dispose();
    desk?.material.dispose();
    reflections?.dispose();
    gel?.dispose();
    key.shadow.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
  try {
    if (roomOrbit !== undefined) {
      roomSet = await loadAfterHours(roomScale, !!m.gel, signal);
      if (signal.aborted) { dispose(); return; }
      scene.add(roomSet);
      key.position.set(4.2, 7.2, 3.8).multiplyScalar(roomScale);
      key.intensity = 1.12;
      for (const light of lights.children) {
        if (light instanceof THREE.HemisphereLight) {
          light.color.set(0xb8bada);
          light.groundColor.set(0x635142);
          light.intensity = .27;
        }
        if (light instanceof THREE.DirectionalLight && light !== key) {
          light.color.set(0x93a6ff);
          light.intensity = .8;
        }
      }
    }
    const byName = (name: string) => {
      const obj = root.getObjectByName(name);
      if (!obj) throw new Error('Missing buddy control ' + name);
      return obj;
    };
    const aim = byName(m.face.aim), mouth = byName(m.face.mouth);
    const crown = m.speechAnchors ? byName(m.speechAnchors.crown) : aim;
    const base = m.speechAnchors ? byName(m.speechAnchors.base) : root;
    const hand = m.puppeteer && byName(m.puppeteer.node);
    if (hand) hand.visible = !!read().puppeteerHand;
    const projected = new THREE.Vector3();
    const anchors:SpeakerAnchors = {crown:{x:0,y:0},mouth:{x:0,y:0},base:{x:0,y:0}};
    function projectSocket(node:THREE.Object3D, into:{x:number;y:number}) {
      node.getWorldPosition(projected).project(camera);
      gel?.projectLandmark(projected,camera);
      into.x=(1+projected.x)*.5*canvas.clientWidth;
      into.y=(1-projected.y)*.5*canvas.clientHeight;
    }
    const hinges = m.face.hinges;
    const upperJaw = hinges && byName(hinges.upperJaw);
    const lidPoses = hinges?.lidPoses?.map(byName);
    let hingedOpening = 0;
    const springs = m.springs?.length ? secondaryMotion(m.springs, byName) : undefined;
    const mouthRest = mouth.position.clone(), eyeTravel = m.studio?.irisTravel ?? .075;
    const lids = m.face.lids.map(byName);
    const irises = m.face.irises.map((name) => {
      const node = byName(name);
      return { node, rest: node.position.clone() };
    });
    const irisLandmark = new THREE.Vector3(...(m.face.irisLandmark ?? [0, 0, 0]));
    const accessories = Object.entries(m.accessories).map(([id, slot]) => {
      const node = byName(slot.node);
      if (!byName(slot.anchor).getObjectByName(slot.node)) throw new Error('Unbound accessory ' + id);
      return { id, node };
    });
    const paint = new Map<string, THREE.MeshStandardMaterial>();
    root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        for (const mat of [node.material].flat()) {
          paint.set(mat.name, mat);
          if (mat.name === m.gel?.surface) node.layers.enable(4);
        }
        // See-through parts (the toast's smoke) cast no shadow: a depth-only shadow would paint them solid.
        if (m.studio && !m.gel) { node.castShadow = ![node.material].flat().some(mat => mat.transparent); node.receiveShadow = true; }
        node.frustumCulled = false;
      }
    });
    const primary = paint.get(m.colors.color), secondary = paint.get(m.colors.accent);
    if (!primary || !secondary) throw new Error('Missing buddy palette');
    const wetSurface = m.gel && paint.get(m.gel.surface);
    if (m.gel && !wetSurface) throw new Error('Missing gel surface');
    if (wetSurface && m.gel) gel = gelSurface(wetSurface, paint.values(), m.gel.resonance, accessories.map(slot=>slot.node));
    // The slime's bones glide toward each authored keyframe and its body squash stays in a kind range.
    const gelBones: THREE.Object3D[] = [];
    if (m.gel) root.traverse((node) => { if ((node as THREE.Bone).isBone) gelBones.push(node); });
    const softenGel = m.gel ? gelPoseSoftener(gelBones) : undefined;
    const actions = new Map<BuddyMood, THREE.AnimationAction>();
    for (const mood of BUDDY_MOODS) {
      const spec = m.clips[mood];
      const clip = THREE.AnimationClip.findByName(gltf.animations, spec.name);
      if (!clip) throw new Error('Missing buddy clip ' + mood);
      const action = mixer.clipAction(clip);
      action.setLoop(spec.loop ? THREE.LoopRepeat : THREE.LoopOnce, spec.loop ? Infinity : 1);
      action.clampWhenFinished = !spec.loop;
      actions.set(mood, action);
    }
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    const draw = renderer;
    let rect = canvas.getBoundingClientRect();
    if (m.studio) {
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(draw);
      try {
        reflections = pmrem.fromScene(room, .025);
        scene.environment = reflections.texture;
        scene.environmentIntensity = .82;
      } finally {
        room.dispose();
        pmrem.dispose();
      }
      draw.toneMapping = THREE.ACESFilmicToneMapping;
      if (!m.gel || roomSet) {
        draw.shadowMap.enabled = true;
        key.castShadow = true;
        key.shadow.mapSize.set(1024,1024);
        Object.assign(key.shadow.camera, { left:-2, right:2, top:2, bottom:-2, near:.2, far:12 });
        if (roomSet) {
          const span = 4.6 * roomScale;
          Object.assign(key.shadow.camera, { left:-span, right:span, top:span, bottom:-span, far:20 * roomScale });
        }
        key.shadow.camera.updateProjectionMatrix();
        key.shadow.normalBias = .007;
        key.shadow.bias = -.00025;
        scene.environmentIntensity = roomSet ? .26 : .59;
      }
    }
    draw.setClearColor(0x000000, 0);
    draw.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    function fit() {
      rect = canvas.getBoundingClientRect();
      const width = Math.max(canvas.clientWidth, 1), height = Math.max(canvas.clientHeight, 1);
      const anchored = gel && playback==='live' && canvas.dataset.gelRoam==='true';
      const bodyPixels = gelBodyPixels(width,height);
      const framing = hand?.visible && m.puppeteer ? m.puppeteer : m;
      camera.position.set(cameraX, framing.centerY + cameraLift, 8);
      camera.lookAt(0, framing.centerY, 0);
      if (desk) desk.position.y = hand?.visible ? framing.centerY - framing.height / 2 : -.025;
      // The gel's on-stream zoom: the dome (1.5 wide) spans ~0.8 of its body footprint, ~1/3 bigger than
      // the old slug's tuning (1.255) gave it. Framed views use the manifest's height instead.
      const half = anchored ? GEL_ROAM_ZOOM*height/bodyPixels : framing.height / 2;
      camera.top = half; camera.bottom = -half;
      camera.left = -half * width / height; camera.right = -camera.left;
      camera.updateProjectionMatrix();
      if (roomSet) frameAfterHours(camera, roomScale, width / height, roomOrbit ?? 0);
      draw.setSize(width, height, false);
    }
    resize = new ResizeObserver(fit);
    resize.observe(canvas);
    fit();
    let previousMood: BuddyMood | undefined;
    let previousTake: number | undefined;
    let last = performance.now(), t = Math.random()*2, focus = 0;
    let nextBlink = t + 2.5, gazeY = 0, lastCue = '';
    let pendingCue: PerformanceState['cue'];
    let hasPreviousFrame = false;
    const previousEye = new THREE.Vector3(), eye = new THREE.Vector3(), cueStart = new THREE.Vector3();
    let oldPrimary = '', oldSecondary = '', oldAccessory: string | undefined;
    function applyAppearance(s: PerformanceState) {
      if (hand && hand.visible !== !!s.puppeteerHand) {
        hand.visible = !!s.puppeteerHand;
        fit();
      }
      if (oldPrimary !== s.color) { primary!.color.set(s.color); oldPrimary = s.color; }
      if (oldSecondary !== s.accent) { secondary!.color.set(s.accent); oldSecondary = s.accent; }
      if (oldAccessory !== s.accessory) {
        for (const { id, node } of accessories) node.visible = s.accessory === id;
        oldAccessory = s.accessory;
      }
    }
    function renderScene() {
      gel?.beforeDraw(draw, scene, camera);
      draw.render(scene, camera);
    }
    signal.addEventListener('abort', dispose, { once: true });
    if (playback === 'authored') {
      // Exact, order-independent review of the body tracks with the overlay's materials and camera.
      return function samplePose(mood: BuddyMood, seconds: number) {
        const action = actions.get(mood)!;
        if (previousMood !== mood) {
          mixer.stopAllAction();
          action.reset().setEffectiveWeight(1).play();
          previousMood = mood;
        }
        action.time = THREE.MathUtils.clamp(seconds, 0, action.getClip().duration);
        mixer.update(0);
        applyAppearance(read());
        renderScene();
      };
    }
    function frame(now: number) {
      if (homepage && hasPreviousFrame && now-last < 1000/60-.6) {
        raf=requestAnimationFrame(frame);
        return;
      }
      const s = read();
      if (roomSet && s.roomOrbit !== undefined && s.roomOrbit !== roomOrbit) {
        roomOrbit = s.roomOrbit;
        frameAfterHours(camera, roomScale, canvas.clientWidth / Math.max(1,canvas.clientHeight), roomOrbit);
      }
      if (s.pointer) rect = canvas.getBoundingClientRect();
      const dt = Math.min(.08, Math.max(0, (now-last)/1000));
      last = now; t += dt;
      const energy = THREE.MathUtils.clamp(s.energy, 0, 1);
      const action = actions.get(s.mood)!;
      const impulse = (previousMood !== undefined && previousMood !== s.mood) || (!!s.cue && s.cue.id !== lastCue);
      if (gel) {
        const liquidPointer=pointerInCanvas(s.pointer,rect,window.innerWidth,window.innerHeight);
        const homeCorner=s.homeCorner??homeForGameplay(s.gameplaySide);
        gel.advance(dt,energy,impulse,{ halfWidth:camera.right,halfHeight:camera.top,
          fullSource:canvas.dataset.gelRoam==='true',sleeping:s.mood==='sleep',pointer:liquidPointer,homeCorner,
          roamX:s.roam?.x },pivot,camera);
      }
      springs?.restore();
      if (previousMood !== s.mood || previousTake !== s.take) {
        const previous = previousMood && previousMood !== s.mood ? actions.get(previousMood) : undefined;
        // Blend poses over 0.4 s: a shorter fade snaps the body from one keyframe pose to the next.
        previous?.fadeOut(CLIP_BLEND_S);
        action.reset().setEffectiveWeight(1).fadeIn(previous ? CLIP_BLEND_S : 0).play();
        previousMood = s.mood;
        previousTake = s.take;
      }
      const quiet = s.mood === 'idle' || s.mood === 'sleep';
      action.timeScale = quiet ? .75 + .72*energy + .09*Math.sin(t*.43) : 1;
      mixer.update(dt);
      softenGel?.(dt);
      if (roomSet && hand) pivot.position.y = hand.visible ? .70 : 0;
      root.position.y = quiet ? ((.012 + .045*energy)*Math.sin(t*(1.55+energy)) + .009*Math.sin(t*.69))*(m.studio?.idleLift ?? 1) : 0;
      const inward = gel && s.homeCorner && !s.pinnedCorner ? (s.homeCorner.endsWith('left') ? 1 : -1) : s.gameplaySide === 'left' ? -1 : 1;
      const cursor = !gel && s.gaze === 'viewer' && s.mood !== 'sleep' ? s.pointer : undefined;
      const eyeX = rect.left+rect.width*.5+(hasPreviousFrame ? previousEye.x : 0);
      const eyeY = rect.top+rect.height*.5-(hasPreviousFrame ? previousEye.y : 0);
      const cursorX = cursor && THREE.MathUtils.clamp((cursor.u*window.innerWidth-eyeX)/Math.max(60,rect.width*.6),-1,1);
      const cursorY = cursor && THREE.MathUtils.clamp((eyeY-cursor.v*window.innerHeight)/Math.max(60,rect.height*.55),-1,1);
      const target = cursorX ?? (s.gaze === 'viewer' ? .11*Math.sin(t*.86) : inward*(s.gaze === 'chat' ? -.85 : .92));
      const watching = s.gaze === 'gameplay';
      const watchAngle = watching ? inward*Math.PI + Math.atan2(camera.position.x,camera.position.z) : s.gaze === 'chat' ? -inward*.12 : 0;
      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y,watchAngle,s.gaze === 'gameplay' ? 4.8 : 5.9,dt);
      focus = THREE.MathUtils.damp(focus, target, 16, dt);
      gazeY = THREE.MathUtils.damp(gazeY, cursorY ?? (s.gaze === 'gameplay' ? .35 : s.gaze === 'chat' ? -.12 : .10*Math.cos(t*.63)), 15, dt);
      aim.rotation.y = focus*.27*(watching ? Math.max(0,1-Math.abs(pivot.rotation.y)/Math.PI) : 1);
      aim.rotation.x = -gazeY*.14;
      for (const { node, rest } of irises) {
        if (hinges?.gazeOrbitRadians) {
          node.rotation.y = focus * hinges.gazeOrbitRadians;
          node.rotation.x = -gazeY * hinges.gazeOrbitRadians * .6;
        } else {
          node.position.set(rest.x + focus * eyeTravel, rest.y + gazeY * eyeTravel * .52, rest.z);
        }
      }
      if (t > nextBlink+.15) nextBlink = t + 2.2 + Math.random()*3.8;
      const blink = s.blink ?? (s.mood === 'sleep' ? .94 : t > nextBlink ? Math.sin(Math.PI*(t-nextBlink)/.15) : 0);
      const closure = THREE.MathUtils.clamp(blink, 0, 1);
      for (const [i, lid] of lids.entries()) {
        if (hinges) {
          const remaining = Math.max(0, (hinges.lidLimit ?? Math.PI / 2) - (lidPoses?.[i]?.rotation.x ?? 0));
          lid.rotation.x = Math.min(remaining, closure * hinges.lidRadians);
        }
        else lid.scale.y = 1 - .94 * closure;
      }
      // While a line types out, every mouth follows its letters (open on vowels, shut on p/b/m), not a generic flap.
      const aperture = s.talking ? s.speechOpen ?? .5+.5*Math.sin(t*28+.55*Math.sin(t*13)) : s.mood === 'surprised' ? .72 : 0;
      if (hinges && upperJaw) {
        const opening = s.talking ? s.speechOpen ?? aperture : 0;
        hingedOpening = THREE.MathUtils.damp(hingedOpening, opening, opening > hingedOpening ? 25 : 38, dt);
        upperJaw.rotation.x = hinges.upperRadians * hingedOpening;
        mouth.rotation.x = hinges.lowerRadians * hingedOpening;
      } else {
        // ease toward each letter's opening, quick to open and quicker to close, like the hinged jaw
        hingedOpening = THREE.MathUtils.damp(hingedOpening, aperture, aperture > hingedOpening ? 25 : 38, dt);
        if (m.studio?.jawDrop) mouth.position.y = mouthRest.y - hingedOpening*m.studio.jawDrop;
        else mouth.scale.y = s.talking ? .75 + 1.2*hingedOpening : s.mood === 'surprised' ? .75 + 1.05*hingedOpening/.72 : 1;
      }
      applyAppearance(s);
      springs?.step(aim,dt,impulse);
      renderScene();
      // Track an actual rendered landmark in CSS pixels for receipt-to-motion measurements.
      if (onAnchors) {
        projectSocket(crown,anchors.crown);
        projectSocket(mouth,anchors.mouth);
        projectSocket(base,anchors.base);
        onAnchors(anchors,canvas);
      }
      irises[0].node.localToWorld(eye.copy(irisLandmark)).project(camera);
      gel?.projectLandmark(eye,camera);
      eye.set(eye.x * canvas.clientWidth / 2, eye.y * canvas.clientHeight / 2, 0);
      if (s.cue && s.cue.id !== lastCue) {
        lastCue = s.cue.id;
        cueStart.copy(previousEye);
        pendingCue = hasPreviousFrame ? s.cue : undefined;
      }
      const motionPx = pendingCue ? eye.distanceTo(cueStart) : 0;
      if (pendingCue && motionPx >= 1) {
        canvas.dispatchEvent(new CustomEvent('buddy:frame', { bubbles:true, detail:{
          ...pendingCue, drawnAt:Date.now(), motionPx, mood:s.mood, gaze:s.gaze } }));
        pendingCue = undefined;
      }
      previousEye.copy(eye);
      hasPreviousFrame = true;
      raf = requestAnimationFrame(frame);
    }
    frame(performance.now());
  } catch (error) {
    dispose();
    throw error;
  }
}
