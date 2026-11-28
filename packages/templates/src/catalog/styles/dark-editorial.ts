/**
 * DARK EDITORIAL — magazine serif, huge numerals, hairlines, quiet luxury.
 * Ink-black page, bone type, acid primary used sparingly, champagne accent. Fraunces + DM Serif Display, Inter Tight, JetBrains Mono folios.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, driftAnim, enter, grain as grainTex, image, innerShadow, linear,
  pattern, rect, ref, rotatorConfig, screenFields, sheen, softShadow, styleFields, template, text, vignette, widget, type Box, type Obj, type StyleKit,
} from '../kit';

export const kit: StyleKit = {
  key: 'dark-editorial',
  palette: { bg: '#0B0B0C', ink: '#EDE7DA', primary: '#C6FF3D', accent: '#D9C9A3' },
  display: 'Fraunces',
  body: 'Inter Tight',
  bindDisplay: false,
  bindSurface: true,
};

const D = ref('displayFont');
const NUM = 'DM Serif Display';
const BODY = 'Inter Tight';
const MONO = 'JetBrains Mono';
const DIM = '#EDE7DA8C';
const HAIR = '#EDE7DA40';

const hair = (b: Box, o: Obj = {}) => rect(b, { fill: HAIR, ...o });
const folio = (b: Box, s: string, o: Obj = {}) => text(b, s, { font: MONO, weight: 400, size: 16, fill: DIM, letterSpacing: 0.14, transform: 'uppercase', maxLines: 1, valign: 'middle', locked: true, ...o });
const grain = (w: number, h: number) => pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 23, opacity: 0.05 });

/** Shared filmic depth for the opaque artboards: a deep, elegant vignette + fine neutral film grain. */
const VIG = vignette({ color: '#050506', intensity: 0.42, size: 0.42 });
const GRAIN = grainTex({ type: 'grain', intensity: 0.26, scale: 1, opacity: 0.4 });
const DEPTH = { vignette: VIG, texture: GRAIN };

/* ------------------------------------------------------------------ thumbnail: COVER */

