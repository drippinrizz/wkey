/**
 * PAINT — a deliberately crude 90s paint-program look: hard aliased shapes, default-palette
 * primaries, spray-can speckle, chrome window frames and Comic-Sans-adjacent type.
 * White canvas, soft-black ink, palette-red primary, palette-blue accent.
 * Comic Neue display + body, VT323 for window chrome micro text.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, brandField, countdownConfig, enter, glowPulse, image, panelFields, panelIcons,
  pattern, rect, ref, rotatorConfig, screenFields, styleFields, template, text, vec, widget, type Box, type Obj, type StyleKit,
} from '../kit';
import { pixelSprite, SPRITES } from '../deco';

export const kit: StyleKit = {
  key: 'paint',
  palette: { bg: '#FFFFFF', ink: '#17171F', primary: '#E8252A', accent: '#2653E8' },
  display: 'Comic Neue',
  body: 'Comic Neue',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Comic Neue';
const MICRO = 'VT323';
const INK = '#17171F';
const CHROME = '#C6C6C6';
const CHROME_DARK = '#6E6E6E';
const NAVY = '#000082';
const YELLOW = '#F7D308';
const GREEN = '#1CA82F';
/** default 16-color palette strip */
const SWATCHES = ['#000000', '#7F7F7F', '#E8252A', '#F7D308', '#1CA82F', '#2653E8', '#8B2BB5', '#FFFFFF'];
/** hard aliased shadow */
const hard = (c: unknown = INK, d = 8) => ({ color: c, blur: 0, x: d, y: d });

