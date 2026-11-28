/**
 * COZY STREAMING — warm paper tones, rounded type, soft light.
 * Oat-paper field, cocoa type, apricot primary, sage accent. Fredoka display + Nunito body.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, blob, brandField, countdownConfig, driftAnim, enter, glow, glowPulse, grain, image, panelFields, panelIcons,
  pattern, radial, rect, ref, rotatorConfig, screenFields, sheen, styleFields, template, text, vec, vignette, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';
import { sparkle } from '../deco';

export const kit: StyleKit = {
  key: 'cozy',
  palette: { bg: '#F6EADB', ink: '#5B3A29', primary: '#F29E4C', accent: '#7E9A6B' },
  display: 'Fredoka',
  body: 'Nunito',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Nunito';
const CREAM = '#FFF8EE';
const BLUSH = '#F4B6A6';
const softShadow = { color: '#5B3A2933', blur: 30, x: 0, y: 12 };

/** Shared filmic depth for the opaque (non-OBS) artboards: warm vignette + soft warm grain. */
const WARM_GRAIN = grain({ type: 'grain', color: '#8A6A50', intensity: 0.22, scale: 1, opacity: 0.4 });
const WARM_VIG = vignette({ color: '#3B2A22', intensity: 0.26, size: 0.46 });
const DEPTH = { vignette: WARM_VIG, texture: WARM_GRAIN };
/** Soft bevel for rounded cream/paper cards. */
const softBevel = bevel({ intensity: 0.2, light: '#FFFFFF', shadow: '#5B3A2922' });

const LEAF = 'M50 0C82 18 94 58 52 100C50 70 50 40 50 0Z M48 0C16 18 6 58 48 100C50 70 50 40 48 0Z';
const LEAF_VEIN = 'M49 6L51 6L51 96L49 96Z';
const MUG = 'M12 30H74V70C74 84 64 94 50 94H36C22 94 12 84 12 70Z M74 40H82C92 40 98 48 98 56C98 66 90 72 80 72H74V64H80C85 64 90 60 90 56C90 51 86 48 82 48H74Z M28 4C24 10 32 14 28 22H34C38 14 30 10 34 4Z M46 4C42 10 50 14 46 22H52C56 14 48 10 52 4Z';

function leaf(b: Box, fill: unknown, rot: number, o: Obj = {}): Obj[] {
  return [vec(b, LEAF, [0, 0, 100, 100], { fill, rotation: rot, ...o }), vec(b, LEAF_VEIN, [0, 0, 100, 100], { fill: alpha('#FFFFFF', 0.35), rotation: rot, ...o })];
}
/** washi tape strip */
function tape(b: Box, rot: number, color = BLUSH): Obj[] {
  return [rect(b, { fill: alpha(color, 0.75), rotation: rot }), pattern(b, 'diagonal', { color: '#FFFFFF55', spacing: 10, size: 3, rotation: rot })];
}
function paper(w: number, h: number): Obj[] {
  return [
    rect([0, 0, w, h], { fill: radial(0.3, 0.2, 0.9, [0, '#FFFFFF40'], [1, '#00000000']) }),
    pattern([0, 0, w, h], 'noise', { color: '#8A6A50', size: 1.5, seed: 12, opacity: 0.08 }),
  ];
}
const chip = (b: Box, s: string, fill: unknown, color: unknown, o: Obj = {}): Obj[] => [
  rect(b, { fill, radius: b[3] / 2, ...o }),
  text([b[0] + b[3] * 0.4, b[1], b[2] - b[3] * 0.8, b[3]], s, { font: BODY, weight: 800, size: b[3] * 0.45, fill: color, align: 'center', valign: 'middle', maxLines: 1, ...o }),
];