function thumbCover() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-editorial-cover',
    name: 'Cover',
    kind: 'thumbnail',
    style: 'dark-editorial',
    description: 'Laid out like a magazine cover: a large serif masthead, an issue number and short cover lines over a black-and-white scene. Add a cutout photo if you want one. For video essays, retrospectives and deep dives.',
    tags: ['video essay', 'retrospective', 'documentary', 'editorial', 'review'],
    fields: [
      F.text('masthead', 'Masthead', 'THE LONG GAME', { maxLength: 20 }),
      F.text('title', 'Cover line', 'Why we never stopped playing', { maxLength: 48 }),
      F.text('issue', 'Issue number', '07', { maxLength: 3 }),
      F.text('kicker', 'Top line', 'A video essay', { maxLength: 28 }),
      F.toggle('showPhoto', 'Add a cutout photo', false, { help: 'Off by default: the cover reads as a type-led masthead on its own. Turn it on to drop a transparent PNG of you into the cover frame.' }),
      F.image('photo', 'Photo', '', { help: 'A transparent PNG of you works best.' }),
      F.image('scene', 'Background image', SAMPLE.lowpoly),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([0, 0, W, H], ref('scene'), { id: 'scene', name: 'Background image', filters: { grayscale: 1, contrast: 1.2, brightness: 0.45 } }),
          rect([544, 96, 672, 600], { stroke: { color: HAIR, width: 1, position: 'center' } }),
          text([560, 150, 640, 500], '{{issue}}', { font: NUM, size: 440, lineHeight: 0.9, fill: '#EDE7DA14', align: 'center', valign: 'middle', maxLines: 1, locked: true, name: 'Cover numeral' }),
          image([560, 110, 640, 610], ref('photo'), { id: 'photo', name: 'Photo', fit: 'contain', focusY: 1, visibleWhen: 'showPhoto', shadow: softShadow('#000000B3', { blur: 44, y: 22 }), filters: { grayscale: 1, contrast: 1.1 } }),
          rect([0, 0, W, H], { fill: linear(90, [0.45, '#00000000'], [1, '#000000D9']) }),
          text([30, 0, 1220, 220], '{{masthead}}', { id: 'masthead', name: 'Masthead', font: D, weight: 900, size: 210, letterSpacing: -0.04, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', shadow: softShadow('#00000099', { blur: 24, y: 8 }) }),
          sheen([30, 0, 1220, 220], { color: '#FFFFFF', strength: 0.14, band: 0.1, intensity: 0.35, duration: 6500, delay: 600 }),
          hair([48, 220, 1184, 1]),
          folio([48, 228, 500, 30], 'No. {{issue}} — Winter Issue', { locked: false, id: 'folio', name: 'Folio' }),
          folio([732, 228, 500, 30], '@{{handle}}', { align: 'right' }),
          text([40, 360, 300, 330], '{{issue}}', { id: 'issue', name: 'Issue number', font: NUM, size: 320, lineHeight: 0.9, fill: ref('primary'), maxLines: 1, valign: 'bottom' }),
          text([60, 300, 560, 40], '{{kicker}}', { id: 'kicker', name: 'Kicker', font: D, weight: 400, italic: true, size: 32, fill: ref('accent'), maxLines: 1, valign: 'middle' }),
          text([360, 470, 520, 200], '{{title}}', { id: 'title', name: 'Cover line', font: D, weight: 700, size: 58, lineHeight: 1.02, fill: ref('ink'), maxLines: 3, valign: 'bottom' }),
          grain(W, H),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ thumbnail: FEATURE */

function thumbFeature() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-editorial-feature',
    name: 'Feature',
    kind: 'thumbnail',
    style: 'dark-editorial',
    description: 'A large serif numeral beside an italic headline, with a framed black-and-white photo and a caption. For rankings, top 10s and countdown videos.',
    tags: ['ranking', 'top 10', 'tier list', 'editorial'],
    fields: [
      F.text('number', 'Numeral', '#1', { maxLength: 3 }),
      F.text('title', 'Headline', 'The best level ever designed', { maxLength: 44 }),
      F.text('caption', 'Caption', 'Fig. 1 — the final ascent', { maxLength: 40 }),
      F.image('photo', 'Photo', SAMPLE.lowpoly),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          hair([48, 48, 1184, 1]),
          hair([48, 671, 1184, 1]),
          hair([640, 48, 1, 624]),
          folio([48, 54, 400, 30], 'Ranked — Vol. III'),
          text([30, 80, 600, 400], '{{number}}', { id: 'number', name: 'Numeral', font: NUM, size: 400, lineHeight: 0.9, fill: ref('ink'), maxLines: 1, valign: 'middle', letterSpacing: -0.04 }),
          text([56, 460, 560, 200], '{{title}}', { id: 'title', name: 'Headline', font: D, weight: 400, italic: true, size: 62, lineHeight: 1.0, fill: ref('ink'), maxLines: 3, valign: 'bottom' }),
          rect([680, 96, 520, 480], { stroke: { color: HAIR, width: 1, position: 'center' }, shadow: softShadow('#000000A6', { blur: 40, y: 20 }) }),
          image([696, 112, 488, 448], ref('photo'), { id: 'photo', name: 'Photo', innerShadow: innerShadow('#000000B3', { blur: 16, y: 4 }), filters: { grayscale: 1, contrast: 1.25 } }),
          sheen([680, 96, 520, 480], { color: '#FFFFFF', strength: 0.16, band: 0.1, intensity: 0.35, duration: 6200, delay: 500 }),
          rect([696, 112, 10, 448], { fill: ref('primary'), bevel: bevel({ intensity: 0.25 }) }),
          text([680, 590, 520, 36], '{{caption}}', { id: 'caption', name: 'Caption', font: D, weight: 400, italic: true, size: 24, fill: DIM, maxLines: 1, valign: 'middle' }),
          grain(W, H),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: ISSUE */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-editorial-issue',
    name: 'Issue',
    kind: 'stream-screen',
    style: 'dark-editorial',
    description: 'Six screens laid out like a magazine spread: italic serif headline, a countdown in large numerals, page-header lines, a hairline grid and your socials rotating on one line.',
    tags: ['starting soon', 'brb', 'editorial', 'minimal', 'serif'],
    fields: [
      ...screenFields({
        starting: { headline: 'Starting soon', subline: 'Tonight’s issue goes to print in a few minutes.', extra: { section: 'Prologue' } },
        brb: { headline: 'Be right back', subline: 'A short pause between chapters.', extra: { section: 'Interlude' } },
        intermission: { headline: 'Intermission', subline: 'Stretch your legs. The second act follows.', extra: { section: 'Entr’acte' } },
        'just-chatting': { headline: 'In conversation', subline: 'Letters to the editor are open. Ask anything.', extra: { section: 'Correspondence' } },
        ending: { headline: 'Fin.', subline: 'Thank you for reading along tonight.', extra: { section: 'Epilogue' } },
        offline: { headline: 'Off the press', subline: 'The next issue arrives:', extra: { section: 'Next issue' } },
      }),
      F.text('section', 'Section label', 'Prologue', { maxLength: 24 }),
      F.text('issue', 'Issue number', '27', { maxLength: 4 }),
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
          rect([0, 0, W, H], { fill: { type: 'radial', cx: 0.3, cy: 0.4, r: 0.9, stops: [{ offset: 0, color: '#1A1A1C' }, { offset: 1, color: '#0B0B0C00' }] } }),
          hair([80, 80, 1760, 1]),
          hair([80, 1000, 1760, 1]),
          hair([1240, 80, 1, 920]),
          folio([80, 90, 600, 40], '@{{handle}} — Issue No. {{issue}}'),
          widget([1260, 92, 580, 36], 'clock', { id: 'clock', name: 'Clock', font: MONO, weight: 400, size: 18, fill: DIM, align: 'right', letterSpacing: 0.14, config: { format: '12h' } }),
          text([84, 300, 1100, 46], '{{section}}', { id: 'section', name: 'Section label', font: D, weight: 400, italic: true, size: 40, fill: ref('accent'), maxLines: 1, valign: 'middle' }),
          text([76, 350, 1140, 340], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 900, size: 190, lineHeight: 0.92, letterSpacing: -0.03, fill: ref('ink'), maxLines: 2, valign: 'top' }),
          sheen([76, 320, 1140, 420], { color: '#FFFFFF', strength: 0.12, band: 0.1, intensity: 0.45, duration: 6500, delay: 500 }),
          rect([84, 730, 80, 4], { fill: ref('primary'), shadow: softShadow('#000000A6', { blur: 10, y: 3 }), animation: driftAnim({ intensity: 0.12, duration: 12000 }) }),
          text([84, 760, 1060, 100], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 400, size: 34, lineHeight: 1.35, fill: DIM, maxLines: 2, valign: 'top' }),
          // right column
          folio([1280, 300, 520, 30], 'Begins in', { visibleWhen: 'showCountdown' }),
          widget([1270, 330, 580, 300], 'countdown', { id: 'countdown', name: 'Countdown', font: NUM, size: 230, fill: ref('ink'), align: 'left', letterSpacing: -0.02, config: countdownConfig('Now'), visibleWhen: 'showCountdown' }),
          folio([1280, 300, 520, 30], 'Next issue', { visibleWhen: 'showSchedule' }),
          text([1280, 340, 520, 300], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 700, size: 76, lineHeight: 1.0, fill: ref('ink'), maxLines: 3, valign: 'top', visibleWhen: 'showSchedule' }),
          text([1270, 300, 560, 380], '{{issue}}', { font: NUM, size: 360, fill: '#EDE7DA14', maxLines: 1, valign: 'middle', locked: true, name: 'Ghost numeral', visibleWhen: 'showCountdown=false' }),
          folio([1280, 900, 200, 30], 'Follow'),
          widget([1280, 930, 560, 50], 'rotator', { id: 'socials', name: 'Socials', font: D, weight: 400, size: 32, fill: ref('ink'), align: 'left', config: rotatorConfig(4500) }),
          folio([80, 1010, 900, 40], 'Printed live — all rights reserved'),
          folio([1260, 1010, 580, 40], 'p. {{issue}}', { align: 'right' }),
          grain(W, H),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: BYLINE */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1400, 640, 480, 320];
  return template({
    id: 'overlay-editorial-byline',
    name: 'Byline',
    kind: 'overlay',
    style: 'dark-editorial',
    description: 'A 3:2 camera in a hairline frame with a “Fig. 1” caption, an italic serif byline, a one-line follower note and rotating socials. Transparent background for OBS.',
    tags: ['overlay', 'editorial', 'minimal', 'webcam', 'podcast'],
    fields: [
      brandField.name(),
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('caption', 'Caption', 'live from the studio', { maxLength: 32 }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([cam[0] - 12, cam[1] - 12, cam[2] + 24, cam[3] + 24], { stroke: { color: ref('ink'), width: 1.5, position: 'center' }, shadow: softShadow('#000000A6', { blur: 36, y: 16 }) }),
          sheen([cam[0], cam[1], cam[2], cam[3]], { color: '#FFFFFF', strength: 0.18, band: 0.1, intensity: 0.5, duration: 5200, delay: 300 }),
          rect([cam[0] - 12, cam[1] - 12, 6, 70], { fill: ref('primary'), bevel: bevel({ intensity: 0.3 }), animation: driftAnim({ intensity: 0.14, duration: 10000 }) }),
          rect([cam[0] - 12, cam[1] + cam[3] + 12, cam[2] + 24, 84], { fill: alpha('#0B0B0C', 0.9), shadow: softShadow('#000000A6', { blur: 24, y: 10 }) }),
          text([cam[0] + 8, cam[1] + cam[3] + 20, cam[2] - 16, 44], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 34, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([cam[0] + 8, cam[1] + cam[3] + 62, cam[2] - 16, 28], 'Fig. 1 — {{caption}}', { id: 'caption', name: 'Caption', font: D, weight: 400, italic: true, size: 20, fill: DIM, maxLines: 1, valign: 'middle' }),
          // follower note top-left
          rect([40, 40, 420, 90], { fill: alpha('#0B0B0C', 0.88), innerShadow: innerShadow('#000000A6', { blur: 16, y: 5 }) }),
          rect([40, 40, 420, 1], { fill: HAIR }),
          rect([40, 129, 420, 1], { fill: HAIR }),
          folio([56, 50, 380, 26], 'With thanks to'),
          widget([56, 78, 380, 44], 'label', { id: 'follow', name: 'Latest follower', font: D, weight: 400, size: 32, fill: ref('ink'), align: 'left', config: { text: '{{latestFollow}}' } }),
          // socials bottom-left
          rect([40, 1000, 560, 48], { fill: alpha('#0B0B0C', 0.88), innerShadow: innerShadow('#000000A6', { blur: 14, y: 4 }) }),
          rect([40, 1000, 4, 48], { fill: ref('primary') }),
          widget([60, 1002, 520, 44], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 400, size: 18, fill: ref('ink'), align: 'left', letterSpacing: 0.1, transform: 'uppercase', config: rotatorConfig(5000) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam (3:2)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower note', x: 40, y: 40, width: 420, height: 90, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: COLOPHON */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'Thank you for watching.', { maxLength: 32 }),
    F.text('cta', 'Call to action', 'Subscribe', { maxLength: 16 }),
    F.text('cta2', 'Small line', 'New essays on the first Sunday of every month', { maxLength: 60 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      hair([96, 80, 1728, 1], { animation: enter('fade-in', 0) }),
      folio([96, 90, 800, 36], '@{{handle}} — Colophon', { animation: enter('fade-in', 0) }),
      text([90, 130, 1300, 190], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 400, italic: true, size: 128, letterSpacing: -0.02, fill: ref('ink'), maxLines: 1, valign: 'middle', animation: enter('slide-up', 1) }),
      rect([96, 380, 800, 450], { stroke: { color: HAIR, width: 1.5, position: 'center' }, shadow: softShadow('#000000A6', { blur: 40, y: 20 }), animation: enter('fade-in', 2) }),
      folio([96, 846, 600, 30], 'I. Next', { animation: enter('fade-in', 3) }),
      rect([960, 380, 800, 450], { stroke: { color: HAIR, width: 1.5, position: 'center' }, shadow: softShadow('#000000A6', { blur: 40, y: 20 }), animation: enter('fade-in', 3) }),
      folio([960, 846, 600, 30], 'II. From the archive', { animation: enter('fade-in', 4) }),
      image([1580, 100, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', shadow: softShadow('#000000B3', { blur: 30, y: 14 }), filters: { grayscale: 1 }, animation: enter('fade-in', 2) }),
      text([1360, 120, 200, 60], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, weight: 700, size: 40, fill: ref('primary'), align: 'right', maxLines: 1, valign: 'middle', animation: enter('fade-in', 4) }),
      rect([1480, 190, 80, 3], { fill: ref('primary'), animation: enter('slide-left', 4) }),
      hair([96, 940, 1728, 1]),
      text([96, 952, 1300, 50], '{{cta2}}', { id: 'cta2', name: 'Small line', font: D, weight: 400, italic: true, size: 30, fill: DIM, maxLines: 1, valign: 'middle', animation: enter('fade-in', 5) }),
      sheen([90, 130, 1300, 700], { color: '#FFFFFF', strength: 0.1, band: 0.1, intensity: 0.3, duration: 6500, delay: 1800 }),
      grain(1920, 1080),
    ],
    {
      label: CLOSING_SIZES.landscape.label,
      platforms: CLOSING_SIZES.landscape.platforms,
      background: ref('bg'),
      ...DEPTH,
      durationMs: 8000,
      guides: [
        { label: 'End-screen video', x: 96, y: 380, width: 800, height: 450, kind: 'note' },
        { label: 'End-screen video', x: 960, y: 380, width: 800, height: 450, kind: 'note' },
        { label: 'Subscribe element', x: 1580, y: 100, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const top = v ? 260 : 80;
    return artboard(
      id,
      w,
      h,
      [
        hair([60, top, w - 120, 1]),
        folio([60, top + 10, w - 120, 30], '@{{handle}}'),
        text([40, top + (v ? 80 : 60), w - 80, v ? 560 : 340], 'Fin.', { font: NUM, size: v ? 520 : 340, fill: '#EDE7DA12', maxLines: 1, valign: 'middle', locked: true, name: 'Ghost word' }),
        text([60, top + (v ? 260 : 140), w - 120, v ? 340 : 260], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 400, italic: true, size: v ? 130 : 110, lineHeight: 1.0, fill: ref('ink'), maxLines: 3, valign: 'middle', animation: enter('slide-up', 0) }),
        image([60, top + (v ? 680 : 450), 150, 150], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', shadow: softShadow('#000000B3', { blur: 26, y: 12 }), filters: { grayscale: 1 }, animation: enter('fade-in', 1) }),
        text([240, top + (v ? 690 : 460), 600, 70], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, weight: 700, size: 60, fill: ref('primary'), maxLines: 1, valign: 'middle', animation: enter('fade-in', 2) }),
        text([240, top + (v ? 760 : 530), w - 300, 60], '{{cta2}}', { id: 'cta2', name: 'Small line', font: D, weight: 400, italic: true, size: 28, lineHeight: 1.1, fill: DIM, maxLines: 2, valign: 'top', animation: enter('fade-in', 3) }),
        hair([60, top + (v ? 880 : 650), w - 120, 1]),
        sheen([60, top, w - 120, v ? 900 : 700], { color: '#FFFFFF', strength: 0.1, band: 0.1, intensity: 0.3, duration: 6500, delay: 1800 }),
        grain(w, h),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-editorial-colophon',
    name: 'Colophon',
    kind: 'closing-card',
    style: 'dark-editorial',
    description: 'Outro with an italic serif sign-off, hairline end-screen frames, a grayscale avatar and one call to action in acid green. In 16:9, 9:16 and 1:1.',
    tags: ['free end screen', 'outro', 'editorial', 'minimal', 'free'],
    tier: 'free',
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ banner: MASTHEAD */

function banner() {
  const fields = [brandField.name(), brandField.tagline('Essays, retrospectives and long conversations about games.'), brandField.schedule(), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [360, 50, 1100, 400] : [60, 50, 1080, 380];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 400;
    return artboard(
      id,
      w,
      h,
      [
        hair([cx, cy + 10 * u, cw, Math.max(1, u)]),
        folio([cx, cy + 18 * u, cw * 0.6, 30 * u], 'Est. 2026 — @{{handle}}', { size: 16 * u }),
        folio([cx + cw * 0.4, cy + 18 * u, cw * 0.6, 30 * u], '{{schedule}}', { size: 16 * u, align: 'right', locked: false, id: 'schedule', name: 'Schedule', fill: ref('primary') }),
        text([cx - 6 * u, cy + 60 * u, cw, 210 * u], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 900, size: 220 * u, letterSpacing: -0.04, fill: ref('ink'), maxLines: 1, valign: 'middle', shadow: softShadow('#00000099', { blur: 22, y: 7 }) }),
        sheen([cx, cy + 60 * u, cw, 210 * u], { color: '#FFFFFF', strength: 0.1, band: 0.12, intensity: 0.25, duration: 6800, delay: 600 }),
        hair([cx, cy + 290 * u, cw, Math.max(1, u)]),
        text([cx, cy + 306 * u, cw * 0.8, 50 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: D, weight: 400, italic: true, size: 34 * u, fill: DIM, maxLines: 1, valign: 'middle' }),
        grain(w, h),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-editorial-masthead',
    name: 'Masthead',
    kind: 'social-banner',
    style: 'dark-editorial',
    description: 'Twitch, YouTube and X banners that set your name large in Fraunces between hairlines, like a magazine masthead, with an italic tagline and your schedule.',
    tags: ['twitch banner', 'youtube banner', 'editorial', 'minimal'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ stream screens: FRONT PAGE (name first) */

function screensFrontPage() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-editorial-frontpage',
    name: 'Front Page',
    kind: 'stream-screen',
    style: 'dark-editorial',
    description: 'Six screens that set your name like a serif masthead between hairlines, with a small line above and below, a countdown and rotating socials in small caps.',
    tags: ['starting soon', 'brb', 'name screen', 'masthead', 'editorial'],
    fields: [
      ...screenFields({
        starting: { headline: 'This evening’s programme', subline: 'begins shortly' },
        brb: { headline: 'A brief interlude', subline: 'the broadcast resumes in a moment' },
        intermission: { headline: 'Intermission', subline: 'refreshments recommended' },
        'just-chatting': { headline: 'In conversation', subline: 'questions welcome' },
        ending: { headline: 'Tonight’s final page', subline: 'thank you for reading along' },
        offline: { headline: 'Between issues', subline: 'the next edition airs soon:' },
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
          hair([96, 150, 1728, 2]),
          hair([96, 164, 1728, 1]),
          folio([96, 190, 800, 30], 'LIVE BROADCAST'),
          folio([1024, 190, 800, 30], 'NIGHTLY EDITION', { align: 'right' }),
          text([260, 300, 1400, 46], '{{headline}}', { id: 'headline', name: 'Top line', font: BODY, weight: 500, size: 30, fill: DIM, align: 'center', maxLines: 1, valign: 'middle' }),
          text([60, 380, 1800, 340], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 900, size: 300, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true }),
          rect([W / 2 - 25, 742, 50, 4], { fill: ref('primary') }),
          text([260, 772, 1400, 42], '{{subline}}', { id: 'subline', name: 'Bottom line', font: D, weight: 400, italic: true, size: 30, fill: DIM, align: 'center', maxLines: 1, valign: 'middle' }),
          widget([760, 838, 400, 62], 'countdown', { id: 'countdown', name: 'Countdown', font: NUM, size: 52, fill: ref('ink'), align: 'center', config: countdownConfig('ON AIR'), visibleWhen: 'showCountdown' }),
          text([460, 842, 1000, 56], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: NUM, size: 38, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          hair([96, 946, 1728, 1]),
          widget([510, 968, 900, 36], 'rotator', { id: 'socials', name: 'Socials', font: MONO, weight: 400, size: 18, fill: DIM, align: 'center', config: rotatorConfig(4600) }),
          grain(W, H),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumbCover(), thumbFeature(), screens(), overlay(), closing(), banner(), screensFrontPage()];
void anim;