/** Window chrome: gray frame, navy title bar with VT323 title + close box. Content area starts 48px down. */
function windowChrome(b: Box, title: string, o: Obj = {}): Obj[] {
  const [x, y, w, h] = b;
  return [
    rect([x, y, w, h], { fill: CHROME, stroke: { color: INK, width: 3, position: 'center' }, ...o }),
    // bevel: light top/left, dark bottom/right
    vec([x + 3, y + 3, w - 6, h - 6], `M0 0H${w - 6}V4H4V${h - 6}H0Z`, [0, 0, w - 6, h - 6], { fill: '#FFFFFF', ...o }),
    vec([x + 3, y + 3, w - 6, h - 6], `M${w - 6} 0V${h - 6}H0V${h - 10}H${w - 10}V0Z`, [0, 0, w - 6, h - 6], { fill: CHROME_DARK, ...o }),
    rect([x + 8, y + 8, w - 16, 34], { fill: NAVY, ...o }),
    text([x + 20, y + 8, w - 120, 34], title, { font: MICRO, size: 26, fill: '#FFFFFF', valign: 'middle', maxLines: 1, locked: true, ...o }),
    rect([x + w - 42, y + 13, 26, 24], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' }, ...o }),
    text([x + w - 42, y + 11, 26, 24], 'x', { font: MICRO, size: 22, fill: INK, align: 'center', valign: 'middle', maxLines: 1, locked: true, ...o }),
  ];
}
/** Row of palette swatches with ink borders. */
function paletteStrip(b: Box, o: Obj = {}): Obj[] {
  const n = SWATCHES.length;
  const sw = b[2] / n;
  return SWATCHES.map((c, i) => rect([b[0] + i * sw, b[1], sw - 4, b[3]], { fill: c, stroke: { color: INK, width: 2, position: 'center' }, ...o }));
}
/** Spray-can speckle blob. */
function spray(b: Box, color: unknown, seed = 1, o: Obj = {}): Obj[] {
  return [
    pattern(b, 'noise', { color: color as never, size: 3.2, seed, opacity: 0.9, ...o }),
    pattern([b[0] + b[2] * 0.2, b[1] + b[3] * 0.2, b[2] * 0.6, b[3] * 0.6], 'noise', { color: color as never, size: 4.5, seed: seed + 3, ...o }),
  ];
}
/** Dashed selection marquee with corner handles. */
function marquee(b: Box, o: Obj = {}): Obj[] {
  const hs = 10;
  const corners: Box[] = [
    [b[0] - hs / 2, b[1] - hs / 2, hs, hs],
    [b[0] + b[2] - hs / 2, b[1] - hs / 2, hs, hs],
    [b[0] - hs / 2, b[1] + b[3] - hs / 2, hs, hs],
    [b[0] + b[2] - hs / 2, b[1] + b[3] - hs / 2, hs, hs],
  ];
  return [
    rect(b, { stroke: { color: INK, width: 2, position: 'center', dash: [6, 5] }, ...o }),
    ...corners.map((c) => rect(c, { fill: '#FFFFFF', stroke: { color: INK, width: 2, position: 'center' }, ...o })),
  ];
}
/** Crude one-stroke sun: yellow circle + straight rays, drawn badly on purpose. */
const CRUDE_SUN = 'M30 30a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z M48 0h6v16h-6Z M48 84h6v16h-6Z M0 48h16v6H0Z M84 48h16v6H84Z M14 11l5 -4l10 13l-5 4Z M76 80l5 -4l10 13l-5 4Z M86 7l4 5l-13 10l-4 -5Z M7 85l4 5l13 -10l-4 -5Z';
const crudeSun = (b: Box, fill: unknown, o: Obj = {}): Obj => vec(b, CRUDE_SUN, [0, 0, 100, 100], { fill, fillRule: 'evenodd', ...o });

/* ------------------------------------------------------------------ thumbnail: UNTITLED */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-paint-untitled',
    name: 'Untitled',
    kind: 'thumbnail',
    style: 'paint',
    description: 'A white canvas with a window title bar, a crude outlined headline, your photo in a dashed selection marquee, spray speckle and a palette strip. For meme runs, indie games and anything unserious.',
    tags: ['ms paint', 'meme', 'retro desktop', 'crude', 'funny'],
    fields: [
      F.text('title', 'Headline', 'i made this in 5 mins', { maxLength: 36 }),
      F.text('window', 'Window title', 'untitled.bmp - 256 colors', { maxLength: 32 }),
      F.image('photo', 'Photo', SAMPLE.lowpoly),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...windowChrome([12, 12, W - 24, H - 24], ''),
          text([32, 20, W - 160, 34], '{{window}}', { id: 'window', name: 'Window title', font: MICRO, size: 26, fill: '#FFFFFF', valign: 'middle', maxLines: 1 }),
          rect([20, 54, W - 40, H - 128], { fill: ref('bg') }),
          ...spray([680, 90, 420, 300], alpha('#F7D308', 0.85), 2),
          ...spray([90, 420, 300, 200], alpha('#2653E8', 0.5), 7),
          crudeSun([1080, 80, 130, 130], YELLOW, { animation: anim('spin', { duration: 30000, loop: true, easing: 'linear' }) }),
          image([700, 150, 460, 380], ref('photo'), { id: 'photo', name: 'Photo' }),
          ...marquee([700, 150, 460, 380]),
          pixelSprite([1140, 500, 40, 56], SPRITES.arrow, INK),
          text([56, 120, 600, 340], '{{title}}', { id: 'title', name: 'Headline', font: D, weight: 700, size: 110, lineHeight: 0.95, fill: ref('primary'), stroke: { color: INK, width: 5 }, shadow: hard(alpha('#2653E8', 0.9), 10), maxLines: 4, valign: 'middle', autoFit: true }),
          ...paletteStrip([20, H - 66, 420, 40]),
          text([460, H - 66, 400, 40], 'For Help, click Help Topics on the Help Menu.', { font: MICRO, size: 22, fill: INK, valign: 'middle', maxLines: 1, locked: true }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: CHROME, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: CANVAS */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-paint-canvas',
    name: 'Canvas',
    kind: 'stream-screen',
    style: 'paint',
    description: 'Six screens drawn in a full paint-program window: a toolbar, a crude outlined headline, spray speckle, a countdown in a dialog box and rotating socials in the status bar.',
    tags: ['starting soon', 'brb', 'ms paint', 'retro desktop', 'meme'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'loading pixels, please wait' },
        brb: { headline: 'BRB', subline: 'the stream is minimized, back soon' },
        intermission: { headline: 'INTERMISSION', subline: 'stretching the canvas, hold on' },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'type something in the chat box' },
        ending: { headline: 'STREAM ENDING', subline: 'saving changes before we close' },
        offline: { headline: 'OFFLINE', subline: 'this window is closed. find me here:' },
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
          ...windowChrome([24, 24, W - 48, H - 48], '{{name}}.bmp - paint'),
          rect([32, 70, W - 64, H - 172], { fill: ref('bg') }),
          // toolbar
          rect([44, 84, 96, 420], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => rect([54 + (i % 2) * 40, 94 + Math.floor(i / 2) * 40, 36, 36], { fill: i === 2 ? CHROME_DARK : '#E8E8E8', stroke: { color: INK, width: 2, position: 'center' } })),
          ...spray([1300, 140, 440, 320], alpha('#F7D308', 0.8), 4),
          ...spray([220, 620, 360, 240], alpha('#1CA82F', 0.5), 9),
          crudeSun([120, 150, 140, 140], YELLOW, { animation: anim('spin', { duration: 28000, loop: true, easing: 'linear' }) }),
          pixelSprite([1480, 560, 44, 62], SPRITES.arrow, INK),
          text([300, 240, 1320, 300], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 230, lineHeight: 0.95, fill: ref('primary'), stroke: { color: INK, width: 7 }, shadow: hard(alpha('#2653E8', 0.9), 14), align: 'center', maxLines: 2, valign: 'middle', autoFit: true }),
          text([360, 560, 1200, 50], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 700, size: 38, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle' }),
          // countdown dialog
          ...windowChrome([760, 650, 400, 170], 'see you soon', { visibleWhen: 'showCountdown' }),
          widget([780, 700, 360, 100], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 80, fill: ref('ink'), align: 'center', config: countdownConfig('LIVE NOW'), visibleWhen: 'showCountdown' }),
          // schedule dialog
          ...windowChrome([610, 650, 700, 170], 'schedule.txt', { visibleWhen: 'showSchedule' }),
          text([640, 700, 640, 100], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 50, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          // status bar with socials
          rect([32, H - 94, W - 64, 46], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          ...paletteStrip([44, H - 86, 320, 30]),
          widget([400, H - 90, 900, 40], 'rotator', { id: 'socials', name: 'Socials', font: MICRO, size: 30, fill: INK, align: 'left', config: rotatorConfig(4000) }),
          text([W - 300, H - 90, 240, 40], '{{handle}}, 1920x1080', { id: 'coords', name: 'Status note', font: MICRO, size: 26, fill: INK, align: 'right', valign: 'middle', maxLines: 1 }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: CHROME },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: TOOLBOX */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1380, 620, 500, 375];
  return template({
    id: 'overlay-paint-toolbox',
    name: 'Toolbox',
    kind: 'overlay',
    style: 'paint',
    description: 'Your camera in a chrome window titled webcam.bmp, a follower dialog box, rotating socials in a status bar and spray speckle. Transparent background for OBS.',
    tags: ['overlay', 'ms paint', 'retro desktop', 'obs', 'meme'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // camera window: chrome drawn around the feed, canvas area left open
          rect([cam[0] - 12, cam[1] - 56, cam[2] + 24, 44], { fill: NAVY, stroke: { color: INK, width: 3, position: 'center' } }),
          text([cam[0], cam[1] - 56, cam[2] - 120, 44], 'webcam.bmp - @{{handle}}', { id: 'handle', name: 'Window title', font: MICRO, size: 28, fill: '#FFFFFF', valign: 'middle', maxLines: 1 }),
          rect([cam[0] + cam[2] - 30, cam[1] - 50, 30, 30], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          text([cam[0] + cam[2] - 30, cam[1] - 52, 30, 30], 'x', { font: MICRO, size: 24, fill: INK, align: 'center', valign: 'middle', maxLines: 1, locked: true }),
          rect([cam[0] - 12, cam[1] - 12, cam[2] + 24, cam[3] + 24], { stroke: { color: CHROME, width: 12, position: 'center' } }),
          rect([cam[0] - 20, cam[1] - 20, cam[2] + 40, cam[3] + 40], { stroke: { color: INK, width: 4, position: 'center' } }),
          // follower dialog
          ...windowChrome([48, 48, 430, 150], 'new follower!'),
          vec([70, 108, 60, 60], 'M12 2a2 2 0 0 1 2 2v.3c2.9.9 5 3.5 5 6.7v5l2 2v1H3v-1l2-2v-5c0-3.2 2.1-5.8 5-6.7V4a2 2 0 0 1 2-2Z M9.5 20h5a2.5 2.5 0 0 1-5 0Z', [0, 0, 24, 24], { fill: ref('primary'), fillRule: 'evenodd', animation: glowPulse({ intensity: 0.55, duration: 2400 }) }),
          widget([150, 100, 310, 70], 'label', { id: 'follow', name: 'Latest follower', font: BODY, weight: 700, size: 34, fill: INK, align: 'left', config: { text: '{{latestFollow}}' } }),
          // socials status bar
          rect([48, 990, 580, 52], { fill: CHROME, stroke: { color: INK, width: 3, position: 'center' } }),
          ...paletteStrip([60, 1000, 200, 30]),
          widget([290, 996, 320, 40], 'rotator', { id: 'socials', name: 'Socials', font: MICRO, size: 28, fill: INK, align: 'left', config: rotatorConfig(4600) }),
          pixelSprite([640, 980, 36, 50], SPRITES.arrow, INK, { animation: anim('float', { duration: 3800, loop: true, intensity: 0.4 }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower dialog', x: 48, y: 48, width: 430, height: 150, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: SAVE CHANGES (transparent) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'thanks for watching', { maxLength: 28 }),
    F.text('cta', 'Button', 'Subscribe', { maxLength: 14 }),
    F.text('cta2', 'Second button', 'Watch again', { maxLength: 14 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (cx: number, cy: number, s: number): Obj[] => {
    const w = 840 * s;
    const h = 480 * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return [
      ...windowChrome([x, y, w, h], 'save changes to stream').map((l) => ({ ...l, animation: enter('scale-in', 0) })),
      rect([x + 10 * s, y + 50 * s, w - 20 * s, h - 60 * s], { fill: '#FFFFFF', animation: enter('scale-in', 0) }),
      image([x + 60 * s, y + 90 * s, 150 * s, 150 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', stroke: { color: INK, width: 4 * s }, animation: enter('scale-in', 1) }),
      ...marquee([x + 60 * s, y + 90 * s, 150 * s, 150 * s]).map((l) => ({ ...l, animation: enter('fade-in', 2) })),
      text([x + 250 * s, y + 90 * s, w - 310 * s, 150 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 64 * s, lineHeight: 1, fill: ref('primary'), stroke: { color: INK, width: 3 * s }, shadow: hard(alpha('#2653E8', 0.9), 6 * s), maxLines: 2, valign: 'middle', autoFit: true, animation: enter('slide-up', 2) }),
      text([x + 250 * s, y + 240 * s, w - 310 * s, 44 * s], 'made live by @{{handle}}', { id: 'sub', name: 'Small line', font: MICRO, size: 30 * s, fill: INK, maxLines: 1, valign: 'middle', animation: enter('fade-in', 3) }),
      rect([x + w / 2 - 230 * s, y + h - 130 * s, 220 * s, 64 * s], { fill: YELLOW, stroke: { color: INK, width: 3 * s, position: 'center' }, shadow: hard(INK, 5 * s), animation: enter('scale-in', 4, { easing: 'spring' }) }),
      text([x + w / 2 - 230 * s, y + h - 130 * s, 220 * s, 64 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, weight: 700, size: 34 * s, fill: INK, align: 'center', valign: 'middle', maxLines: 1, animation: enter('scale-in', 4, { easing: 'spring' }) }),
      rect([x + w / 2 + 20 * s, y + h - 130 * s, 220 * s, 64 * s], { fill: CHROME, stroke: { color: INK, width: 3 * s, position: 'center' }, animation: enter('scale-in', 5) }),
      text([x + w / 2 + 20 * s, y + h - 130 * s, 220 * s, 64 * s], '{{cta2}}', { id: 'cta2', name: 'Second button', font: D, weight: 700, size: 34 * s, fill: INK, align: 'center', valign: 'middle', maxLines: 1, animation: enter('scale-in', 5) }),
      pixelSprite([x + w / 2 + 190 * s, y + h - 90 * s, 34 * s, 48 * s], SPRITES.arrow, INK, { animation: enter('fade-in', 6) }),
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
  const vertical = artboard('vertical', 1080, 1920, block(540, 900, 1.12), { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, transparent: true, durationMs: 6000, guides: GUIDES.verticalUi() });
  const square = artboard('square', 1080, 1080, block(540, 560, 1.08), { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, transparent: true, durationMs: 6000 });
  return template({
    id: 'closing-paint-savechanges',
    name: 'Save Changes',
    kind: 'closing-card',
    style: 'paint',
    description: 'A transparent outro styled as a save dialog: your avatar in a selection marquee, a crude outlined headline and subscribe and watch-again buttons.',
    tags: ['end screen', 'outro', 'transparent', 'ms paint', 'meme'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ banner: BITMAP */

function banner() {
  const fields = [brandField.name(), brandField.tagline('badly drawn, well played'), brandField.schedule(), brandField.handle(), brandField.avatar(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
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
        pattern([0, 0, w, h], 'grid', { color: alpha('#17171F', 0.06), spacing: 40 * u, size: 1.5 }),
        ...spray([cx + cw * 0.5, cy + 20 * u, 420 * u, 240 * u], alpha('#F7D308', 0.8), 3),
        ...spray([cx - 40 * u, cy + 240 * u, 300 * u, 160 * u], alpha('#1CA82F', 0.5), 8),
        image([cx + cw - 260 * u, cy + 60 * u, 220 * u, 220 * u], ref('avatar'), { id: 'avatar', name: 'Avatar' }),
        ...marquee([cx + cw - 260 * u, cy + 60 * u, 220 * u, 220 * u]),
        pixelSprite([cx + cw - 70 * u, cy + 250 * u, 36 * u, 50 * u], SPRITES.arrow, INK),
        text([cx + cw - 260 * u, cy + 290 * u, 220 * u, 50 * u], '@{{handle}}.bmp', { id: 'handle', name: 'Handle', font: MICRO, size: 32 * u, fill: INK, align: 'center', valign: 'middle', maxLines: 1 }),
        text([cx - 4 * u, cy + 40 * u, cw * 0.62, 170 * u], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 150 * u, fill: ref('primary'), stroke: { color: INK, width: 6 * u }, shadow: hard(alpha('#2653E8', 0.9), 10 * u), maxLines: 1, valign: 'middle', autoFit: true }),
        text([cx, cy + 212 * u, cw * 0.58, 44 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, weight: 700, size: 30 * u, fill: INK, maxLines: 1, valign: 'middle' }),
        rect([cx, cy + 282 * u, cw * 0.46, 64 * u], { fill: CHROME, stroke: { color: INK, width: 3 * u, position: 'center' }, shadow: hard(INK, 5 * u) }),
        text([cx + 20 * u, cy + 282 * u, cw * 0.46 - 40 * u, 64 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: MICRO, size: 34 * u, fill: INK, maxLines: 1, valign: 'middle' }),
        ...paletteStrip([cx, cy + ch - 34 * u, 300 * u, 26 * u]),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-paint-bitmap',
    name: 'Bitmap',
    kind: 'social-banner',
    style: 'paint',
    description: 'Banners on a white canvas grid with a crude outlined name, spray speckle, a palette strip and your avatar in a dashed selection marquee.',
    tags: ['twitch banner', 'youtube banner', 'ms paint', 'meme'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels: PALETTE */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-paint-palette',
    name: 'Palette',
    kind: 'panel',
    style: 'paint',
    description: 'Chrome-window Twitch panels with a beveled edge, a red tool square and plain rounded titles. All seven labels included.',
    tags: ['twitch panels', 'ms paint', 'retro desktop'],
    fields: [...panelFields(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([2, 2, W - 4, H - 4], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          vec([4, 4, W - 8, H - 8], `M0 0H${W - 8}V3H3V${H - 8}H0Z`, [0, 0, W - 8, H - 8], { fill: '#FFFFFF' }),
          vec([4, 4, W - 8, H - 8], `M${W - 8} 0V${H - 8}H0V${H - 11}H${W - 11}V0Z`, [0, 0, W - 8, H - 8], { fill: CHROME_DARK }),
          rect([16, 18, 64, 64], { fill: ref('primary'), stroke: { color: INK, width: 3, position: 'center' } }),
          ...panelIcons([31, 33, 34, 34], '#FFFFFF'),
          text([98, 8, 190, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 700, size: 34, fill: INK, maxLines: 1, valign: 'middle' }),
          ...paletteStrip([214, 70, 92, 14]),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: SELECT ALL (name first) */

function screensSelectAll() {
  const W = 1920;
  const H = 1080;
  const sel: Box = [176, 288, 1600, 404];
  return template({
    id: 'screens-paint-selectall',
    name: 'Select All',
    kind: 'stream-screen',
    style: 'paint',
    description: 'Six screens in a paint-program window with your name set large in the centre as a crude outlined drawing inside a dashed selection box, a small line above and below, a countdown dialog and rotating socials in the status bar.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'ms paint'],
    fields: [
      ...screenFields({
        starting: { headline: 'stream starting soon', subline: 'loading pixels, please wait' },
        brb: { headline: 'be right back', subline: 'window minimized, back soon' },
        intermission: { headline: 'intermission', subline: 'stretching the canvas, hold on' },
        'just-chatting': { headline: 'just chatting', subline: 'type something in the chat box' },
        ending: { headline: 'thanks for watching', subline: 'saving changes before we close' },
        offline: { headline: 'offline', subline: 'this window opens again soon:' },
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
          ...windowChrome([24, 24, W - 48, H - 48], '{{name}}_FINAL_final2.bmp - paint'),
          text([44, 68, 900, 34], 'File   Edit   View   Image   Colors   Help', { font: MICRO, size: 26, fill: INK, valign: 'middle', maxLines: 1, locked: true }),
          rect([32, 104, W - 64, H - 206], { fill: ref('bg'), stroke: { color: CHROME_DARK, width: 2, position: 'center' } }),
          // toolbar
          rect([44, 118, 96, 300], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          ...[0, 1, 2, 3, 4, 5].map((i) => rect([54 + (i % 2) * 40, 128 + Math.floor(i / 2) * 40, 36, 36], { fill: i === 0 ? CHROME_DARK : '#E8E8E8', stroke: { color: INK, width: 2, position: 'center' } })),
          ...spray([1220, 150, 540, 320], alpha('#F7D308', 0.75), 4),
          ...spray([200, 600, 380, 240], alpha('#2653E8', 0.35), 9),
          crudeSun([1640, 128, 150, 150], YELLOW, { animation: anim('spin', { duration: 28000, loop: true, easing: 'linear' }) }),
          text([300, 172, 1320, 64], '{{headline}}', { id: 'headline', name: 'Top line', font: BODY, weight: 700, size: 46, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle' }),
          text([sel[0], sel[1] - 40, 420, 32], 'selection: 1600 x 404', { font: MICRO, size: 26, fill: CHROME_DARK, valign: 'middle', maxLines: 1, locked: true }),
          // the name, selected
          ...marquee(sel),
          text([sel[0] + 24, sel[1] + 14, sel[2] - 48, sel[3] - 28], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 320, lineHeight: 0.95, fill: ref('primary'), stroke: { color: INK, width: 8 }, shadow: hard(alpha('#2653E8', 0.9), 16), align: 'center', maxLines: 1, valign: 'middle', autoFit: true }),
          pixelSprite([sel[0] + sel[2] - 6, sel[1] + sel[3] - 6, 44, 62], SPRITES.arrow, INK, { animation: anim('float', { duration: 3600, loop: true, intensity: 0.3 }) }),
          text([360, 722, 1200, 52], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, weight: 700, size: 36, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle' }),
          // countdown dialog
          ...windowChrome([W / 2 - 200, 798, 400, 162], 'see you soon', { visibleWhen: 'showCountdown' }),
          widget([W / 2 - 180, 846, 360, 100], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 76, fill: ref('ink'), align: 'center', config: countdownConfig('LIVE NOW'), visibleWhen: 'showCountdown' }),
          // schedule dialog
          ...windowChrome([W / 2 - 400, 798, 800, 162], 'schedule.txt', { visibleWhen: 'showSchedule' }),
          text([W / 2 - 370, 846, 740, 100], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 48, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          // status bar with socials
          rect([32, H - 94, W - 64, 46], { fill: CHROME, stroke: { color: INK, width: 2, position: 'center' } }),
          ...paletteStrip([44, H - 86, 320, 30]),
          widget([400, H - 90, 900, 40], 'rotator', { id: 'socials', name: 'Socials', font: MICRO, size: 30, fill: INK, align: 'left', config: rotatorConfig(4000) }),
          text([W - 340, H - 90, 280, 40], '1920x1080px', { font: MICRO, size: 26, fill: INK, align: 'right', valign: 'middle', maxLines: 1, locked: true }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: CHROME },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), banner(), panels(), screensSelectAll()];
