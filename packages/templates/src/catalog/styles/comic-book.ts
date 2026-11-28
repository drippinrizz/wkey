/**
 * COMIC BOOK — halftone dots, speech bubbles, action bursts and thick inked panels on newsprint.
 * Newsprint cream, ink navy-black, action-red primary, process-blue accent, spot yellow.
 * Bangers display + Comic Neue body.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, artboard, brandField, countdownConfig, enter, glowPulse, image, panelFields, panelIcons,
  pattern, rect, ref, rotatorConfig, screenFields, sheen, styleFields, template, text, vec, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';

export const kit: StyleKit = {
  key: 'comic-book',
  palette: { bg: '#F8EFD8', ink: '#1B1430', primary: '#E5352E', accent: '#2E9BD6' },
  display: 'Bangers',
  body: 'Comic Neue',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Comic Neue';
const INK = '#1B1430';
const YELLOW = '#FFD233';
const PAPER = '#FFFBEF';
/** hard inked drop shadow */
const drop = (d = 10, c: unknown = INK) => ({ color: c, blur: 0, x: d, y: d });
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Starburst (action burst) polygon path in a 100×100 viewBox. */
function burstPath(spikes = 12, outer = 50, inner = 34, seed = 5): string {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = '';
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = (i % 2 === 0 ? outer : inner) * (0.92 + rnd() * 0.16);
    const x = r2(50 + Math.cos(a) * rad);
    const y = r2(50 + Math.sin(a) * rad);
    d += `${i === 0 ? 'M' : 'L'}${x} ${y}`;
  }
  return d + 'Z';
}
function burst(b: Box, fill: unknown, o: Obj = {}): Obj[] {
  return [
    vec([b[0] + 6, b[1] + 8, b[2], b[3]], burstPath(12, 50, 33, 9), [0, 0, 100, 100], { fill: INK, ...o }),
    vec(b, burstPath(12, 50, 33, 9), [0, 0, 100, 100], { fill, stroke: { color: INK, width: 3, position: 'center' }, ...o }),
  ];
}
/** Speed lines fanning from the right edge (manga action corner), viewBox 100×100. */
function speedPath(n = 14, seed = 3): string {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = '';
  for (let i = 0; i < n; i++) {
    const y = (i / n) * 100 + rnd() * 4;
    const len = 30 + rnd() * 55;
    const t = 0.7 + rnd() * 1.8;
    d += `M100 ${r2(y)}L${r2(100 - len)} ${r2(y + t / 2)}L100 ${r2(y + t)}Z`;
  }
  return d;
}
const speedLines = (b: Box, fill: unknown, o: Obj = {}): Obj => vec(b, speedPath(), [0, 0, 100, 100], { fill, ...o });
/** Thick inked panel border with a hard offset shadow. */
function inkPanel(b: Box, fill: unknown = PAPER, o: Obj = {}): Obj[] {
  return [rect([b[0] + 10, b[1] + 12, b[2], b[3]], { fill: INK, ...o }), rect(b, { fill, stroke: { color: INK, width: 6, position: 'center' }, ...o })];
}
/** Speech bubble (rounded rect + tail) as layers. tail: 'bl' | 'br'. */
function bubble(b: Box, tail: 'bl' | 'br' = 'bl', o: Obj = {}): Obj[] {
  const tx = tail === 'bl' ? b[0] + b[2] * 0.18 : b[0] + b[2] * 0.72;
  return [
    vec([tx, b[1] + b[3] - 4, 60, 44], 'M8 0L52 0L22 44Z', [0, 0, 60, 44], { fill: PAPER, stroke: { color: INK, width: 5, position: 'center' }, ...o }),
    rect(b, { fill: PAPER, radius: b[3] / 2.4, stroke: { color: INK, width: 5, position: 'center' }, ...o }),
  ];
}
const halftone = (b: Box, color: unknown, spacing = 18, o: Obj = {}): Obj => pattern(b, 'halftone', { color: color as never, spacing, size: spacing * 0.42, ...o });

