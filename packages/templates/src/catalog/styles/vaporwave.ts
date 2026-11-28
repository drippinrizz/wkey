/**
 * VAPORWAVE — sunset gradients, chrome type, endless grid, desktop-window nostalgia.
 * Midnight purple, hot pink primary, aqua accent. Archivo Black chrome headlines, Monoton accents, Space Grotesk body.
 * Japanese accent words: ストリーム (stream) · ようこそ (welcome) · ありがとう (thank you).
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, blob, brandField, countdownConfig, driftAnim, enter, glow, glowPulse, grain, image, linear,
  pattern, poly, rect, ref, rotatorConfig, screenFields, sheen, softShadow, styleFields, template, text, vec, vignette, widget, type Box, type Obj, type StyleKit,
} from '../kit';
import { sparkle } from '../deco';

export const kit: StyleKit = {
  key: 'vaporwave',
  palette: { bg: '#1B0B3A', ink: '#FFFFFF', primary: '#FF71CE', accent: '#01CDFE' },
  display: 'Archivo Black',
  body: 'Space Grotesk',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Space Grotesk';
const NEON = 'Monoton';
const JP = 'Dela Gothic One';
const YELLOW = '#FFFB96';

/** chrome gradient for big type */
const CHROME = linear(90, [0, '#FFFFFF'], [0.42, '#B9E9FF'], [0.5, '#3B2A8C'], [0.56, '#FF9BE0'], [1, '#FFFFFF']);

/** Shared dreamy depth for the opaque artboards: low hazy vignette + gentle film grain. */
const VIG = vignette({ color: '#0B0420', intensity: 0.26, size: 0.52 });
const GRAIN = grain({ type: 'grain', intensity: 0.22, scale: 1, opacity: 0.35 });
const DEPTH = { vignette: VIG, texture: GRAIN };

function sky(w: number, h: number, horizon: number): Obj[] {
  return [
    rect([0, 0, w, horizon], { fill: linear(90, [0, ref('bg')], [0.55, '#5B1A78'], [0.85, '#C73F8F'], [1, '#FF9A6B']) }),
    // layered mesh bloom so the sky reads hazy, not a flat ramp
    blob([-w * 0.12, -horizon * 0.2, w * 0.7, horizon * 0.95], '#FF71CE', { strength: 0.2, r: 0.6, opacity: 0.65 }),
    blob([w * 0.46, -horizon * 0.15, w * 0.72, horizon * 0.9], '#01CDFE', { strength: 0.16, r: 0.6, opacity: 0.55 }),
  ];
}

/** Sun disc with horizontal slits (vector, evenodd). */
function sun(b: Box, o: Obj = {}): Obj {
  let d = 'M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0Z';
  for (let i = 0; i < 6; i++) {
    const y = 56 + i * 7.5;
    const hh = 1.2 + i * 0.8;
    d += `M-1 ${y}H101V${y + hh}H-1Z`;
  }
  return vec(b, d, [0, 0, 100, 100], { fill: linear(90, [0, YELLOW], [0.55, '#FF9A6B'], [1, ref('primary')]), fillRule: 'evenodd', shadow: { color: alpha('#FF71CE', 0.8), blur: 60 }, ...o });
}

function floorGrid(y: number, w: number, h: number): Obj[] {
  return [
    rect([0, y, w, h], { fill: linear(90, [0, '#2A0B4A'], [1, '#0B0420']) }),
    pattern([0, y, w, h], 'perspective-grid', { color: ref('accent'), spacing: Math.round(w / 16), size: 2, shadow: { color: alpha('#01CDFE', 0.9), blur: 8 } }),
    rect([0, y - 2, w, 4], { fill: ref('primary'), shadow: { color: '#FF71CE', blur: 14 } }),
  ];
}

