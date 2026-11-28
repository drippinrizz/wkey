/**
 * COMPETITIVE FPS — slanted type, kill-feed red, tournament ready.
 * Gunmetal field, white type, red primary, amber accent. Russo One display (slanted) + Chakra Petch.
 */
import {
  F, GUIDES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glow, glowPulse, grain, image, innerShadow, linear, panelFields, panelIcons,
  pattern, poly, radial, rect, ref, rotatorConfig, scanlineAnim, screenFields, sheen, softShadow, spotlight, styleFields, template, text, vec, vignette, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';
import { chamferPts, slantPts, chevrons, frame, segments, ticks } from '../deco';

export const kit: StyleKit = {
  key: 'competitive-fps',
  palette: { bg: '#0D0F12', ink: '#F2F2EE', primary: '#FF3B3B', accent: '#FFB020' },
  display: 'Russo One',
  body: 'Chakra Petch',
  bindDisplay: true,
  bindSurface: true,
};

const BODY = 'Chakra Petch';
const D = ref('displayFont');
const DIM = '#F2F2EE99';
const SKEW = 10;

/** Shared filmic depth for opaque (non-OBS) FPS artboards: strong vignette + a slightly harsher grain. */
const VIG = vignette({ color: '#06070A', intensity: 0.55, size: 0.4 });
const GRAIN = grain({ type: 'grain', intensity: 0.34, scale: 1, opacity: 0.45 });
const DEPTH = { vignette: VIG, texture: GRAIN };

function field(w: number, h: number): Obj[] {
  return [
    rect([0, 0, w, h], { fill: radial(0.7, 0.2, 1, [0, '#FF3B3B1A'], [0.6, '#00000000']) }),
    pattern([0, 0, w, h], 'diagonal', { color: '#FFFFFF08', spacing: 14, size: 1 }),
    pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 9, opacity: 0.05 }),
    // directional wash behind the headline so the flat field reads lit, not a flat ramp
    spotlight([0, 0, w, h], '#F2F2EE', { strength: 0.1, cx: 0.32, cy: 0.22, r: 0.8 }),
  ];
}

/** slanted plate */
const plate = (b: Box, fill: unknown, o: Obj = {}) => poly(b, slantPts(b[2], b[3] * 0.3), { fill, ...o });

/** small caps label */
function tag(b: Box, s: string, o: Obj = {}): Obj {
  return text(b, s, { font: BODY, weight: 700, size: 18, fill: DIM, letterSpacing: 0.2, transform: 'uppercase', locked: true, maxLines: 1, valign: 'middle', ...o });
}

/** kill-feed row: [killer] ⌖ [victim] on a dark slanted plate. */
function feedRow(x: number, y: number, w: number, killer: string, victim: string, o: Obj = {}): Obj[] {
  const h = 44;
  return [
    poly([x, y, w, h], slantPts(w, 10), { fill: alpha('#0D0F12', 0.85), ...o }),
    rect([x + w - 6, y, 6, h], { fill: ref('primary'), ...o }),
    text([x + 22, y, 150, h], killer, { font: BODY, weight: 700, size: 22, fill: ref('primary'), valign: 'middle', maxLines: 1, transform: 'uppercase', locked: true, ...o }),
    vec([x + 180, y + 10, 24, 24], ICONS.star, [0, 0, 24, 24], { fill: ref('ink'), ...o }),
    text([x + 216, y, w - 240, h], victim, { font: BODY, weight: 700, size: 22, fill: ref('ink'), valign: 'middle', maxLines: 1, transform: 'uppercase', locked: true, ...o }),
  ];
}

/** Original rank emblem: shield with n chevrons (viewBox 100×120). */
function emblemPath(n: number): string {
  let d = 'M50 0L100 18V62C100 92 78 110 50 120C22 110 0 92 0 62V18Z M50 10L10 25V62C10 86 28 101 50 109C72 101 90 86 90 62V25Z';
  for (let i = 0; i < n; i++) {
    const y = 34 + i * 20;
    d += `M22 ${y + 10}L50 ${y}L78 ${y + 10}V${y + 20}L50 ${y + 10}L22 ${y + 20}Z`;
  }
  return d;
}

