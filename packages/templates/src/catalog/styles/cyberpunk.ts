/**
 * CYBERPUNK — neon on wet asphalt, glitch slices, data rain.
 * Ink-violet field, pink primary, cyan accent. Orbitron display + JetBrains Mono terminal labels.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glowPulse, grain, image, innerShadow, linear,
  panelFields, panelIcons, pattern, poly, radial, rect, ref, rotatorConfig, scanlineAnim, screenFields, sheen, styleFields, template, text, vignette, widget,
  glow as neonGlow, type Box, type Obj, type StyleKit,
} from '../kit';
import { chamferPts, barcode, plus } from '../deco';

export const kit: StyleKit = {
  key: 'cyberpunk',
  palette: { bg: '#0A0614', ink: '#EAF6FF', primary: '#FF2E88', accent: '#2EF2FF' },
  display: 'Orbitron',
  body: 'JetBrains Mono',
  bindDisplay: false,
  bindSurface: true,
};

const MONO = 'JetBrains Mono';
const D = ref('displayFont');
const DIM = '#EAF6FF99';

/** Neon glow shadow in a color */
const glow = (c: unknown, blur = 28) => ({ color: c, blur, x: 0, y: 0 });

/** Shared filmic depth for the opaque (non-OBS) artboards: cool vignette + fine grain. */
const VIG = vignette({ color: '#05020C', intensity: 0.5, size: 0.38 });
const GRAIN = grain({ type: 'grain', intensity: 0.32, scale: 1, opacity: 0.4 });
const DEPTH = { vignette: VIG, texture: GRAIN };

function atmosphere(w: number, h: number, o: { scene?: boolean; scan?: number } = {}): Obj[] {
  return [
    o.scene ? image([0, 0, w, h], ref('scene'), { id: 'scene', name: 'Background image', filters: { brightness: 0.72, saturate: 1.15 } }) : null,
    rect([0, 0, w, h], { fill: radial(0.5, 0.45, 0.85, [0, '#00000000'], [1, alpha('#05020C', 0.75)]) }),
    rect([0, 0, w, h], { fill: linear(90, [0, '#00000000'], [0.8, alpha('#FF2E88', 0.05)], [1, alpha('#FF2E88', 0.12)]) }),
    pattern([0, 0, w, h], 'scanlines', { color: '#00000038', spacing: o.scan ?? 6, size: 1.5 }),
    pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 17, opacity: 0.035 }),
  ].filter(Boolean) as Obj[];
}

/** RGB-split glitch headline: cyan + pink ghosts + white core with neon glow. */
function glitchText(b: Box, content: string, o: { id: string; name: string; size: number; align?: 'left' | 'center' | 'right'; maxLines?: number; animate?: boolean; autoFit?: boolean }): Obj[] {
  const base = { font: D, weight: 800, size: o.size, transform: 'uppercase' as const, align: o.align ?? 'left', valign: 'middle' as const, maxLines: o.maxLines ?? 1, lineHeight: 1, ...(o.autoFit ? { autoFit: true } : {}) };
  const off = Math.max(3, o.size * 0.035);
  return [
    text([b[0] - off, b[1], b[2], b[3]], content, { ...base, fill: ref('accent'), opacity: 0.85, blend: 'screen', locked: true, name: 'Glitch cyan' }),
    text([b[0] + off, b[1] + off * 0.4, b[2], b[3]], content, { ...base, fill: ref('primary'), opacity: 0.9, blend: 'screen', locked: true, name: 'Glitch pink' }),
    text(b, content, { ...base, id: o.id, name: o.name, fill: ref('ink'), shadow: glow(ref('primary'), 30), animation: o.animate ? anim('glitch', { duration: 4000, loop: true, intensity: 0.4 }) : undefined }),
  ];
}