/** palm silhouette, viewBox 0 0 100 200 */
const PALM =
  'M46 200C47 150 50 110 58 60L62 60C56 110 54 150 54 200Z M60 58C40 40 20 40 2 54C22 34 44 34 60 50Z M60 56C66 30 84 18 100 18C82 26 70 38 62 58Z M60 56C48 30 30 20 10 22C32 14 52 24 62 52Z M62 58C80 46 96 50 100 66C88 54 76 54 62 62Z M60 58C52 70 50 86 54 100C46 86 46 68 58 56Z';

/** Retro desktop window: frame + title bar + close box. Returns [layers], content box = inner. */
function win(b: Box, title: string, o: Obj = {}): Obj[] {
  const [x, y, w, h] = b;
  return [
    rect([x + 10, y + 10, w, h], { fill: alpha('#000000', 0.35), ...o }),
    rect(b, { fill: '#D6D2E6', stroke: { color: '#FFFFFF', width: 2, position: 'center' }, bevel: bevel({ intensity: 0.2, light: '#FFFFFF', shadow: '#8A86A0' }), ...o }),
    rect([x + 6, y + 6, w - 12, 34], { fill: linear(0, [0, '#3B1E8C'], [1, ref('primary')]), ...o }),
    text([x + 18, y + 6, w - 80, 34], title, { font: BODY, weight: 700, size: 18, fill: '#FFFFFF', valign: 'middle', maxLines: 1, locked: true, ...o }),
    rect([x + w - 40, y + 11, 26, 24], { fill: '#D6D2E6', stroke: { color: '#1B0B3A', width: 1.5, position: 'center' }, ...o }),
    text([x + w - 40, y + 11, 26, 24], '×', { font: BODY, weight: 700, size: 18, fill: '#1B0B3A', align: 'center', valign: 'middle', locked: true, ...o }),
  ];
}
const winInner = (b: Box): Box => [b[0] + 8, b[1] + 46, b[2] - 16, b[3] - 54];

/* ------------------------------------------------------------------ thumbnail */

