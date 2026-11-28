/**
 * TACTICAL — mil-spec HUD lines, hazard tape, stencil labels.
 * Olive-black field, bone type, acid primary, signal-orange accent. Bebas Neue display + JetBrains Mono labels.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glowPulse, grain, image, innerShadow, linear, panelFields,
  panelIcons, pattern, poly, radial, rect, ref, rotatorConfig, scanlineAnim, screenFields, sheen, softShadow, spotlight, styleFields, template, text, vignette, widget, type Box, type Obj, type StyleKit,
} from '../kit';
import { brackets, chevrons, hazard, reticle, ticks, barcode, chamferPts, segments, wedge } from '../deco';

/** A rotating radar beam that sweeps around a reticle centre. `b` is the square reticle box. */
function radarBeam(b: Box, o: { opacity?: number; duration?: number } = {}): Obj {
  return wedge(b, linear(90, [0.12, '#00000000'], [1, ref('primary')]), 46, {
    opacity: o.opacity ?? 0.42,
    animation: anim('spin', { duration: o.duration ?? 5200, loop: true, easing: 'linear' }),
  });
}

export const kit: StyleKit = {
  key: 'tactical',
  palette: { bg: '#1A1D16', ink: '#E8E4D8', primary: '#C6FF3D', accent: '#FF8A1F' },
  display: 'Bebas Neue',
  body: 'JetBrains Mono',
  bindDisplay: true,
  bindSurface: true,
};

const MONO = 'JetBrains Mono';
const BONE_DIM = '#E8E4D899';
const LINE = '#E8E4D822';
const D = ref('displayFont');

/** Shared filmic depth for opaque (non-OBS) tactical artboards: gritty neutral grain + moderate vignette. */
const VIG = vignette({ color: '#0C0E08', intensity: 0.42, size: 0.42 });
const GRAIN = grain({ type: 'grain', intensity: 0.28, scale: 1, opacity: 0.4 });
const DEPTH = { vignette: VIG, texture: GRAIN };

/** grid + grain field used on every opaque tactical canvas */
function field(w: number, h: number, grid = 48): Obj[] {
  return [
    rect([0, 0, w, h], { fill: radial(0.3, 0.35, 0.9, [0, '#FFFFFF0D'], [1, '#00000040']) }),
    pattern([0, 0, w, h], 'grid', { color: '#E8E4D80D', spacing: grid, size: 1 }),
    pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 4, opacity: 0.06 }),
    // hard directional top light — layers the flat field so it reads lit, not a flat ramp
    spotlight([0, 0, w, h], '#E8E4D8', { strength: 0.12, cx: 0.5, cy: 0.02, r: 0.72 }),
  ];
}

/** stencil micro label */
function label(b: Box, s: string, o: Obj = {}): Obj {
  return text(b, s, { font: MONO, weight: 700, size: 18, fill: BONE_DIM, letterSpacing: 0.18, transform: 'uppercase', locked: true, autoFit: true, maxLines: 1, ...o });
}

/* ------------------------------------------------------------------ thumbnail: BREACH */

