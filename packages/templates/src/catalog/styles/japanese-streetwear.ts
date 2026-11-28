/**
 * JAPANESE STREETWEAR — bold katakana, drop tags, poster grids, red hanko stamps.
 * Newsprint cream, sumi black, vermilion primary, cobalt accent. Dela Gothic One (Latin + Japanese) + Archivo + Space Mono.
 *
 * Japanese copy used (meaning):
 *   まもなく配信開始 stream starting soon · 休憩中 on break · 幕間 intermission · 雑談 chatting
 *   配信終了 stream ended · オフライン offline · 配信中 live now · ご視聴ありがとうございました thank you for watching
 *   チャンネル登録 subscribe (channel) · 最新フォロワー latest follower · 初見 first playthrough · 新シーズン new season · 限定 limited
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glow, glowPulse, grain, image, innerShadow, panelFields, panelIcons,
  pattern, poly, rect, ref, rotatorConfig, screenFields, sheen, softShadow, styleFields, template, text, vignette, widget, type Box, type Obj, type StyleKit,
} from '../kit';
import { barcode, ring, plus } from '../deco';

export const kit: StyleKit = {
  key: 'japanese-streetwear',
  palette: { bg: '#F1EDE4', ink: '#111111', primary: '#E63B2E', accent: '#2340D9' },
  display: 'Dela Gothic One',
  body: 'Archivo',
  bindDisplay: false,
  bindSurface: false,
};

const JP = 'Dela Gothic One';
const D = ref('displayFont');
const SANS = 'Archivo';
const MONO = 'Space Mono';

function paper(w: number, h: number): Obj[] {
  return [pattern([0, 0, w, h], 'noise', { color: '#5A4A30', size: 1.5, seed: 31, opacity: 0.12 })];
}

/** Shared print depth for the opaque artboards: subtle poster vignette + fine neutral paper grain. */
const VIG = vignette({ color: '#4A3C22', intensity: 0.2, size: 0.52 });
const GRAIN = grain({ type: 'grain', intensity: 0.2, scale: 1, opacity: 0.35 });
const DEPTH = { vignette: VIG, texture: GRAIN };

/** thin poster-grid rules */
function rules(lines: Box[]): Obj[] {
  return lines.map((b) => rect(b, { fill: ref('ink') }));
}

/** red hanko stamp: ring + kanji */
function stamp(b: Box, kanji: string, o: Obj = {}): Obj[] {
  const common = { rotation: -12, opacity: 0.92, blend: 'multiply', ...o };
  return [
    ring(b, ref('primary'), b[2] * 0.07, common),
    text([b[0] + b[2] * 0.14, b[1] + b[3] * 0.14, b[2] * 0.72, b[3] * 0.72], kanji, { font: JP, size: b[2] * 0.36, lineHeight: 1, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 2, locked: true, name: 'Stamp', ...common }),
  ];
}

/** vertical Japanese text (one glyph per line) */
function tate(b: Box, content: string, o: Obj = {}): Obj {
  return text(b, content, { font: JP, size: b[2] * 0.9, lineHeight: 1.02, fill: ref('ink'), align: 'center', autoFit: true, ...o });
}

const micro = (b: Box, s: string, o: Obj = {}) => text(b, s, { font: MONO, weight: 700, size: 16, fill: ref('ink'), letterSpacing: 0.08, transform: 'uppercase', maxLines: 1, locked: true, valign: 'middle', ...o });