/* ------------------------------------------------------------------ thumbnail: SPLASH PAGE */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-comic-splash',
    name: 'Splash Page',
    kind: 'thumbnail',
    style: 'comic-book',
    description: 'A tilted inked photo panel, a tall outlined headline, an action burst with editable text, halftone corners and speed lines. For action games, fighting games and highlight reels.',
    tags: ['comic', 'action', 'halftone', 'highlights', 'fighting games'],
    fields: [
      F.text('title', 'Headline', 'ONE HIT LEFT', { maxLength: 24 }),
      F.text('burst', 'Burst text', 'WHAM!', { maxLength: 10 }),
      F.text('issue', 'Corner tag', 'EP. 12', { maxLength: 8 }),
      F.image('photo', 'Photo', SAMPLE.arena),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          halftone([0, 0, W, H * 0.55], alpha('#E5352E', 0.18), 22),
          halftone([W * 0.55, H * 0.45, W * 0.45, H * 0.55], alpha('#2E9BD6', 0.2), 22),
          speedLines([W - 420, 0, 420, H], alpha('#1B1430', 0.8)),
          ...inkPanel([620, 80, 560, 500], PAPER, { rotation: -3 }),
          image([644, 104, 512, 452], ref('photo'), { id: 'photo', name: 'Photo', rotation: -3 }),
          text([56, 90, 560, 420], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 170, lineHeight: 0.92, fill: YELLOW, stroke: { color: INK, width: 7 }, shadow: drop(10), maxLines: 3, valign: 'middle', transform: 'uppercase', autoFit: true }),
          ...burst([480, 420, 260, 260], ref('primary'), { rotation: -8, animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          text([516, 500, 190, 100], '{{burst}}', { id: 'burst', name: 'Burst text', font: D, size: 58, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, rotation: -8, transform: 'uppercase', animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          rect([48, 44, 170, 64], { fill: ref('accent'), stroke: { color: INK, width: 5, position: 'center' } }),
          text([48, 44, 170, 64], '{{issue}}', { id: 'issue', name: 'Corner tag', font: D, size: 38, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase' }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: NEXT ISSUE */

function screens() {
  const W = 1920;
  const H = 1080;
  const card: Box = [430, 140, 1060, 740];
  return template({
    id: 'screens-comic-issue',
    name: 'Next Issue',
    kind: 'stream-screen',
    style: 'comic-book',
    description: 'Six screens laid out like a comic page: an inked panel with an outlined headline, a speech-bubble second line, a countdown burst, halftone shading and rotating socials in a caption strip.',
    tags: ['starting soon', 'brb', 'comic', 'halftone', 'action'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Our hero logs on in a moment.' },
        brb: { headline: 'BRB', subline: 'Gone to refuel. Back in a flash.' },
        intermission: { headline: 'INTERMISSION', subline: 'A short break between panels.' },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Talking with the real heroes: chat.' },
        ending: { headline: 'TO BE CONTINUED', subline: 'Same channel. Next stream.' },
        offline: { headline: 'OFFLINE', subline: 'This issue has ended. Catch the next one:' },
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
          halftone([0, 0, W * 0.4, H], alpha('#2E9BD6', 0.16), 24),
          halftone([W * 0.6, 0, W * 0.4, H], alpha('#E5352E', 0.16), 24),
          speedLines([W - 560, 0, 560, H], alpha('#1B1430', 0.35)),
          ...inkPanel(card, PAPER),
          halftone([card[0] + 6, card[1] + card[3] - 180, card[2] - 12, 174], alpha('#FFD233', 0.5), 20),
          sheen(card, { color: '#FFFFFF', strength: 0.16, intensity: 0.5, duration: 5600, delay: 700 }),
          rect([card[0] + 40, card[1] - 26, 360, 58], { fill: ref('accent'), stroke: { color: INK, width: 5, position: 'center' } }),
          text([card[0] + 40, card[1] - 26, 360, 58], '{{name}} PRESENTS', { id: 'kicker', name: 'Kicker', font: D, size: 32, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase' }),
          text([card[0] + 70, card[1] + 100, card[2] - 140, 300], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 190, lineHeight: 0.9, fill: ref('primary'), stroke: { color: INK, width: 8 }, shadow: drop(12), align: 'center', maxLines: 2, valign: 'middle', transform: 'uppercase', autoFit: true }),
          ...bubble([card[0] + 180, card[1] + 420, card[2] - 360, 86], 'bl'),
          text([card[0] + 210, card[1] + 420, card[2] - 420, 86], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 700, size: 34, fill: INK, align: 'center', valign: 'middle', maxLines: 1 }),
          ...burst([card[0] + card[2] / 2 - 160, card[1] + 500, 320, 230], YELLOW, { visibleWhen: 'showCountdown', animation: glowPulse({ intensity: 0.45, duration: 2800 }) }),
          widget([card[0] + card[2] / 2 - 140, card[1] + 580, 280, 80], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 72, fill: INK, align: 'center', config: countdownConfig('LIVE NOW'), visibleWhen: 'showCountdown' }),
          rect([card[0] + 180, card[1] + 560, card[2] - 360, 92], { fill: ref('primary'), stroke: { color: INK, width: 6, position: 'center' }, visibleWhen: 'showSchedule', shadow: drop(8) }),
          text([card[0] + 210, card[1] + 560, card[2] - 420, 92], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 44, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          // caption strip with socials
          rect([620, 940, 680, 76], { fill: YELLOW, stroke: { color: INK, width: 5, position: 'center' }, shadow: drop(6) }),
          text([644, 952, 160, 52], 'MEANWHILE', { font: D, size: 30, fill: INK, valign: 'middle', maxLines: 1, locked: true }),
          widget([810, 948, 470, 60], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 26, fill: INK, align: 'left', config: rotatorConfig(4000) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: KAPOW */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1380, 620, 500, 375];
  return template({
    id: 'overlay-comic-kapow',
    name: 'Kapow',
    kind: 'overlay',
    style: 'comic-book',
    description: 'A thick inked camera panel with a hard offset shadow, a caption-box follower label, an action burst for new subscribers and rotating socials. Transparent background for OBS.',
    tags: ['comic overlay', 'webcam', 'action', 'obs'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('latestSub', 'Latest sub', 'username', { group: 'widget' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // camera: open frame with an offset shadow drawn OUTSIDE it, so the feed stays visible
          rect([cam[0] + 12, cam[1] + cam[3] + 5, cam[2] + 10, 16], { fill: INK }),
          rect([cam[0] + cam[2] + 5, cam[1] + 12, 16, cam[3] + 9], { fill: INK }),
          rect(cam, { stroke: { color: INK, width: 10, position: 'center' } }),
          rect([cam[0] - 6, cam[1] - 6, cam[2] + 12, cam[3] + 12], { stroke: { color: PAPER, width: 3, position: 'center' } }),
          rect([cam[0] + 14, cam[1] - 44, 280, 56], { fill: YELLOW, stroke: { color: INK, width: 5, position: 'center' } }),
          text([cam[0] + 14, cam[1] - 44, 280, 56], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 32, fill: INK, align: 'center', valign: 'middle', maxLines: 1 }),
          // follower caption box
          rect([48, 52, 430, 96], { fill: PAPER, stroke: { color: INK, width: 5, position: 'center' }, shadow: drop(8) }),
          rect([48, 52, 430, 34], { fill: ref('accent') }),
          text([64, 52, 400, 34], 'NEW ALLY JOINS THE PARTY', { font: D, size: 22, fill: PAPER, valign: 'middle', maxLines: 1, locked: true }),
          widget([64, 92, 400, 48], 'label', { id: 'follow', name: 'Latest follower', font: BODY, weight: 700, size: 30, fill: INK, align: 'left', config: { text: '{{latestFollow}}' } }),
          // sub burst
          ...burst([300, 820, 230, 230], ref('primary'), { rotation: -8, animation: glowPulse({ intensity: 0.6, duration: 2400 }) }),
          text([330, 880, 170, 50], 'NEW SUB', { font: D, size: 34, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, rotation: -8, locked: true, animation: glowPulse({ intensity: 0.6, duration: 2400 }) }),
          widget([330, 930, 170, 44], 'label', { id: 'sub', name: 'Latest sub', font: BODY, weight: 700, size: 24, fill: PAPER, align: 'center', rotation: -8, config: { text: '{{latestSub}}' } }),
          // socials caption strip
          rect([48, 980, 560, 64], { fill: YELLOW, stroke: { color: INK, width: 5, position: 'center' }, shadow: drop(6) }),
          widget([76, 986, 510, 52], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 24, fill: INK, align: 'left', config: rotatorConfig(4600) }),
          speedLines([W - 240, 0, 240, 360], alpha('#1B1430', 0.5)),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower caption', x: 48, y: 52, width: 430, height: 96, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: TO BE CONTINUED */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'TO BE CONTINUED', { maxLength: 24 }),
    F.text('cta', 'Button', 'SUBSCRIBE', { maxLength: 14 }),
    F.text('cta2', 'Small line', 'new episodes every week', { maxLength: 40 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (cx: number, cy: number, s: number): Obj[] => {
    const w = 880 * s;
    const h = 560 * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return [
      rect([x + 12 * s, y + 14 * s, w, h], { fill: INK, animation: enter('scale-in', 0) }),
      rect([x, y, w, h], { fill: PAPER, stroke: { color: INK, width: 6 * s, position: 'center' }, animation: enter('scale-in', 0) }),
      halftone([x + 8 * s, y + h - 170 * s, w - 16 * s, 164 * s], alpha('#2E9BD6', 0.3), 18 * s, { animation: enter('fade-in', 1) }),
      image([cx - 90 * s, y + 44 * s, 180 * s, 180 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: INK, width: 6 * s }, animation: enter('scale-in', 1) }),
      text([x + 40 * s, y + 240 * s, w - 80 * s, 130 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 100 * s, lineHeight: 0.9, fill: ref('primary'), stroke: { color: INK, width: 6 * s }, shadow: drop(8 * s), align: 'center', maxLines: 2, valign: 'middle', transform: 'uppercase', autoFit: true, animation: enter('slide-up', 2) }),
      rect([cx - 160 * s, y + 396 * s, 320 * s, 80 * s], { fill: YELLOW, stroke: { color: INK, width: 5 * s, position: 'center' }, shadow: drop(7 * s), animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([cx - 160 * s, y + 396 * s, 320 * s, 80 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, size: 44 * s, fill: INK, align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([x + 40 * s, y + 492 * s, w - 80 * s, 40 * s], '@{{handle}} · {{cta2}}', { id: 'sub', name: 'Small line', font: BODY, weight: 700, size: 24 * s, fill: alpha('#1B1430', 0.8), align: 'center', maxLines: 1, valign: 'middle', animation: enter('fade-in', 4) }),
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
  const vertical = artboard('vertical', 1080, 1920, block(540, 900, 1.08), { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, transparent: true, durationMs: 6000, guides: GUIDES.verticalUi() });
  const square = artboard('square', 1080, 1080, block(540, 560, 1.05), { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, transparent: true, durationMs: 6000 });
  return template({
    id: 'closing-comic-continued',
    name: 'Cliffhanger',
    kind: 'closing-card',
    style: 'comic-book',
    description: 'A transparent outro panel that snaps in like a comic frame, with your avatar, an outlined headline and a yellow subscribe button.',
    tags: ['end screen', 'outro', 'transparent', 'comic'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ banner: COVER STORY */

function banner() {
  const fields = [brandField.name(), brandField.tagline('action, chaos and clean combos'), brandField.schedule(), brandField.handle(), brandField.avatar(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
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
        halftone([0, 0, w, h * 0.45], alpha('#E5352E', 0.14), 22 * u),
        halftone([w * 0.6, h * 0.5, w * 0.4, h * 0.5], alpha('#2E9BD6', 0.16), 22 * u),
        speedLines([w - 420 * u, 0, 420 * u, h], alpha('#1B1430', 0.3)),
        // avatar panel
        rect([cx + cw - 260 * u + 10 * u, cy + 52 * u + 12 * u, 230 * u, 230 * u], { fill: INK, rotation: 4 }),
        rect([cx + cw - 260 * u, cy + 52 * u, 230 * u, 230 * u], { fill: PAPER, stroke: { color: INK, width: 6 * u, position: 'center' }, rotation: 4 }),
        image([cx + cw - 245 * u, cy + 67 * u, 200 * u, 200 * u], ref('avatar'), { id: 'avatar', name: 'Avatar', rotation: 4 }),
        ...burst([cx + cw - 330 * u, cy + 220 * u, 150 * u, 150 * u], YELLOW, { rotation: -10, animation: glowPulse({ intensity: 0.35, duration: 3000 }) }),
        text([cx + cw - 318 * u, cy + 268 * u, 126 * u, 54 * u], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 22 * u, fill: INK, align: 'center', valign: 'middle', maxLines: 1, rotation: -10 }),
        rect([cx, cy + 20 * u, 360 * u, 50 * u], { fill: ref('accent'), stroke: { color: INK, width: 4 * u, position: 'center' } }),
        text([cx, cy + 20 * u, 360 * u, 50 * u], 'ALL-NEW LIVE SERIES', { font: D, size: 26 * u, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, locked: true }),
        text([cx - 6 * u, cy + 66 * u, cw * 0.66, 170 * u], '{{name}}', { id: 'name', name: 'Name', font: D, size: 160 * u, fill: ref('primary'), stroke: { color: INK, width: 7 * u }, shadow: drop(10 * u), maxLines: 1, valign: 'middle', transform: 'uppercase', autoFit: true }),
        text([cx, cy + 238 * u, cw * 0.58, 44 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, weight: 700, size: 28 * u, fill: INK, maxLines: 1, valign: 'middle' }),
        rect([cx, cy + 296 * u, cw * 0.5, 66 * u], { fill: YELLOW, stroke: { color: INK, width: 5 * u, position: 'center' }, shadow: drop(6 * u) }),
        vec([cx + 18 * u, cy + 310 * u, 38 * u, 38 * u], ICONS.clock, [0, 0, 24, 24], { fill: INK, fillRule: 'evenodd' }),
        text([cx + 66 * u, cy + 296 * u, cw * 0.5 - 90 * u, 66 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 32 * u, fill: INK, maxLines: 1, valign: 'middle' }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-comic-coverstory',
    name: 'Cover Story',
    kind: 'social-banner',
    style: 'comic-book',
    description: 'Comic cover banners for Twitch, YouTube and X with an outlined masthead name, halftone shading, a tilted avatar panel and a schedule plate.',
    tags: ['twitch banner', 'youtube banner', 'comic', 'action'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels: STRIPS */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-comic-strips',
    name: 'Strips',
    kind: 'panel',
    style: 'comic-book',
    description: 'Inked Twitch panels with a hard offset shadow, a red icon box and tall outlined titles. All seven labels included.',
    tags: ['twitch panels', 'comic', 'action'],
    fields: [...panelFields(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([10, 12, W - 18, H - 20], { fill: INK }),
          rect([4, 4, W - 18, H - 20], { fill: PAPER, stroke: { color: INK, width: 4, position: 'center' } }),
          halftone([8, H - 42, W - 26, 22], alpha('#2E9BD6', 0.35), 10),
          rect([16, 16, 56, 56], { fill: ref('primary'), stroke: { color: INK, width: 4, position: 'center' } }),
          ...panelIcons([29, 29, 30, 30], PAPER),
          text([88, 4, 200, H - 20], '{{title}}', { id: 'title', name: 'Title', font: D, size: 40, fill: INK, maxLines: 1, valign: 'middle', transform: 'uppercase' }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: HEADLINER (name first) */

function screensHeadliner() {
  const W = 1920;
  const H = 1080;
  const band: Box = [90, 290, 1740, 430];
  return template({
    id: 'screens-comic-headliner',
    name: 'Headliner',
    kind: 'stream-screen',
    style: 'comic-book',
    description: 'Six comic screens with your display name set large in the centre as an outlined cover title on an inked panel, a caption box above, a speech bubble below, a countdown box and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'comic'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Our hero logs on in a moment.' },
        brb: { headline: 'BE RIGHT BACK', subline: 'Gone to refuel. Back in a flash.' },
        intermission: { headline: 'INTERMISSION', subline: 'A short break between panels.' },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Talking with the real heroes: chat.' },
        ending: { headline: 'TO BE CONTINUED', subline: 'Same channel. Next stream.' },
        offline: { headline: 'OFFLINE', subline: 'The next issue drops:' },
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
          halftone([0, 0, W, H * 0.45], alpha('#2E9BD6', 0.16), 24),
          halftone([0, H * 0.55, W, H * 0.45], alpha('#E5352E', 0.14), 24),
          speedLines([W - 640, 0, 640, H], alpha('#1B1430', 0.28)),
          vec([0, 0, 640, H], speedPath(14, 7).replace(/([ML])([\d.]+) /g, (_m, c: string, x: string) => `${c}${r2(100 - Number(x))} `), [0, 0, 100, 100], { fill: alpha('#1B1430', 0.28) }),
          ...burst([band[0] - 70, band[1] - 120, 300, 300], ref('primary'), { rotation: -10 }),
          ...burst([band[0] + band[2] - 230, band[1] + band[3] - 170, 300, 300], ref('accent'), { rotation: 12 }),
          ...inkPanel(band, PAPER),
          halftone([band[0] + 6, band[1] + 6, band[2] - 12, band[3] - 12], alpha('#FFD233', 0.42), 20),
          sheen(band, { color: '#FFFFFF', strength: 0.16, intensity: 0.5, duration: 5600, delay: 700 }),
          rect([W / 2 - 330, band[1] - 34, 660, 68], { fill: YELLOW, stroke: { color: INK, width: 5, position: 'center' }, shadow: drop(6) }),
          text([W / 2 - 310, band[1] - 34, 620, 68], '{{headline}}', { id: 'headline', name: 'Top line', font: D, size: 44, fill: INK, align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase' }),
          text([band[0] + 50, band[1] + 50, band[2] - 100, band[3] - 100], '{{name}}', { id: 'name', name: 'Name', font: D, size: 320, lineHeight: 0.9, letterSpacing: 0.02, fill: ref('primary'), stroke: { color: INK, width: 10 }, shadow: drop(14), align: 'center', maxLines: 1, valign: 'middle', transform: 'uppercase', autoFit: true }),
          ...bubble([W / 2 - 420, band[1] + band[3] - 30, 840, 84], 'br'),
          text([W / 2 - 390, band[1] + band[3] - 30, 780, 84], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, weight: 700, size: 34, fill: INK, align: 'center', valign: 'middle', maxLines: 1 }),
          ...inkPanel([780, 852, 360, 84], YELLOW, { visibleWhen: 'showCountdown' }),
          widget([780, 856, 360, 76], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 62, fill: INK, align: 'center', config: countdownConfig('LIVE NOW'), visibleWhen: 'showCountdown' }),
          ...inkPanel([560, 852, 800, 84], ref('primary'), { visibleWhen: 'showSchedule' }),
          text([590, 852, 740, 84], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 44, fill: PAPER, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          rect([620, 972, 680, 64], { fill: PAPER, stroke: { color: INK, width: 5, position: 'center' }, shadow: drop(6) }),
          text([642, 978, 170, 52], 'MEANWHILE', { font: D, size: 30, fill: ref('primary'), valign: 'middle', maxLines: 1, locked: true }),
          widget([820, 974, 460, 60], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 24, fill: INK, align: 'left', config: rotatorConfig(4000) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), banner(), panels(), screensHeadliner()];