/** horizontal glitch slices: thin offset bars */
function slices(b: Box, seed: number): Obj[] {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const out: Obj[] = [];
  for (let i = 0; i < 5; i++) {
    const y = b[1] + rnd() * b[3];
    const hh = 3 + rnd() * 10;
    const x = b[0] + rnd() * b[2] * 0.6;
    out.push(rect([x, y, b[2] * (0.15 + rnd() * 0.35), hh], { fill: i % 2 ? ref('accent') : ref('primary'), opacity: 0.55 + rnd() * 0.3, blend: 'screen' }));
  }
  return out;
}

/** data rain column (narrow text box → vertical stack) */
function rain(x: number, y: number, h: number, seed: number, size = 22, color: unknown = ref('accent')): Obj {
  let s = seed;
  const hex = '0123456789ABCDEFｱｲｳｴｵｶｷｸｹｺ';
  let str = '';
  for (let i = 0; i < Math.floor(h / (size * 1.1)); i++) {
    s = (s * 9301 + 49297) % 233280;
    str += hex[Math.floor((s / 233280) * 16)];
  }
  return text([x, y, size * 0.8, h], str, { font: MONO, weight: 700, size, lineHeight: 1.1, fill: linear(90, [0, '#00000000'], [1, color as string]), autoFit: false, locked: true, name: 'Data rain', opacity: 0.5 });
}

/** neon outline box */
const neonBox = (b: Box, c: unknown, o: Obj = {}) => rect(b, { stroke: { color: c, width: 3, position: 'center' }, shadow: glow(c, 18), radius: 6, ...o });

function sys(b: Box, s: string, o: Obj = {}): Obj {
  return text(b, s, { font: MONO, weight: 700, size: 18, fill: DIM, letterSpacing: 0.12, transform: 'uppercase', maxLines: 1, locked: true, valign: 'middle', ...o });
}

/* ------------------------------------------------------------------ thumbnail: GLITCH */