function thumbBreach() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-tactical-breach',
    name: 'Breach',
    kind: 'thumbnail',
    style: 'tactical',
    description: 'Two-line stencil headline, a callout plate in your primary color and a HUD reticle inside corner brackets. Add a cutout photo if you want one. Made for shooter and extraction videos.',
    tags: ['fps', 'tactical', 'shooter', 'ranked', 'extraction'],
    tier: 'free',
    fields: [
      F.text('title', 'Headline', 'SOLO VS SQUADS', { maxLength: 40 }),
      F.text('callout', 'Callout', '24 KILL GAME', { maxLength: 24 }),
      F.text('kicker', 'Top line', 'OPERATION NIGHTFALL // EP 07', { maxLength: 40 }),
      F.toggle('showPhoto', 'Add a cutout photo', false, { help: 'Off by default: the thumbnail is built to look finished on its own. Turn it on to drop a transparent PNG of you into the HUD frame.' }),
      F.image('photo', 'Cutout photo', '', { help: 'A transparent PNG of you works best.' }),
      F.image('scene', 'Background image', SAMPLE.arena),
      F.toggle('showHandle', 'Show handle', true),
      brandField.handle(),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([380, 0, 900, 720], ref('scene'), { id: 'scene', name: 'Background image', filters: { grayscale: 0.7, contrast: 1.15, brightness: 0.75 } }),
          rect([0, 0, W, H], { fill: linear(0, [0.28, ref('bg')], [0.62, '#00000000']) }),
          rect([0, 0, W, H], { fill: linear(90, [0.6, '#00000000'], [1, '#000000B0']) }),
          ...field(W, H, 40),
          reticle([640, 40, 640, 640], ref('primary'), { opacity: 0.4, animation: anim('spin', { duration: 60000, loop: true, easing: 'linear' }) }),
          image([660, 36, 640, 704], ref('photo'), { id: 'photo', name: 'Cutout photo', fit: 'contain', focusY: 1, visibleWhen: 'showPhoto', shadow: { color: '#000000AA', blur: 40, x: -10 } }),
          brackets([648, 48, 600, 560], ref('primary'), 56, 6),
          label([680, 64, 300, 24], 'REC ● CAM 02', { fill: ref('primary'), size: 16 }),
          label([980, 64, 240, 24], 'ZOOM 4.0X', { align: 'right', size: 16 }),
          text([56, 66, 620, 32], '{{kicker}}', { id: 'kicker', name: 'Kicker', font: MONO, weight: 700, size: 22, fill: ref('primary'), letterSpacing: 0.12, transform: 'uppercase', maxLines: 1 }),
          rect([56, 112, 72, 6], { fill: ref('primary') }),
          rect([136, 112, 24, 6], { fill: ref('accent') }),
          text([50, 130, 640, 380], '{{title}}', {
            id: 'title',
            name: 'Headline',
            font: D,
            size: 210,
            lineHeight: 0.86,
            fill: ref('ink'),
            transform: 'uppercase',
            valign: 'bottom',
            maxLines: 3,
            shadow: { color: '#000000CC', blur: 30, y: 8 },
          }),
          text([76, 528, 560, 96], '{{callout}}', {
            id: 'callout',
            name: 'Callout',
            font: D,
            size: 76,
            fill: ref('bg'),
            transform: 'uppercase',
            maxLines: 1,
            valign: 'middle',
            background: { fill: ref('primary'), paddingX: 20, paddingY: 4, radius: 0 },
          }),
          ...hazard([0, 664, 300, 18], ref('accent'), '#1A1D16', 22),
          text([316, 656, 400, 32], '@{{handle}}', { id: 'handle', name: 'Handle', font: MONO, weight: 700, size: 22, fill: ref('ink'), visibleWhen: 'showHandle', maxLines: 1, valign: 'middle' }),
          ticks([660, 690, 440, 14], LINE, 40, { every: 10 }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ thumbnail: DEBRIEF (split / versus) */

function thumbDebrief() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-tactical-debrief',
    name: 'Debrief',
    kind: 'thumbnail',
    style: 'tactical',
    description: 'Two images side by side with a hazard-stripe seam down the middle and a VS badge. Use it for loadout comparisons, before and after shots or tier lists.',
    tags: ['versus', 'comparison', 'loadout', 'tier list', 'tactical'],
    fields: [
      F.text('title', 'Headline', 'WHICH LOADOUT WINS?', { maxLength: 40 }),
      F.text('leftLabel', 'Left label', 'LOADOUT A', { maxLength: 16 }),
      F.text('rightLabel', 'Right label', 'LOADOUT B', { maxLength: 16 }),
      F.image('left', 'Left image', SAMPLE.lowpoly),
      F.image('right', 'Right image', SAMPLE.city),
      F.text('badge', 'Badge', 'TESTED', { maxLength: 12 }),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([0, 0, 660, 720], ref('left'), { id: 'left', name: 'Left image', filters: { saturate: 0.6, contrast: 1.1, brightness: 0.8 } }),
          image([620, 0, 660, 720], ref('right'), { id: 'right', name: 'Right image', filters: { saturate: 0.6, contrast: 1.1, brightness: 0.8 } }),
          rect([0, 0, W, H], { fill: linear(90, [0, '#00000000'], [0.45, '#00000020'], [1, '#000000E0']) }),
          ...field(W, H, 40).slice(1),
          poly([600, 0, 80, 720], [[0.55, 0], [1, 0], [0.45, 1], [0, 1]], { fill: ref('bg') }),
          poly([624, 0, 32, 720], [[0.6, 0], [1, 0], [0.4, 1], [0, 1]], { fill: ref('accent') }),
          brackets([24, 24, 572, 672], ref('ink'), 44, 4, { opacity: 0.7 }),
          brackets([684, 24, 572, 672], ref('ink'), 44, 4, { opacity: 0.7 }),
          sheen([0, 0, W, 300], { color: '#FFFFFF', strength: 0.3, intensity: 0.5, duration: 5400, delay: 600 }),
          poly([590, 230, 100, 100], chamferPts(100, 100, 18, ['tl', 'br']), { fill: ref('bg'), bevel: bevel({ intensity: 0.32, light: '#E8E4D8', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 26, y: 10 }), animation: glowPulse({ intensity: 0.45, duration: 2600 }) }),
          text([590, 230, 100, 100], 'VS', { font: D, size: 64, fill: ref('primary'), align: 'center', valign: 'middle', locked: true, maxLines: 1, animation: glowPulse({ intensity: 0.45, duration: 2600 }) }),
          text([62, 44, 400, 60], '{{leftLabel}}', { id: 'leftLabel', name: 'Left label', font: D, size: 56, fill: ref('bg'), transform: 'uppercase', maxLines: 1, background: { fill: ref('ink'), paddingX: 14, paddingY: 0 } }),
          text([726, 44, 400, 60], '{{rightLabel}}', { id: 'rightLabel', name: 'Right label', font: D, size: 56, fill: ref('bg'), transform: 'uppercase', maxLines: 1, background: { fill: ref('primary'), paddingX: 14, paddingY: 0 } }),
          text([40, 380, 1000, 260], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 150, lineHeight: 0.88, fill: ref('ink'), transform: 'uppercase', valign: 'bottom', maxLines: 2, shadow: { color: '#000000', blur: 24, y: 6 } }),
          text([1066, 552, 170, 56], '{{badge}}', { id: 'badge', name: 'Badge', font: MONO, weight: 700, size: 30, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', letterSpacing: 0.1, maxLines: 1, rotation: -6, background: { fill: ref('accent'), paddingX: 14, paddingY: 8 } }),
          label([44, 666, 400, 24], 'FIELD TEST 02 — 5 ROUNDS EACH', { size: 16 }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: SITREP */

function streamScreens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-tactical-sitrep',
    name: 'Sitrep',
    kind: 'stream-screen',
    style: 'tactical',
    description: 'Six screens on one HUD layout: Starting Soon with a live countdown, Be Right Back, Intermission, Just Chatting, Stream Ending and Offline with your schedule. Your socials rotate and a clock runs on every screen.',
    tags: ['starting soon', 'brb', 'offline', 'hud', 'tactical'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Gear check in progress. Grab a drink and get comfortable.', extra: { code: 'STATUS // STAGING' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'Holding position. Back in a few minutes.', extra: { code: 'STATUS // HOLD' } },
        intermission: { headline: 'INTERMISSION', subline: 'Short break between rounds. Stay frosty.', extra: { code: 'STATUS // RESUPPLY' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Comms are open. Ask me anything.', extra: { code: 'STATUS // COMMS OPEN' } },
        ending: { headline: 'STREAM ENDING', subline: 'Mission complete. Thanks for running it with me.', extra: { code: 'STATUS // EXFIL' } },
        offline: { headline: 'OFFLINE', subline: 'Next deployment below. Follow so you never miss a drop.', extra: { code: 'STATUS // DARK' } },
      }),
      F.text('code', 'Status line', 'STATUS // STAGING', { maxLength: 32 }),
      brandField.handle(),
      brandField.socials(),
      brandField.schedule(),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...field(W, H, 60),
          reticle([1060, 150, 780, 780], ref('primary'), { opacity: 0.16, animation: anim('spin', { duration: 60000, loop: true, easing: 'linear' }) }),
          radarBeam([1140, 230, 620, 620], { opacity: 0.4, duration: 5200 }),
          reticle([1250, 340, 400, 400], ref('ink'), { opacity: 0.08 }),
          brackets([48, 48, W - 96, H - 96], ref('ink'), 70, 4, { opacity: 0.55 }),
          // top bar
          label([96, 84, 640, 28], 'SIG // @{{handle}} // CH 01', { fill: ref('ink'), size: 20, locked: false, id: 'topLeft', name: 'Top label' }),
          widget([1424, 78, 280, 40], 'clock', { id: 'clock', name: 'Clock', font: MONO, size: 24, weight: 700, fill: ref('ink'), align: 'right', config: { format: '12h' } }),
          label([1720, 84, 110, 28], 'LOCAL', { size: 16, align: 'right' }),
          ticks([96, 128, 1728, 12], LINE, 96, { every: 8, animation: scanlineAnim({ intensity: 0.4, duration: 2600 }) }),
          // status
          rect([100, 336, 18, 18], { fill: ref('accent'), animation: anim('blink', { duration: 1200, loop: true }) }),
          text([132, 326, 900, 40], '{{code}}', { id: 'code', name: 'Status line', font: MONO, weight: 700, size: 30, fill: ref('primary'), letterSpacing: 0.14, maxLines: 1, transform: 'uppercase' }),
          text([92, 384, 1180, 260], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 280, lineHeight: 0.9, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: '#00000099', blur: 30, y: 10 } }),
          text([100, 660, 1000, 90], '{{subline}}', { id: 'subline', name: 'Subline', font: MONO, size: 30, lineHeight: 1.35, fill: BONE_DIM, maxLines: 2 }),
          // countdown
          rect([100, 786, 520, 150], { fill: '#00000055', innerShadow: innerShadow('#000000AA', { blur: 16, y: 5 }), visibleWhen: 'showCountdown' }),
          brackets([100, 786, 520, 150], ref('primary'), 30, 4, { visibleWhen: 'showCountdown' }),
          label([128, 800, 300, 24], 'T-MINUS', { fill: ref('primary'), size: 18, visibleWhen: 'showCountdown' }),
          widget([120, 822, 480, 110], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 120, fill: ref('ink'), align: 'left', letterSpacing: 0.04, config: countdownConfig('GOING LIVE'), visibleWhen: 'showCountdown' }),
          // schedule
          rect([100, 786, 820, 150], { fill: '#00000055', innerShadow: innerShadow('#000000AA', { blur: 16, y: 5 }), visibleWhen: 'showSchedule' }),
          brackets([100, 786, 820, 150], ref('primary'), 30, 4, { visibleWhen: 'showSchedule' }),
          label([128, 800, 400, 24], 'NEXT DEPLOYMENT', { fill: ref('primary'), size: 18, visibleWhen: 'showSchedule' }),
          text([128, 836, 770, 84], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 72, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'uppercase', visibleWhen: 'showSchedule' }),
          // socials
          rect([1188, 870, 640, 72], { fill: '#00000066', innerShadow: innerShadow('#000000AA', { blur: 14, y: 4 }) }),
          rect([1188, 870, 8, 72], { fill: ref('primary'), animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          label([1214, 878, 200, 20], 'COMMS', { size: 14, fill: ref('primary') }),
          widget([1214, 898, 590, 40], 'rotator', { id: 'socials', name: 'Socials', font: MONO, size: 28, weight: 700, fill: ref('ink'), align: 'left', transform: 'uppercase', letterSpacing: 0.06, config: rotatorConfig(4000) }),
          // bottom furniture
          ...hazard([96, 966, 340, 16], ref('accent'), '#1A1D16', 22),
          barcode([460, 964, 200, 20], LINE, 3),
          label([1288, 960, 540, 24], 'GRID 47.61N / 122.33W  ·  SECTOR 07', { size: 16, align: 'right' }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: OVERWATCH */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [40, 676, 600, 338];
  return template({
    id: 'overlay-tactical-overwatch',
    name: 'Overwatch',
    kind: 'overlay',
    style: 'tactical',
    description: 'Gameplay overlay with a bracketed webcam, a stencil name plate, latest follower and subscriber labels, rotating socials and an optional chat frame. Transparent background for OBS.',
    tags: ['gameplay overlay', 'webcam', 'obs', 'tactical'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('role', 'Role tag', 'POINT', { maxLength: 12 }),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget', help: 'Updated live by the hosted browser source.' }),
      F.text('latestSub', 'Latest subscriber', 'username', { group: 'widget' }),
      F.toggle('showChat', 'Show chat frame', false),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // webcam frame
          rect([cam[0] - 6, cam[1] - 6, cam[2] + 12, cam[3] + 12], { fill: '#00000000', stroke: { color: alpha('#E8E4D8', 0.25), width: 2, position: 'center' } }),
          brackets([cam[0] - 16, cam[1] - 16, cam[2] + 32, cam[3] + 32], ref('primary'), 46, 5),
          label([cam[0] + 14, cam[1] + 10, 200, 22], 'CAM 01 ●', { fill: ref('primary'), size: 16 }),
          // name plate (above cam)
          poly([cam[0] - 16, cam[1] - 92, 420, 58], chamferPts(420, 58, 16, ['tr']), { fill: ref('bg'), bevel: bevel({ intensity: 0.28, light: '#E8E4D8', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 22, y: 8 }) }),
          sheen([cam[0] - 16, cam[1] - 92, 420, 58], { color: '#FFFFFF', strength: 0.22, intensity: 0.55, duration: 5200, delay: 400 }),
          rect([cam[0] - 16, cam[1] - 92, 8, 58], { fill: ref('primary'), animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          text([cam[0] + 8, cam[1] - 90, 300, 54], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 48, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([cam[0] + 300, cam[1] - 82, 92, 38], '{{role}}', { id: 'role', name: 'Role tag', font: MONO, weight: 700, size: 18, fill: ref('bg'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', background: { fill: ref('accent'), paddingX: 8, paddingY: 4 } }),
          // socials strip under the plate
          ...hazard([cam[0] + 414, cam[1] - 48, cam[2] - 398, 14], ref('accent'), '#1A1D16', 18),
          // top-left event labels
          poly([40, 40, 520, 64], chamferPts(520, 64, 16, ['br']), { fill: alpha('#1A1D16', 0.88), shadow: softShadow('#000000AA', { blur: 20, y: 7 }) }),
          rect([40, 40, 6, 64], { fill: ref('primary') }),
          label([62, 46, 220, 20], 'LATEST FOLLOW', { size: 14, fill: ref('primary') }),
          widget([62, 66, 220, 34], 'label', { id: 'follow', name: 'Latest follower', font: D, size: 32, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestFollow}}' } }),
          label([300, 46, 220, 20], 'LATEST SUB', { size: 14, fill: ref('accent') }),
          widget([300, 66, 240, 34], 'label', { id: 'sub', name: 'Latest subscriber', font: D, size: 32, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestSub}}' } }),
          // bottom-right socials
          poly([1400, 1000, 480, 48], chamferPts(480, 48, 14, ['tl']), { fill: alpha('#1A1D16', 0.88), shadow: softShadow('#000000AA', { blur: 18, y: 6 }) }),
          chevrons([1420, 1012, 40, 24], ref('primary'), 2),
          widget([1472, 1004, 390, 40], 'rotator', { id: 'socials', name: 'Socials', font: MONO, size: 22, weight: 700, fill: ref('ink'), align: 'left', transform: 'uppercase', letterSpacing: 0.06, config: rotatorConfig(5000) }),
          // chat frame (optional)
          rect([1480, 140, 400, 640], { fill: alpha('#1A1D16', 0.72), innerShadow: innerShadow('#000000AA', { blur: 18, y: 5 }), visibleWhen: 'showChat' }),
          brackets([1480, 140, 400, 640], ref('primary'), 36, 4, { visibleWhen: 'showChat' }),
          label([1500, 152, 360, 22], 'COMMS // CHAT', { fill: ref('primary'), size: 16, visibleWhen: 'showChat' }),
          // edge HUD
          ticks([1860, 300, 20, 480], LINE, 48, { vertical: true, every: 8 }),
          label([1600, 52, 280, 22], 'REC  ●  LIVE', { size: 16, align: 'right', fill: ref('accent'), animation: anim('blink', { duration: 1600, loop: true }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Chat (optional)', x: 1480, y: 180, width: 400, height: 600, kind: 'chat' },
            { label: 'Event labels', x: 40, y: 40, width: 520, height: 64, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ webcam frame: SCOPE */

function webcam() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1240, 600, 620, 349];
  return template({
    id: 'webcam-tactical-scope',
    name: 'Scope',
    kind: 'webcam-frame',
    style: 'tactical',
    description: 'Camera frame with corner brackets, small telemetry labels, a handle plate and hazard-stripe trim. Place it over your camera source in OBS.',
    tags: ['webcam frame', 'facecam', 'tactical'],
    fields: [brandField.handle(), F.text('tag', 'Tag', 'ON COMMS', { maxLength: 14 }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([cam[0] - 4, cam[1] - 4, cam[2] + 8, cam[3] + 8], { stroke: { color: '#E8E4D840', width: 2, position: 'center' } }),
          brackets([cam[0] - 18, cam[1] - 18, cam[2] + 36, cam[3] + 36], ref('primary'), 60, 6),
          label([cam[0] + 16, cam[1] + 12, 160, 20], 'CAM ● 1080', { size: 14, fill: ref('primary') }),
          label([cam[0] + cam[2] - 176, cam[1] + 12, 160, 20], 'ISO 800', { size: 14, align: 'right' }),
          ticks([cam[0] + 40, cam[1] + cam[3] - 26, cam[2] - 80, 12], '#E8E4D855', 50, { every: 10, animation: scanlineAnim({ intensity: 0.4, duration: 2600 }) }),
          poly([cam[0] - 18, cam[1] + cam[3] + 26, 430, 60], chamferPts(430, 60, 16, ['tr']), { fill: ref('bg'), bevel: bevel({ intensity: 0.28, light: '#E8E4D8', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 22, y: 8 }) }),
          sheen([cam[0] - 18, cam[1] + cam[3] + 26, 430, 60], { color: '#FFFFFF', strength: 0.22, intensity: 0.55, duration: 5200, delay: 400 }),
          rect([cam[0] - 18, cam[1] + cam[3] + 26, 8, 60], { fill: ref('primary'), animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          text([cam[0] + 6, cam[1] + cam[3] + 28, 270, 56], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 50, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([cam[0] + 284, cam[1] + cam[3] + 38, 120, 36], '{{tag}}', { id: 'tag', name: 'Tag', font: MONO, weight: 700, size: 16, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, background: { fill: ref('accent'), paddingX: 8, paddingY: 6 } }),
          ...hazard([cam[0] + 430, cam[1] + cam[3] + 46, cam[2] - 412, 20], ref('accent'), '#1A1D16', 22),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [{ label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing card: EXFIL */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'MISSION COMPLETE', { maxLength: 32 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE', { maxLength: 20 }),
    F.text('cta2', 'Secondary line', 'NEW OPS EVERY WEEK', { maxLength: 32 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit),
  ];
  const common = (w: number, h: number): Obj[] => [...field(w, h, 60), brackets([32, 32, w - 64, h - 64], ref('ink'), 60, 4, { opacity: 0.5 })];

  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...common(1920, 1080),
      label([96, 84, 600, 28], 'DEBRIEF // @{{handle}}', { fill: ref('primary'), size: 22, animation: enter('fade-in', 0) }),
      text([92, 130, 1000, 200], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 180, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle', animation: enter('slide-right', 1) }),
      // end-screen slots
      rect([96, 400, 800, 450], { fill: '#00000066', innerShadow: innerShadow('#000000AA', { blur: 20, y: 6 }) }),
      brackets([96, 400, 800, 450], ref('primary'), 50, 5, { animation: enter('scale-in', 2) }),
      label([116, 860, 400, 24], 'NEXT OP ›', { fill: ref('primary'), size: 20, animation: enter('fade-in', 3) }),
      rect([960, 400, 800, 450], { fill: '#00000066', innerShadow: innerShadow('#000000AA', { blur: 20, y: 6 }) }),
      brackets([960, 400, 800, 450], ref('ink'), 50, 5, { opacity: 0.7, animation: enter('scale-in', 3) }),
      label([980, 860, 400, 24], 'BEST OF ›', { size: 20, animation: enter('fade-in', 4) }),
      // avatar + CTA
      image([1500, 110, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'hexagon', shadow: softShadow('#000000AA', { blur: 30, y: 12 }), animation: enter('scale-in', 2) }),
      text([1100, 140, 380, 70], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 64, fill: ref('bg'), align: 'right', valign: 'middle', transform: 'uppercase', maxLines: 1, background: { fill: ref('primary'), paddingX: 18, paddingY: 2 }, animation: enter('slide-left', 4) }),
      text([1100, 232, 380, 36], '{{cta2}}', { id: 'cta2', name: 'Secondary line', font: MONO, weight: 700, size: 22, fill: ref('ink'), align: 'right', transform: 'uppercase', letterSpacing: 0.1, maxLines: 1, animation: enter('fade-in', 5) }),
      ...hazard([96, 948, 420, 16], ref('accent'), '#1A1D16', 22).map((l) => ({ ...l, animation: enter('slide-right', 5) })),
      sheen([40, 40, 1840, 1000], { color: '#FFFFFF', strength: 0.16, intensity: 0.5, duration: 6000, delay: 1800 }),
      ticks([1280, 940, 480, 24], LINE, 40, { every: 10 }),
    ],
    {
      label: CLOSING_SIZES.landscape.label,
      platforms: CLOSING_SIZES.landscape.platforms,
      background: ref('bg'),
      ...DEPTH,
      durationMs: 7000,
      guides: [
        { label: 'End-screen video', x: 96, y: 400, width: 800, height: 450, kind: 'note' },
        { label: 'End-screen video', x: 960, y: 400, width: 800, height: 450, kind: 'note' },
        { label: 'Subscribe element', x: 1500, y: 110, width: 220, height: 220, kind: 'note' },
      ],
    },
  );

  const vertical = artboard(
    'vertical',
    1080,
    1920,
    [
      ...common(1080, 1920),
      reticle([90, 200, 900, 900], ref('primary'), { opacity: 0.14, animation: anim('spin', { duration: 40000, loop: true, easing: 'linear' }) }),
      image([340, 450, 400, 400], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'hexagon', shadow: softShadow('#000000AA', { blur: 36, y: 14 }), animation: enter('scale-in', 0) }),
      brackets([300, 410, 480, 480], ref('primary'), 50, 6, { animation: enter('scale-in', 1) }),
      label([120, 1110, 840, 30], 'DEBRIEF // @{{handle}}', { fill: ref('primary'), size: 26, align: 'center', animation: enter('fade-in', 1) }),
      text([60, 1150, 960, 170], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 170, fill: ref('ink'), align: 'center', transform: 'uppercase', maxLines: 1, valign: 'middle', animation: enter('slide-up', 2) }),
      text([218, 1340, 644, 110], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 96, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, background: { fill: ref('primary'), paddingX: 28, paddingY: 4 }, animation: enter('scale-in', 3) }),
      text([120, 1468, 840, 40], '{{cta2}}', { id: 'cta2', name: 'Secondary line', font: MONO, weight: 700, size: 28, fill: ref('ink'), align: 'center', transform: 'uppercase', letterSpacing: 0.1, maxLines: 1, animation: enter('fade-in', 4) }),
      ...hazard([0, 1580, 1080, 20], ref('accent'), '#1A1D16', 26),
    ],
    { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: GUIDES.verticalUi() },
  );

  const square = artboard(
    'square',
    1080,
    1080,
    [
      ...common(1080, 1080),
      image([90, 110, 260, 260], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'hexagon', shadow: softShadow('#000000AA', { blur: 28, y: 10 }), animation: enter('scale-in', 0) }),
      label([390, 150, 600, 30], 'DEBRIEF // @{{handle}}', { fill: ref('primary'), size: 24, animation: enter('fade-in', 1) }),
      text([386, 190, 620, 150], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 120, lineHeight: 0.9, fill: ref('ink'), transform: 'uppercase', maxLines: 2, valign: 'top', animation: enter('slide-left', 1) }),
      reticle([290, 380, 500, 500], ref('primary'), { opacity: 0.12, animation: anim('spin', { duration: 60000, loop: true, easing: 'linear' }) }),
      text([90, 520, 900, 220], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 220, fill: ref('primary'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('scale-in', 2) }),
      text([90, 760, 900, 44], '{{cta2}}', { id: 'cta2', name: 'Secondary line', font: MONO, weight: 700, size: 30, fill: ref('ink'), align: 'center', transform: 'uppercase', letterSpacing: 0.1, maxLines: 1, animation: enter('fade-in', 3) }),
      ...hazard([90, 920, 900, 18], ref('accent'), '#1A1D16', 24),
    ],
    { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, background: ref('bg'), ...DEPTH, durationMs: 6000 },
  );

  return template({
    id: 'closing-tactical-exfil',
    name: 'Exfil',
    kind: 'closing-card',
    style: 'tactical',
    description: 'Animated outro in 16:9, 9:16 and 1:1. The 16:9 version marks two YouTube end-screen video slots and a subscribe button. The 9:16 version keeps text clear of the TikTok, Reels and Shorts buttons.',
    tags: ['end screen', 'outro', 'closing card', 'tactical'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ social banner: PERIMETER */

function banner() {
  const fields = [brandField.name('NIGHT OPS'), brandField.tagline('Tactical shooters. Calm comms. Clean wins.'), brandField.schedule(), brandField.handle(), brandField.logo(), ...styleFields(kit)];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    // content box: YouTube must stay inside the centered safe area
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [380, 60, 1060, 380] : [80, 60, 1040, 360];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 360; // scale unit
    return artboard(
      id,
      w,
      h,
      [
        ...field(w, h, Math.round(48 * u)),
        text([0, cy - ch * 0.9, w, ch * 2.8], '{{name}}', { font: D, size: ch * 2.6, fill: '#E8E4D808', align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, locked: true, name: 'Ghost name' }),
        reticle([cx + cw - ch * 1.05, cy - ch * 0.2, ch * 1.4, ch * 1.4], ref('primary'), { opacity: 0.16, animation: anim('spin', { duration: 60000, loop: true, easing: 'linear' }) }),
        brackets([cx, cy, cw, ch], ref('ink'), 50 * u, 4 * u, { opacity: 0.5 }),
        sheen([cx, cy, cw, ch], { color: '#FFFFFF', strength: 0.16, intensity: 0.3, duration: 6400 }),
        label([cx + 30 * u, cy + 26 * u, cw * 0.6, 24 * u], 'SIG // @{{handle}}', { fill: ref('primary'), size: 20 * u }),
        text([cx + 26 * u, cy + 60 * u, cw * 0.66, 170 * u], '{{name}}', { id: 'name', name: 'Name', font: D, size: 170 * u, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
        text([cx + 30 * u, cy + 236 * u, cw * 0.62, 40 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: MONO, weight: 400, size: 24 * u, fill: BONE_DIM, maxLines: 1 }),
        text([cx + 42 * u, cy + 290 * u, cw * 0.58, 44 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 40 * u, fill: ref('bg'), maxLines: 1, transform: 'uppercase', valign: 'middle', background: { fill: ref('primary'), paddingX: 12 * u, paddingY: 0 } }),
        image([cx + cw - ch * 0.35 - 90 * u, cy + ch * 0.5 - 90 * u, 180 * u, 180 * u], ref('logo'), { id: 'logo', name: 'Logo', fit: 'contain', shadow: softShadow('#000000AA', { blur: 24, y: 8 }) }),
        ...hazard([0, h - 18 * u, w * 0.3, 18 * u], ref('accent'), '#1A1D16', 22 * u),
        ticks([w * 0.32, h - 22 * u, w * 0.4, 14 * u], LINE, 60, { every: 10 }),
        id === 'youtube' ? hazard([w * 0.7, 0, w * 0.3, 18 * u], ref('accent'), '#1A1D16', 22 * u) : null,
      ],
      {
        label: s.label,
        platforms: s.platforms,
        background: ref('bg'),
        ...DEPTH,
        guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [],
      },
    );
  };
  return template({
    id: 'banner-tactical-perimeter',
    name: 'Perimeter',
    kind: 'social-banner',
    style: 'tactical',
    description: 'Twitch, YouTube and X banners with your name, tagline and schedule. The YouTube version keeps all text inside the area that shows on every device.',
    tags: ['twitch banner', 'youtube banner', 'x header', 'tactical'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels: FIELD KIT */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-tactical-fieldkit',
    name: 'Field Kit',
    kind: 'panel',
    style: 'tactical',
    description: 'Seven Twitch panels (About, Schedule, Rules, Donate, Setup, Discord, Sponsors) in stencil type with matching icons.',
    tags: ['twitch panels', 'about panels', 'tactical'],
    fields: [...panelFields(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          poly([0, 0, W, H], chamferPts(W, H, 14, ['tr', 'bl']), { fill: ref('bg'), bevel: bevel({ intensity: 0.22, light: '#E8E4D8', shadow: '#000000' }), shadow: softShadow('#00000088', { blur: 14, y: 6 }) }),
          pattern([0, 0, W, H], 'grid', { color: '#E8E4D80F', spacing: 16 }),
          rect([0, 14, 6, H - 28], { fill: ref('primary'), animation: glowPulse({ intensity: 0.3, duration: 3200 }) }),
          rect([22, 22, 56, 56], { fill: '#00000040', innerShadow: innerShadow('#000000AA', { blur: 10, y: 3 }) }),
          brackets([22, 22, 56, 56], ref('primary'), 12, 2),
          ...panelIcons([34, 34, 32, 32], ref('primary')),
          text([94, 20, 210, 56], '{{title}}', { id: 'title', name: 'Title', font: D, size: 52, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          segments([94, 78, 120, 4], ref('accent'), 6, 3),
          label([230, 74, 76, 12], 'KIT 01', { size: 10, align: 'right', fill: '#E8E4D855' }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: CALLSIGN (name first) */

function screensCallsign() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-tactical-callsign',
    name: 'Callsign',
    kind: 'stream-screen',
    style: 'tactical',
    description: 'Six screens with your name set large in the centre as a stencil callsign inside HUD brackets, a small status line above and below, a countdown and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'hud'],
    fields: [
      ...screenFields({
        starting: { headline: 'STATUS // STAGING', subline: 'Gear check in progress. Deploying shortly.' },
        brb: { headline: 'STATUS // HOLD', subline: 'Holding position. Back in a few.' },
        intermission: { headline: 'STATUS // RESUPPLY', subline: 'Short break between rounds.' },
        'just-chatting': { headline: 'STATUS // COMMS OPEN', subline: 'Channel is open. Talk to me in chat.' },
        ending: { headline: 'STATUS // EXFIL', subline: 'Mission complete. Thanks for running it with me.' },
        offline: { headline: 'STATUS // DARK', subline: 'Next deployment' },
      }),
      brandField.name(),
      brandField.socials(),
      brandField.schedule(),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...field(W, H, 60),
          reticle([610, 190, 700, 700], ref('primary'), { opacity: 0.08, animation: anim('spin', { duration: 60000, loop: true, easing: 'linear' }) }),
          radarBeam([680, 260, 560, 560], { opacity: 0.16, duration: 6400 }),
          // top furniture
          label([96, 84, 700, 28], 'ID // CALLSIGN // CH 01', { fill: ref('ink'), size: 20 }),
          label([1124, 84, 700, 28], 'SECTOR 07  ·  SIGNAL OK', { size: 18, align: 'right' }),
          ticks([96, 128, 1728, 12], LINE, 96, { every: 8, animation: scanlineAnim({ intensity: 0.4, duration: 2600 }) }),
          // top line
          rect([W / 2 - 9, 236, 18, 18], { fill: ref('accent'), animation: anim('blink', { duration: 1200, loop: true }) }),
          text([260, 270, 1400, 44], '{{headline}}', { id: 'headline', name: 'Top line', font: MONO, weight: 700, size: 30, fill: ref('primary'), letterSpacing: 0.16, transform: 'uppercase', align: 'center', maxLines: 1, valign: 'middle' }),
          // the callsign
          brackets([72, 336, 1776, 420], ref('ink'), 64, 4, { opacity: 0.55 }),
          label([104, 350, 300, 22], 'OPERATOR', { size: 14, fill: ref('primary') }),
          label([1516, 350, 300, 22], 'VERIFIED', { size: 14, align: 'right' }),
          text([110, 366, 1700, 360], '{{name}}', { id: 'name', name: 'Name', font: D, size: 340, lineHeight: 0.9, fill: ref('ink'), letterSpacing: 0.02, transform: 'uppercase', align: 'center', maxLines: 1, valign: 'middle', autoFit: true, shadow: { color: '#000000AA', blur: 30, y: 10 } }),
          rect([W / 2 - 150, 774, 230, 8], { fill: ref('primary') }),
          rect([W / 2 + 90, 774, 60, 8], { fill: ref('accent'), animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          text([260, 796, 1400, 44], '{{subline}}', { id: 'subline', name: 'Bottom line', font: MONO, weight: 400, size: 28, fill: BONE_DIM, align: 'center', maxLines: 1, valign: 'middle' }),
          // countdown
          brackets([740, 856, 440, 92], ref('primary'), 22, 3, { visibleWhen: 'showCountdown' }),
          widget([760, 862, 400, 80], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 76, fill: ref('ink'), align: 'center', letterSpacing: 0.04, config: countdownConfig('GOING LIVE'), visibleWhen: 'showCountdown' }),
          // schedule
          brackets([440, 856, 1040, 92], ref('primary'), 22, 3, { visibleWhen: 'showSchedule' }),
          text([470, 862, 980, 80], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 54, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', transform: 'uppercase', visibleWhen: 'showSchedule' }),
          // socials + bottom furniture
          ...hazard([96, 986, 300, 16], ref('accent'), '#1A1D16', 22),
          widget([560, 974, 800, 40], 'rotator', { id: 'socials', name: 'Socials', font: MONO, size: 24, weight: 700, fill: ref('ink'), align: 'center', transform: 'uppercase', letterSpacing: 0.06, config: rotatorConfig(4000) }),
          ...hazard([1524, 986, 300, 16], ref('accent'), '#1A1D16', 22),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumbBreach(), thumbDebrief(), streamScreens(), overlay(), webcam(), closing(), banner(), panels(), screensCallsign()];