/* ------------------------------------------------------------------ thumbnail: SUNDAY */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-cozy-sunday',
    name: 'Sunday',
    kind: 'thumbnail',
    style: 'cozy',
    description: 'A taped-in photo on warm paper with a rounded headline, a sticker badge and small leaves. For cozy games, farming sims and relaxed vlogs.',
    tags: ['cozy', 'farming', 'chill', 'wholesome', 'life sim'],
    fields: [
      F.text('title', 'Headline', 'Building my dream cottage', { maxLength: 40 }),
      F.text('highlight', 'Highlight', 'day 12', { maxLength: 16 }),
      F.text('sticker', 'Sticker', 'so comfy', { maxLength: 12 }),
      F.image('photo', 'Photo', SAMPLE.cozy),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...paper(W, H),
          blob([-240, -220, 1040, 840], ref('primary'), { strength: 0.2, opacity: 0.55 }),
          rect([600, 70, 620, 520], { fill: CREAM, radius: 18, rotation: 3, shadow: softShadow, bevel: softBevel }),
          image([624, 94, 572, 420], ref('photo'), { id: 'photo', name: 'Photo', mask: 'rounded', radius: 10, rotation: 3 }),
          ...tape([600, 52, 150, 40], -14),
          ...tape([1090, 560, 150, 40], -10, '#BFD3A9'),
          ...leaf([520, 520, 120, 120], ref('accent'), -30),
          ...leaf([560, 600, 90, 90], '#A9BF92', 20),
          text([64, 120, 520, 330], '{{title}}', { id: 'title', name: 'Headline', font: D, weight: 700, size: 92, lineHeight: 1.0, fill: ref('ink'), maxLines: 4, valign: 'bottom' }),
          ...chip([64, 478, 250, 80], '{{highlight}}', ref('primary'), '#FFFFFF', { id: 'highlight', name: 'Highlight' }).map((l, i) => (i === 0 ? { ...l, id: undefined, name: undefined } : l)),
          rect([1050, 470, 190, 190], { fill: ref('accent'), radius: 95, rotation: -12, shadow: softShadow, glow: glow(ref('accent'), { blur: 24, opacity: 0.5 }), animation: glowPulse({ intensity: 0.45, duration: 3000 }) }),
          text([1062, 520, 166, 90], '{{sticker}}', { id: 'sticker', name: 'Sticker', font: D, weight: 700, size: 40, lineHeight: 0.95, fill: CREAM, align: 'center', valign: 'middle', maxLines: 2, rotation: -12, animation: glowPulse({ intensity: 0.45, duration: 3000 }) }),
          sparkle([90, 60, 46, 46], ref('primary'), { glow: glow(ref('primary'), { blur: 16, opacity: 0.6 }), animation: anim('float', { duration: 5000, loop: true, intensity: 0.45 }) }),
          sparkle([150, 90, 26, 26], ref('accent'), { glow: glow(ref('accent'), { blur: 12, opacity: 0.55 }), animation: glowPulse({ intensity: 0.5, duration: 3200, delay: 400 }) }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: HEARTH */

function screens() {
  const W = 1920;
  const H = 1080;
  const card: Box = [460, 170, 1000, 700];
  return template({
    id: 'screens-cozy-hearth',
    name: 'Hearth',
    kind: 'stream-screen',
    style: 'cozy',
    description: 'Six warm screens with a paper card over a lamp-lit room, a rounded headline, a countdown pill, floating sparkles and rotating socials.',
    tags: ['starting soon', 'brb', 'cozy', 'wholesome', 'chill'],
    fields: [
      ...screenFields({
        starting: { headline: 'Starting soon', subline: 'Make some tea and get comfy.' },
        brb: { headline: 'Be right back', subline: 'Refilling my mug. Stay cozy.' },
        intermission: { headline: 'Little break', subline: 'Stretch, sip, back in a bit.' },
        'just-chatting': { headline: 'Just chatting', subline: 'Pull up a chair. How was your day?' },
        ending: { headline: 'Thanks for hanging out', subline: 'Sleep well. See you next time.' },
        offline: { headline: 'Resting for now', subline: 'Come hang out:' },
      }),
      F.image('scene', 'Background image', SAMPLE.cozy),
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
          image([0, 0, W, H], ref('scene'), { id: 'scene', name: 'Background image', filters: { blur: 6, brightness: 0.85 } }),
          rect([0, 0, W, H], { fill: alpha('#3B2A22', 0.25) }),
          blob([-300, -260, 1200, 980], ref('primary'), { strength: 0.16, opacity: 0.5 }),
          rect(card, { fill: ref('bg'), radius: 48, shadow: { color: '#2A1A1266', blur: 60, y: 20 }, bevel: softBevel }),
          rect([card[0] + 20, card[1] + 20, card[2] - 40, card[3] - 40], { radius: 34, stroke: { color: alpha('#5B3A29', 0.25), width: 3, position: 'center', dash: [2, 12] } }),
          pattern(card, 'noise', { color: '#8A6A50', size: 1.5, seed: 5, opacity: 0.07 }),
          sheen(card, { color: CREAM, strength: 0.2, intensity: 0.55, duration: 5200, delay: 500 }),
          ...leaf([card[0] - 70, card[1] - 60, 170, 170], ref('accent'), -40),
          ...leaf([card[0] + 30, card[1] - 80, 120, 120], '#A9BF92', 10),
          ...leaf([card[0] + card[2] - 120, card[1] + card[3] - 90, 170, 170], ref('accent'), 140),
          vec([card[0] + card[2] - 150, card[1] + 60, 90, 90], MUG, [0, 0, 100, 100], { fill: ref('primary'), fillRule: 'evenodd' }),
          text([card[0] + 80, card[1] + 70, 700, 40], 'hi, I’m {{name}}', { id: 'hello', name: 'Greeting', font: BODY, weight: 800, size: 30, fill: ref('accent'), maxLines: 1, valign: 'middle' }),
          text([card[0] + 70, card[1] + 120, card[2] - 140, 260], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 150, lineHeight: 0.95, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle' }),
          text([card[0] + 80, card[1] + 390, card[2] - 160, 50], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 600, size: 36, fill: alpha('#5B3A29', 0.8), align: 'center', maxLines: 1, valign: 'middle' }),
          rect([card[0] + 300, card[1] + 470, 400, 110], { fill: ref('primary'), radius: 55, shadow: softShadow, bevel: softBevel, visibleWhen: 'showCountdown' }),
          widget([card[0] + 300, card[1] + 474, 400, 102], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 80, fill: CREAM, align: 'center', config: countdownConfig('we’re live'), visibleWhen: 'showCountdown' }),
          rect([card[0] + 120, card[1] + 470, 760, 110], { fill: ref('primary'), radius: 55, shadow: softShadow, bevel: softBevel, visibleWhen: 'showSchedule' }),
          text([card[0] + 160, card[1] + 470, 680, 110], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 50, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          // socials
          rect([660, 930, 600, 70], { fill: CREAM, radius: 35, shadow: softShadow, bevel: softBevel }),
          vec([690, 948, 34, 34], ICONS.heart, [0, 0, 24, 24], { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14, opacity: 0.55 }), animation: glowPulse({ intensity: 0.55, duration: 2800 }) }),
          widget([740, 936, 500, 58], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 800, size: 28, fill: ref('ink'), align: 'left', config: rotatorConfig(4000) }),
          sparkle([300, 240, 60, 60], CREAM, { glow: glow(CREAM, { blur: 16, opacity: 0.5 }), animation: anim('float', { duration: 4000, loop: true, intensity: 0.7 }) }),
          sparkle([1560, 420, 44, 44], CREAM, { glow: glow(CREAM, { blur: 14, opacity: 0.5 }), animation: anim('float', { duration: 5000, delay: 800, loop: true, intensity: 0.7 }) }),
          sparkle([1620, 760, 30, 30], ref('primary'), { glow: glow(ref('primary'), { blur: 12, opacity: 0.55 }), animation: anim('float', { duration: 4500, delay: 300, loop: true, intensity: 0.7 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: NOOK */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1380, 620, 500, 375];
  return template({
    id: 'overlay-cozy-nook',
    name: 'Nook',
    kind: 'overlay',
    style: 'cozy',
    description: 'A rounded camera frame with washi tape and leaves, a name pill, a heart-bubble follower label and rotating socials. Transparent background for OBS.',
    tags: ['cozy overlay', 'webcam', 'wholesome', 'obs'],
    fields: [
      brandField.name(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('status', 'Status', 'sipping tea', { maxLength: 24 }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([cam[0] - 12, cam[1] - 12, cam[2] + 24, cam[3] + 24], { radius: 40, stroke: { color: ref('bg'), width: 14, position: 'center' }, shadow: softShadow, bevel: softBevel }),
          ...tape([cam[0] - 40, cam[1] - 30, 140, 40], -18),
          ...tape([cam[0] + cam[2] - 90, cam[1] - 26, 130, 40], 14, '#BFD3A9'),
          ...leaf([cam[0] - 80, cam[1] + cam[3] - 90, 120, 120], ref('accent'), -60).map((l) => ({ ...l, animation: driftAnim({ intensity: 0.6, duration: 9000 }) })),
          ...chip([cam[0] + 20, cam[1] - 84, 300, 62], '{{name}}', ref('primary'), CREAM, { id: 'name', name: 'Name' }).map((l, i) => (i === 0 ? { ...l, id: undefined, name: undefined, glow: glow(ref('primary'), { blur: 16, opacity: 0.45 }), bevel: softBevel } : { ...l, fontFamily: D, fontWeight: 700 })),
          // follower bubble
          rect([40, 40, 440, 90], { fill: ref('bg'), radius: 45, shadow: softShadow, bevel: softBevel }),
          sheen([40, 40, 440, 90], { color: CREAM, strength: 0.22, intensity: 0.7, duration: 5000, delay: 600 }),
          rect([54, 54, 62, 62], { fill: ref('primary'), radius: 31, glow: glow(ref('primary'), { blur: 16, opacity: 0.55 }), animation: glowPulse({ intensity: 0.7, duration: 2400, delay: 300 }) }),
          vec([69, 70, 32, 32], ICONS.heart, [0, 0, 24, 24], { fill: CREAM, animation: glowPulse({ intensity: 0.7, duration: 2400, delay: 300 }) }),
          text([132, 48, 320, 30], 'newest friend', { font: BODY, weight: 800, size: 20, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true }),
          widget([132, 78, 320, 40], 'label', { id: 'follow', name: 'Latest follower', font: D, weight: 700, size: 30, fill: ref('ink'), align: 'left', config: { text: '{{latestFollow}}' } }),
          // status + socials
          rect([40, 990, 620, 60], { fill: ref('bg'), radius: 30, shadow: softShadow, bevel: softBevel }),
          vec([60, 1002, 36, 36], MUG, [0, 0, 100, 100], { fill: ref('primary'), fillRule: 'evenodd' }),
          text([108, 990, 200, 60], '{{status}}', { id: 'status', name: 'Status', font: BODY, weight: 800, size: 22, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          widget([320, 994, 320, 52], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 800, size: 22, fill: alpha('#5B3A29', 0.75), align: 'right', config: rotatorConfig(5000) }),
          sparkle([cam[0] + cam[2] - 10, cam[1] + cam[3] - 30, 50, 50], ref('primary'), { glow: glow(ref('primary'), { blur: 16, opacity: 0.6 }), animation: anim('pulse', { duration: 2400, loop: true, intensity: 1 }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower bubble', x: 40, y: 40, width: 440, height: 90, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ webcam: POLAROID (free) */

function webcam() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1420, 560, 440, 330];
  return template({
    id: 'webcam-cozy-polaroid',
    name: 'Snapshot',
    kind: 'webcam-frame',
    style: 'cozy',
    description: 'Instant-photo webcam frame with a caption strip in handwritten-style type, washi tape and a sprig of leaves.',
    tags: ['free webcam frame', 'cozy', 'facecam', 'instant photo', 'free'],
    tier: 'free',
    fields: [brandField.handle(), F.text('caption', 'Caption', 'hi friends!', { maxLength: 24 }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // paper frame: top + sides + thick bottom, drawn as an evenodd vector so the camera stays clear
          vec([cam[0] - 22, cam[1] - 22, cam[2] + 44, cam[3] + 124], `M0 0H${cam[2] + 44}V${cam[3] + 124}H0Z M22 22V${cam[3] + 22}H${cam[2] + 22}V22Z`, [0, 0, cam[2] + 44, cam[3] + 124], {
            fill: ref('bg'),
            fillRule: 'evenodd',
            shadow: softShadow,
          }),
          text([cam[0], cam[1] + cam[3] + 18, cam[2] - 120, 56], '{{caption}}', { id: 'caption', name: 'Caption', font: D, weight: 500, size: 40, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([cam[0] + cam[2] - 200, cam[1] + cam[3] + 26, 200, 40], '@{{handle}}', { id: 'handle', name: 'Handle', font: BODY, weight: 800, size: 20, fill: ref('accent'), align: 'right', maxLines: 1, valign: 'middle' }),
          ...tape([cam[0] + cam[2] / 2 - 80, cam[1] - 44, 160, 44], -4),
          ...leaf([cam[0] - 120, cam[1] + cam[3] - 70, 120, 120], ref('accent'), -50),
          ...leaf([cam[0] - 96, cam[1] + cam[3] + 30, 90, 90], '#A9BF92', -10),
          sparkle([cam[0] + cam[2] + 6, cam[1] - 40, 44, 44], ref('primary'), { glow: glow(ref('primary'), { blur: 14, opacity: 0.5 }), animation: glowPulse({ intensity: 0.22, duration: 3600 }) }),
        ],
        { label: '1080p canvas', platforms: ['obs', 'twitch', 'kick', 'youtube'], transparent: true, guides: [{ label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: GOODNIGHT (transparent) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'thanks for hanging out', { maxLength: 32 }),
    F.text('cta', 'Button', 'Subscribe', { maxLength: 16 }),
    F.text('cta2', 'Small line', 'new cozy videos every Sunday', { maxLength: 40 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (cx: number, cy: number, s: number): Obj[] => {
    const w = 820 * s;
    const h = 520 * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return [
      rect([x, y, w, h], { fill: ref('bg'), radius: 48 * s, shadow: { color: '#2A1A1255', blur: 50, y: 18 }, bevel: softBevel, animation: enter('scale-in', 0, { easing: 'spring' }) }),
      sheen([x, y, w, h], { color: CREAM, strength: 0.18, intensity: 0.5, duration: 5600, delay: 1600 }),
      ...leaf([x - 50 * s, y - 50 * s, 150 * s, 150 * s], ref('accent'), -40).map((l) => ({ ...l, animation: enter('fade-in', 2) })),
      ...leaf([x + w - 100 * s, y + h - 90 * s, 150 * s, 150 * s], ref('accent'), 140).map((l) => ({ ...l, animation: enter('fade-in', 3) })),
      image([cx - 90 * s, y + 40 * s, 180 * s, 180 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('primary'), width: 6 * s }, shadow: softShadow, animation: enter('scale-in', 1) }),
      text([x + 50 * s, y + 236 * s, w - 100 * s, 120 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 64 * s, lineHeight: 0.95, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle', animation: enter('slide-up', 2) }),
      rect([cx - 150 * s, y + 370 * s, 300 * s, 78 * s], { fill: ref('primary'), radius: 39 * s, glow: glow(ref('primary'), { blur: 20, opacity: 0.45 }), bevel: softBevel, animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([cx - 150 * s, y + 370 * s, 300 * s, 78 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, weight: 700, size: 36 * s, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([x + 40 * s, y + 456 * s, w - 80 * s, 40 * s], '@{{handle}} · {{cta2}}', { id: 'sub', name: 'Small line', font: BODY, weight: 700, size: 22 * s, fill: alpha('#5B3A29', 0.75), align: 'center', maxLines: 1, valign: 'middle', animation: enter('fade-in', 4) }),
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
  const vertical = artboard('vertical', 1080, 1920, block(540, 900, 1.15), { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, transparent: true, durationMs: 6000, guides: GUIDES.verticalUi() });
  const square = artboard('square', 1080, 1080, block(540, 560, 1.1), { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, transparent: true, durationMs: 6000 });
  return template({
    id: 'closing-cozy-goodnight',
    name: 'Goodnight',
    kind: 'closing-card',
    style: 'cozy',
    description: 'Transparent outro card that springs in with your avatar, a soft subscribe button and leaves. Lay it over your last shot in any video editor.',
    tags: ['end screen', 'outro', 'transparent', 'cozy'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ banner: COTTAGE */

function banner() {
  const fields = [brandField.name(), brandField.tagline('cozy games, slow mornings, kind chat'), brandField.schedule(), brandField.handle(), brandField.avatar(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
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
        ...paper(w, h),
        blob([-w * 0.1, -h * 0.35, w * 0.7, h * 1.5], ref('primary'), { strength: 0.16, opacity: 0.5 }),
        rect([cx + cw * 0.66, -h * 0.2, w, h * 1.4], { fill: ref('primary'), radius: 400 * u, opacity: 0.25 }),
        ...leaf([cx + cw - 300 * u, cy - 10 * u, 180 * u, 180 * u], ref('accent'), -30),
        ...leaf([cx + cw - 170 * u, cy + 70 * u, 140 * u, 140 * u], '#A9BF92', 30),
        ...leaf([cx + cw - 280 * u, cy + 170 * u, 120 * u, 120 * u], ref('accent'), -100),
        image([cx + cw - 240 * u, cy + ch - 230 * u, 200 * u, 200 * u], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: CREAM, width: 8 * u }, shadow: softShadow }),
        text([cx, cy + 20 * u, cw * 0.6, 40 * u], 'hi, I’m', { font: BODY, weight: 800, size: 30 * u, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true }),
        text([cx - 4 * u, cy + 60 * u, cw * 0.66, 150 * u], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 140 * u, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        text([cx, cy + 215 * u, cw * 0.6, 44 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, weight: 700, size: 32 * u, fill: alpha('#5B3A29', 0.8), maxLines: 1, valign: 'middle' }),
        rect([cx, cy + 290 * u, cw * 0.52, 70 * u], { fill: ref('primary'), radius: 35 * u, shadow: softShadow, bevel: softBevel }),
        sheen([cx, cy + 290 * u, cw * 0.52, 70 * u], { color: CREAM, strength: 0.2, intensity: 0.3, duration: 6400 }),
        vec([cx + 20 * u, cy + 305 * u, 40 * u, 40 * u], ICONS.clock, [0, 0, 24, 24], { fill: CREAM, fillRule: 'evenodd' }),
        text([cx + 72 * u, cy + 290 * u, cw * 0.52 - 96 * u, 70 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 32 * u, fill: CREAM, maxLines: 1, valign: 'middle' }),
        sparkle([cx + cw * 0.6, cy + 30 * u, 40 * u, 40 * u], ref('primary'), { glow: glow(ref('primary'), { blur: 14, opacity: 0.55 }) }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-cozy-cottage',
    name: 'Cottage',
    kind: 'social-banner',
    style: 'cozy',
    description: 'Warm Twitch, YouTube and X banners with leaves, a greeting, your name, tagline and a schedule pill.',
    tags: ['twitch banner', 'youtube banner', 'cozy', 'wholesome'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-cozy-buttons',
    name: 'Buttons',
    kind: 'panel',
    style: 'cozy',
    description: 'Rounded Twitch panels with a sage icon bubble and lowercase titles. All seven labels included.',
    tags: ['twitch panels', 'cozy', 'cute'],
    fields: [
      ...panelFields({ ABOUT: 'about me', SCHEDULE: 'schedule', RULES: 'house rules', DONATE: 'tip jar', SETUP: 'my setup', DISCORD: 'community', SPONSORS: 'friends' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([4, 4, W - 8, H - 8], { fill: ref('bg'), radius: 46, stroke: { color: ref('primary'), width: 4, position: 'center' }, bevel: softBevel }),
          rect([16, 16, 68, 68], { fill: ref('accent'), radius: 34 }),
          ...panelIcons([32, 32, 36, 36], CREAM),
          text([100, 8, 200, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 700, size: 36, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          sparkle([W - 42, 14, 22, 22], ref('primary'), { glow: glow(ref('primary'), { blur: 10, opacity: 0.5 }), animation: glowPulse({ intensity: 0.2, duration: 3400 }) }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: WELCOME MAT (name first) */

function screensWelcome() {
  const W = 1920;
  const H = 1080;
  const card: Box = [130, 150, 1660, 640];
  return template({
    id: 'screens-cozy-welcome',
    name: 'Welcome Mat',
    kind: 'stream-screen',
    style: 'cozy',
    description: 'Six warm screens with your display name set large in the centre of a taped paper card, a small line above and below, leaves in the corners, a countdown pill and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'cozy'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon', subline: 'Make some tea and get comfy.' },
        brb: { headline: 'be right back', subline: 'Refilling my mug. Stay cozy.' },
        intermission: { headline: 'little break', subline: 'Stretch, sip, back in a bit.' },
        'just-chatting': { headline: 'just chatting', subline: 'Pull up a chair. How was your day?' },
        ending: { headline: 'thanks for hanging out', subline: 'Sleep well. See you next time.' },
        offline: { headline: 'resting for now', subline: 'Next cozy stream:' },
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
          ...paper(W, H),
          blob([-320, -280, 1100, 900], ref('primary'), { strength: 0.16, opacity: 0.45 }),
          blob([1200, 520, 1000, 800], ref('accent'), { strength: 0.16, opacity: 0.3 }),
          rect(card, { fill: CREAM, radius: 56, shadow: { color: '#5B3A2940', blur: 50, y: 18 }, bevel: softBevel }),
          rect([card[0] + 22, card[1] + 22, card[2] - 44, card[3] - 44], { radius: 40, stroke: { color: alpha('#5B3A29', 0.22), width: 3, position: 'center', dash: [2, 12] } }),
          pattern(card, 'noise', { color: '#8A6A50', size: 1.5, seed: 7, opacity: 0.06 }),
          sheen(card, { color: '#FFFFFF', strength: 0.18, intensity: 0.5, duration: 5600, delay: 600 }),
          ...tape([card[0] + 60, card[1] - 26, 190, 48], -10),
          ...tape([card[0] + card[2] - 250, card[1] - 22, 190, 48], 8, '#BFD3A9'),
          ...leaf([card[0] - 80, card[1] + card[3] - 150, 190, 190], ref('accent'), -130),
          ...leaf([card[0] + 20, card[1] + card[3] - 70, 120, 120], '#A9BF92', -160),
          ...leaf([card[0] + card[2] - 100, card[1] - 70, 170, 170], ref('accent'), 40),
          text([card[0] + 230, card[1] + 64, card[2] - 460, 56], '{{headline}}', { id: 'headline', name: 'Top line', font: BODY, weight: 800, size: 40, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle' }),
          text([card[0] + 60, card[1] + 130, card[2] - 120, 360], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 320, lineHeight: 1, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true, shadow: { color: alpha('#F29E4C', 0.45), blur: 0, x: 0, y: 10 } }),
          text([card[0] + 230, card[1] + 510, card[2] - 460, 52], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, weight: 700, size: 36, fill: alpha('#5B3A29', 0.8), align: 'center', maxLines: 1, valign: 'middle' }),
          rect([770, 830, 380, 96], { fill: ref('primary'), radius: 48, shadow: softShadow, bevel: softBevel, visibleWhen: 'showCountdown' }),
          widget([770, 834, 380, 88], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 64, fill: CREAM, align: 'center', config: countdownConfig('we’re live'), visibleWhen: 'showCountdown' }),
          rect([560, 830, 800, 96], { fill: ref('primary'), radius: 48, shadow: softShadow, bevel: softBevel, visibleWhen: 'showSchedule' }),
          text([600, 830, 720, 96], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 44, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          rect([680, 962, 560, 62], { fill: CREAM, radius: 31, shadow: softShadow, bevel: softBevel }),
          vec([708, 976, 34, 34], ICONS.heart, [0, 0, 24, 24], { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14, opacity: 0.55 }), animation: glowPulse({ intensity: 0.55, duration: 2800 }) }),
          widget([756, 966, 460, 54], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 800, size: 26, fill: ref('ink'), align: 'left', config: rotatorConfig(4200) }),
          sparkle([210, 90, 48, 48], ref('primary'), { glow: glow(ref('primary'), { blur: 14, opacity: 0.5 }), animation: anim('float', { duration: 4600, loop: true, intensity: 0.6 }) }),
          sparkle([1690, 840, 40, 40], ref('accent'), { glow: glow(ref('accent'), { blur: 12, opacity: 0.5 }), animation: anim('float', { duration: 5200, delay: 700, loop: true, intensity: 0.6 }) }),
          sparkle([1520, 96, 28, 28], ref('primary'), { animation: glowPulse({ intensity: 0.5, duration: 3200, delay: 300 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), webcam(), closing(), banner(), panels(), screensWelcome()];
