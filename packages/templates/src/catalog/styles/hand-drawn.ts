/**
 * HAND-DRAWN — construction paper, crayon strokes, wobbly frames, doodles and stick figures.
 * Manila paper field, crayon charcoal ink, crayon-red primary, crayon-green accent.
 * Gochi Hand display + Patrick Hand body. Seed of the hand-drawn drop: keep it quirky.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, brandField, countdownConfig, enter, image, panelFields, panelIcons,
  pattern, poly, rect, ref, rotatorConfig, screenFields, styleFields, template, text, vec, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';

export const kit: StyleKit = {
  key: 'hand-drawn',
  palette: { bg: '#F6ECD4', ink: '#3A3330', primary: '#E2574C', accent: '#4C9A62' },
  display: 'Gochi Hand',
  body: 'Patrick Hand',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Patrick Hand';
const SKY = '#7FB5D5';
const SUNY = '#F2C14E';
const PAPER_RED = '#E8A49C';
const PAPER_GREEN = '#B5CDA3';
const softShadow = { color: '#3A333033', blur: 18, x: 2, y: 8 };
const r2 = (n: number) => Math.round(n * 100) / 100;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
/** One wobbly loop around a rect, as path points. */
function loop(x0: number, y0: number, x1: number, y1: number, step: number, jitter: number, rnd: () => number): string {
  const pts: [number, number][] = [];
  const edge = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push([ax + (bx - ax) * t + (rnd() - 0.5) * jitter, ay + (by - ay) * t + (rnd() - 0.5) * jitter]);
    }
  };
  edge(x0, y0, x1, y0);
  edge(x1, y0, x1, y1);
  edge(x1, y1, x0, y1);
  edge(x0, y1, x0, y0);
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r2(x)} ${r2(y)}`).join('') + 'Z';
}
/** Wobbly crayon frame (outer loop minus inner loop, evenodd). */
function crayonFrame(b: Box, fill: unknown, t = 10, seed = 7, o: Obj = {}): Obj {
  const [, , w, h] = b;
  const rnd = rng(seed);
  const d = loop(2, 2, w - 2, h - 2, 34, 5, rnd) + loop(2 + t, 2 + t, w - 2 - t, h - 2 - t, 34, 5, rnd);
  return vec(b, d, [0, 0, w, h], { fill, fillRule: 'evenodd', ...o });
}
/** Zigzag crayon scribble underline. */
function scribble(b: Box, fill: unknown, n = 9, o: Obj = {}): Obj {
  const [, , w, h] = b;
  const t = Math.max(3, h * 0.22);
  let top = '';
  let bottom = '';
  for (let i = 0; i <= n; i++) {
    const x = r2((i / n) * w);
    const y = r2(i % 2 ? 0 : h - t);
    top += `${i ? 'L' : 'M'}${x} ${y}`;
  }
  for (let i = n; i >= 0; i--) {
    const x = r2((i / n) * w);
    const y = r2((i % 2 ? 0 : h - t) + t);
    bottom += `L${x} ${y}`;
  }
  return vec(b, top + bottom + 'Z', [0, 0, w, h], { fill, ...o });
}
/** Stick figure, arms configurable. viewBox 0 0 100 140. */
function stickPath(pose: 'wave' | 'arms-down' | 'cheer'): string {
  const head = 'M36 20a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z M41 20a9 9 0 1 1 18 0a9 9 0 1 1 -18 0Z';
  const torso = 'M47.5 36h5v40h-5Z';
  const legs = 'M48 74L33 112L38 115L52 80Z M52 74L67 112L62 115L48 80Z';
  const arms =
    pose === 'wave'
      ? 'M48 44L25 60L28 65L51 49Z M52 46L73 28L77 32L55 50Z'
      : pose === 'cheer'
        ? 'M48 46L27 28L31 24L52 42Z M52 42L73 24L77 28L56 46Z'
        : 'M48 44L26 62L29 66L51 49Z M52 44L74 62L71 66L49 49Z';
  return head + torso + arms + legs;
}
const stick = (b: Box, fill: unknown, pose: 'wave' | 'arms-down' | 'cheer' = 'wave', o: Obj = {}): Obj => vec(b, stickPath(pose), [0, 0, 100, 140], { fill, fillRule: 'evenodd', ...o });
/** Crayon sun doodle: ring + rays. viewBox 100×100. */
function sunPath(): string {
  let d = 'M26 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z M33 50a17 17 0 1 1 34 0a17 17 0 1 1 -34 0Z';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = -sa * 2.6;
    const ny = ca * 2.6;
    d += `M${r2(50 + ca * 32 + nx)} ${r2(50 + sa * 32 + ny)}L${r2(50 + ca * 47 + nx)} ${r2(50 + sa * 47 + ny)}L${r2(50 + ca * 47 - nx)} ${r2(50 + sa * 47 - ny)}L${r2(50 + ca * 32 - nx)} ${r2(50 + sa * 32 - ny)}Z`;
  }
  return d;
}
const sun = (b: Box, fill: unknown, o: Obj = {}): Obj => vec(b, sunPath(), [0, 0, 100, 100], { fill, fillRule: 'evenodd', ...o });
/** Torn construction-paper scrap (normalized jagged polygon). */
function tornPts(seed = 3, jag = 0.035): [number, number][] {
  const rnd = rng(seed);
  const pts: [number, number][] = [];
  const edge = (ax: number, ay: number, bx: number, by: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push([ax + (bx - ax) * t + (rnd() - 0.5) * jag, ay + (by - ay) * t + (rnd() - 0.5) * jag]);
    }
  };
  edge(0.02, 0.03, 0.98, 0.02, 7);
  edge(0.98, 0.02, 0.97, 0.97, 4);
  edge(0.97, 0.97, 0.03, 0.98, 7);
  edge(0.03, 0.98, 0.02, 0.03, 4);
  return pts.map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
}
const scrap = (b: Box, fill: unknown, seed = 3, o: Obj = {}): Obj => poly(b, tornPts(seed), { fill, shadow: softShadow, ...o });
/** Manila paper grain. */
function grain(w: number, h: number): Obj[] {
  return [pattern([0, 0, w, h], 'noise', { color: '#8A7A58', size: 1.6, seed: 17, opacity: 0.09 }), pattern([0, 0, w, h], 'diagonal', { color: alpha('#3A3330', 0.04), spacing: 9, size: 2 })];
}

/* ------------------------------------------------------------------ thumbnail: SHOW AND TELL */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-drawn-showtell',
    name: 'Show and Tell',
    kind: 'thumbnail',
    style: 'hand-drawn',
    description: 'A photo in a wobbly crayon frame on manila paper, a handwritten headline with a scribble underline, a stick figure presenter and a crayon sun. For doodle streams, casual games and family videos.',
    tags: ['hand-drawn', 'crayon', 'doodle', 'wholesome', 'craft'],
    fields: [
      F.text('title', 'Headline', 'i drew my whole chat', { maxLength: 36 }),
      F.text('label', 'Paper label', 'day 3', { maxLength: 12 }),
      F.image('photo', 'Photo', SAMPLE.cozy),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...grain(W, H),
          sun([1080, 40, 150, 150], SUNY, { animation: anim('spin', { duration: 24000, loop: true, easing: 'linear' }) }),
          image([660, 110, 520, 420], ref('photo'), { id: 'photo', name: 'Photo', rotation: 2 }),
          crayonFrame([644, 94, 552, 452], ref('accent'), 14, 11, { rotation: 2 }),
          scrap([600, 470, 220, 110], PAPER_RED, 5, { rotation: -6 }),
          text([614, 482, 192, 86], '{{label}}', { id: 'label', name: 'Paper label', font: D, size: 54, fill: '#FFF9EC', align: 'center', valign: 'middle', maxLines: 1, rotation: -6 }),
          text([56, 120, 560, 320], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 110, lineHeight: 0.95, fill: ref('ink'), maxLines: 4, valign: 'bottom', autoFit: true }),
          scribble([60, 460, 420, 26], ref('primary'), 11),
          stick([80, 520, 120, 168], ref('ink'), 'wave', { animation: anim('float', { duration: 4200, loop: true, intensity: 0.4 }) }),
          text([210, 580, 230, 60], 'hi chat!!', { font: BODY, size: 38, fill: ref('primary'), valign: 'middle', maxLines: 1, locked: true, rotation: -4 }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: RECESS */

function screens() {
  const W = 1920;
  const H = 1080;
  const card: Box = [440, 150, 1040, 720];
  return template({
    id: 'screens-drawn-recess',
    name: 'Recess',
    kind: 'stream-screen',
    style: 'hand-drawn',
    description: 'Six screens on torn construction paper with a handwritten headline, a crayon-framed countdown, a sun doodle, stick figures and rotating socials on a paper strip.',
    tags: ['starting soon', 'brb', 'hand-drawn', 'crayon', 'doodle'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon!', subline: 'get your juice box and find a seat' },
        brb: { headline: 'be right back', subline: 'went to sharpen my crayons' },
        intermission: { headline: 'snack break', subline: 'back in five-ish minutes' },
        'just-chatting': { headline: 'just chatting', subline: 'draw with me or just hang out' },
        ending: { headline: 'the end', subline: 'thanks for coming to my show and tell' },
        offline: { headline: 'gone home', subline: 'find me on these:' },
      }),
      brandField.name(),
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
          ...grain(W, H),
          sun([1660, 60, 180, 180], SUNY, { animation: anim('spin', { duration: 26000, loop: true, easing: 'linear' }) }),
          scrap([120, 640, 260, 300], PAPER_GREEN, 9, { rotation: -5 }),
          stick([180, 690, 130, 182], ref('ink'), 'cheer', { rotation: -5 }),
          scrap(card, '#FDF6E6', 4),
          crayonFrame([card[0] + 26, card[1] + 26, card[2] - 52, card[3] - 52], alpha('#E2574C', 0.55), 8, 13),
          text([card[0] + 90, card[1] + 66, card[2] - 180, 44], '{{name}} is live (sort of)', { id: 'hello', name: 'Greeting', font: BODY, size: 32, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle' }),
          text([card[0] + 70, card[1] + 110, card[2] - 140, 280], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 160, lineHeight: 0.92, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle', autoFit: true }),
          scribble([card[0] + card[2] / 2 - 220, card[1] + 388, 440, 24], ref('primary'), 12),
          text([card[0] + 90, card[1] + 420, card[2] - 180, 48], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, size: 34, fill: alpha('#3A3330', 0.85), align: 'center', maxLines: 1, valign: 'middle' }),
          crayonFrame([card[0] + card[2] / 2 - 210, card[1] + 480, 420, 130], ref('accent'), 10, 21, { visibleWhen: 'showCountdown' }),
          widget([card[0] + card[2] / 2 - 190, card[1] + 496, 380, 98], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 80, fill: ref('ink'), align: 'center', config: countdownConfig('go time!'), visibleWhen: 'showCountdown' }),
          scrap([card[0] + card[2] / 2 - 330, card[1] + 480, 660, 120], PAPER_RED, 7, { visibleWhen: 'showSchedule' }),
          text([card[0] + card[2] / 2 - 290, card[1] + 490, 580, 100], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 52, fill: '#FFF9EC', align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          stick([card[0] + card[2] - 90, card[1] + card[3] - 130, 110, 154], ref('ink'), 'wave', { animation: anim('float', { duration: 4600, loop: true, intensity: 0.35 }) }),
          // socials strip
          scrap([620, 940, 680, 86], PAPER_GREEN, 12),
          vec([664, 962, 40, 40], ICONS.chat, [0, 0, 24, 24], { fill: ref('ink'), fillRule: 'evenodd' }),
          widget([724, 952, 540, 62], 'rotator', { id: 'socials', name: 'Socials', font: BODY, size: 30, fill: ref('ink'), align: 'left', config: rotatorConfig(4200) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ webcam: SCRIBBLE */

function webcam() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1420, 560, 440, 330];
  return template({
    id: 'webcam-drawn-scribble',
    name: 'Scribble',
    kind: 'webcam-frame',
    style: 'hand-drawn',
    description: 'A wobbly crayon webcam frame with a torn-paper caption, a stick figure peeking over the top and a little sun. Transparent background for OBS.',
    tags: ['webcam', 'hand-drawn', 'crayon', 'facecam', 'doodle'],
    fields: [brandField.handle(), F.text('caption', 'Caption', 'live crayon cam', { maxLength: 22 }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          crayonFrame([cam[0] - 18, cam[1] - 18, cam[2] + 36, cam[3] + 36], ref('primary'), 14, 9, { shadow: softShadow }),
          stick([cam[0] + 40, cam[1] - 112, 80, 112], ref('ink'), 'cheer', { animation: anim('float', { duration: 4400, loop: true, intensity: 0.3 }) }),
          sun([cam[0] + cam[2] - 48, cam[1] - 72, 90, 90], SUNY, { animation: anim('spin', { duration: 22000, loop: true, easing: 'linear' }) }),
          scrap([cam[0] - 36, cam[1] + cam[3] + 16, 320, 86], PAPER_GREEN, 6, { rotation: -3 }),
          text([cam[0] - 10, cam[1] + cam[3] + 26, 240, 62], '{{caption}}', { id: 'caption', name: 'Caption', font: D, size: 40, fill: ref('ink'), valign: 'middle', maxLines: 1, rotation: -3 }),
          text([cam[0] + cam[2] - 180, cam[1] + cam[3] + 42, 180, 44], '@{{handle}}', { id: 'handle', name: 'Handle', font: BODY, size: 26, fill: ref('accent'), align: 'right', maxLines: 1, valign: 'middle' }),
          scribble([cam[0] - 10, cam[1] + cam[3] + 110, 260, 18], ref('primary'), 9, { rotation: -3 }),
        ],
        { label: '1080p canvas', platforms: ['obs', 'twitch', 'kick', 'youtube'], transparent: true, guides: [{ label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: THE END (transparent) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'the end', { maxLength: 24 }),
    F.text('cta', 'Button', 'subscribe pls', { maxLength: 16 }),
    F.text('cta2', 'Small line', 'new doodles every week', { maxLength: 40 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (cx: number, cy: number, s: number): Obj[] => {
    const w = 860 * s;
    const h = 560 * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return [
      scrap([x, y, w, h], '#FDF6E6', 8, { animation: enter('scale-in', 0, { easing: 'spring' }) }),
      crayonFrame([x + 26 * s, y + 26 * s, w - 52 * s, h - 52 * s], alpha('#4C9A62', 0.55), 8 * s, 15, { animation: enter('fade-in', 1) }),
      image([cx - 90 * s, y + 48 * s, 180 * s, 180 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('primary'), width: 7 * s }, animation: enter('scale-in', 1) }),
      stick([x + 70 * s, y + h - 200 * s, 100 * s, 140 * s], ref('ink'), 'wave', { animation: enter('fade-in', 3) }),
      text([x + 60 * s, y + 240 * s, w - 120 * s, 130 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 100 * s, lineHeight: 0.92, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle', autoFit: true, animation: enter('slide-up', 2) }),
      scribble([cx - 180 * s, y + 364 * s, 360 * s, 20 * s], ref('primary'), 10, { animation: enter('fade-in', 2) }),
      crayonFrame([cx - 170 * s, y + 396 * s, 340 * s, 88 * s], ref('accent'), 9 * s, 19, { animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([cx - 170 * s, y + 398 * s, 340 * s, 84 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, size: 44 * s, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([x + 50 * s, y + 494 * s, w - 100 * s, 40 * s], 'drawn by @{{handle}} · {{cta2}}', { id: 'sub', name: 'Small line', font: BODY, size: 26 * s, fill: alpha('#3A3330', 0.8), align: 'center', maxLines: 1, valign: 'middle', animation: enter('fade-in', 4) }),
    ];
  };
  const landscape = artboard('landscape', 1920, 1080, block(1360, 560, 0.9), {
    label: CLOSING_SIZES.landscape.label,
    platforms: CLOSING_SIZES.landscape.platforms,
    transparent: true,
    durationMs: 6000,
    guides: [
      { label: 'End-screen video', x: 96, y: 200, width: 800, height: 450, kind: 'note' },
      { label: 'Keep your video visible here', x: 0, y: 0, width: 920, height: 1080, kind: 'note' },
    ],
  });
  const vertical = artboard('vertical', 1080, 1920, block(540, 900, 1.1), { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, transparent: true, durationMs: 6000, guides: GUIDES.verticalUi() });
  const square = artboard('square', 1080, 1080, block(540, 560, 1.06), { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, transparent: true, durationMs: 6000 });
  return template({
    id: 'closing-drawn-theend',
    name: 'The End',
    kind: 'closing-card',
    style: 'hand-drawn',
    description: 'A torn-paper outro card that springs in with your avatar, a crayon subscribe button, a scribble underline and a waving stick figure.',
    tags: ['end screen', 'outro', 'transparent', 'hand-drawn', 'crayon'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ banner: FRIDGE */

function banner() {
  const fields = [brandField.name(), brandField.tagline('doodles, chaos and juice breaks'), brandField.schedule(), brandField.handle(), brandField.avatar(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [380, 50, 1060, 400] : [60, 50, 1080, 380];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 400;
    return artboard(
      id,
      w,
      h,
      [
        ...grain(w, h),
        sun([cx + cw * 0.56, cy + 10 * u, 120 * u, 120 * u], SUNY, { animation: anim('spin', { duration: 26000, loop: true, easing: 'linear' }) }),
        // taped-up drawing with the avatar
        scrap([cx + cw - 300 * u, cy + 30 * u, 260 * u, 320 * u], '#FDF6E6', 10, { rotation: 4 }),
        image([cx + cw - 272 * u, cy + 58 * u, 204 * u, 204 * u], ref('avatar'), { id: 'avatar', name: 'Avatar', rotation: 4 }),
        crayonFrame([cx + cw - 280 * u, cy + 50 * u, 220 * u, 220 * u], ref('accent'), 9 * u, 17, { rotation: 4 }),
        text([cx + cw - 272 * u, cy + 272 * u, 204 * u, 56 * u], 'by @{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 32 * u, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, rotation: 4 }),
        stick([cx + cw - 360 * u, cy + 220 * u, 90 * u, 126 * u], ref('ink'), 'cheer', { animation: anim('float', { duration: 4600, loop: true, intensity: 0.3 }) }),
        text([cx, cy + 22 * u, cw * 0.6, 40 * u], 'welcome to', { font: BODY, size: 30 * u, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true }),
        text([cx - 4 * u, cy + 58 * u, cw * 0.62, 160 * u], '{{name}}', { id: 'name', name: 'Name', font: D, size: 140 * u, fill: ref('ink'), maxLines: 1, valign: 'middle', autoFit: true }),
        scribble([cx, cy + 212 * u, cw * 0.44, 20 * u], ref('primary'), 12),
        text([cx, cy + 240 * u, cw * 0.58, 44 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, size: 30 * u, fill: alpha('#3A3330', 0.85), maxLines: 1, valign: 'middle' }),
        scrap([cx, cy + 296 * u, cw * 0.48, 70 * u], PAPER_RED, 14),
        vec([cx + 18 * u, cy + 312 * u, 38 * u, 38 * u], ICONS.clock, [0, 0, 24, 24], { fill: '#FFF9EC', fillRule: 'evenodd' }),
        text([cx + 66 * u, cy + 296 * u, cw * 0.48 - 90 * u, 70 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 34 * u, fill: '#FFF9EC', maxLines: 1, valign: 'middle' }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-drawn-fridge',
    name: 'Fridge',
    kind: 'social-banner',
    style: 'hand-drawn',
    description: 'Banners that look like drawings stuck to a fridge: a handwritten name with a scribble underline, a taped-up avatar drawing, a stick figure and a torn-paper schedule.',
    tags: ['twitch banner', 'youtube banner', 'hand-drawn', 'crayon'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels: CRAYONS */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-drawn-crayons',
    name: 'Crayons',
    kind: 'panel',
    style: 'hand-drawn',
    description: 'Construction-paper Twitch panels with a wobbly crayon border, a green icon blob and handwritten titles. All seven labels included.',
    tags: ['twitch panels', 'hand-drawn', 'crayon', 'cute'],
    fields: [
      ...panelFields({ ABOUT: 'about me', SCHEDULE: 'schedule', RULES: 'class rules', DONATE: 'juice fund', SETUP: 'my desk', DISCORD: 'clubhouse', SPONSORS: 'gold stars' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([3, 3, W - 6, H - 6], { fill: '#FDF6E6' }),
          pattern([3, 3, W - 6, H - 6], 'noise', { color: '#8A7A58', size: 1.5, seed: 8, opacity: 0.08 }),
          crayonFrame([4, 4, W - 8, H - 8], ref('primary'), 7, 23),
          poly([16, 18, 64, 64], tornPts(6, 0.06), { fill: ref('accent') }),
          ...panelIcons([31, 33, 34, 34], '#FFF9EC'),
          text([96, 8, 196, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, size: 38, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: FAN SIGN (name first) */

function screensFanSign() {
  const W = 1920;
  const H = 1080;
  const sign: Box = [120, 236, 1680, 452];
  const tilt = -1.5;
  return template({
    id: 'screens-drawn-fansign',
    name: 'Fan Sign',
    kind: 'stream-screen',
    style: 'hand-drawn',
    description: 'Six screens with your name set large in the centre in crayon handwriting on a paper sign held up by two cheering stick figures, a small line above and below, a crayon-framed countdown and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'crayon'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon!!', subline: 'grab a juice box and find a seat' },
        brb: { headline: 'we’ll be back!', subline: 'went to sharpen my crayons' },
        intermission: { headline: 'snack break!', subline: 'back in five-ish minutes' },
        'just-chatting': { headline: 'just chatting!', subline: 'draw with me or just hang out' },
        ending: { headline: 'that’s the end!', subline: 'thanks for coming to my show and tell' },
        offline: { headline: 'gone home!', subline: 'come back for the next one:' },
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
          ...grain(W, H),
          sun([1700, 36, 170, 170], SUNY, { animation: anim('spin', { duration: 26000, loop: true, easing: 'linear' }) }),
          scribble([70, 90, 150, 22], alpha('#4C9A62', 0.6), 7, { rotation: -8 }),
          text([360, 140, 1200, 80], '{{headline}}', { id: 'headline', name: 'Top line', font: D, size: 60, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle', rotation: -1 }),
          // the sign
          scrap(sign, '#FDF6E6', 4, { rotation: tilt }),
          crayonFrame([sign[0] + 24, sign[1] + 24, sign[2] - 48, sign[3] - 48], alpha('#E2574C', 0.5), 8, 31, { rotation: tilt }),
          text([sign[0] + 60, sign[1] + 40, sign[2] - 120, 330], '{{name}}', { id: 'name', name: 'Name', font: D, size: 320, lineHeight: 0.95, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true, rotation: tilt }),
          scribble([W / 2 - 420, sign[1] + 394, 840, 30], ref('primary'), 16, { rotation: tilt }),
          // stick figures holding it up
          stick([140, 640, 200, 280], ref('ink'), 'cheer', { animation: anim('float', { duration: 3800, loop: true, intensity: 0.25 }) }),
          stick([1580, 628, 200, 280], ref('ink'), 'cheer', { animation: anim('float', { duration: 4300, loop: true, intensity: 0.25 }) }),
          text([300, 830, 220, 56], 'yay!!', { font: BODY, size: 44, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, locked: true, rotation: -8 }),
          text([1400, 820, 200, 56], 'woo!', { font: BODY, size: 44, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, locked: true, rotation: 6 }),
          text([360, 712, 1200, 56], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, size: 40, fill: alpha('#3A3330', 0.85), align: 'center', maxLines: 1, valign: 'middle' }),
          // countdown / schedule
          crayonFrame([W / 2 - 200, 786, 400, 122], ref('accent'), 9, 21, { visibleWhen: 'showCountdown' }),
          widget([W / 2 - 180, 800, 360, 94], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 76, fill: ref('ink'), align: 'center', config: countdownConfig('go time!'), visibleWhen: 'showCountdown' }),
          scrap([W / 2 - 400, 790, 800, 112], PAPER_RED, 7, { visibleWhen: 'showSchedule' }),
          text([W / 2 - 360, 796, 720, 100], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 50, fill: '#FFF9EC', align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          // socials strip
          scrap([620, 950, 680, 84], PAPER_GREEN, 12),
          vec([664, 972, 40, 40], ICONS.chat, [0, 0, 24, 24], { fill: ref('ink'), fillRule: 'evenodd' }),
          widget([724, 961, 540, 62], 'rotator', { id: 'socials', name: 'Socials', font: BODY, size: 30, fill: ref('ink'), align: 'left', config: rotatorConfig(4200) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), webcam(), closing(), banner(), panels(), screensFanSign()];