function thumbGlitch() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-cyberpunk-glitch',
    name: 'Glitch',
    kind: 'thumbnail',
    style: 'cyberpunk',
    description: 'Neon headline with an RGB split over a rainy city, glitch slices and falling data rain. Add a cutout photo if you want one. For open-world, sci-fi and late-night videos.',
    tags: ['cyberpunk', 'neon', 'sci-fi', 'open world', 'glitch'],
    fields: [
      F.text('title', 'Headline', 'NIGHT CITY RUN', { maxLength: 30 }),
      F.text('tag', 'Tag', 'NO HUD // HARD MODE', { maxLength: 28 }),
      F.toggle('showPhoto', 'Add a cutout photo', false, { help: 'Off by default: the thumbnail is built to look finished on its own. Turn it on to drop a transparent PNG of you into the data rain.' }),
      F.image('photo', 'Cutout photo', '', { help: 'A transparent PNG of you works best.' }),
      F.image('scene', 'Background image', SAMPLE.city),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...atmosphere(W, H, { scene: true }),
          rect([0, 0, W, H], { fill: linear(0, [0.1, alpha('#0A0614', 0.95)], [0.6, '#00000000']) }),
          rain(770, 36, 660, 11),
          rain(910, 74, 612, 29, 24, ref('primary')),
          rain(1058, 30, 666, 7),
          rain(1198, 90, 600, 23, 24, ref('primary')),
          image([690, 30, 620, 690], ref('photo'), { id: 'photo', name: 'Cutout photo', fit: 'contain', focusY: 1, visibleWhen: 'showPhoto', shadow: glow(ref('primary'), 50) }),
          ...slices([640, 120, 640, 500], 5),
          sys([60, 70, 600, 36], '{{tag}}', { locked: false, id: 'tag', name: 'Tag', fill: ref('accent'), size: 24, shadow: glow(ref('accent'), 12), animation: anim('glitch', { duration: 3800, loop: true, intensity: 0.45 }) }),
          rect([60, 116, 90, 4], { fill: ref('primary'), shadow: glow(ref('primary'), 10), animation: glowPulse({ intensity: 0.5, duration: 2800 }) }),
          ...glitchText([52, 150, 700, 420], '{{title}}', { id: 'title', name: 'Headline', size: 128, maxLines: 3 }),
          neonBox([60, 610, 290, 50], ref('accent')),
          sheen([60, 610, 290, 50], { color: '#2EF2FF', strength: 0.4, intensity: 0.45, duration: 4200, delay: 500 }),
          sys([60, 610, 290, 50], '▶ STREAM VOD', { fill: ref('ink'), align: 'center', size: 22 }),
          barcode([380, 622, 160, 26], alpha('#EAF6FF', 0.5), 9),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ thumbnail: OVERCLOCK */

function thumbOverclock() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-cyberpunk-overclock',
    name: 'Overclock',
    kind: 'thumbnail',
    style: 'cyberpunk',
    description: 'One huge neon word with a glitch band, a framed screenshot and a pink price-tag callout. For PC builds, upgrades and first impressions.',
    tags: ['neon', 'tech', 'build', 'setup', 'cyberpunk'],
    fields: [
      F.text('title', 'Word', 'MAXED', { maxLength: 10 }),
      F.text('kicker', 'Top line', 'BUILD GUIDE 2.0', { maxLength: 24 }),
      F.text('callout', 'Callout', 'BROKEN?', { maxLength: 12 }),
      F.image('shot', 'Screenshot', SAMPLE.city),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([0, 0, W, H], { fill: radial(0.5, 0.55, 0.8, [0, '#2A0B3F'], [1, '#05020C']) }),
          pattern([0, 380, W, 340], 'perspective-grid', { color: alpha('#2EF2FF', 0.35), spacing: 70, size: 2 }),
          rect([0, 380, W, 340], { fill: linear(90, [0, alpha('#0A0614', 0.9)], [0.6, '#00000000']) }),
          image([700, 70, 520, 292], ref('shot'), { id: 'shot', name: 'Screenshot', rotation: 4, stroke: { color: ref('accent'), width: 4 }, shadow: glow(ref('accent'), 30) }),
          sys([80, 80, 560, 40], '{{kicker}}', { locked: false, id: 'kicker', name: 'Kicker', fill: ref('accent'), size: 28, shadow: glow(ref('accent'), 14), animation: anim('glitch', { duration: 4200, loop: true, intensity: 0.45 }) }),
          ...glitchText([40, 230, 1200, 330], '{{title}}', { id: 'title', name: 'Big word', size: 300, align: 'center' }),
          rect([0, 430, W, 14], { fill: ref('accent'), opacity: 0.7, blend: 'screen', animation: scanlineAnim({ intensity: 0.5, duration: 2500 }) }),
          rect([180, 452, 600, 6], { fill: ref('primary'), opacity: 0.8, blend: 'screen' }),
          poly([860, 560, 340, 96], chamferPts(340, 96, 24, ['tl', 'br']), { fill: ref('primary'), shadow: glow(ref('primary'), 30), bevel: bevel({ intensity: 0.4, light: '#FFFFFF', shadow: '#2A0030' }), rotation: -4, animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          text([860, 560, 340, 96], '{{callout}}', { id: 'callout', name: 'Callout', font: D, weight: 800, size: 54, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, rotation: -4, animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          ...atmosphere(W, H).slice(2),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: UPLINK */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-cyberpunk-uplink',
    name: 'Uplink',
    kind: 'stream-screen',
    style: 'cyberpunk',
    description: 'Six neon screens over a rainy skyline, with a glitching headline, a terminal status line, a neon countdown, falling code and rotating socials.',
    tags: ['starting soon', 'brb', 'offline', 'neon', 'cyberpunk'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Establishing uplink. Stay jacked in.', extra: { terminal: '> boot_sequence --stream' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'Signal paused. Do not disconnect.', extra: { terminal: '> signal.pause()' } },
        intermission: { headline: 'INTERMISSION', subline: 'Rerouting power. Back shortly.', extra: { terminal: '> reroute --power' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Open channel. Type in chat.', extra: { terminal: '> open_channel --chat' } },
        ending: { headline: 'SIGNAL LOST', subline: 'Stream ending. Thanks for riding along.', extra: { terminal: '> shutdown --graceful' } },
        offline: { headline: 'OFFLINE', subline: 'Uplink window opens on the schedule below.', extra: { terminal: '> await next_uplink' } },
      }),
      F.text('terminal', 'Terminal line', '> boot_sequence --stream', { maxLength: 40 }),
      F.image('scene', 'Background image', SAMPLE.city),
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
          ...atmosphere(W, H, { scene: true }),
          rect([0, 0, W, H], { fill: alpha('#0A0614', 0.22) }),
          rain(60, 120, 820, 3, 24),
          rain(110, 260, 560, 7, 18, ref('primary')),
          rain(1800, 160, 760, 11, 24),
          rain(1850, 340, 520, 13, 18, ref('primary')),
          sys([200, 90, 800, 34], 'SYS//UPLINK  @{{handle}}', { fill: ref('accent'), size: 22 }),
          widget([1420, 86, 300, 42], 'clock', { id: 'clock', name: 'Clock', font: MONO, weight: 700, size: 26, fill: ref('ink'), align: 'right', config: { format: '24h' } }),
          rect([200, 140, 1520, 2], { fill: linear(0, [0, ref('accent')], [1, '#00000000']), opacity: 0.6, animation: scanlineAnim({ intensity: 0.55, duration: 2500 }) }),
          sys([200, 300, 1520, 40], '{{terminal}}', { locked: false, id: 'terminal', name: 'Terminal line', fill: ref('primary'), size: 28, align: 'center', shadow: glow(ref('primary'), 10), animation: anim('glitch', { duration: 3600, loop: true, intensity: 0.6 }) }),
          ...glitchText([160, 350, 1600, 260], '{{headline}}', { id: 'headline', name: 'Headline', size: 190, align: 'center', animate: true }),
          ...slices([400, 360, 1100, 240], 21),
          text([360, 620, 1200, 50], '{{subline}}', { id: 'subline', name: 'Subline', font: MONO, size: 30, fill: DIM, align: 'center', maxLines: 1, valign: 'middle' }),
          neonBox([710, 720, 500, 130], ref('accent'), { visibleWhen: 'showCountdown' }),
          widget([710, 728, 500, 116], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 92, fill: ref('ink'), align: 'center', config: countdownConfig('ONLINE'), visibleWhen: 'showCountdown', shadow: glow(ref('accent'), 20) }),
          neonBox([460, 720, 1000, 130], ref('accent'), { visibleWhen: 'showSchedule' }),
          text([480, 728, 960, 116], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 800, size: 56, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', visibleWhen: 'showSchedule', shadow: glow(ref('accent'), 16) }),
          rect([660, 920, 600, 64], { fill: alpha('#0A0614', 0.75), radius: 32, stroke: { color: ref('primary'), width: 2, position: 'center' }, shadow: glow(ref('primary'), 14), innerShadow: innerShadow('#00000099', { blur: 14, y: 4 }) }),
          widget([690, 924, 540, 56], 'rotator', { id: 'socials', name: 'Socials', font: MONO, size: 26, weight: 700, fill: ref('ink'), align: 'center', transform: 'uppercase', letterSpacing: 0.08, config: rotatorConfig(4000) }),
          plus([200, 980, 18, 18], ref('accent'), 0.18, { animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          plus([1702, 980, 18, 18], ref('accent'), 0.18, { animation: glowPulse({ intensity: 0.55, duration: 2600, delay: 300 }) }),
          sys([240, 976, 600, 26], 'NODE 0x7F3A  ·  LATENCY 08MS', { size: 16, fill: '#EAF6FF55' }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: NETRUNNER */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1376, 40, 504, 284];
  return template({
    id: 'overlay-cyberpunk-netrunner',
    name: 'Netrunner',
    kind: 'overlay',
    style: 'cyberpunk',
    description: 'Neon-framed webcam, follower and subscriber lines styled as terminal output, a glowing name pill and rotating socials. Transparent background for OBS.',
    tags: ['neon overlay', 'webcam', 'obs', 'cyberpunk'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('latestSub', 'Latest subscriber', 'username', { group: 'widget' }),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          neonBox([cam[0] - 8, cam[1] - 8, cam[2] + 16, cam[3] + 16], ref('primary')),
          rect([cam[0] - 8, cam[1] + cam[3] + 20, 90, 4], { fill: ref('accent'), shadow: glow(ref('accent'), 10), animation: glowPulse({ intensity: 0.85, duration: 2100 }) }),
          rect([cam[0] + 300, cam[1] + cam[3] + 14, 230, 46], { fill: alpha('#0A0614', 0.85), radius: 23, stroke: { color: ref('accent'), width: 2, position: 'center' }, bevel: bevel({ intensity: 0.28, light: ref('accent'), shadow: '#000000' }), animation: glowPulse({ intensity: 0.75, duration: 2600, delay: 300 }) }),
          text([cam[0] + 300, cam[1] + cam[3] + 14, 230, 46], '{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 800, size: 22, fill: ref('ink'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, shadow: glow(ref('accent'), 12) }),
          // terminal events bottom-left
          rect([40, 940, 520, 100], { fill: alpha('#0A0614', 0.82), radius: 8, stroke: { color: alpha('#2EF2FF', 0.5), width: 1.5, position: 'center' }, innerShadow: innerShadow('#000000aa', { blur: 16, y: 5 }) }),
          sys([60, 950, 200, 24], '> new_follower:', { size: 18, fill: ref('accent'), animation: anim('glitch', { duration: 3600, loop: true, intensity: 0.7 }) }),
          widget([270, 950, 270, 26], 'label', { id: 'follow', name: 'Latest follower', font: MONO, weight: 700, size: 20, fill: ref('ink'), align: 'left', config: { text: '{{latestFollow}}' } }),
          sys([60, 980, 200, 24], '> new_sub:', { size: 18, fill: ref('primary'), animation: anim('glitch', { duration: 4200, loop: true, intensity: 0.7, delay: 400 }) }),
          widget([270, 980, 270, 26], 'label', { id: 'sub', name: 'Latest subscriber', font: MONO, weight: 700, size: 20, fill: ref('ink'), align: 'left', config: { text: '{{latestSub}}' } }),
          sys([60, 1010, 480, 24], '> socials:', { size: 18, fill: '#EAF6FF66' }),
          widget([270, 1010, 270, 26], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 700, size: 18, fill: ref('ink'), align: 'left', config: rotatorConfig(4500) }),
          plus([1880, 1040, 16, 16], ref('primary'), 0.18, { animation: glowPulse({ intensity: 0.9, duration: 2000 }) }),
          plus([24, 24, 16, 16], ref('primary'), 0.18, { animation: glowPulse({ intensity: 0.8, duration: 2400, delay: 500 }) }),
          sys([50, 20, 400, 24], 'REC ●  LIVE FEED', { size: 16, fill: ref('primary'), animation: anim('blink', { duration: 1400, loop: true }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Event lines', x: 40, y: 940, width: 520, height: 100, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: SIGNAL LOST */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'SIGNAL LOST', { maxLength: 20 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE', { maxLength: 20 }),
    F.text('cta2', 'Secondary line', 'NEW TRANSMISSIONS EVERY FRIDAY', { maxLength: 40 }),
    F.image('scene', 'Background image', SAMPLE.city),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...atmosphere(1920, 1080, { scene: true }),
      rect([0, 0, 1920, 1080], { fill: alpha('#0A0614', 0.32) }),
      ...glitchText([80, 80, 990, 200], '{{headline}}', { id: 'headline', name: 'Headline', size: 150, animate: true }).map((l) => ({ ...l, animation: (l as { animation?: unknown }).animation ?? enter('fade-in', 0) })),
      neonBox([96, 400, 800, 450], ref('primary'), { animation: enter('scale-in', 1) }),
      sys([96, 864, 600, 30], '> next_video', { fill: ref('primary'), animation: enter('fade-in', 2) }),
      neonBox([960, 400, 800, 450], ref('accent'), { animation: enter('scale-in', 2) }),
      sys([960, 864, 600, 30], '> best_of', { fill: ref('accent'), animation: enter('fade-in', 3) }),
      image([1500, 100, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('accent'), width: 4 }, shadow: glow(ref('accent'), 30), animation: enter('scale-in', 2) }),
      rect([1120, 140, 340, 70], { fill: ref('primary'), radius: 35, shadow: glow(ref('primary'), 24), animation: enter('slide-left', 3) }),
      text([1120, 140, 340, 70], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, weight: 800, size: 32, fill: ref('ink'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('slide-left', 3) }),
      sys([1080, 226, 400, 30], '@{{handle}}', { fill: ref('ink'), align: 'right', size: 22, animation: enter('fade-in', 4) }),
      sys([96, 960, 1100, 30], '{{cta2}}', { fill: DIM, size: 22, animation: enter('fade-in', 5) }),
      sheen([80, 60, 1760, 960], { color: '#FF2E88', strength: 0.14, intensity: 0.45, duration: 6000, delay: 1600 }),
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
        { label: 'Subscribe element', x: 1500, y: 100, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const top = v ? 300 : 80;
    return artboard(
      id,
      w,
      h,
      [
        ...atmosphere(w, h, { scene: true }),
        rect([0, 0, w, h], { fill: alpha('#0A0614', 0.28) }),
        rain(60, top, 700, 5, 22),
        rain(w - 90, top + 200, 600, 9, 22, ref('primary')),
        image([w / 2 - 160, top, 320, 320], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('accent'), width: 6 }, shadow: glow(ref('accent'), 40), animation: enter('scale-in', 0) }),
        ...glitchText([40, top + 360, w - 80, v ? 320 : 180], '{{headline}}', { id: 'headline', name: 'Headline', size: v ? 150 : 120, align: 'center', maxLines: 2, animate: true }),
        rect([w / 2 - 260, top + (v ? 720 : 570), 520, 100], { fill: ref('primary'), radius: 50, shadow: glow(ref('primary'), 30), animation: enter('scale-in', 2) }),
        text([w / 2 - 260, top + (v ? 720 : 570), 520, 100], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, weight: 800, size: 46, fill: ref('ink'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('scale-in', 2) }),
        sys([60, top + (v ? 850 : 700), w - 120, 40], '@{{handle}}', { fill: ref('accent'), size: 30, align: 'center', animation: enter('fade-in', 3) }),
        sheen([30, top, w - 60, 700], { color: '#2EF2FF', strength: 0.14, intensity: 0.45, duration: 6400, delay: 1800 }),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-cyberpunk-signal',
    name: 'Signal Lost',
    kind: 'closing-card',
    style: 'cyberpunk',
    description: 'Glitching neon outro with framed end-screen slots, a glowing subscribe pill and falling code. In 16:9, 9:16 and 1:1.',
    tags: ['end screen', 'outro', 'neon', 'cyberpunk'],
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ banner: SKYLINE */

function banner() {
  const fields = [brandField.name('NIGHT OWL'), brandField.tagline('Neon runs, open worlds, late nights.'), brandField.schedule(), brandField.handle(), F.image('scene', 'Background image', SAMPLE.city), ...styleFields(kit)];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [380, 50, 1060, 400] : [60, 60, 1080, 360];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 360;
    return artboard(
      id,
      w,
      h,
      [
        ...atmosphere(w, h, { scene: true }),
        rect([0, 0, w, h], { fill: linear(0, [0, alpha('#0A0614', 0.85)], [0.7, '#00000000']) }),
        sys([cx, cy + 20 * u, cw, 30 * u], 'SYS//CHANNEL  @{{handle}}', { fill: ref('accent'), size: 24 * u }),
        ...glitchText([cx - 4 * u, cy + 60 * u, cw * 0.9, 150 * u], '{{name}}', { id: 'name', name: 'Name', size: 140 * u }),
        text([cx, cy + 220 * u, cw * 0.8, 40 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: MONO, size: 28 * u, fill: DIM, maxLines: 1, valign: 'middle' }),
        neonBox([cx, cy + 284 * u, Math.min(cw * 0.7, 640 * u), 58 * u], ref('primary')),
        text([cx + 20 * u, cy + 284 * u, Math.min(cw * 0.7, 640 * u) - 40 * u, 58 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 800, size: 28 * u, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'uppercase' }),
        sheen([cx - 4 * u, cy + 40 * u, cw, 240 * u], { color: '#FF2E88', strength: 0.12, intensity: 0.3, duration: 6400 }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-cyberpunk-skyline',
    name: 'Skyline',
    kind: 'social-banner',
    style: 'cyberpunk',
    description: 'Neon skyline banners for Twitch, YouTube and X with a glitching name, your tagline and your schedule.',
    tags: ['twitch banner', 'youtube banner', 'neon', 'cyberpunk'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-cyberpunk-neon',
    name: 'Neon Sign',
    kind: 'panel',
    style: 'cyberpunk',
    description: 'Twitch panels that glow like neon signs, with matching icons for About, Schedule, Rules, Donate, Setup, Discord and Sponsors.',
    tags: ['twitch panels', 'neon', 'cyberpunk'],
    fields: [...panelFields(), ...styleFields(kit)],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([6, 6, W - 12, H - 12], { fill: ref('bg'), radius: 12, stroke: { color: ref('primary'), width: 3, position: 'center' }, shadow: glow(ref('primary'), 12), glow: neonGlow(ref('primary'), { blur: 16, inset: true, opacity: 0.5 }), animation: glowPulse({ intensity: 0.2, duration: 3400 }) }),
          pattern([6, 6, W - 12, H - 12], 'scanlines', { color: '#FFFFFF08', spacing: 4, size: 1 }),
          ...panelIcons([26, 30, 40, 40], ref('accent'), { shadow: glow(ref('accent'), 10) }),
          text([84, 6, 220, H - 12], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 800, size: 30, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle', letterSpacing: 0.04, shadow: glow(ref('primary'), 14) }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: HOLOGRAM (name first) */

function screensHologram() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-cyberpunk-hologram',
    name: 'Hologram',
    kind: 'stream-screen',
    style: 'cyberpunk',
    description: 'Six neon screens with your name set large in the centre in glowing RGB split type, a terminal line above, a short line below, a neon countdown and rotating socials over a grid floor.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'neon'],
    fields: [
      ...screenFields({
        starting: { headline: '> establishing uplink', subline: 'STREAM STARTS SOON. STAY JACKED IN.' },
        brb: { headline: '> signal.pause()', subline: 'BACK IN A MOMENT. DO NOT DISCONNECT.' },
        intermission: { headline: '> reroute --power', subline: 'SHORT BREAK. BACK SHORTLY.' },
        'just-chatting': { headline: '> open_channel --chat', subline: 'CHANNEL OPEN. TYPE IN CHAT.' },
        ending: { headline: '> signal lost', subline: 'THANKS FOR RIDING ALONG.' },
        offline: { headline: '> offline', subline: 'NEXT UPLINK WINDOW' },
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
          rect([0, 0, W, H], { fill: radial(0.5, 0.5, 0.8, [0, '#2A0B3F'], [1, '#05020C']) }),
          pattern([0, 700, W, 380], 'perspective-grid', { color: alpha('#2EF2FF', 0.3), spacing: 80, size: 2 }),
          rect([0, 700, W, 380], { fill: linear(90, [0, alpha('#0A0614', 0.95)], [0.55, alpha('#0A0614', 0.3)], [1, alpha('#0A0614', 0.7)]) }),
          ...atmosphere(W, H),
          rain(60, 120, 820, 3, 24),
          rain(110, 260, 560, 7, 18, ref('primary')),
          rain(1800, 160, 760, 11, 24),
          rain(1850, 340, 520, 13, 18, ref('primary')),
          // top furniture
          sys([200, 90, 800, 34], 'SYS//ID  HANDSHAKE OK', { fill: ref('accent'), size: 22 }),
          sys([920, 90, 800, 34], 'NODE 0x7F3A', { align: 'right', size: 20 }),
          rect([200, 140, 1520, 2], { fill: linear(0, [0, ref('accent')], [1, '#00000000']), opacity: 0.6, animation: scanlineAnim({ intensity: 0.55, duration: 2500 }) }),
          // top line
          sys([260, 290, 1400, 44], '{{headline}}', { locked: false, id: 'headline', name: 'Top line', fill: ref('primary'), size: 30, align: 'center', transform: 'none', shadow: glow(ref('primary'), 10) }),
          // the name
          ...slices([300, 400, 1320, 280], 33),
          ...glitchText([80, 370, 1760, 340], '{{name}}', { id: 'name', name: 'Name', size: 300, align: 'center', animate: true, autoFit: true }),
          rect([560, 738, 800, 3], { fill: linear(0, [0, '#00000000'], [0.5, ref('accent')], [1, '#00000000']), shadow: glow(ref('accent'), 12) }),
          text([260, 758, 1400, 44], '{{subline}}', { id: 'subline', name: 'Bottom line', font: MONO, weight: 700, size: 28, fill: DIM, letterSpacing: 0.08, align: 'center', maxLines: 1, valign: 'middle' }),
          // countdown / schedule
          neonBox([760, 836, 400, 92], ref('accent'), { visibleWhen: 'showCountdown', fill: alpha('#0A0614', 0.7) }),
          widget([760, 842, 400, 80], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 60, fill: ref('ink'), align: 'center', config: countdownConfig('ONLINE'), visibleWhen: 'showCountdown', shadow: glow(ref('accent'), 18) }),
          neonBox([460, 836, 1000, 92], ref('accent'), { visibleWhen: 'showSchedule', fill: alpha('#0A0614', 0.7) }),
          text([480, 842, 960, 80], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 800, size: 44, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', visibleWhen: 'showSchedule', shadow: glow(ref('accent'), 14) }),
          // socials
          rect([660, 962, 600, 56], { fill: alpha('#0A0614', 0.8), radius: 28, stroke: { color: ref('primary'), width: 2, position: 'center' }, shadow: glow(ref('primary'), 14) }),
          widget([690, 964, 540, 52], 'rotator', { id: 'socials', name: 'Socials', font: MONO, size: 24, weight: 700, fill: ref('ink'), align: 'center', transform: 'uppercase', letterSpacing: 0.08, config: rotatorConfig(4000) }),
          plus([200, 980, 18, 18], ref('accent'), 0.18, { animation: glowPulse({ intensity: 0.6, duration: 2200 }) }),
          plus([1702, 980, 18, 18], ref('accent'), 0.18, { animation: glowPulse({ intensity: 0.55, duration: 2600, delay: 300 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumbGlitch(), thumbOverclock(), screens(), overlay(), closing(), banner(), panels(), screensHologram()];
