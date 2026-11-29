/**
 * Painted scenes: one generated plate per concept, sold as the screen it already is.
 * Rules live in docs/ART-DIRECTION.md ("Scene art is generated, never drawn"). The plate is the
 * art; layers here only add live widgets set into spots the painting leaves open, in a hand that
 * matches it. The creator's name is optional: an empty handle leaves the scene as painted.
 *
 * Coordinates are measured on the 1920 × 1080 plates in apps/web/public/template-assets/plates.
 */
import type { StyleKey } from '../../schema';
import { F, artboard, brandField, countdownConfig, image, ref, rect, rotatorConfig, screenFields, styleFields, template, text, widget, type Box, type Obj, type ScreenCopy, type ScreenKey, type StyleKit } from '../kit';

const plate = (name: string) => `/template-assets/plates/${name}.webp`;

/**
 * Lays a patch of the plate's own surface (src, in plate px) over dst, to cover painted-in text
 * with matching material. dst is the unrotated box with the same aspect as src; rotation turns it
 * about its centre.
 */
function clonePatch(src: string, from: Box, dst: Box, rotation: number, o: Obj = {}): Obj {
  const [sx, sy, sw] = from;
  const [, , w, h] = dst;
  const s = w / sw;
  const r = Math.max(w / 1920, h / 1080);
  return image(dst, src, { fit: 'cover', zoom: s / r, focusX: (sx * s) / (1920 * s - w), focusY: (sy * s) / (1080 * s - h), rotation, ...o });
}

interface SceneDef {
  style: StyleKey;
  primary: string;
  id: string;
  name: string;
  plate: string;
  description: string;
  tags: string[];
  screens: Partial<Record<ScreenKey, ScreenCopy>>;
  layers: Obj[];
}