function thumb() {
  const W = 1280;
  const H = 720;
  const wb: Box = [700, 90, 520, 360];
  return template({
    id: 'thumb-vapor-sunsetdrive',
    name: 'Sunset Drive',
    kind: 'thumbnail',
    style: 'vaporwave',
    description: 'Chrome headline over a striped sun and a neon grid, with your screenshot in a retro desktop window. For chill runs, synthwave sets and nostalgia videos.',
    tags: ['vaporwave', 'synthwave', 'retro', 'chill', 'aesthetic'],
    fields: [
      F.text('title', 'Headline', 'MIDNIGHT DRIVE', { maxLength: 24 }),
      F.text('kicker', 'Top line', 'LO-FI RACING SESSION', { maxLength: 28 }),
      F.text('jp', 'Japanese line', 'ストリーム', { maxLength: 8, help: 'For example ストリーム (stream).' }),
      F.text('window', 'Window title', 'gameplay.exe', { maxLength: 20 }),
      F.image('shot', 'Screenshot', SAMPLE.vapor),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...sky(W, H, 470),
          sun([90, 110, 400, 400], { animation: driftAnim({ intensity: 0.45, duration: 8000 }) }),
          ...floorGrid(470, W, 250),
          vec([1140, 250, 140, 280], PALM, [0, 0, 100, 200], { fill: '#12052A' }),
          ...win(wb, '{{window}}'),
          image(winInner(wb), ref('shot'), { id: 'shot', name: 'Screenshot' }),
          text([60, 300, 900, 300], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 130, lineHeight: 0.92, fill: CHROME, stroke: { color: '#2A0B4A', width: 4 }, skewX: 8, transform: 'uppercase', maxLines: 2, valign: 'bottom', shadow: { color: ref('primary'), blur: 0, x: 8, y: 8 } }),
          text([66, 620, 700, 50], '{{kicker}}', { id: 'kicker', name: 'Kicker', font: BODY, weight: 700, size: 30, fill: YELLOW, letterSpacing: 0.3, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([66, 60, 500, 70], '{{jp}}', { id: 'jp', name: 'Japanese accent', font: JP, size: 48, fill: ref('accent'), maxLines: 1, valign: 'middle', shadow: { color: ref('accent'), blur: 16 } }),
          sparkle([1180, 40, 50, 50], '#FFFFFF', { opacity: 0.9, animation: glowPulse({ intensity: 0.5, duration: 3000 }) }),
          pattern([0, 0, W, H], 'noise', { color: '#FFFFFF', size: 1.5, seed: 2, opacity: 0.05 }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: DREAMWAVE */

function screens() {
  const W = 1920;
  const H = 1080;
  const wb: Box = [660, 640, 600, 220];
  return template({
    id: 'screens-vapor-dreamwave',
    name: 'Dreamwave',
    kind: 'stream-screen',
    style: 'vaporwave',
    description: 'Six sunset-grid screens with chrome headlines, a glowing striped sun, palm silhouettes and a countdown in a retro desktop window.',
    tags: ['starting soon', 'brb', 'vaporwave', 'synthwave', 'chill'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'tune in · turn down · drift', extra: { window: 'countdown.exe', windowText: '' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'grab a drink · stay a while', extra: { window: 'away.exe', windowText: 'BACK SOON' } },
        intermission: { headline: 'INTERMISSION', subline: 'side B playing now', extra: { window: 'intermission.exe', windowText: 'SIDE B' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'say hi in chat', extra: { window: 'chat.exe', windowText: 'ようこそ' } },
        ending: { headline: 'THANKS FOR WATCHING', subline: 'see you on the next drive', extra: { window: 'goodnight.exe', windowText: 'ありがとう' } },
        offline: { headline: 'OFFLINE', subline: 'next broadcast', extra: { window: 'schedule.exe', windowText: '' } },
      }),
      F.text('window', 'Window title', 'countdown.exe', { maxLength: 22 }),
      F.text('windowText', 'Window text', '', { maxLength: 16, help: 'Shown in the window on screens without a countdown or schedule. For example ようこそ (welcome) or ありがとう (thank you).' }),
      brandField.handle(),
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
          ...sky(W, H, 700),
          sun([660, 140, 600, 600], { animation: anim('shimmer', { duration: 5000, loop: true }) }),
          ...floorGrid(700, W, 380),
          vec([40, 220, 260, 520], PALM, [0, 0, 100, 200], { fill: '#12052A', animation: driftAnim({ intensity: 0.6, duration: 8000 }) }),
          vec([1640, 260, 240, 480], PALM, [0, 0, 100, 200], { fill: '#12052A', rotation: 0, animation: driftAnim({ intensity: 0.55, duration: 9000, delay: 400 }) }),
          text([80, 60, 900, 50], '@{{handle}}', { id: 'topHandle', name: 'Handle', font: BODY, weight: 700, size: 30, fill: ref('ink'), letterSpacing: 0.3, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          widget([1540, 60, 300, 50], 'clock', { id: 'clock', name: 'Clock', font: BODY, weight: 700, size: 30, fill: ref('ink'), align: 'right', config: { format: '12h' } }),
          text([120, 290, 1680, 250], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 190, lineHeight: 0.95, fill: CHROME, stroke: { color: '#2A0B4A', width: 6 }, skewX: 8, align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 2, shadow: { color: ref('primary'), blur: 0, x: 10, y: 10 } }),
          text([360, 560, 1200, 56], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 700, size: 36, fill: YELLOW, letterSpacing: 0.35, align: 'center', valign: 'middle', maxLines: 1, transform: 'lowercase' }),
          ...win(wb, '{{window}}'),
          widget(winInner(wb), 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 110, fill: '#1B0B3A', align: 'center', config: countdownConfig('ON AIR'), visibleWhen: 'showCountdown' }),
          text([wb[0] + 30, wb[1] + 50, wb[2] - 60, wb[3] - 60], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 48, fill: '#1B0B3A', align: 'center', valign: 'middle', maxLines: 2, transform: 'uppercase', visibleWhen: 'showSchedule' }),
          text([wb[0] + 30, wb[1] + 50, wb[2] - 60, wb[3] - 60], '{{windowText}}', { id: 'windowText', name: 'Window text', font: JP, size: 80, fill: '#1B0B3A', align: 'center', valign: 'middle', maxLines: 1 }),
          rect([660, 940, 600, 64], { fill: alpha('#1B0B3A', 0.75), radius: 32, stroke: { color: ref('accent'), width: 2, position: 'center' } }),
          widget([680, 944, 560, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 28, fill: ref('ink'), align: 'center', letterSpacing: 0.1, config: rotatorConfig(4000) }),
          text([80, 990, 400, 60], 'ストリーム', { font: JP, size: 30, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true, opacity: 0.8 }),
          text([1460, 990, 380, 60], 'VOL. 07', { font: NEON, size: 40, fill: ref('primary'), align: 'right', maxLines: 1, valign: 'middle', locked: true, shadow: { color: ref('primary'), blur: 14 }, animation: glowPulse({ intensity: 0.6, duration: 4000 }) }),
          pattern([0, 0, W, H], 'noise', { color: '#FFFFFF', size: 1.5, seed: 4, opacity: 0.05 }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: PLAZA */

function overlay() {
  const W = 1920;
  const H = 1080;
  const wb: Box = [40, 600, 560, 400];
  const cam = winInner(wb);
  return template({
    id: 'overlay-vapor-plaza',
    name: 'Plaza',
    kind: 'overlay',
    style: 'vaporwave',
    description: 'Your webcam inside a retro desktop window, a chrome handle, a pop-up window for new followers and rotating socials. Transparent background for OBS.',
    tags: ['overlay', 'vaporwave', 'retro', 'webcam'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('window', 'Window title', 'webcam.exe', { maxLength: 20 }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // frame only (no fill behind the camera)
          rect([wb[0] + 10, wb[1] + 10, wb[2], wb[3]], { stroke: { color: alpha('#000000', 0.35), width: 10, position: 'center' } }),
          ...win([wb[0], wb[1], wb[2], 46], '{{window}}'),
          rect([wb[0], wb[1] + 40, wb[2], wb[3] - 40], { stroke: { color: '#D6D2E6', width: 12, position: 'center' }, shadow: softShadow('#00000055', { blur: 30, y: 14 }) }),
          text([wb[0] + wb[2] - 330, wb[1] + wb[3] + 10, 340, 60], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 46, fill: CHROME, stroke: { color: '#2A0B4A', width: 3 }, skewX: 8, align: 'right', transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: ref('primary'), blur: 0, x: 4, y: 4 } }),
          // follower popup
          ...win([1500, 40, 380, 130], 'new_follower.txt'),
          widget([1512, 92, 356, 66], 'label', { id: 'follow', name: 'Latest follower', font: D, size: 32, fill: '#1B0B3A', align: 'center', transform: 'uppercase', config: { text: '{{latestFollow}}' } }),
          sheen([1500, 40, 380, 130], { color: '#FF71CE', strength: 0.3, intensity: 0.8, duration: 4600, delay: 500 }),
          // socials pill
          rect([1380, 1004, 500, 52], { fill: alpha('#1B0B3A', 0.8), radius: 26, stroke: { color: ref('accent'), width: 2, position: 'center' }, glow: glow(ref('accent'), { blur: 16 }), animation: glowPulse({ intensity: 0.8, duration: 2600 }) }),
          widget([1400, 1006, 460, 48], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 24, fill: ref('ink'), align: 'center', config: rotatorConfig(5000) }),
          sparkle([620, 590, 40, 40], '#FFFFFF', { animation: anim('pulse', { duration: 2000, loop: true, intensity: 1 }) }),
          sparkle([1340, 980, 36, 36], '#FFFFFF', { opacity: 0.9, animation: glowPulse({ intensity: 0.9, duration: 2800, delay: 300 }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower pop-up', x: 1500, y: 40, width: 380, height: 130, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: AFTERGLOW */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'THANKS FOR WATCHING', { maxLength: 28 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE', { maxLength: 18 }),
    F.text('jp', 'Japanese line', 'ありがとう', { maxLength: 8, help: 'For example ありがとう (thank you).' }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...sky(1920, 1080, 860),
      sun([1360, 300, 460, 460], { animation: enter('slide-up', 0, { duration: 1400 }) }),
      ...floorGrid(860, 1920, 220),
      text([80, 60, 1300, 220], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 110, lineHeight: 0.95, fill: CHROME, stroke: { color: '#2A0B4A', width: 4 }, skewX: 8, transform: 'uppercase', maxLines: 2, valign: 'middle', shadow: { color: ref('primary'), blur: 0, x: 8, y: 8 }, animation: enter('slide-right', 1) }),
      ...win([96, 340, 600, 380], 'next_video.mp4').map((l) => ({ ...l, animation: enter('scale-in', 2) })),
      ...win([740, 340, 600, 380], 'best_of.mp4').map((l) => ({ ...l, animation: enter('scale-in', 3) })),
      image([1480, 420, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: '#FFFFFF', width: 6 }, animation: enter('scale-in', 4) }),
      rect([1420, 700, 340, 80], { fill: ref('primary'), radius: 40, shadow: { color: '#FF71CE', blur: 24 }, bevel: bevel({ intensity: 0.22, light: '#FFC7EC', shadow: '#8A1E63' }), animation: enter('slide-up', 5) }),
      text([1420, 700, 340, 80], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 36, fill: '#FFFFFF', align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('slide-up', 5) }),
      text([96, 760, 1200, 60], '{{jp}}  ·  @{{handle}}', { id: 'sign', name: 'Sign-off', font: JP, size: 40, fill: ref('accent'), maxLines: 1, valign: 'middle', shadow: { color: '#01CDFE55', blur: 8 }, animation: enter('fade-in', 6) }),
      sheen([60, 40, 1800, 740], { color: '#FF71CE', strength: 0.14, intensity: 0.45, duration: 6400, delay: 1600 }),
    ],
    {
      label: CLOSING_SIZES.landscape.label,
      platforms: CLOSING_SIZES.landscape.platforms,
      background: ref('bg'),
      ...DEPTH,
      durationMs: 7000,
      guides: [
        { label: 'End-screen video', x: 104, y: 386, width: 584, height: 326, kind: 'note' },
        { label: 'End-screen video', x: 748, y: 386, width: 584, height: 326, kind: 'note' },
        { label: 'Subscribe element', x: 1480, y: 420, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const horizon = v ? 1300 : 760;
    return artboard(
      id,
      w,
      h,
      [
        ...sky(w, h, horizon),
        sun([w / 2 - (v ? 380 : 300), horizon - (v ? 640 : 480), v ? 760 : 600, v ? 760 : 600], { opacity: 0.9, animation: driftAnim({ intensity: 0.45, duration: 8000 }) }),
        ...floorGrid(horizon, w, h - horizon),
        image([w / 2 - 150, v ? 300 : 80, 300, 300], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: '#FFFFFF', width: 8 }, animation: enter('scale-in', 0) }),
        text([40, v ? 660 : 400, w - 80, v ? 380 : 230], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: v ? 140 : 100, lineHeight: 0.95, fill: CHROME, stroke: { color: '#2A0B4A', width: 5 }, skewX: 8, align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 3, shadow: { color: ref('primary'), blur: 0, x: 8, y: 8 }, animation: enter('slide-up', 1) }),
        rect([w / 2 - 230, v ? 1080 : 660, 460, 96], { fill: ref('primary'), radius: 48, shadow: { color: '#FF71CE', blur: 30 }, bevel: bevel({ intensity: 0.22, light: '#FFC7EC', shadow: '#8A1E63' }), animation: enter('scale-in', 2) }),
        text([w / 2 - 230, v ? 1080 : 660, 460, 96], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 44, fill: '#FFFFFF', align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('scale-in', 2) }),
        text([40, v ? 1200 : 780, w - 80, 60], '{{jp}}  ·  @{{handle}}', { id: 'sign', name: 'Sign-off', font: JP, size: 38, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle', shadow: { color: '#01CDFE55', blur: 8 }, animation: enter('fade-in', 3) }),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-vapor-afterglow',
    name: 'Afterglow',
    kind: 'closing-card',
    style: 'vaporwave',
    description: 'A striped sun rises behind a chrome “Thanks for watching”, with end-screen slots drawn as retro windows and a glowing subscribe pill. In 16:9, 9:16 and 1:1.',
    tags: ['end screen', 'outro', 'vaporwave', 'synthwave'],
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ banner: HORIZON (free) */

function banner() {
  const fields = [brandField.name('NIGHT OWL'), brandField.tagline('Chill runs and late-night drives.'), brandField.schedule(), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [360, 40, 1100, 420] : [60, 40, 1080, 400];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 400;
    const horizon = cy + ch * 0.72;
    return artboard(
      id,
      w,
      h,
      [
        ...sky(w, h, horizon),
        sun([cx + cw - 420 * u, horizon - 330 * u, 380 * u, 380 * u], { animation: driftAnim({ intensity: 0.2, duration: 9000 }) }),
        ...floorGrid(horizon, w, h - horizon),
        vec([cx + cw - 130 * u, horizon - 300 * u, 150 * u, 300 * u], PALM, [0, 0, 100, 200], { fill: '#12052A' }),
        text([cx, cy + 10 * u, cw * 0.7, 40 * u], '@{{handle}}', { id: 'handleTop', name: 'Handle', font: BODY, weight: 700, size: 28 * u, fill: YELLOW, letterSpacing: 0.3, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
        text([cx, cy + 50 * u, cw * 0.68, 150 * u], '{{name}}', { id: 'name', name: 'Name', font: D, size: 130 * u, fill: CHROME, stroke: { color: '#2A0B4A', width: 4 * u }, skewX: 8, transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: ref('primary'), blur: 0, x: 7 * u, y: 7 * u } }),
        text([cx, cy + 208 * u, cw * 0.62, 40 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, weight: 700, size: 30 * u, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        rect([cx, cy + ch * 0.72 + 24 * u, cw * 0.56, 56 * u], { fill: alpha('#1B0B3A', 0.8), radius: 28 * u, stroke: { color: ref('accent'), width: 2 * u, position: 'center' } }),
        text([cx + 24 * u, cy + ch * 0.72 + 24 * u, cw * 0.56 - 48 * u, 56 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: BODY, weight: 700, size: 26 * u, fill: ref('ink'), maxLines: 1, valign: 'middle', letterSpacing: 0.1, transform: 'uppercase' }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-vapor-horizon',
    name: 'Horizon',
    kind: 'social-banner',
    style: 'vaporwave',
    description: 'Sunset-grid banners for Twitch, YouTube and X with your name in chrome type, a tagline and a schedule pill.',
    tags: ['free twitch banner', 'youtube banner', 'vaporwave', 'synthwave', 'free'],
    tier: 'free',
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ stream screens: CHROME (name first) */

function screensChrome() {
  const W = 1920;
  const H = 1080;
  const horizon = 770;
  const cw: Box = [710, 792, 500, 146];
  const sw: Box = [560, 792, 800, 146];
  return template({
    id: 'screens-vapor-chrome',
    name: 'Chrome',
    kind: 'stream-screen',
    style: 'vaporwave',
    description: 'Six sunset-grid screens with your name in chrome type set very large in the centre over a striped sun, a small line above and below, a countdown window and rotating socials.',
    tags: ['starting soon', 'gamertag', 'name screen', 'vaporwave', 'synthwave'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon', subline: 'tune in · turn down · drift' },
        brb: { headline: 'be right back', subline: 'grab a drink · stay a while' },
        intermission: { headline: 'intermission', subline: 'side B playing now' },
        'just-chatting': { headline: 'just chatting', subline: 'say hi in chat' },
        ending: { headline: 'thanks for watching', subline: 'see you on the next drive' },
        offline: { headline: 'offline', subline: 'next broadcast' },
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
          ...sky(W, H, horizon),
          sun([620, 110, 680, 680], { animation: anim('shimmer', { duration: 5000, loop: true }) }),
          ...floorGrid(horizon, W, H - horizon),
          vec([10, 420, 180, 360], PALM, [0, 0, 100, 200], { fill: '#12052A', animation: driftAnim({ intensity: 0.6, duration: 8000 }) }),
          vec([1740, 440, 170, 340], PALM, [0, 0, 100, 200], { fill: '#12052A', animation: driftAnim({ intensity: 0.55, duration: 9000, delay: 400 }) }),
          sparkle([150, 110, 44, 44], '#FFFFFF', { opacity: 0.85, animation: glowPulse({ intensity: 0.5, duration: 3000 }) }),
          sparkle([1730, 150, 34, 34], '#FFFFFF', { opacity: 0.7, animation: glowPulse({ intensity: 0.5, duration: 3400, delay: 600 }) }),
          text([360, 250, 1200, 56], '{{headline}}', { id: 'headline', name: 'Top line', font: BODY, weight: 700, size: 36, fill: YELLOW, letterSpacing: 0.35, align: 'center', valign: 'middle', maxLines: 1, transform: 'lowercase', shadow: { color: alpha('#1B0B3A', 0.6), blur: 12 } }),
          text([40, 330, 1840, 350], '{{name}}', { id: 'name', name: 'Name', font: D, size: 300, lineHeight: 1, fill: CHROME, stroke: { color: '#2A0B4A', width: 7 }, skewX: 8, align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, autoFit: true, shadow: { color: ref('primary'), blur: 0, x: 12, y: 12 } }),
          text([360, 694, 1200, 52], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, weight: 700, size: 30, fill: ref('ink'), letterSpacing: 0.3, align: 'center', valign: 'middle', maxLines: 1, transform: 'lowercase', shadow: { color: alpha('#1B0B3A', 0.7), blur: 12 } }),
          ...win(cw, 'countdown.exe', { visibleWhen: 'showCountdown' }),
          widget(winInner(cw), 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 72, fill: '#1B0B3A', align: 'center', config: countdownConfig('ON AIR'), visibleWhen: 'showCountdown' }),
          ...win(sw, 'schedule.exe', { visibleWhen: 'showSchedule' }),
          text(winInner(sw), '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 40, fill: '#1B0B3A', align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', visibleWhen: 'showSchedule' }),
          rect([660, 966, 600, 60], { fill: alpha('#1B0B3A', 0.75), radius: 30, stroke: { color: ref('accent'), width: 2, position: 'center' } }),
          widget([680, 968, 560, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 26, fill: ref('ink'), align: 'center', letterSpacing: 0.1, config: rotatorConfig(4000) }),
          // ストリーム = "stream"
          text([80, 990, 400, 50], 'ストリーム', { font: JP, size: 28, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true, opacity: 0.8 }),
          text([1460, 990, 380, 50], 'VOL. 07', { font: NEON, size: 36, fill: ref('primary'), align: 'right', maxLines: 1, valign: 'middle', locked: true, shadow: { color: ref('primary'), blur: 14 }, animation: glowPulse({ intensity: 0.6, duration: 4000 }) }),
          pattern([0, 0, W, H], 'noise', { color: '#FFFFFF', size: 1.5, seed: 9, opacity: 0.05 }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), banner(), screensChrome()];
void poly;
