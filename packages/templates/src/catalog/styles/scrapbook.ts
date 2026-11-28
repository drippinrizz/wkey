/**
 * SCRAPBOOK — y2k blog-era collage: pastel paper, photo corners, stickers, checker ribbons,
 * lowercase handwriting. Pale pink paper, plum ink, hot-pink primary, baby-blue accent.
 * Caveat display + Space Mono body (early-internet type).
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, brandField, countdownConfig, enter, glowPulse, image, panelFields, panelIcons,
  pattern, radial, rect, ref, rotatorConfig, screenFields, sheen, styleFields, template, text, vec, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';
import { sparkle } from '../deco';

export const kit: StyleKit = {
  key: 'scrapbook',
  palette: { bg: '#F4E9F2', ink: '#473A54', primary: '#E9619E', accent: '#7FA8E0' },
  display: 'Caveat',
  body: 'Space Mono',
  bindDisplay: false,
  bindSurface: false,
};

const D = ref('displayFont');
const MONO = 'Space Mono';
const CREAM = '#FFFBF4';
const LILAC = '#C9B8E8';
const MINT = '#BFE8D2';
const softShadow = { color: '#473A5433', blur: 26, x: 0, y: 10 };

/** Four triangular photo corners around a box (slightly outside it). */
function corners(b: Box, fill: unknown, s = 46, o: Obj = {}): Obj {
  const [, , w, h] = [0, 0, b[2] + 24, b[3] + 24];
  const d = `M0 0H${s}L0 ${s}Z M${w} 0H${w - s}L${w} ${s}Z M0 ${h}V${h - s}L${s} ${h}Z M${w} ${h}V${h - s}L${w - s} ${h}Z`;
  return vec([b[0] - 12, b[1] - 12, w, h], d, [0, 0, w, h], { fill, ...o });
}
/** washi tape strip */
function tape(b: Box, rot: number, color = LILAC): Obj[] {
  return [rect(b, { fill: alpha(color, 0.78), rotation: rot }), pattern(b, 'dots', { color: '#FFFFFF66', spacing: 12, size: 2.4, rotation: rot })];
}
/** checker ribbon band */
function ribbon(b: Box, color: unknown, o: Obj = {}): Obj[] {
  return [rect(b, { fill: CREAM, ...o }), pattern(b, 'checker', { color: color as never, spacing: b[3] / 2, ...o })];
}
/** pastel paper texture + glitter dots */
function paper(w: number, h: number): Obj[] {
  return [
    rect([0, 0, w, h], { fill: radial(0.3, 0.2, 0.95, [0, '#FFFFFF4D'], [1, '#00000000']) }),
    pattern([0, 0, w, h], 'noise', { color: '#8A7596', size: 1.4, seed: 21, opacity: 0.07 }),
    pattern([0, 0, w, h], 'dots', { color: alpha('#E9619E', 0.14), spacing: 54, size: 2 }),
  ];
}
/** round sticker: white ring + icon */
function stickerIcon(b: Box, icon: string, fill: unknown, rot = 0, o: Obj = {}): Obj[] {
  return [
    rect(b, { fill: CREAM, radius: b[3] / 2, rotation: rot, shadow: softShadow, ...o }),
    vec([b[0] + b[2] * 0.2, b[1] + b[3] * 0.2, b[2] * 0.6, b[3] * 0.6], icon, [0, 0, 24, 24], { fill, fillRule: 'evenodd', rotation: rot, ...o }),
  ];
}