/* ------------------------------------------------------------------ thumbnail: CLUTCH */

function thumbClutch() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-fps-clutch',
    name: 'Clutch',
    kind: 'thumbnail',
    style: 'competitive-fps',
    description: 'Slanted headline on a red plate, two kill-feed style lines and a rank emblem. Add a cutout photo if you want one. For clutch rounds, aces and highlight videos.',
    tags: ['fps', 'clutch', 'ace', 'highlights', 'valorant-style', 'cs-style'],
    fields: [
      F.text('title', 'Headline', '1V5', { maxLength: 12 }),
      F.text('title2', 'Second line', 'CLUTCH', { maxLength: 16 }),
      F.text('feed1', 'Feed line 1', 'HEADSHOT', { maxLength: 14 }),
      F.text('feed2', 'Feed line 2', 'WALLBANG', { maxLength: 14 }),
      F.toggle('showPhoto', 'Add a cutout photo', false, { help: 'Off by default: the thumbnail is built to look finished on its own. Turn it on to drop a transparent PNG of you over the emblem.' }),
      F.image('photo', 'Cutout photo', '', { help: 'A transparent PNG of you works best.' }),
      F.image('scene', 'Background image', SAMPLE.arena),
      brandField.handle(),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          image([0, 0, W, H], ref('scene'), { id: 'scene', name: 'Background image', filters: { grayscale: 0.5, brightness: 0.6, contrast: 1.2 } }),
          rect([0, 0, W, H], { fill: ref('primary'), blend: 'multiply', opacity: 0.55 }),
          rect([0, 0, W, H], { fill: linear(0, [0.15, ref('bg')], [0.6, '#00000000']) }),
          ...field(W, H),
          poly([640, 0, 640, 720], [[0.35, 0], [1, 0], [1, 1], [0, 1]], { fill: linear(90, [0, '#00000000'], [1, alpha('#FF3B3B', 0.35)]) }),
          vec([802, 96, 436, 524], emblemPath(3), [0, 0, 100, 120], { fill: ref('accent'), fillRule: 'evenodd', shadow: { color: alpha('#FFB020', 0.7), blur: 55 }, animation: glowPulse({ intensity: 0.42, duration: 2600 }) }),
          image([700, 40, 620, 680], ref('photo'), { id: 'photo', name: 'Cutout photo', fit: 'contain', focusY: 1, visibleWhen: 'showPhoto', shadow: { color: alpha('#FF3B3B', 0.9), blur: 60 } }),
          text([40, 60, 700, 300], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 300, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'bottom', stroke: { color: ref('bg'), width: 6 }, shadow: { color: '#000000CC', blur: 0, x: 12, y: 12 } }),
          plate([24, 370, 700, 140], ref('primary'), { bevel: bevel({ intensity: 0.32, light: '#FFFFFF', shadow: '#5A0A0A' }), shadow: softShadow('#000000AA', { blur: 30, y: 12 }) }),
          sheen([24, 370, 700, 140], { color: '#FFFFFF', strength: 0.32, intensity: 0.5, duration: 3200 }),
          text([60, 376, 640, 128], '{{title2}}', { id: 'title2', name: 'Second line', font: D, size: 120, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          ...feedRow(40, 548, 420, '{{handle}}', '{{feed1}}'),
          ...feedRow(40, 600, 420, '{{handle}}', '{{feed2}}'),
          chevrons([1110, 52, 120, 40], ref('accent'), 3, { glow: glow(ref('accent'), { blur: 16 }), animation: glowPulse({ intensity: 0.5, duration: 2000 }) }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ thumbnail: RANK UP */

function thumbRank() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-fps-rankup',
    name: 'Rank Up',
    kind: 'thumbnail',
    style: 'competitive-fps',
    description: 'Shows a rank change: two emblems on a diagonal split, from and to labels and a slanted headline. For ranked series and coaching videos.',
    tags: ['ranked', 'rank up', 'coaching', 'series', 'fps'],
    fields: [
      F.text('title', 'Headline', 'UNRANKED TO ELITE', { maxLength: 30 }),
      F.text('fromLabel', 'From', 'BRONZE', { maxLength: 12 }),
      F.text('toLabel', 'To', 'ELITE', { maxLength: 12 }),
      F.text('episode', 'Episode', 'EP 01', { maxLength: 8 }),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...field(W, H),
          poly([0, 0, W, H], [[0.56, 0], [1, 0], [1, 1], [0.44, 1]], { fill: linear(120, [0, ref('primary')], [1, alpha('#7A0F14', 1)]) }),
          pattern([0, 0, W, H], 'diagonal', { color: '#00000022', spacing: 22, size: 6 }),
          rect([0, 0, W, H], { fill: radial(0.3, 0.45, 0.5, [0, '#FFFFFF14'], [1, '#00000000']) }),
          vec([180, 140, 220, 264], emblemPath(1), [0, 0, 100, 120], { fill: '#8C8C86', fillRule: 'evenodd' }),
          tag([140, 420, 300, 40], '{{fromLabel}}', { fill: '#8C8C86', size: 30, align: 'center', locked: false, id: 'fromLabel', name: 'From' }),
          chevrons([540, 230, 200, 90], ref('ink'), 3, { opacity: 0.9, glow: glow(ref('accent'), { blur: 18, opacity: 0.6 }), animation: glowPulse({ intensity: 0.45, duration: 1800, delay: 400 }) }),
          vec([840, 90, 300, 360], emblemPath(3), [0, 0, 100, 120], { fill: ref('accent'), fillRule: 'evenodd', shadow: { color: alpha('#FFB020', 0.7), blur: 50 }, animation: glowPulse({ intensity: 0.5, duration: 2400 }) }),
          tag([840, 460, 300, 44], '{{toLabel}}', { fill: ref('ink'), size: 36, align: 'center', locked: false, id: 'toLabel', name: 'To' }),
          plate([20, 548, 1020, 140], ref('bg'), { bevel: bevel({ intensity: 0.28, light: '#2A2E33', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 28, y: 10 }) }),
          text([60, 552, 950, 132], '{{title}}', { id: 'title', name: 'Headline', font: D, size: 104, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([52, 40, 160, 52], '{{episode}}', { id: 'episode', name: 'Episode', font: D, size: 40, fill: ref('bg'), align: 'center', valign: 'middle', skewX: SKEW, maxLines: 1, background: { fill: ref('ink'), paddingX: 14, paddingY: 2 } }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: LOBBY */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-fps-lobby',
    name: 'Lobby',
    kind: 'stream-screen',
    style: 'competitive-fps',
    description: 'Six screens laid out like a tournament broadcast: a slanted headline, a match-start countdown, socials styled as a kill feed and a clock.',
    tags: ['starting soon', 'brb', 'offline', 'esports', 'fps'],
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'Warming up. Queue pops in a minute.', extra: { status: 'MATCH STARTS IN', plateText: '' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'Tactical pause. Do not leave the lobby.', extra: { status: 'TACTICAL PAUSE', plateText: 'BACK IN 5' } },
        intermission: { headline: 'INTERMISSION', subline: 'Halftime. Switching sides shortly.', extra: { status: 'HALFTIME', plateText: 'SIDES SWAP SOON' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'VOD review, questions and settings talk.', extra: { status: 'POST-GAME', plateText: 'ASK IN CHAT' } },
        ending: { headline: 'GG — ENDING', subline: 'That is the match. Thanks for watching.', extra: { status: 'MATCH OVER', plateText: 'THANKS FOR WATCHING' } },
        offline: { headline: 'OFFLINE', subline: 'Next scrim on the schedule below.', extra: { status: 'NEXT MATCH', plateText: '' } },
      }),
      F.text('status', 'Status label', 'MATCH STARTS IN', { maxLength: 24 }),
      F.text('plateText', 'Plate text', '', { maxLength: 24, help: 'Shown in the lower plate on screens without a countdown or schedule.' }),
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
          ...field(W, H),
          poly([0, 0, W, H], [[0.62, 0], [0.86, 0], [0.62, 1], [0.38, 1]], { fill: alpha('#FF3B3B', 0.08) }),
          poly([0, 0, W, H], [[0.9, 0], [0.94, 0], [0.7, 1], [0.66, 1]], { fill: ref('primary'), opacity: 0.85, animation: anim('shimmer', { duration: 3000, loop: true }) }),
          text([980, 140, 1000, 900], '{{handle}}', { font: D, size: 200, fill: '#FFFFFF06', skewX: SKEW, transform: 'uppercase', maxLines: 4, lineHeight: 0.95, locked: true, name: 'Ghost handle', align: 'right' }),
          // header
          plate([80, 70, 330, 54], ref('primary'), { bevel: bevel({ intensity: 0.3, light: '#FFFFFF', shadow: '#5A0A0A' }), shadow: softShadow('#000000AA', { blur: 20, y: 8 }) }),
          text([104, 70, 290, 54], '@{{handle}}', { id: 'topHandle', name: 'Handle', font: BODY, weight: 700, size: 26, fill: ref('ink'), valign: 'middle', transform: 'uppercase', letterSpacing: 0.06, maxLines: 1 }),
          tag([430, 70, 600, 54], 'LIVE BROADCAST  ·  BEST OF 3', { size: 20 }),
          widget([1560, 74, 280, 46], 'clock', { id: 'clock', name: 'Clock', font: D, size: 34, fill: ref('ink'), align: 'right', config: { format: '12h' } }),
          // headline block
          tag([96, 330, 700, 40], '{{subline}}', { locked: false, id: 'subline', name: 'Subline', size: 26, fill: DIM, letterSpacing: 0.06, maxLines: 1 }),
          text([80, 380, 1500, 260], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 230, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: '#000000', blur: 0, x: 10, y: 10 } }),
          rect([96, 664, 220, 10], { fill: ref('primary') }),
          rect([326, 664, 60, 10], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 14 }), animation: glowPulse({ intensity: 0.6, duration: 2000, delay: 300 }) }),
          // countdown / schedule plate
          plate([80, 740, 760, 170], alpha('#0D0F12', 0.92), { bevel: bevel({ intensity: 0.26, light: '#2A2E33', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 30, y: 12 }) }),
          poly([80, 740, 60, 170], slantPts(60, 51), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 20 }), animation: glowPulse({ intensity: 0.6, duration: 2400 }) }),
          text([170, 752, 600, 40], '{{status}}', { id: 'status', name: 'Status label', font: BODY, weight: 700, size: 26, fill: ref('primary'), letterSpacing: 0.2, maxLines: 1, valign: 'middle', transform: 'uppercase' }),
          widget([160, 792, 620, 110], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 104, fill: ref('ink'), align: 'left', config: countdownConfig('LIVE'), visibleWhen: 'showCountdown' }),
          text([170, 800, 640, 96], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 58, fill: ref('ink'), skewX: SKEW, maxLines: 1, valign: 'middle', transform: 'uppercase', visibleWhen: 'showSchedule' }),
          text([170, 800, 640, 96], '{{plateText}}', { id: 'plateText', name: 'Plate text', font: D, size: 58, fill: ref('ink'), skewX: SKEW, maxLines: 1, valign: 'middle', transform: 'uppercase' }),
          // socials as kill feed
          poly([1240, 920, 600, 60], slantPts(600, 14), { fill: alpha('#0D0F12', 0.92), shadow: softShadow('#000000AA', { blur: 22, y: 8 }) }),
          rect([1834, 920, 6, 60], { fill: ref('primary') }),
          vec([1268, 936, 28, 28], ICONS.play, [0, 0, 24, 24], { fill: ref('primary') }),
          widget([1310, 922, 500, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, size: 28, weight: 700, fill: ref('ink'), align: 'left', transform: 'uppercase', letterSpacing: 0.06, config: rotatorConfig(4000) }),
          tag([80, 990, 900, 30], 'SERVER NA-EAST   ·   TICK 128   ·   PING 12MS', { size: 16, fill: '#F2F2EE55' }),
          segments([1240, 1000, 600, 6], '#F2F2EE22', 24, 6, { animation: scanlineAnim({ intensity: 0.55, duration: 2600, delay: 500 }) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: KILLCAM */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [36, 700, 540, 304];
  return template({
    id: 'overlay-fps-killcam',
    name: 'Killcam',
    kind: 'overlay',
    style: 'competitive-fps',
    description: 'Gameplay overlay with a cut-corner webcam, a slanted name plate, follower and subscriber alerts styled as a kill feed, and a socials ticker. Export a transparent PNG or use the hosted OBS browser source.',
    tags: ['free twitch overlay', 'fps overlay', 'webcam', 'kick overlay'],
    tier: 'free',
    fields: [
      brandField.handle(),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.text('latestSub', 'Latest subscriber', 'username', { group: 'widget' }),
      F.text('record', 'Win-loss record', 'W 12 · L 3', { maxLength: 16 }),
      ...styleFields(kit),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          poly([cam[0] - 10, cam[1] - 10, cam[2] + 20, cam[3] + 20], chamferPts(cam[2] + 20, cam[3] + 20, 28, ['tl', 'br']), {
            fill: '#00000000',
            stroke: { color: ref('ink'), width: 3 },
          }),
          poly([cam[0] - 10, cam[1] - 10, 120, 8], slantPts(120, 6), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14 }) }),
          poly([cam[0] + cam[2] - 110, cam[1] + cam[3] + 2, 120, 8], slantPts(120, 6), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14 }) }),
          // name plate
          plate([cam[0] + 20, cam[1] - 70, 400, 52], alpha('#0D0F12', 0.92), { bevel: bevel({ intensity: 0.26, light: '#2A2E33', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 20, y: 7 }) }),
          poly([cam[0] + 20, cam[1] - 70, 40, 52], slantPts(40, 15), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 16 }), animation: glowPulse({ intensity: 0.22, duration: 3200 }) }),
          text([cam[0] + 70, cam[1] - 70, 330, 52], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 34, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          plate([cam[0] + 400, cam[1] - 70, 160, 52], ref('accent'), { bevel: bevel({ intensity: 0.28, light: '#FFFFFF', shadow: '#5A3A00' }), shadow: softShadow('#000000AA', { blur: 18, y: 6 }) }),
          text([cam[0] + 420, cam[1] - 70, 120, 52], '{{record}}', { id: 'record', name: 'Record', font: BODY, weight: 700, size: 22, fill: ref('bg'), align: 'center', valign: 'middle', maxLines: 1 }),
          // event feed (top right)
          poly([1460, 36, 424, 40], slantPts(424, 10), { fill: alpha('#0D0F12', 0.9), shadow: softShadow('#000000AA', { blur: 18, y: 6 }) }),
          rect([1878, 36, 6, 40], { fill: ref('primary'), glow: glow(ref('primary'), { blur: 12 }) }),
          tag([1480, 36, 120, 40], 'FOLLOW', { size: 16, fill: ref('primary') }),
          widget([1600, 38, 260, 36], 'label', { id: 'follow', name: 'Latest follower', font: BODY, size: 22, weight: 700, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestFollow}}' } }),
          poly([1460, 84, 424, 40], slantPts(424, 10), { fill: alpha('#0D0F12', 0.9), shadow: softShadow('#000000AA', { blur: 18, y: 6 }) }),
          rect([1878, 84, 6, 40], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 12 }) }),
          tag([1480, 84, 120, 40], 'SUB', { size: 16, fill: ref('accent') }),
          widget([1600, 86, 260, 36], 'label', { id: 'sub', name: 'Latest subscriber', font: BODY, size: 22, weight: 700, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestSub}}' } }),
          // socials ticker bottom right
          poly([1300, 1012, 584, 40], slantPts(584, 12), { fill: alpha('#0D0F12', 0.9), shadow: softShadow('#000000AA', { blur: 18, y: 6 }) }),
          widget([1330, 1014, 530, 36], 'rotator', { id: 'socials', name: 'Socials', font: BODY, size: 22, weight: 700, fill: ref('ink'), align: 'right', transform: 'uppercase', letterSpacing: 0.08, config: rotatorConfig(5000) }),
          poly([1300, 1012, 36, 40], slantPts(36, 12), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14 }) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Event feed', x: 1460, y: 36, width: 424, height: 88, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ webcam: FRAG */

