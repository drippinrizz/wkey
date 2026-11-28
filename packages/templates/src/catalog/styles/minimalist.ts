/**
 * MINIMALIST — one typeface, lots of air, nothing extra.
 * Paper white, ink black, a single acid dot. Space Grotesk only.
 */
import {
  F, GUIDES, CLOSING_SIZES, SAMPLE, anim, artboard, brandField, countdownConfig, enter, grain, image, panelFields, panelIcons,
  rect, ref, rotatorConfig, screenFields, sheen, softShadow, styleFields, template, text, vec, vignette, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';

export const kit: StyleKit = {
  key: 'minimalist',
  palette: { bg: '#F4F3EF', ink: '#111111', primary: '#C6FF3D', accent: '#8C8C86' },
  display: 'Space Grotesk',
  body: 'Space Grotesk',
  bindDisplay: true,
  bindSurface: false,
};

const D = ref('displayFont');
const small = (b: Box, s: string, o: Obj = {}) => text(b, s, { font: D, weight: 500, size: 18, fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true, ...o });
const dot = (x: number, y: number, r: number, o: Obj = {}) => rect([x, y, r * 2, r * 2], { fill: ref('primary'), radius: r, ...o });

/** A whisper of depth for the opaque artboards — grain to kill banding, a faint vignette to centre the eye. */
const GRAIN = grain({ type: 'grain', intensity: 0.15, scale: 1, opacity: 0.3 });
const VIG = vignette({ color: '#111111', intensity: 0.12, size: 0.55 });
const DEPTH = { vignette: VIG, texture: GRAIN };
/** The single soft shadow allowed — for the key (closing) card plate. */
const SOFT = softShadow('#11111118', { blur: 28, y: 10 });

/* ------------------------------------------------------------------ thumbnail: PLAIN */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-minimal-plain',
    name: 'Plain',
    kind: 'thumbnail',
    style: 'minimalist',
    description: 'A single word over a full photo, with a caption, an index number and a small accent dot. For essays, vlogs and setup videos.',
    tags: ['minimal', 'clean', 'essay', 'vlog', 'setup'],
    fields: [
      F.text('title', 'Word', 'Quiet.', { maxLength: 16 }),
      F.text('caption', 'Caption', 'A week without ranked', { maxLength: 40 }),
      F.text('index', 'Number', '01', { maxLength: 4 }),
      F.image('photo', 'Photo', SAMPLE.lowpoly),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([700, 0, 580, 720], ref('photo'), { id: 'photo', name: 'Photo', filters: { saturate: 0.85 } }),
          sheen([700, 0, 580, 720], { color: '#FFFFFF', strength: 0.18, band: 0.1, intensity: 0.35, duration: 6400, delay: 500 }),
          text([56, 48, 200, 40], '{{index}}', { id: 'index', name: 'Index', font: D, weight: 500, size: 28, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          dot(56, 102, 9),
          text([48, 340, 640, 240], '{{title}}', { id: 'title', name: 'Word', font: D, weight: 700, size: 220, letterSpacing: -0.05, fill: ref('ink'), maxLines: 1, valign: 'bottom' }),
          text([60, 600, 600, 44], '{{caption}}', { id: 'caption', name: 'Caption', font: D, weight: 500, size: 30, fill: ref('accent'), maxLines: 1, valign: 'middle' }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: AIR (free) */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-minimal-air',
    name: 'Air',
    kind: 'stream-screen',
    style: 'minimalist',
    description: 'Starting Soon, BRB, Intermission, Just Chatting, Ending and Offline screens set in one typeface, with a countdown, rotating socials and a pulsing dot.',
    tags: ['free starting soon screen', 'brb screen', 'offline screen', 'minimal', 'free'],
    tier: 'free',
    fields: [
      ...screenFields({
        starting: { headline: 'Starting soon', subline: 'Get comfortable.' },
        brb: { headline: 'Be right back', subline: 'Two minutes.' },
        intermission: { headline: 'Intermission', subline: 'Back shortly.' },
        'just-chatting': { headline: 'Just chatting', subline: 'Say hello in chat.' },
        ending: { headline: 'That’s it for today', subline: 'Thank you for watching.' },
        offline: { headline: 'Offline', subline: 'Next stream' },
      }),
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
          small([96, 80, 600, 40], '@{{handle}}', { fill: ref('ink'), size: 24 }),
          widget([1424, 80, 400, 40], 'clock', { id: 'clock', name: 'Clock', font: D, weight: 500, size: 24, fill: ref('ink'), align: 'right', config: { format: '12h' } }),
          dot(96, 440, 12, { animation: anim('pulse', { duration: 2400, loop: true, intensity: 1 }) }),
          text([90, 470, 1500, 170], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 150, letterSpacing: -0.04, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([96, 650, 900, 50], '{{subline}}', { id: 'subline', name: 'Subline', font: D, weight: 500, size: 36, fill: ref('accent'), maxLines: 1, valign: 'middle' }),
          widget([1000, 640, 824, 70], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 500, size: 64, fill: ref('ink'), align: 'right', config: countdownConfig('Live'), visibleWhen: 'showCountdown' }),
          text([1000, 640, 824, 70], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 500, size: 40, fill: ref('ink'), align: 'right', maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          rect([96, 960, 1728, 2], { fill: ref('ink') }),
          widget([96, 978, 900, 40], 'rotator', { id: 'socials', name: 'Socials', font: D, weight: 500, size: 24, fill: ref('ink'), align: 'left', config: rotatorConfig(4000) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: FRAME */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1480, 680, 400, 300];
  return template({
    id: 'overlay-minimal-frame',
    name: 'Frame',
    kind: 'overlay',
    style: 'minimalist',
    description: 'A hairline camera frame, a small handle label with a live dot, a one-line follower note and rotating socials. Transparent background for OBS.',
    tags: ['minimal overlay', 'webcam', 'clean', 'obs'],
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.color('frame', 'Frame color', '#FFFFFF'),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([cam[0] - 6, cam[1] - 6, cam[2] + 12, cam[3] + 12], { stroke: { color: ref('frame'), width: 3, position: 'center' } }),
          sheen([cam[0], cam[1], cam[2], cam[3]], { color: '#FFFFFF', strength: 0.18, band: 0.1, intensity: 0.45, duration: 5400, delay: 300 }),
          rect([cam[0] - 6, cam[1] + cam[3] + 14, cam[2] + 12, 50], { fill: ref('bg') }),
          dot(cam[0] + 10, cam[1] + cam[3] + 32, 7, { animation: anim('pulse', { duration: 2000, loop: true, intensity: 1 }) }),
          text([cam[0] + 34, cam[1] + cam[3] + 14, cam[2] - 40, 50], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 700, size: 22, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          rect([40, 40, 360, 50], { fill: ref('bg') }),
          text([56, 40, 40, 50], '+', { font: D, weight: 700, size: 26, fill: ref('ink'), valign: 'middle', locked: true }),
          widget([86, 42, 300, 46], 'label', { id: 'follow', name: 'Latest follower', font: D, weight: 500, size: 22, fill: ref('ink'), align: 'left', config: { text: '{{latestFollow}}' } }),
          rect([40, 1000, 460, 44], { fill: ref('bg') }),
          widget([56, 1002, 430, 40], 'rotator', { id: 'socials', name: 'Socials', font: D, weight: 500, size: 20, fill: ref('ink'), align: 'left', config: rotatorConfig(5000) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [{ label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: QUIET (transparent) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'Thanks for watching.', { maxLength: 32 }),
    F.text('cta', 'Call to action', 'Subscribe →', { maxLength: 20 }),
    brandField.handle(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const block = (x: number, y: number, w: number, s: number): Obj[] => [
    rect([x, y, w, 230 * s], { fill: ref('bg'), shadow: SOFT, animation: enter('fade-in', 0, { duration: 900 }) }),
    dot(x + 40 * s, y + 44 * s, 9 * s, { animation: enter('scale-in', 1, { easing: 'spring' }) }),
    text([x + 36 * s, y + 70 * s, w - 72 * s, 80 * s], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 700, size: 60 * s, letterSpacing: -0.03, fill: ref('ink'), maxLines: 1, valign: 'middle', animation: enter('slide-up', 1, { intensity: 0.1 }) }),
    text([x + 40 * s, y + 156 * s, (w - 80 * s) / 2, 44 * s], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 500, size: 28 * s, fill: ref('accent'), maxLines: 1, valign: 'middle', animation: enter('fade-in', 2) }),
    text([x + w / 2, y + 156 * s, w / 2 - 40 * s, 44 * s], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, weight: 700, size: 28 * s, fill: ref('ink'), align: 'right', maxLines: 1, valign: 'middle', animation: enter('fade-in', 3) }),
  ];
  return template({
    id: 'closing-minimal-quiet',
    name: 'Quiet',
    kind: 'closing-card',
    style: 'minimalist',
    description: 'Transparent end card with your sign-off and handle on a single plate with a dot. It fades in over your final shot.',
    tags: ['end screen', 'outro', 'transparent', 'minimal'],
    fields,
    artboards: [
      artboard('landscape', 1920, 1080, block(96, 760, 900, 1), {
        label: CLOSING_SIZES.landscape.label,
        platforms: CLOSING_SIZES.landscape.platforms,
        transparent: true,
        durationMs: 5000,
        guides: [
          { label: 'End-screen video', x: 1060, y: 96, width: 760, height: 428, kind: 'note' },
          { label: 'End-screen video', x: 1060, y: 556, width: 760, height: 428, kind: 'note' },
        ],
      }),
      artboard('vertical', 1080, 1920, block(80, 1180, 920, 1), { label: CLOSING_SIZES.vertical.label, platforms: CLOSING_SIZES.vertical.platforms, transparent: true, durationMs: 5000, guides: GUIDES.verticalUi() }),
      artboard('square', 1080, 1080, block(80, 770, 920, 1), { label: CLOSING_SIZES.square.label, platforms: CLOSING_SIZES.square.platforms, transparent: true, durationMs: 5000 }),
    ],
  });
}

/* ------------------------------------------------------------------ panels: LINE (free) */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-minimal-line',
    name: 'Line',
    kind: 'panel',
    style: 'minimalist',
    description: 'Twitch panels with a hairline box, a small icon, a title and an arrow. All seven labels included.',
    tags: ['free twitch panels', 'minimal', 'clean', 'free'],
    tier: 'free',
    fields: [...panelFields({ ABOUT: 'About', SCHEDULE: 'Schedule', RULES: 'Rules', DONATE: 'Support', SETUP: 'Setup', DISCORD: 'Community', SPONSORS: 'Partners' }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([0, 0, W, H], { fill: ref('bg') }),
          rect([1, 1, W - 2, H - 2], { stroke: { color: ref('ink'), width: 2, position: 'center' } }),
          ...panelIcons([24, 36, 28, 28], ref('ink')),
          text([70, 10, 190, H - 20], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 700, size: 34, letterSpacing: -0.02, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          vec([W - 52, 38, 24, 24], 'M4 11h12.2l-4.6-4.6L13 5l7 7l-7 7l-1.4-1.4l4.6-4.6H4Z', [0, 0, 24, 24], { fill: ref('ink') }),
          dot(W - 22, 12, 5),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: NAMEPLATE (name first) */

function screensNameplate() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-minimal-nameplate',
    name: 'Nameplate',
    kind: 'stream-screen',
    style: 'minimalist',
    description: 'Six screens built around your display name set very large in the centre, with a small line above and below, a countdown and rotating socials.',
    tags: ['starting soon', 'brb', 'name screen', 'gamertag', 'minimal'],
    fields: [
      ...screenFields({
        starting: { headline: 'starting soon', subline: 'get comfortable' },
        brb: { headline: 'we’ll be back', subline: 'stream resumes shortly' },
        intermission: { headline: 'intermission', subline: 'back in a few' },
        'just-chatting': { headline: 'just chatting', subline: 'come say hello' },
        ending: { headline: 'that’s all for today', subline: 'thank you for watching' },
        offline: { headline: 'offline', subline: 'next stream' },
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
          dot(W / 2 - 8, 234, 8, { animation: anim('pulse', { duration: 2400, loop: true, intensity: 1 }) }),
          text([260, 282, 1400, 48], '{{headline}}', { id: 'headline', name: 'Top line', font: D, weight: 500, size: 34, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle' }),
          text([60, 380, 1800, 330], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 700, size: 300, letterSpacing: -0.05, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true }),
          text([260, 740, 1400, 46], '{{subline}}', { id: 'subline', name: 'Bottom line', font: D, weight: 500, size: 30, fill: ref('accent'), align: 'center', maxLines: 1, valign: 'middle' }),
          widget([760, 822, 400, 70], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 500, size: 56, fill: ref('ink'), align: 'center', config: countdownConfig('live'), visibleWhen: 'showCountdown' }),
          text([460, 826, 1000, 62], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 500, size: 38, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          rect([W / 2 - 100, 952, 200, 2], { fill: ref('ink') }),
          widget([560, 972, 800, 40], 'rotator', { id: 'socials', name: 'Socials', font: D, weight: 500, size: 22, fill: ref('ink'), align: 'center', config: rotatorConfig(4200) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), panels(), screensNameplate()];
void ICONS;