function scene(d: SceneDef) {
  const kit: StyleKit = { key: d.style, palette: { bg: '#000000', ink: '#FFFFFF', primary: d.primary, accent: d.primary }, display: 'Patrick Hand', body: 'Patrick Hand', bindDisplay: false, bindSurface: false };
  return template({
    id: d.id,
    name: d.name,
    kind: 'stream-screen',
    style: d.style,
    description: d.description,
    tags: d.tags,
    fields: [
      ...screenFields(d.screens, { text: false }),
      F.image('scene', 'Scene', plate(d.plate)),
      brandField.handle(''),
      brandField.socials(),
      ...styleFields(kit, ['primary']),
    ],
    artboards: [artboard('main', 1920, 1080, [image([0, 0, 1920, 1080], ref('scene'), { id: 'scene', name: 'Scene' }), ...d.layers], { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'] })],
  });
}

/* ------------------------------------------------------------------ Fireplace ghost */

const GHOST_INK = '#2B2119';
/** The hanging paper tag under the sign, measured: centre (298, 494), tilted -8°. */
const TAG: Box = [198, 467, 200, 54];
const TAG_ROT = -8;

const fireside = scene({
  style: 'fireplace-ghost',
  primary: GHOST_INK,
  id: 'screens-ghost-fireside',
  name: 'Fireside',
  plate: 'fireplace-ghost',
  description:
    'A Starting Soon screen built as a handmade miniature room: a sheet ghost under a knitted blanket on a patched couch, a sleeping felt puppy, a cardboard fireplace and rain on the window. The countdown is written on the paper tag under the sign and your socials on the mantel.',
  tags: ['starting soon', 'cozy', 'ghost', 'stop motion', 'felt', 'handmade'],
  screens: { starting: { headline: 'starting soon', subline: '' } },
  layers: [
    // blank paper from the sign's left margin, turned onto the tag over the painted name
    clonePatch(plate('fireplace-ghost'), [83, 150, 48, 178], [271, 394, 54, 200], TAG_ROT + 90, { id: 'tagPaper', name: 'Tag paper' }),
    widget(TAG, 'countdown', { id: 'countdown', name: 'Countdown', font: 'Patrick Hand', size: 46, fill: ref('primary'), align: 'center', rotation: TAG_ROT, config: countdownConfig('we’re live'), visibleWhen: 'showCountdown' }),
    text(TAG, '{{handle}}', { id: 'handle', name: 'Handle', font: 'Patrick Hand', size: 40, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, autoFit: true, rotation: TAG_ROT, visibleWhen: '!showCountdown' }),
    // written on the cardboard mantel front
    widget([1532, 352, 368, 48], 'rotator', { id: 'socials', name: 'Socials', font: 'Patrick Hand', size: 32, fill: '#24160D', align: 'center', rotation: -1.5, config: rotatorConfig(4200) }),
  ],
});

/* ------------------------------------------------------------------ Technical difficulties */

const TV_INK = '#2B2418';

const antenna = scene({
  style: 'technical-difficulties',
  primary: '#D9622B',
  id: 'screens-tv-antenna',
  name: 'Antenna',
  plate: 'technical-difficulties',
  description:
    'A Starting Soon screen drawn like a late-night cable bumper: a grumpy TV fixing its own antenna with a wrench while one of its knobs rolls away. The countdown is hand-lettered on the wall with an offset orange print and your socials are written along the floor.',
  tags: ['starting soon', 'technical difficulties', 'retro', 'cartoon', 'funny'],
  screens: { starting: { headline: 'technical difficulties', subline: '' } },
  layers: [
    // Patrick Hand thickened with a same-colour outline toward the art's brush weight
    widget([1180, 670, 620, 190], 'countdown', { id: 'countdown', name: 'Countdown', font: 'Patrick Hand', size: 180, fill: TV_INK, stroke: { color: TV_INK, width: 6 }, align: 'center', shadow: { color: ref('primary'), blur: 0, x: 8, y: 6 }, config: countdownConfig('ON AIR'), visibleWhen: 'showCountdown' }),
    text([1180, 852, 620, 50], '{{handle}}', { id: 'handle', name: 'Handle', font: 'Patrick Hand', size: 44, fill: TV_INK, stroke: { color: TV_INK, width: 1.5 }, align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', letterSpacing: 0.08 }),
    widget([1100, 966, 770, 64], 'rotator', { id: 'socials', name: 'Socials', font: 'Patrick Hand', size: 50, fill: TV_INK, stroke: { color: TV_INK, width: 1.5 }, align: 'right', transform: 'uppercase', letterSpacing: 0.06, config: rotatorConfig(4200) }),
  ],
});

/* ------------------------------------------------------------------ The aquarium */

const PIXEL_SHADOW = { color: '#0E2A2E', blur: 0, x: 4, y: 4 };

const nightShift = scene({
  style: 'the-aquarium',
  primary: '#D8E86B',
  id: 'screens-aquarium-nightshift',
  name: 'Night Shift',
  plate: 'the-aquarium',
  description:
    'A Be Right Back screen in pixel art: a bored fish cashier reads the paper in an underwater shop while a jellyfish drifts past the window. Your socials run along the floor in pixel type. Turn on the countdown to show how long you will be away under the sign.',
  tags: ['brb', 'be right back', 'pixel art', 'underwater', 'chill'],
  screens: { brb: { headline: 'back in a bit', subline: '' } },
  layers: [
    widget([292, 344, 290, 80], 'countdown', { id: 'countdown', name: 'Countdown', font: 'VT323', size: 86, fill: ref('primary'), align: 'center', shadow: PIXEL_SHADOW, config: countdownConfig('BACK NOW'), visibleWhen: 'showCountdown' }),
    text([60, 980, 720, 66], '{{handle}}', { id: 'handle', name: 'Handle', font: 'VT323', size: 62, fill: '#E59AC8', align: 'left', valign: 'middle', maxLines: 1, shadow: PIXEL_SHADOW }),
    widget([1160, 980, 720, 66], 'rotator', { id: 'socials', name: 'Socials', font: 'VT323', size: 62, fill: '#9FE3D2', align: 'right', shadow: PIXEL_SHADOW, config: rotatorConfig(4200) }),
  ],
});

/* ------------------------------------------------------------------ Motel after midnight */

const MOTEL_INK = '#1E1B2C';
/** The small cream plate hanging under the sign, measured: centre (1457, 625), tilted -4°. */
const PLATE: Box = [1310, 600, 296, 50];
const PLATE_ROT = -4.1;

const vacancy = scene({
  style: 'motel-after-midnight',
  primary: MOTEL_INK,
  id: 'screens-motel-vacancy',
  name: 'Vacancy',
  plate: 'motel-after-midnight',
  description:
    'A Starting Soon screen in flat ink: a cheap Florida motel in the rain, a deadpan plastic flamingo, a dripping air conditioner and a roadside sign that reads We’re live soon. The small plate under the sign counts down to your stream and your socials sit on the wet parking lot.',
  tags: ['starting soon', 'motel', 'retro', 'rain', 'funny'],
  screens: { starting: { headline: 'we’re live soon', subline: '' } },
  layers: [
    // flat cream paint-over of the painted name, matched to the plate (#FAC79F, flat in the art)
    rect(PLATE, { fill: '#FAC79F', radius: 12, rotation: PLATE_ROT }),
    text([1316, 602, 50, 50], '—', { font: 'Bangers', size: 64, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, rotation: PLATE_ROT, locked: true }),
    text([1552, 585, 50, 50], '—', { font: 'Bangers', size: 64, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, rotation: PLATE_ROT, locked: true }),
    widget([1356, 596, 204, 52], 'countdown', { id: 'countdown', name: 'Countdown', font: 'Bangers', size: 46, fill: ref('primary'), align: 'center', letterSpacing: 0.04, rotation: PLATE_ROT, config: countdownConfig('ON AIR'), visibleWhen: 'showCountdown' }),
    text([1356, 596, 204, 52], '{{handle}}', { id: 'handle', name: 'Handle', font: 'Bangers', size: 42, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, autoFit: true, transform: 'uppercase', rotation: PLATE_ROT, visibleWhen: '!showCountdown' }),
    widget([1000, 1004, 880, 56], 'rotator', { id: 'socials', name: 'Socials', font: 'Bangers', size: 40, fill: '#FAC79F', align: 'right', letterSpacing: 0.04, shadow: { color: '#141428', blur: 0, x: 3, y: 3 }, config: rotatorConfig(4200) }),
  ],
});

export const templates = [fireside, antenna, nightShift, vacancy];