function webcam() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1320, 640, 560, 315];
  return template({
    id: 'webcam-fps-frag',
    name: 'Frag',
    kind: 'webcam-frame',
    style: 'competitive-fps',
    description: 'Cut-corner camera frame with red slash marks, a slanted handle plate and a session timer that counts while you’re live.',
    tags: ['webcam frame', 'facecam', 'fps'],
    fields: [brandField.handle(), F.toggle('showTimer', 'Show session timer', true), ...styleFields(kit)],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          poly([cam[0] - 8, cam[1] - 8, cam[2] + 16, cam[3] + 16], chamferPts(cam[2] + 16, cam[3] + 16, 30, ['tr', 'bl']), { fill: '#00000000', stroke: { color: ref('primary'), width: 5 }, glow: glow(ref('primary'), { blur: 20, opacity: 0.7 }) }),
          poly([cam[0] + cam[2] - 150, cam[1] - 20, 170, 12], slantPts(170, 8), { fill: ref('ink'), glow: glow(ref('ink'), { blur: 12, opacity: 0.5 }), animation: glowPulse({ intensity: 0.8, duration: 1800 }) }),
          poly([cam[0] - 20, cam[1] + cam[3] + 8, 140, 12], slantPts(140, 8), { fill: ref('ink'), glow: glow(ref('ink'), { blur: 12, opacity: 0.5 }), animation: glowPulse({ intensity: 0.8, duration: 2000, delay: 450 }) }),
          plate([cam[0] + 40, cam[1] + cam[3] + 30, 380, 56], alpha('#0D0F12', 0.94), { bevel: bevel({ intensity: 0.26, light: '#2A2E33', shadow: '#000000' }), shadow: softShadow('#000000AA', { blur: 22, y: 8 }) }),
          sheen([cam[0] + 40, cam[1] + cam[3] + 30, 380, 56], { color: '#FFFFFF', strength: 0.3, intensity: 0.85, duration: 2600 }),
          poly([cam[0] + 40, cam[1] + cam[3] + 30, 44, 56], slantPts(44, 17), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 16 }), animation: glowPulse({ intensity: 0.9, duration: 2200, delay: 200 }) }),
          text([cam[0] + 96, cam[1] + cam[3] + 30, 300, 56], '{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 36, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          plate([cam[0] + 400, cam[1] + cam[3] + 30, 160, 56], ref('primary'), { bevel: bevel({ intensity: 0.28, light: '#FFFFFF', shadow: '#5A0A0A' }), shadow: softShadow('#000000AA', { blur: 18, y: 6 }), visibleWhen: 'showTimer', animation: glowPulse({ intensity: 0.75, duration: 2800, delay: 600 }) }),
          widget([cam[0] + 420, cam[1] + cam[3] + 32, 124, 52], 'session-timer', { id: 'timer', name: 'Session timer', font: D, size: 26, fill: ref('ink'), align: 'center', config: { format: 'hh:mm:ss' }, visibleWhen: 'showTimer' }),
        ],
        { label: '1080p canvas', platforms: ['obs', 'twitch', 'kick'], transparent: true, guides: [{ label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' }] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: GG */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'GG WP', { maxLength: 16 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE', { maxLength: 20 }),
    F.text('cta2', 'Secondary line', 'NEW RANKED EPISODES WEEKLY', { maxLength: 36 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit),
  ];
  const slot = (b: Box, accent: unknown, i: number, lab: string): Obj[] => [
    poly(b, chamferPts(b[2], b[3], 30, ['tl', 'br']), { fill: '#00000080', stroke: { color: accent, width: 4 }, innerShadow: innerShadow('#000000AA', { blur: 20, y: 6 }), animation: enter('scale-in', i) }),
    tag([b[0], b[1] + b[3] + 10, 400, 34], lab, { fill: accent, size: 22, animation: enter('fade-in', i + 1) }),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...field(1920, 1080),
      poly([0, 0, 1920, 1080], [[0.8, 0], [0.86, 0], [0.62, 1], [0.56, 1]], { fill: ref('primary'), opacity: 0.18 }),
      text([80, 70, 1100, 250], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: 240, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: '#000000', blur: 0, x: 10, y: 10 }, animation: enter('slide-right', 0) }),
      ...slot([96, 400, 800, 450], ref('primary'), 1, 'NEXT MATCH ›'),
      ...slot([960, 400, 800, 450], ref('ink'), 2, 'HIGHLIGHTS ›'),
      image([1520, 90, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('primary'), width: 6 }, shadow: softShadow('#000000AA', { blur: 30, y: 12 }), glow: glow(ref('primary'), { blur: 24, opacity: 0.5 }), animation: enter('scale-in', 2) }),
      plate([1120, 120, 380, 80], ref('primary'), { bevel: bevel({ intensity: 0.3, light: '#FFFFFF', shadow: '#5A0A0A' }), shadow: softShadow('#000000AA', { blur: 24, y: 10 }), animation: enter('slide-left', 3) }),
      text([1150, 120, 330, 80], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 50, fill: ref('ink'), skewX: SKEW, align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('slide-left', 3) }),
      tag([1100, 214, 400, 34], '@{{handle}}', { fill: ref('ink'), size: 24, align: 'right', animation: enter('fade-in', 4) }),
      tag([96, 940, 1000, 40], '{{cta2}}', { fill: DIM, size: 24, animation: enter('fade-in', 5) }),
      sheen([0, 0, 1920, 1080], { color: '#FFFFFF', strength: 0.16, intensity: 0.5, duration: 5200, delay: 1600 }),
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
        { label: 'Subscribe element', x: 1520, y: 90, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const top = v ? 330 : 90;
    return artboard(
      id,
      w,
      h,
      [
        ...field(w, h),
        poly([0, 0, w, h], [[0.7, 0], [0.82, 0], [0.3, 1], [0.18, 1]], { fill: ref('primary'), opacity: 0.16 }),
        image([w / 2 - 150, top, 300, 300], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', stroke: { color: ref('primary'), width: 8 }, shadow: softShadow('#000000AA', { blur: 34, y: 14 }), glow: glow(ref('primary'), { blur: 26, opacity: 0.5 }), animation: enter('scale-in', 0) }),
        text([40, top + 330, w - 80, v ? 300 : 230], '{{headline}}', { id: 'headline', name: 'Headline', font: D, size: v ? 260 : 220, fill: ref('ink'), skewX: SKEW, align: 'center', transform: 'uppercase', maxLines: 1, valign: 'middle', shadow: { color: '#000000', blur: 0, x: 10, y: 10 }, animation: enter('slide-up', 1) }),
        plate([w / 2 - 300, top + (v ? 680 : 590), 600, 110], ref('primary'), { bevel: bevel({ intensity: 0.3, light: '#FFFFFF', shadow: '#5A0A0A' }), shadow: softShadow('#000000AA', { blur: 28, y: 12 }), animation: enter('scale-in', 2) }),
        text([w / 2 - 260, top + (v ? 680 : 590), 520, 110], '{{cta}}', { id: 'cta', name: 'Call to action', font: D, size: 70, fill: ref('ink'), skewX: SKEW, align: 'center', valign: 'middle', transform: 'uppercase', maxLines: 1, animation: enter('scale-in', 2) }),
        tag([60, top + (v ? 810 : 720), w - 120, 44], '@{{handle}}  ·  {{cta2}}', { fill: DIM, size: 26, align: 'center', animation: enter('fade-in', 3) }),
        sheen([0, 0, w, h], { color: '#FFFFFF', strength: 0.14, intensity: 0.5, duration: 5600, delay: 1800 }),
      ],
      {
        label: CLOSING_SIZES[id].label,
        platforms: CLOSING_SIZES[id].platforms,
        background: ref('bg'),
        ...DEPTH,
        durationMs: 6000,
        guides: v ? GUIDES.verticalUi() : [],
      },
    );
  };
  return template({
    id: 'closing-fps-gg',
    name: 'GG',
    kind: 'closing-card',
    style: 'competitive-fps',
    description: 'Animated “GG WP” outro with cut-corner end-screen slots and a slanted subscribe plate, plus 9:16 and 1:1 versions for Shorts, TikTok and Reels.',
    tags: ['end screen', 'outro', 'gg', 'fps'],
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ panels: LOADOUT */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-fps-loadout',
    name: 'Loadout',
    kind: 'panel',
    style: 'competitive-fps',
    description: 'Slanted Twitch panels with red slash marks and matching icons. All seven labels included.',
    tags: ['twitch panels', 'fps', 'esports'],
    fields: [...panelFields(), ...styleFields(kit)],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          poly([0, 8, W, H - 16], slantPts(W, 18), { fill: ref('bg'), bevel: bevel({ intensity: 0.22, light: '#2A2E33', shadow: '#000000' }), shadow: softShadow('#00000088', { blur: 14, y: 6 }) }),
          pattern([0, 8, W, H - 16], 'diagonal', { color: '#FFFFFF08', spacing: 8, size: 1 }),
          poly([4, 8, 70, H - 16], slantPts(70, 18), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14 }), animation: glowPulse({ intensity: 0.22, duration: 3400 }) }),
          ...panelIcons([24, 32, 36, 36], ref('ink')),
          text([94, 8, 200, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, size: 38, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          poly([240, H - 14, 70, 6], slantPts(70, 4), { fill: ref('accent') }),
          ticks([200, 12, 90, 8], '#F2F2EE33', 12, { every: 4 }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: GAMERTAG (name first) */

function screensGamertag() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-fps-gamertag',
    name: 'Gamertag',
    kind: 'stream-screen',
    style: 'competitive-fps',
    description: 'Six screens with your gamertag slanted across the full width, a small status line above and below, a countdown plate and rotating socials.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'esports'],
    fields: [
      ...screenFields({
        starting: { headline: 'MATCH STARTING', subline: 'QUEUE UP. WE GO LIVE IN A MOMENT.' },
        brb: { headline: 'BE RIGHT BACK', subline: 'TACTICAL PAUSE. HOLD POSITION.' },
        intermission: { headline: 'INTERMISSION', subline: 'NEXT MAP LOADING.' },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'MICS HOT. GAME PAUSED.' },
        ending: { headline: 'GG WP', subline: 'THANKS FOR WATCHING THE GRIND.' },
        offline: { headline: 'OFFLINE', subline: 'CATCH THE NEXT MATCH:' },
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
          ...field(W, H),
          plate([96, 296, 14, 44], ref('primary')),
          text([134, 296, 900, 44], '{{headline}}', { id: 'headline', name: 'Status line', font: BODY, weight: 700, size: 30, fill: DIM, letterSpacing: 0.18, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          text([88, 370, 1744, 380], '{{name}}', { id: 'name', name: 'Gamertag', font: D, size: 340, fill: ref('ink'), skewX: SKEW, transform: 'uppercase', maxLines: 1, valign: 'middle', autoFit: true, stroke: { color: ref('bg'), width: 6 }, shadow: { color: '#000000CC', blur: 0, x: 12, y: 12 } }),
          plate([96, 778, 440, 14], ref('primary'), { animation: sheenlessPulse() }),
          text([134, 814, 1400, 40], '{{subline}}', { id: 'subline', name: 'Second line', font: BODY, weight: 700, size: 26, fill: DIM, letterSpacing: 0.12, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          plate([96, 884, 380, 80], alpha('#0D0F12', 0.85), { visibleWhen: 'showCountdown' }),
          widget([118, 890, 336, 68], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 56, fill: ref('ink'), align: 'left', config: countdownConfig('LIVE'), visibleWhen: 'showCountdown' }),
          plate([96, 884, 760, 80], alpha('#0D0F12', 0.85), { visibleWhen: 'showSchedule' }),
          text([130, 884, 700, 80], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, size: 40, fill: ref('ink'), maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          widget([96, 1002, 1000, 40], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 22, fill: DIM, align: 'left', config: rotatorConfig(4000) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/** Slow red pulse for the underline plate. */
function sheenlessPulse(): Obj {
  return glowPulse({ intensity: 0.4, duration: 2800 });
}

export const templates = [thumbClutch(), thumbRank(), screens(), overlay(), webcam(), closing(), panels(), screensGamertag()];
void frame;