/* ------------------------------------------------------------------ thumbnail: DEAR DIARY */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-scrap-diary',
    name: 'Dear Diary',
    kind: 'thumbnail',
    style: 'scrapbook',
    description: 'A taped-in photo with photo corners on pastel paper, a lowercase handwritten headline, a checker ribbon and heart and star stickers. For chatty vlogs, art streams and fan content.',
    tags: ['tumblr', 'webcore', 'y2k', 'scrapbook', 'pastel'],
    fields: [
      F.text('title', 'Headline', 'my comfort games tier list', { maxLength: 40 }),
      F.text('sticker', 'Sticker', 'no skips', { maxLength: 12 }),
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
          ...ribbon([0, H - 46, W, 46], ref('accent')),
          rect([640, 70, 580, 480], { fill: CREAM, rotation: 2, shadow: softShadow }),
          image([664, 94, 532, 400], ref('photo'), { id: 'photo', name: 'Photo', rotation: 2 }),
          corners([664, 94, 532, 400], ref('primary'), 52, { rotation: 2 }),
          ...tape([610, 48, 150, 42], -12),
          text([664, 496, 532, 48], 'click for the full story...', { font: MONO, weight: 400, size: 24, fill: alpha('#473A54', 0.7), align: 'center', valign: 'middle', maxLines: 1, rotation: 2, locked: true }),
          text([56, 110, 540, 360], '{{title}}', { id: 'title', name: 'Headline', font: D, weight: 700, size: 116, lineHeight: 0.9, fill: ref('ink'), maxLines: 4, valign: 'bottom', transform: 'lowercase', autoFit: true }),
          rect([56, 510, 280, 76], { fill: ref('primary'), radius: 38, rotation: -3, shadow: softShadow }),
          text([66, 510, 260, 76], '{{sticker}}', { id: 'sticker', name: 'Sticker', font: D, weight: 700, size: 46, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, rotation: -3, transform: 'lowercase' }),
          ...stickerIcon([540, 480, 120, 120], ICONS.heart, ref('primary'), -10, { animation: glowPulse({ intensity: 0.4, duration: 3000 }) }),
          ...stickerIcon([392, 540, 90, 90], ICONS.star, ref('accent'), 12),
          sparkle([90, 56, 44, 44], ref('primary'), { animation: anim('float', { duration: 5000, loop: true, intensity: 0.45 }) }),
          sparkle([580, 70, 26, 26], ref('accent'), { animation: glowPulse({ intensity: 0.5, duration: 3400, delay: 500 }) }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: MOODBOARD */

function screens() {
  const W = 1920;
  const H = 1080;
  const card: Box = [480, 150, 960, 720];
  return template({
    id: 'screens-scrap-moodboard',
    name: 'Moodboard',
    kind: 'stream-screen',
    style: 'scrapbook',
    description: 'Six pastel collage screens with a cream card held by tape, a lowercase handwritten headline, a countdown pill, checker ribbons, stickers and rotating socials.',
    tags: ['starting soon', 'brb', 'tumblr', 'webcore', 'pastel'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon', subline: 'grab a snack and get comfy' },
        brb: { headline: 'brb!', subline: 'refilling my drink. stay right there' },
        intermission: { headline: 'intermission', subline: 'little stretch break, back soon' },
        'just-chatting': { headline: 'just chatting', subline: 'come talk to me in chat' },
        ending: { headline: 'that’s all for today', subline: 'thank u for watching. ily' },
        offline: { headline: 'offline rn', subline: 'find me here while i’m gone:' },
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
          ...paper(W, H),
          ...ribbon([0, 0, W, 44], ref('primary')),
          ...ribbon([0, H - 44, W, 44], ref('accent')),
          // taped background polaroids (empty frames, pure collage decor)
          rect([170, 260, 260, 320], { fill: CREAM, rotation: -8, shadow: softShadow }),
          rect([194, 284, 212, 220], { fill: LILAC, rotation: -8 }),
          ...tape([210, 236, 130, 38], -16),
          rect([1510, 480, 260, 320], { fill: CREAM, rotation: 7, shadow: softShadow }),
          rect([1534, 504, 212, 220], { fill: MINT, rotation: 7 }),
          ...tape([1570, 458, 130, 38], 12),
          // main card
          rect(card, { fill: CREAM, radius: 20, shadow: { color: '#473A5440', blur: 50, y: 18 } }),
          rect([card[0] + 22, card[1] + 22, card[2] - 44, card[3] - 44], { radius: 12, stroke: { color: alpha('#E9619E', 0.5), width: 3, position: 'center', dash: [2, 10] } }),
          sheen(card, { color: '#FFFFFF', strength: 0.2, intensity: 0.5, duration: 5400, delay: 600 }),
          corners(card, ref('accent'), 56),
          text([card[0] + 80, card[1] + 64, card[2] - 160, 44], '· {{name}}’s stream ·', { id: 'hello', name: 'Greeting', font: MONO, weight: 400, size: 26, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle', transform: 'lowercase' }),
          text([card[0] + 60, card[1] + 110, card[2] - 120, 280], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 170, lineHeight: 0.9, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle', transform: 'lowercase', autoFit: true }),
          text([card[0] + 80, card[1] + 400, card[2] - 160, 48], '{{subline}}', { font: MONO, weight: 400, size: 28, fill: alpha('#473A54', 0.8), align: 'center', maxLines: 1, valign: 'middle', id: 'subline', name: 'Subline', transform: 'lowercase' }),
          rect([card[0] + 300, card[1] + 490, 360, 104], { fill: ref('primary'), radius: 52, visibleWhen: 'showCountdown', shadow: softShadow }),
          widget([card[0] + 300, card[1] + 494, 360, 96], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 72, fill: CREAM, align: 'center', config: countdownConfig('we’re live!'), visibleWhen: 'showCountdown' }),
          rect([card[0] + 130, card[1] + 490, 700, 104], { fill: ref('primary'), radius: 52, visibleWhen: 'showSchedule', shadow: softShadow }),
          text([card[0] + 170, card[1] + 490, 620, 104], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 52, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          ...stickerIcon([card[0] - 70, card[1] + card[3] - 110, 130, 130], ICONS.heart, ref('primary'), -12, { animation: glowPulse({ intensity: 0.5, duration: 2800 }) }),
          ...stickerIcon([card[0] + card[2] - 60, card[1] - 60, 120, 120], ICONS.star, ref('accent'), 14),
          // socials strip
          rect([660, 950, 600, 70], { fill: CREAM, radius: 35, shadow: softShadow }),
          vec([692, 968, 34, 34], ICONS.chat, [0, 0, 24, 24], { fill: ref('primary'), fillRule: 'evenodd', animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          widget([744, 956, 490, 58], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 700, size: 24, fill: ref('ink'), align: 'left', config: rotatorConfig(4200) }),
          sparkle([320, 160, 54, 54], ref('primary'), { animation: anim('float', { duration: 4200, loop: true, intensity: 0.6 }) }),
          sparkle([1620, 230, 40, 40], ref('accent'), { animation: anim('float', { duration: 5200, delay: 700, loop: true, intensity: 0.6 }) }),
          sparkle([1450, 900, 30, 30], ref('primary'), { animation: glowPulse({ intensity: 0.5, duration: 3000, delay: 300 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ webcam: PHOTO BOOTH */

function webcam() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1420, 540, 440, 330];
  return template({
    id: 'webcam-scrap-photobooth',
    name: 'Photo Booth',
    kind: 'webcam-frame',
    style: 'scrapbook',
    description: 'A photo-strip webcam frame with photo corners, washi tape, a handwritten caption and a heart sticker. Transparent background for OBS.',
    tags: ['webcam', 'tumblr', 'webcore', 'facecam', 'pastel'],
    fields: [brandField.handle(), F.text('caption', 'Caption', 'live & unfiltered', { maxLength: 24 }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          // cream frame: sides + deep bottom strip, drawn evenodd so the camera stays clear
          vec([cam[0] - 24, cam[1] - 24, cam[2] + 48, cam[3] + 140], `M0 0H${cam[2] + 48}V${cam[3] + 140}H0Z M24 24V${cam[3] + 24}H${cam[2] + 24}V24Z`, [0, 0, cam[2] + 48, cam[3] + 140], {
            fill: CREAM,
            fillRule: 'evenodd',
            shadow: softShadow,
          }),
          corners([cam[0] - 10, cam[1] - 10, cam[2] + 20, cam[3] + 20], ref('accent'), 42),
          text([cam[0] + 4, cam[1] + cam[3] + 20, cam[2] - 140, 64], '{{caption}}', { id: 'caption', name: 'Caption', font: D, weight: 700, size: 46, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'lowercase', autoFit: true }),
          text([cam[0] + cam[2] - 190, cam[1] + cam[3] + 34, 190, 40], '@{{handle}}', { id: 'handle', name: 'Handle', font: MONO, weight: 400, size: 20, fill: ref('accent'), align: 'right', maxLines: 1, valign: 'middle', transform: 'lowercase' }),
          ...tape([cam[0] + cam[2] / 2 - 80, cam[1] - 48, 160, 44], -5),
          ...stickerIcon([cam[0] - 62, cam[1] - 48, 104, 104], ICONS.heart, ref('primary'), -12, { animation: glowPulse({ intensity: 0.45, duration: 3000 }) }),
          sparkle([cam[0] + cam[2] + 8, cam[1] - 36, 44, 44], ref('primary'), { animation: anim('float', { duration: 4800, loop: true, intensity: 0.5 }) }),
          sparkle([cam[0] - 48, cam[1] + 30, 28, 28], ref('accent'), { animation: glowPulse({ intensity: 0.45, duration: 3400, delay: 400 }) }),
        ],
        { label: '1080p canvas', platforms: ['obs', 'twitch', 'kick', 'youtube'], transparent: true, guides: [{ label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: XOXO (transparent) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'thanks for watching', { maxLength: 32 }),
    F.text('cta', 'Button', 'subscribe', { maxLength: 16 }),
    F.text('cta2', 'Small line', 'new little videos every week', { maxLength: 40 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (cx: number, cy: number, s: number): Obj[] => {
    const w = 840 * s;
    const h = 540 * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return [
      rect([x, y, w, h], { fill: CREAM, radius: 24 * s, shadow: { color: '#473A5445', blur: 46, y: 16 }, animation: enter('scale-in', 0, { easing: 'spring' }) }),
      { ...corners([x, y, w, h], ref('accent'), 56 * s), animation: enter('fade-in', 1) },
      ...tape([cx - 80 * s, y - 24 * s, 160 * s, 44 * s], -5).map((l) => ({ ...l, animation: enter('fade-in', 1) })),
      image([cx - 90 * s, y + 44 * s, 180 * s, 180 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('primary'), width: 6 * s }, animation: enter('scale-in', 1) }),
      text([x + 50 * s, y + 240 * s, w - 100 * s, 120 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 84 * s, lineHeight: 0.9, fill: ref('ink'), align: 'center', maxLines: 2, valign: 'middle', transform: 'lowercase', autoFit: true, animation: enter('slide-up', 2) }),
      rect([cx - 150 * s, y + 380 * s, 300 * s, 78 * s], { fill: ref('primary'), radius: 39 * s, animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([cx - 150 * s, y + 380 * s, 300 * s, 78 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, weight: 700, size: 44 * s, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, transform: 'lowercase', animation: enter('scale-in', 3, { easing: 'spring' }) }),
      text([x + 40 * s, y + 470 * s, w - 80 * s, 40 * s], 'xoxo @{{handle}} · {{cta2}}', { id: 'sub', name: 'Small line', font: MONO, weight: 400, size: 21 * s, fill: alpha('#473A54', 0.75), align: 'center', maxLines: 1, valign: 'middle', transform: 'lowercase', animation: enter('fade-in', 4) }),
      sparkle([x - 40 * s, y + 60 * s, 52 * s, 52 * s], ref('primary'), { animation: enter('fade-in', 4) }),
      sparkle([x + w - 20 * s, y + h - 90 * s, 44 * s, 44 * s], ref('accent'), { animation: enter('fade-in', 5) }),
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
    id: 'closing-scrap-xoxo',
    name: 'Xoxo',
    kind: 'closing-card',
    style: 'scrapbook',
    description: 'A transparent outro card with photo corners and tape that springs in with your avatar, a lowercase subscribe button and sparkle stickers.',
    tags: ['end screen', 'outro', 'transparent', 'tumblr', 'webcore'],
    fields,
    artboards: [landscape, vertical, square],
  });
}

/* ------------------------------------------------------------------ banner: PINBOARD */

function banner() {
  const fields = [brandField.name(), brandField.tagline('cozy chaos, art and long tangents'), brandField.schedule(), brandField.handle(), brandField.avatar(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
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
        ...ribbon([0, 0, w, 24 * u], ref('accent')),
        ...ribbon([0, h - 24 * u, w, 24 * u], ref('primary')),
        // taped avatar polaroid on the right
        rect([cx + cw - 280 * u, cy + 40 * u, 240 * u, 300 * u], { fill: CREAM, rotation: 5, shadow: softShadow }),
        image([cx + cw - 258 * u, cy + 62 * u, 196 * u, 196 * u], ref('avatar'), { id: 'avatar', name: 'Avatar', rotation: 5 }),
        text([cx + cw - 258 * u, cy + 262 * u, 196 * u, 56 * u], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 700, size: 36 * u, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, rotation: 5, transform: 'lowercase' }),
        ...tape([cx + cw - 230 * u, cy + 16 * u, 140 * u, 40 * u], -8),
        ...stickerIcon([cx + cw - 330 * u, cy + 230 * u, 100 * u, 100 * u], ICONS.heart, ref('primary'), -10, { animation: glowPulse({ intensity: 0.35, duration: 3200 }) }),
        text([cx, cy + 24 * u, cw * 0.6, 40 * u], '· welcome to my page ·', { font: MONO, weight: 400, size: 24 * u, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true, transform: 'lowercase' }),
        text([cx - 4 * u, cy + 56 * u, cw * 0.64, 160 * u], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 150 * u, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'lowercase', autoFit: true }),
        text([cx, cy + 218 * u, cw * 0.6, 44 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: MONO, weight: 400, size: 26 * u, fill: alpha('#473A54', 0.8), maxLines: 1, valign: 'middle', transform: 'lowercase' }),
        rect([cx, cy + 288 * u, cw * 0.5, 68 * u], { fill: ref('primary'), radius: 34 * u, shadow: softShadow }),
        sheen([cx, cy + 288 * u, cw * 0.5, 68 * u], { color: CREAM, strength: 0.2, intensity: 0.3, duration: 6200 }),
        vec([cx + 20 * u, cy + 302 * u, 40 * u, 40 * u], ICONS.clock, [0, 0, 24, 24], { fill: CREAM, fillRule: 'evenodd' }),
        text([cx + 72 * u, cy + 288 * u, cw * 0.5 - 96 * u, 68 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 34 * u, fill: CREAM, maxLines: 1, valign: 'middle' }),
        sparkle([cx + cw * 0.58, cy + 40 * u, 44 * u, 44 * u], ref('primary'), { animation: anim('float', { duration: 5000, loop: true, intensity: 0.4 }) }),
        sparkle([cx + cw * 0.52, cy + 220 * u, 28 * u, 28 * u], ref('accent'), { animation: glowPulse({ intensity: 0.4, duration: 3600, delay: 400 }) }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-scrap-pinboard',
    name: 'Pinboard',
    kind: 'social-banner',
    style: 'scrapbook',
    description: 'Pastel Twitch, YouTube and X banners with a taped-in avatar photo, a lowercase handwritten name, checker ribbons and a schedule pill.',
    tags: ['twitch banner', 'youtube banner', 'tumblr', 'webcore', 'pastel'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels: STICKER SHEET */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-scrap-stickers',
    name: 'Sticker Sheet',
    kind: 'panel',
    style: 'scrapbook',
    description: 'Cream Twitch panels with a dashed sticker border, a pink icon bubble and lowercase handwritten titles. All seven labels included.',
    tags: ['twitch panels', 'tumblr', 'webcore', 'cute'],
    fields: [
      ...panelFields({ ABOUT: 'about me', SCHEDULE: 'schedule', RULES: 'be nice', DONATE: 'tip jar', SETUP: 'my setup', DISCORD: 'community', SPONSORS: 'besties' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([4, 4, W - 8, H - 8], { fill: CREAM, radius: 24, shadow: { color: '#473A5426', blur: 10, y: 3 } }),
          rect([12, 12, W - 24, H - 24], { radius: 17, stroke: { color: ref('primary'), width: 3, position: 'center', dash: [2, 9] } }),
          rect([20, 22, 56, 56], { fill: ref('primary'), radius: 28 }),
          ...panelIcons([33, 35, 30, 30], CREAM),
          text([92, 8, 190, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 700, size: 42, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'lowercase' }),
          sparkle([W - 44, 14, 22, 22], ref('accent'), { animation: glowPulse({ intensity: 0.2, duration: 3600 }) }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: NAME TAG (name first) */

function screensNameTag() {
  const W = 1920;
  const H = 1080;
  const card: Box = [150, 150, 1620, 640];
  const ROT = -1.2;
  return template({
    id: 'screens-scrap-nametag',
    name: 'Name Tag',
    kind: 'stream-screen',
    style: 'scrapbook',
    description: 'Six pastel collage screens with your display name handwritten large in the centre of a taped paper card, a small line above and below, stickers, a countdown pill and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'pastel'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon', subline: 'grab a snack and get comfy' },
        brb: { headline: 'brb!', subline: 'refilling my drink. stay right there' },
        intermission: { headline: 'intermission', subline: 'little stretch break, back soon' },
        'just-chatting': { headline: 'just chatting', subline: 'come talk to me in chat' },
        ending: { headline: 'that’s all for today', subline: 'thank u for watching. ily' },
        offline: { headline: 'offline rn', subline: 'next stream is:' },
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
          ...ribbon([0, 0, W, 40], ref('primary')),
          ...ribbon([0, H - 40, W, 40], ref('accent')),
          rect(card, { fill: CREAM, radius: 18, rotation: ROT, shadow: { color: '#473A5440', blur: 50, y: 18 } }),
          rect([card[0] + 22, card[1] + 22, card[2] - 44, card[3] - 44], { radius: 10, rotation: ROT, stroke: { color: alpha('#E9619E', 0.45), width: 3, position: 'center', dash: [2, 10] } }),
          pattern([card[0], card[1] + 120, card[2], card[3] - 200], 'scanlines', { color: alpha('#7FA8E0', 0.16), spacing: 64, size: 2, rotation: ROT }),
          sheen(card, { color: '#FFFFFF', strength: 0.2, intensity: 0.5, duration: 5400, delay: 600 }),
          corners(card, ref('accent'), 60, { rotation: ROT }),
          ...tape([W / 2 - 110, card[1] - 30, 220, 50], -4),
          rect([card[0] + 300, card[1] + 380, card[2] - 600, 70], { fill: alpha('#E9619E', 0.28), radius: 35, rotation: ROT - 1 }),
          text([card[0] + 260, card[1] + 70, card[2] - 520, 50], '{{headline}}', { id: 'headline', name: 'Top line', font: MONO, weight: 700, size: 32, fill: ref('primary'), align: 'center', maxLines: 1, valign: 'middle', transform: 'lowercase', rotation: ROT }),
          text([card[0] + 60, card[1] + 120, card[2] - 120, 370], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 340, lineHeight: 0.9, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', transform: 'lowercase', autoFit: true, rotation: ROT }),
          text([card[0] + 260, card[1] + 520, card[2] - 520, 48], '{{subline}}', { id: 'subline', name: 'Bottom line', font: MONO, weight: 400, size: 28, fill: alpha('#473A54', 0.8), align: 'center', maxLines: 1, valign: 'middle', transform: 'lowercase', rotation: ROT }),
          ...stickerIcon([card[0] - 50, card[1] - 50, 140, 140], ICONS.heart, ref('primary'), -14, { animation: glowPulse({ intensity: 0.5, duration: 2800 }) }),
          ...stickerIcon([card[0] + card[2] - 90, card[1] + card[3] - 100, 130, 130], ICONS.star, ref('accent'), 12),
          ...stickerIcon([card[0] + card[2] - 40, card[1] + 40, 90, 90], ICONS.heart, ref('accent'), -8),
          rect([770, 828, 380, 96], { fill: ref('primary'), radius: 48, rotation: 1, shadow: softShadow, visibleWhen: 'showCountdown' }),
          widget([770, 832, 380, 88], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 700, size: 68, fill: CREAM, align: 'center', config: countdownConfig('we’re live!'), visibleWhen: 'showCountdown' }),
          rect([560, 828, 800, 96], { fill: ref('primary'), radius: 48, rotation: 1, shadow: softShadow, visibleWhen: 'showSchedule' }),
          text([600, 828, 720, 96], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 52, fill: CREAM, align: 'center', valign: 'middle', maxLines: 1, visibleWhen: 'showSchedule' }),
          rect([680, 954, 560, 60], { fill: CREAM, radius: 30, shadow: softShadow }),
          vec([708, 967, 34, 34], ICONS.chat, [0, 0, 24, 24], { fill: ref('primary'), fillRule: 'evenodd', animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          widget([756, 957, 460, 54], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 700, size: 22, fill: ref('ink'), align: 'left', config: rotatorConfig(4200) }),
          sparkle([90, 860, 54, 54], ref('primary'), { animation: anim('float', { duration: 4200, loop: true, intensity: 0.6 }) }),
          sparkle([1800, 880, 40, 40], ref('accent'), { animation: anim('float', { duration: 5200, delay: 700, loop: true, intensity: 0.6 }) }),
          sparkle([1660, 80, 30, 30], ref('primary'), { animation: glowPulse({ intensity: 0.5, duration: 3000, delay: 300 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg') },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), webcam(), closing(), banner(), panels(), screensNameTag()];