/* ------------------------------------------------------------------ thumbnail: DROP */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-jp-drop',
    name: 'Drop',
    kind: 'thumbnail',
    style: 'japanese-streetwear',
    description: 'Poster-style thumbnail with a duotone photo, a vertical line of Japanese, a red hanko stamp and a heavy two-line headline.',
    tags: ['japanese', 'streetwear', 'poster', 'anime-style', 'first playthrough', 'free'],
    tier: 'free',
    fields: [
      F.text('title', 'Headline', 'FIRST LOOK', { maxLength: 22 }),
      F.text('title2', 'Second line', 'NEW SEASON', { maxLength: 22 }),
      F.text('jp', 'Vertical Japanese', '新シーズン', { maxLength: 8, help: 'A short Japanese phrase, shown vertically. For example 新シーズン (new season).' }),
      F.text('stamp', 'Stamp kanji', '初見', { maxLength: 4, help: '1 to 4 characters, for example 初見 (first playthrough) or 限定 (limited).' }),
      F.text('code', 'Edition line', 'DROP 07 — 2026', { maxLength: 24 }),
      F.image('photo', 'Photo', SAMPLE.lowpoly),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([560, 0, 720, 720], ref('photo'), { id: 'photo', name: 'Photo', filters: { grayscale: 1, contrast: 1.35, brightness: 1.05 } }),
          rect([560, 0, 720, 720], { fill: ref('primary'), blend: 'multiply', opacity: 0.9 }),
          pattern([560, 0, 720, 720], 'halftone', { color: alpha('#111111', 0.35), spacing: 14, size: 5 }),
          rect([0, 0, 560, 720], { fill: ref('bg') }),
          ...paper(W, H),
          ...rules([
            [40, 40, 480, 3],
            [40, 677, 480, 3],
            [520, 40, 3, 640],
          ]),
          micro([40, 52, 400, 26], '{{code}}', { locked: false, id: 'code', name: 'Drop code' }),
          barcode([400, 54, 110, 22], ref('ink'), 5),
          text([36, 100, 480, 360], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 150, lineHeight: 0.95, fill: ref('ink'), transform: 'uppercase', maxLines: 2, valign: 'bottom' }),
          text([40, 470, 470, 90], '{{title2}}', { id: 'title2', name: 'Second line', font: D, size: 70, fill: ref('bg'), transform: 'uppercase', maxLines: 1, valign: 'middle', background: { fill: ref('primary'), paddingX: 0, paddingY: 6 } }),
          micro([40, 600, 470, 60], 'LIMITED STREAM SERIES / 限定配信', { size: 15 }),
          tate([1160, 70, 90, 520], '{{jp}}', { id: 'jp', name: 'Vertical Japanese', fill: ref('bg') }),
          ...stamp([600, 470, 190, 190], '{{stamp}}', { blend: 'normal', opacity: 1 }).map((l, i) => (i === 1 ? { ...l, locked: false, id: 'stamp', name: 'Stamp', fill: ref('bg'), animation: glowPulse({ intensity: 0.2, duration: 3200 }) } : { ...l, fill: ref('bg'), animation: glowPulse({ intensity: 0.2, duration: 3200 }) })),
          plus([1220, 640, 26, 26], ref('bg'), 0.12),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: POSTER */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-jp-poster',
    name: 'Poster',
    kind: 'stream-screen',
    style: 'japanese-streetwear',
    description: 'Six poster-layout screens with headlines in English and Japanese (配信開始, 休憩中, 幕間, 雑談, 配信終了, オフライン), a hanko stamp, a countdown and rotating socials.',
    tags: ['starting soon', 'brb', 'japanese', 'streetwear', 'poster'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Grab a seat. We go live in a moment.', extra: { jp: 'まもなく配信開始', stampText: '開始' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'Short break. Stay close.', extra: { jp: '休憩中', stampText: '休憩' } },
        intermission: { headline: 'INTERMISSION', subline: 'Between acts. Back shortly.', extra: { jp: '幕間', stampText: '幕間' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Talk to me in chat.', extra: { jp: '雑談', stampText: '雑談' } },
        ending: { headline: 'STREAM ENDED', subline: 'Thank you for watching. See you next drop.', extra: { jp: '配信終了', stampText: '終了' } },
        offline: { headline: 'OFFLINE', subline: 'Next drop on the schedule below.', extra: { jp: 'オフライン', stampText: '休み' } },
      }),
      F.text('jp', 'Japanese line', 'まもなく配信開始', { maxLength: 10 }),
      F.text('stampText', 'Stamp kanji', '開始', { maxLength: 3 }),
      F.image('photo', 'Poster image', SAMPLE.lowpoly),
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
          image([1240, 60, 620, 960], ref('photo'), { id: 'photo', name: 'Poster image', filters: { grayscale: 1, contrast: 1.3 }, shadow: softShadow('#1A140788', { blur: 30, x: -8, y: 10 }) }),
          rect([1240, 60, 620, 960], { fill: ref('primary'), blend: 'multiply', opacity: 0.92 }),
          pattern([1240, 60, 620, 960], 'halftone', { color: alpha('#111111', 0.3), spacing: 18, size: 6 }),
          sheen([1240, 60, 620, 960], { color: '#FFFFFF', strength: 0.25, intensity: 0.6, duration: 5200, delay: 200 }),
          tate([1690, 110, 130, 860], '{{jp}}', { id: 'jp', name: 'Japanese line', fill: ref('bg') }),
          ...rules([
            [60, 60, 1140, 4],
            [60, 1016, 1140, 4],
            [60, 180, 1140, 2],
            [60, 860, 1140, 2],
          ]),
          micro([60, 80, 600, 80], '@{{handle}} / LIVE STREAM', { size: 22, locked: false, id: 'topHandle', name: 'Top label' }),
          widget([900, 92, 300, 50], 'clock', { id: 'clock', name: 'Clock', font: MONO, weight: 700, size: 26, fill: ref('ink'), align: 'right', config: { format: '24h' } }),
          text([54, 220, 1160, 420], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 210, lineHeight: 0.95, fill: ref('ink'), transform: 'uppercase', maxLines: 2, valign: 'middle' }),
          text([60, 660, 900, 60], '{{subline}}', { id: 'subline', name: 'Subline', font: SANS, weight: 600, size: 34, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          widget([60, 730, 520, 120], 'countdown', { id: 'countdown', name: 'Countdown', font: JP, size: 110, fill: ref('primary'), align: 'left', config: countdownConfig('LIVE'), visibleWhen: 'showCountdown' }),
          text([60, 736, 1100, 100], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 66, fill: ref('bg'), maxLines: 1, valign: 'middle', transform: 'uppercase', visibleWhen: 'showSchedule', background: { fill: ref('ink'), paddingX: 0, paddingY: 10 } }),
          ...stamp([980, 640, 210, 210], '{{stampText}}').map((l) => ({ ...l, animation: glowPulse({ intensity: 0.55, duration: 2800, delay: 500 }) })),
          micro([60, 876, 160, 40], 'FOLLOW', { fill: ref('primary'), size: 20 }),
          widget([220, 872, 700, 48], 'rotator', { id: 'socials', name: 'Socials', font: SANS, weight: 800, size: 32, fill: ref('ink'), align: 'left', transform: 'uppercase', config: rotatorConfig(4000) }),
          barcode([60, 940, 260, 50], ref('ink'), 13, { animation: anim('glitch', { duration: 2600, loop: true, intensity: 0.35 }) }),
          micro([360, 950, 840, 40], 'NO. 0427 — 東京 / TOKYO — ALL RIGHTS RESERVED', { size: 15, fill: alpha('#111111', 0.6) }),
          plus([1196, 1030, 30, 30], ref('ink'), 0.12),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: STREET */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1336, 60, 520, 292];
  return template({
    id: 'overlay-jp-street',
    name: 'Street',
    kind: 'overlay',
    style: 'japanese-streetwear',
    description: 'Webcam with a hard offset shadow, a vertical 配信中 (live now) tag, a cream handle plate and a follower label in English and Japanese. Transparent background for OBS.',
    tags: ['overlay', 'japanese', 'streetwear', 'webcam'],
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
          // offset shadow block, only the part outside the camera (overlays sit above the camera in OBS)
          poly([cam[0] + 16, cam[1] + 16, cam[2] + 2, cam[3] + 2], [[(cam[2] - 14) / (cam[2] + 2), 0], [1, 0], [1, 1], [0, 1], [0, (cam[3] - 14) / (cam[3] + 2)], [(cam[2] - 14) / (cam[2] + 2), (cam[3] - 14) / (cam[3] + 2)]], { fill: ref('primary'), animation: glowPulse({ intensity: 0.7, duration: 3000, delay: 200 }) }),
          rect([cam[0] - 6, cam[1] - 6, cam[2] + 12, cam[3] + 12], { stroke: { color: ref('ink'), width: 6, position: 'center' }, shadow: softShadow('#1A140766', { blur: 26, y: 10 }) }),
          rect([cam[0] - 100, cam[1] - 6, 84, cam[3] + 12], { fill: ref('ink'), bevel: bevel({ intensity: 0.3, light: '#4A4A4A', shadow: '#000000' }) }),
          tate([cam[0] - 92, cam[1] + 24, 68, 240], '配信中', { fill: ref('bg') }),
          rect([cam[0] - 6, cam[1] + cam[3] + 30, 380, 60], { fill: ref('bg'), stroke: { color: ref('ink'), width: 4, position: 'center' }, innerShadow: innerShadow('#1A140733', { blur: 12, y: 3 }) }),
          sheen([cam[0] - 6, cam[1] + cam[3] + 30, 380, 60], { color: '#FFFFFF', strength: 0.22, intensity: 0.8, duration: 4600, delay: 400 }),
          text([cam[0] + 14, cam[1] + cam[3] + 30, 340, 60], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 32, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          rect([cam[0] + 374, cam[1] + cam[3] + 30, 146, 60], { fill: ref('ink'), bevel: bevel({ intensity: 0.3, light: '#4A4A4A', shadow: '#000000' }) }),
          text([cam[0] + 374, cam[1] + cam[3] + 30, 146, 60], 'LIVE', { font: D, size: 28, fill: ref('primary'), align: 'center', valign: 'middle', locked: true, shadow: glow(ref('primary'), { blur: 14 }), animation: anim('blink', { duration: 1600, loop: true }) }),
          // follower + socials bottom-left
          rect([60, 960, 560, 80], { fill: ref('bg'), stroke: { color: ref('ink'), width: 4, position: 'center' }, innerShadow: innerShadow('#1A140733', { blur: 12, y: 3 }) }),
          sheen([60, 960, 560, 80], { color: '#FFFFFF', strength: 0.2, intensity: 0.75, duration: 5200, delay: 1000 }),
          rect([60, 960, 140, 80], { fill: ref('primary'), bevel: bevel({ intensity: 0.32, light: '#FF8A7E', shadow: '#8A1A12' }) }),
          text([60, 958, 140, 48], '最新', { font: JP, size: 36, fill: ref('bg'), align: 'center', valign: 'middle', locked: true }),
          micro([60, 1000, 140, 30], 'FOLLOWER', { fill: ref('bg'), align: 'center', size: 13 }),
          widget([220, 966, 380, 40], 'label', { id: 'follow', name: 'Latest follower', font: D, size: 28, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestFollow}}' } }),
          widget([220, 1004, 380, 30], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 700, size: 18, fill: alpha('#111111', 0.7), align: 'left', transform: 'uppercase', config: rotatorConfig(5000) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower label', x: 60, y: 960, width: 560, height: 80, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: ARIGATO */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'THANKS FOR WATCHING', { maxLength: 28 }),
    F.text('jp', 'Japanese line', 'ご視聴ありがとうございました', { maxLength: 16 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE', { maxLength: 18 }),
    F.text('ctaJp', 'Japanese call to action', 'チャンネル登録', { maxLength: 10 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...paper(1920, 1080),
      ...rules([
        [60, 60, 1800, 4],
        [60, 1016, 1800, 4],
      ]),
      text([56, 90, 1300, 170], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 120, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle', animation: enter('slide-right', 0) }),
      text([60, 260, 1200, 60], '{{jp}}', { id: 'jp', name: 'Japanese line', font: JP, size: 44, fill: ref('primary'), maxLines: 1, valign: 'middle', animation: enter('fade-in', 1) }),
      rect([96, 380, 800, 450], { fill: ref('ink'), shadow: softShadow('#1A140766', { blur: 28, y: 14 }), animation: enter('fade-in', 2) }),
      rect([960, 380, 800, 450], { fill: ref('ink'), shadow: softShadow('#1A140766', { blur: 28, y: 14 }), animation: enter('fade-in', 3) }),
      micro([96, 846, 400, 40], 'NEXT → 次の動画', { animation: enter('fade-in', 3) }),
      micro([960, 846, 400, 40], 'POPULAR → 人気', { animation: enter('fade-in', 4) }),
      image([1580, 120, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', animation: enter('scale-in', 2) }),
      ...stamp([1440, 220, 150, 150], '登録').map((l) => ({ ...l, animation: enter('scale-in', 5, { easing: 'spring' }) })),
      text([1380, 900, 420, 80], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 56, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, background: { fill: ref('primary'), paddingX: 0, paddingY: 8 }, animation: enter('slide-left', 4) }),
      sheen([1380, 900, 420, 80], { color: '#FFFFFF', strength: 0.25, intensity: 0.5, duration: 5200, delay: 2200 }),
      micro([960, 920, 400, 40], '{{ctaJp}} / @{{handle}}', { animation: enter('fade-in', 5) }),
    ],
    {
      label: CLOSING_SIZES.landscape.label,
      platforms: CLOSING_SIZES.landscape.platforms,
      background: ref('bg'),
      ...DEPTH,
      durationMs: 7000,
      guides: [
        { label: 'End-screen video', x: 96, y: 380, width: 800, height: 450, kind: 'note' },
        { label: 'End-screen video', x: 960, y: 380, width: 800, height: 450, kind: 'note' },
        { label: 'Subscribe element', x: 1580, y: 120, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const top = v ? 260 : 70;
    return artboard(
      id,
      w,
      h,
      [
        ...paper(w, h),
        v ? rect([0, top + 420, w, 560], { fill: ref('primary') }) : null,
        tate([v ? w - 170 : w - 140, top, v ? 120 : 90, v ? 1100 : 900], '{{jp}}', { id: 'jp', name: 'Japanese line', fill: ref('ink'), animation: enter('fade-in', 0) }),
        image([60, top, v ? 340 : 240, v ? 340 : 240], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('ink'), width: 6 }, animation: enter('scale-in', 0) }),
        text([50, top + (v ? 440 : 290), w - (v ? 260 : 220), v ? 520 : 380], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: v ? 150 : 110, lineHeight: 0.95, fill: v ? ref('bg') : ref('ink'), transform: 'uppercase', maxLines: 4, valign: 'middle', animation: enter('slide-up', 1) }),
        text([60, top + (v ? 1020 : 700), 460, 90], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 56, fill: ref('bg'), align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, background: { fill: ref('ink'), paddingX: 0, paddingY: 8 }, animation: enter('scale-in', 2) }),
        micro([60, top + (v ? 1130 : 810), w - 260, 40], '{{ctaJp}} / @{{handle}}', { size: 22, animation: enter('fade-in', 3) }),
        ...stamp([v ? 560 : 560, top + (v ? 980 : 660), 170, 170], '登録').map((l) => ({ ...l, animation: glowPulse({ intensity: 0.5, duration: 2800, delay: 1500 }) })),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-jp-arigato',
    name: 'Arigato',
    kind: 'closing-card',
    style: 'japanese-streetwear',
    description: 'Outro in English and Japanese, “Thanks for watching / ご視聴ありがとうございました”, with a チャンネル登録 (subscribe) stamp, ruled lines and framed end-screen slots.',
    tags: ['end screen', 'outro', 'japanese', 'bilingual'],
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ banner */

function banner() {
  const fields = [
    brandField.name('NIGHT OWL'),
    brandField.tagline('Late-night runs, slow mornings.'),
    F.text('jp', 'Vertical Japanese', '夜更かし', { maxLength: 8, help: 'For example 夜更かし (staying up late).' }),
    brandField.schedule(),
    brandField.handle(),
    F.image('photo', 'Poster image', SAMPLE.lowpoly),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [380, 40, 1080, 420] : [40, 40, 1120, 400];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 400;
    const pw = cw * 0.34;
    return artboard(
      id,
      w,
      h,
      [
        ...paper(w, h),
        image([cx + cw - pw, 0, id === 'youtube' ? w - (cx + cw - pw) : pw, h], ref('photo'), { id: 'photo', name: 'Poster image', filters: { grayscale: 1, contrast: 1.3 } }),
        rect([cx + cw - pw, 0, id === 'youtube' ? w - (cx + cw - pw) : pw, h], { fill: ref('primary'), blend: 'multiply', opacity: 0.92 }),
        sheen([cx + cw - pw, 0, id === 'youtube' ? w - (cx + cw - pw) : pw, h], { color: '#FFFFFF', strength: 0.22, intensity: 0.3, duration: 6400 }),
        tate([cx + cw - 110 * u, cy + 20 * u, 90 * u, ch - 40 * u], '{{jp}}', { id: 'jp', name: 'Vertical Japanese', fill: ref('bg') }),
        rect([cx, cy, cw - pw - 30 * u, 4 * u], { fill: ref('ink') }),
        micro([cx, cy + 14 * u, cw * 0.5, 30 * u], '@{{handle}} / STREAMS', { size: 20 * u }),
        text([cx - 4 * u, cy + 50 * u, cw - pw - 40 * u, 170 * u], '{{name}}', { id: 'name', name: 'Name', font: D, size: 150 * u, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
        text([cx, cy + 230 * u, cw - pw - 260 * u, 46 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: SANS, weight: 600, size: 32 * u, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        text([cx, cy + 300 * u, cw - pw - 260 * u, 64 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 38 * u, fill: ref('bg'), maxLines: 1, valign: 'middle', transform: 'uppercase', background: { fill: ref('ink'), paddingX: 0, paddingY: 8 * u } }),
        ...stamp([cx + cw - pw - 210 * u, cy + 230 * u, 160 * u, 160 * u], '配信'),
        rect([cx, cy + ch - 4 * u, cw - pw - 30 * u, 4 * u], { fill: ref('ink') }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-jp-poster',
    name: 'Poster',
    kind: 'social-banner',
    style: 'japanese-streetwear',
    description: 'Poster-style Twitch, YouTube and X banners with a red duotone image, vertical Japanese type and a 配信 (stream) stamp.',
    tags: ['twitch banner', 'youtube banner', 'japanese', 'streetwear'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels */

function panels() {
  const W = 320;
  const H = 100;
  const jp = { ABOUT: 'プロフィール', SCHEDULE: 'スケジュール', RULES: 'ルール', DONATE: '支援', SETUP: '機材', DISCORD: 'コミュニティ', SPONSORS: 'スポンサー' } as const;
  return template({
    id: 'panels-jp-tags',
    name: 'Tags',
    kind: 'panel',
    style: 'japanese-streetwear',
    description: 'Twitch panels with a heavy English label and a Japanese subtitle: プロフィール, スケジュール, ルール, 支援, 機材, コミュニティ, スポンサー.',
    tags: ['twitch panels', 'japanese', 'bilingual'],
    fields: [
      ...panelFields(undefined, Object.fromEntries(Object.entries(jp).map(([k, v]) => [k, { jpTitle: v }]))),
      F.text('jpTitle', 'Japanese subtitle', jp.ABOUT, { maxLength: 10 }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([0, 0, W, H], { fill: ref('bg') }),
          rect([0, 0, 88, H], { fill: ref('primary'), bevel: bevel({ intensity: 0.3, light: '#FF8A7E', shadow: '#8A1A12' }) }),
          sheen([0, 0, 88, H], { color: '#FFFFFF', strength: 0.18, intensity: 0.2, duration: 6000 }),
          ...panelIcons([24, 30, 40, 40], ref('bg')),
          text([104, 12, 200, 54], '{{title}}', { id: 'title', name: 'Title', font: D, size: 38, fill: ref('ink'), transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([106, 64, 200, 26], '{{jpTitle}}', { id: 'jpTitle', name: 'Japanese subtitle', font: JP, size: 16, fill: ref('primary'), maxLines: 1, valign: 'middle' }),
          rect([0, H - 4, W, 4], { fill: ref('ink') }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: HANKO (name first) */

/**
 * Name-first poster: the display name is the poster, set huge between print rules.
 * Japanese copy used (meaning):
 *   per-screen line: まもなく配信開始 stream starting soon · 休憩中 on break · 幕間 intermission · 雑談 chatting
 *                    配信終了 stream ended · オフライン offline
 *   stamp: 開始 start · 休憩 break · 幕間 intermission · 雑談 chat · 終了 end · 休み day off
 *   fixed: 配信 stream (broadcast) · 東京 Tokyo
 */
function screensHanko() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-jp-hanko',
    name: 'Hanko',
    kind: 'stream-screen',
    style: 'japanese-streetwear',
    description: 'Six poster screens with your name set very large in the centre between print rules, a small English and Japanese line above, a line below, a red hanko stamp, a countdown and rotating socials.',
    tags: ['starting soon', 'gamertag', 'name screen', 'japanese', 'streetwear'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Grab a seat. We go live in a moment.', extra: { jp: 'まもなく配信開始', stampText: '開始' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'Short break. Stay close.', extra: { jp: '休憩中', stampText: '休憩' } },
        intermission: { headline: 'INTERMISSION', subline: 'Between acts. Back shortly.', extra: { jp: '幕間', stampText: '幕間' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'Talk to me in chat.', extra: { jp: '雑談', stampText: '雑談' } },
        ending: { headline: 'STREAM ENDED', subline: 'Thank you for watching. See you next drop.', extra: { jp: '配信終了', stampText: '終了' } },
        offline: { headline: 'OFFLINE', subline: 'Next drop:', extra: { jp: 'オフライン', stampText: '休み' } },
      }),
      F.text('jp', 'Japanese line', 'まもなく配信開始', { maxLength: 10, help: 'Shown next to the top line. For example 休憩中 (on break).' }),
      F.text('stampText', 'Stamp kanji', '開始', { maxLength: 3, help: '1 to 3 characters, for example 開始 (start) or 終了 (end).' }),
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
          ...rules([
            [96, 72, 1728, 5],
            [96, 140, 1728, 2],
            [96, 930, 1728, 2],
            [96, 1004, 1728, 5],
          ]),
          micro([96, 86, 700, 46], 'STREAM / 配信 / VOL. 07', { size: 20 }),
          barcode([1584, 92, 240, 34], ref('ink'), 19),
          ...stamp([1620, 168, 180, 180], '{{stampText}}').map((l, i) => (i === 1 ? { ...l, locked: false, id: 'stampText', name: 'Stamp', animation: glowPulse({ intensity: 0.5, duration: 2800, delay: 500 }) } : { ...l, animation: glowPulse({ intensity: 0.5, duration: 2800, delay: 500 }) })),
          text([200, 262, 740, 52], '{{headline}}', { id: 'headline', name: 'Top line', font: SANS, weight: 800, size: 32, fill: ref('ink'), letterSpacing: 0.22, transform: 'uppercase', align: 'right', maxLines: 1, valign: 'middle' }),
          poly([W / 2 - 12, 268, 24, 40], [[0.5, 0], [1, 0], [0.5, 1], [0, 1]], { fill: ref('primary') }),
          text([980, 262, 740, 52], '{{jp}}', { id: 'jp', name: 'Japanese line', font: JP, size: 34, fill: ref('primary'), align: 'left', maxLines: 1, valign: 'middle' }),
          text([60, 350, 1800, 360], '{{name}}', { id: 'name', name: 'Name', font: D, size: 300, lineHeight: 1, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true, shadow: { color: alpha('#E63B2E', 0.85), blur: 0, x: 10, y: 10 } }),
          rect([W / 2 - 70, 728, 140, 8], { fill: ref('primary') }),
          text([260, 752, 1400, 50], '{{subline}}', { id: 'subline', name: 'Bottom line', font: SANS, weight: 600, size: 32, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle' }),
          widget([710, 818, 500, 96], 'countdown', { id: 'countdown', name: 'Countdown', font: JP, size: 76, fill: ref('primary'), align: 'center', config: countdownConfig('LIVE'), visibleWhen: 'showCountdown' }),
          text([460, 830, 1000, 72], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 44, fill: ref('bg'), align: 'center', maxLines: 1, valign: 'middle', transform: 'uppercase', visibleWhen: 'showSchedule', background: { fill: ref('ink'), paddingX: 24, paddingY: 8 } }),
          micro([96, 946, 140, 44], 'FOLLOW', { fill: ref('primary'), size: 20 }),
          widget([236, 942, 900, 52], 'rotator', { id: 'socials', name: 'Socials', font: SANS, weight: 800, size: 28, fill: ref('ink'), align: 'left', transform: 'uppercase', config: rotatorConfig(4000) }),
          micro([1224, 946, 600, 44], '東京 / TOKYO / NO. 0427', { size: 16, align: 'right', fill: alpha('#111111', 0.6) }),
          plus([1810, 1018, 26, 26], ref('ink'), 0.12),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), banner(), panels(), screensHanko()];
