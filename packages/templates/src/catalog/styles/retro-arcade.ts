/**
 * RETRO ARCADE — pixel type, CRT glow, insert-coin energy.
 * Midnight-purple cabinet, coin-yellow primary, cyan accent, bubblegum highlights. Press Start 2P + Space Mono.
 */
import {
  F, GUIDES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glow, glowPulse, grain, image, innerShadow, linear, panelFields, panelIcons,
  pattern, rect, ref, rotatorConfig, screenFields, softShadow, styleFields, template, text, vignette, widget, type Box, type Obj, type StyleKit,
} from '../kit';
import { pixelFrame, pixelSprite, SPRITES } from '../deco';

export const kit: StyleKit = {
  key: 'retro-arcade',
  palette: { bg: '#100820', ink: '#FFFFFF', primary: '#FFD23F', accent: '#3DDCFF' },
  display: 'Press Start 2P',
  body: 'Space Mono',
  bindDisplay: false,
  bindSurface: false,
};

const PIX = ref('displayFont');
const PINK = '#FF4D8D';
/** hard pixel drop shadow */
const drop = (c: unknown = PINK, d = 8) => ({ color: c, blur: 0, x: d, y: d });

/** Shared CRT depth for the opaque (non-OBS) artboards: strong tube vignette + fine cyan phosphor grain. */
const VIG = vignette({ color: '#06010F', intensity: 0.48, size: 0.4 });
const GRAIN = grain({ type: 'noise', intensity: 0.3, scale: 1, color: '#3DDCFF', blend: 'screen', opacity: 0.12 });
const DEPTH = { vignette: VIG, texture: GRAIN };

function crt(w: number, h: number): Obj[] {
  return [
    pattern([0, 0, w, h], 'scanlines', { color: '#00000059', spacing: 4, size: 2 }),
    rect([0, 0, w, h], { fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.75, stops: [{ offset: 0.55, color: '#00000000' }, { offset: 1, color: '#000000B3' }] } }),
  ];
}

function sky(w: number, h: number, seed = 3): Obj[] {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const stars: Obj[] = [];
  for (let i = 0; i < 9; i++) {
    const size = 12 + Math.round(rnd() * 3) * 6;
    stars.push(pixelSprite([rnd() * w, rnd() * h * 0.55, size, size], SPRITES.sparkle, i % 3 ? '#FFFFFF' : ref('accent'), { opacity: 0.4 + rnd() * 0.5, animation: i % 2 ? anim('blink', { duration: 1400 + i * 200, loop: true }) : undefined }));
  }
  return [rect([0, 0, w, h], { fill: linear(90, [0, ref('bg')], [0.7, '#3A1460'], [1, '#6B1F6E']) }), pattern([0, 0, w, h], 'dots', { color: '#FFFFFF14', spacing: 32, size: 1.5 }), ...stars];
}

/** perspective checker floor (two layers: grid lines + tinted band) */
function floor(y: number, w: number, h: number): Obj[] {
  return [
    rect([0, y, w, h], { fill: linear(90, [0, '#1B0B33'], [1, ref('bg')]) }),
    pattern([0, y, w, h], 'perspective-grid', { color: alpha('#FF4D8D', 0.7), spacing: Math.round(w / 14), size: 3 }),
    rect([0, y, w, 6], { fill: ref('accent') }),
  ];
}

const hud = (b: Box, s: string, o: Obj = {}) => text(b, s, { font: PIX, size: 22, fill: ref('ink'), maxLines: 1, locked: true, valign: 'middle', ...o });

/* ------------------------------------------------------------------ thumbnail: HIGH SCORE */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-retro-highscore',
    name: 'High Score',
    kind: 'thumbnail',
    style: 'retro-arcade',
    description: 'Pixel headline with a hard drop shadow, a player-select card, a score line and a neon checker floor. Add a photo to the card if you want one. For speedruns, retro games and challenge runs.',
    tags: ['retro', 'pixel', 'speedrun', 'arcade', 'indie'],
    fields: [
      F.text('title', 'Headline', 'NO DEATH RUN', { maxLength: 24 }),
      F.text('score', 'Score line', 'NEW RECORD 1:02:47', { maxLength: 24 }),
      F.toggle('showPhoto', 'Add a photo', false, { help: 'Off by default: the card shows a controller sprite and reads finished on its own. Turn it on to drop a transparent PNG of you into the card.' }),
      F.image('photo', 'Photo', '', { help: 'A transparent PNG of you works best.' }),
      F.text('player', 'Card label', 'PLAYER 1', { maxLength: 10 }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          ...sky(W, H),
          ...floor(500, W, 220),
          rect([820, 120, 380, 420], { fill: '#1B0B33', shadow: softShadow('#00000077', { blur: 34, y: 16 }), innerShadow: innerShadow('#00000088', { blur: 18, y: 4 }) }),
          pixelSprite([888, 262, 248, 142], SPRITES.pad, ref('accent'), { glow: glow(ref('accent'), { blur: 18 }), animation: glowPulse({ intensity: 0.4, duration: 2600 }) }),
          image([830, 140, 360, 400], ref('photo'), { id: 'photo', name: 'Photo', fit: 'contain', focusY: 1, visibleWhen: 'showPhoto' }),
          pixelFrame([808, 108, 404, 444], ref('primary'), 12),
          hud([808, 60, 404, 40], '{{player}}', { locked: false, id: 'player', name: 'Card label', fill: ref('accent'), align: 'center', size: 24 }),
          hud([56, 52, 700, 40], 'HI-SCORE 999990', { fill: PINK, size: 22, animation: glowPulse({ intensity: 0.45, duration: 2400 }) }),
          text([52, 130, 720, 330], '{{title}}', { id: 'title', name: 'Headline', font: PIX, size: 92, lineHeight: 1.25, fill: ref('primary'), maxLines: 3, valign: 'middle', shadow: drop(PINK, 10), transform: 'uppercase' }),
          rect([56, 500, 640, 64], { fill: ref('bg'), bevel: bevel({ intensity: 0.32, light: '#FFFFFF', shadow: '#000000' }), texture: grain({ type: 'speckle', color: ref('accent'), blend: 'screen', intensity: 0.5, opacity: 0.4 }) }),
          text([76, 500, 600, 64], '{{score}}', { id: 'score', name: 'Score line', font: PIX, size: 26, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'uppercase' }),
          pixelSprite([56, 600, 42, 42], SPRITES.heart, PINK),
          pixelSprite([110, 600, 42, 42], SPRITES.heart, PINK),
          pixelSprite([164, 600, 42, 42], SPRITES.heart, PINK),
          pixelSprite([230, 598, 44, 44], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 14 }), animation: glowPulse({ intensity: 0.5, duration: 1800, delay: 300 }) }),
          hud([284, 600, 160, 44], 'x99', { fill: ref('primary'), size: 26 }),
          ...crt(W, H),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: INSERT COIN */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-retro-insertcoin',
    name: 'Insert Coin',
    kind: 'stream-screen',
    style: 'retro-arcade',
    description: 'Six screens styled like an arcade attract mode: pixel headline, a blinking prompt, a countdown in a pixel frame, a high-score header and a neon checker floor.',
    tags: ['starting soon', 'brb', 'offline', 'pixel', 'retro', 'free'],
    tier: 'free',
    fields: [
      ...screenFields({
        starting: { headline: 'STARTING SOON', subline: 'INSERT COIN TO CONTINUE', extra: { stage: 'STAGE 1' } },
        brb: { headline: 'BE RIGHT BACK', subline: 'GAME PAUSED', extra: { stage: 'PAUSE' } },
        intermission: { headline: 'INTERMISSION', subline: 'NEXT LEVEL LOADING', extra: { stage: 'BONUS STAGE' } },
        'just-chatting': { headline: 'JUST CHATTING', subline: 'PLAYER 2 PRESS START', extra: { stage: 'LOBBY' } },
        ending: { headline: 'GAME OVER', subline: 'THANKS FOR PLAYING', extra: { stage: 'FINAL STAGE' } },
        offline: { headline: 'OFFLINE', subline: 'ARCADE OPENS AT', extra: { stage: 'CLOSED' } },
      }),
      F.text('stage', 'Stage label', 'STAGE 1', { maxLength: 14 }),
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
          ...sky(W, H, 7),
          ...floor(780, W, 300),
          hud([80, 56, 600, 40], '1UP {{handle}}', { fill: PINK, transform: 'uppercase', size: 24 }),
          hud([660, 56, 600, 40], 'HI-SCORE 999990', { fill: ref('ink'), align: 'center', size: 24 }),
          hud([1240, 56, 600, 40], '{{stage}}', { locked: false, id: 'stage', name: 'Stage label', fill: ref('accent'), align: 'right', size: 24 }),
          text([120, 230, 1680, 260], '{{headline}}', { id: 'headline', name: 'Headline', font: PIX, size: 120, lineHeight: 1.3, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 2, transform: 'uppercase', shadow: drop(PINK, 12) }),
          text([260, 510, 1400, 50], '{{subline}}', { id: 'subline', name: 'Subline', font: PIX, size: 34, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', animation: anim('blink', { duration: 1200, loop: true }) }),
          rect([700, 600, 520, 130], { fill: ref('bg'), innerShadow: innerShadow('#000000aa', { blur: 18, y: 5 }), visibleWhen: 'showCountdown' }),
          pixelFrame([688, 588, 544, 154], ref('accent'), 12, { glow: glow(ref('accent'), { blur: 16 }), visibleWhen: 'showCountdown' }),
          widget([700, 604, 520, 122], 'countdown', { id: 'countdown', name: 'Countdown', font: PIX, size: 72, fill: ref('ink'), align: 'center', config: countdownConfig('READY!'), visibleWhen: 'showCountdown' }),
          rect([360, 600, 1200, 130], { fill: ref('bg'), innerShadow: innerShadow('#000000aa', { blur: 18, y: 5 }), visibleWhen: 'showSchedule' }),
          pixelFrame([348, 588, 1224, 154], ref('accent'), 12, { glow: glow(ref('accent'), { blur: 16 }), visibleWhen: 'showSchedule' }),
          text([380, 604, 1160, 122], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: PIX, size: 40, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', visibleWhen: 'showSchedule' }),
          pixelSprite([560, 920, 40, 40], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 14 }), animation: anim('float', { duration: 1600, loop: true, intensity: 0.3 }) }),
          rect([620, 910, 680, 60], { fill: alpha('#100820', 0.85), shadow: softShadow('#00000066', { blur: 22, y: 8 }) }),
          widget([620, 912, 680, 56], 'rotator', { id: 'socials', name: 'Socials', font: PIX, size: 24, fill: ref('ink'), align: 'center', transform: 'uppercase', config: rotatorConfig(4000) }),
          pixelSprite([1320, 920, 40, 40], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 14 }), animation: anim('float', { duration: 1600, delay: 400, loop: true, intensity: 0.3 }) }),
          hud([80, 1010, 900, 30], '© 1987 {{handle}} ARCADE', { fill: alpha('#FFFFFF', 0.5), size: 16, transform: 'uppercase' }),
          hud([1240, 1010, 600, 30], 'CREDIT 00', { fill: alpha('#FFFFFF', 0.5), size: 16, align: 'right' }),
          ...crt(W, H),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: PLAYER ONE */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [48, 680, 560, 315];
  return template({
    id: 'overlay-retro-playerone',
    name: 'Player One',
    kind: 'overlay',
    style: 'retro-arcade',
    description: 'Pixel-framed webcam with a P1 tag, a 1UP header with lives, a “new challenger” label for followers and rotating socials. Transparent background for OBS.',
    tags: ['pixel overlay', 'retro', 'webcam', 'obs'],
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
          pixelFrame([cam[0] - 14, cam[1] - 14, cam[2] + 28, cam[3] + 28], ref('primary'), 14, { glow: glow(ref('primary'), { blur: 18 }) }),
          rect([cam[0] - 14, cam[1] - 70, 120, 56], { fill: ref('primary'), bevel: bevel({ intensity: 0.4, light: '#FFFFFF', shadow: '#5A0A2E' }), glow: glow(ref('primary'), { blur: 12 }), animation: glowPulse({ intensity: 0.8, duration: 2000 }) }),
          hud([cam[0] - 14, cam[1] - 70, 120, 56], 'P1', { fill: ref('bg'), align: 'center', size: 30 }),
          rect([cam[0] + 106, cam[1] - 70, 360, 56], { fill: ref('bg'), bevel: bevel({ intensity: 0.3, light: '#FFFFFF', shadow: '#000000' }) }),
          text([cam[0] + 126, cam[1] - 70, 330, 56], '{{handle}}', { id: 'handle', name: 'Handle', font: PIX, size: 24, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'uppercase' }),
          // top HUD
          rect([40, 32, 760, 64], { fill: alpha('#100820', 0.85), shadow: softShadow('#00000066', { blur: 24, y: 8 }) }),
          hud([60, 32, 120, 64], '1UP', { fill: PINK, size: 22, animation: anim('blink', { duration: 1400, loop: true }) }),
          pixelSprite([160, 46, 36, 36], SPRITES.heart, PINK, { glow: glow(PINK, { blur: 10 }), animation: glowPulse({ intensity: 0.8, duration: 1400 }) }),
          pixelSprite([206, 46, 36, 36], SPRITES.heart, PINK, { glow: glow(PINK, { blur: 10 }), animation: glowPulse({ intensity: 0.8, duration: 1600, delay: 200 }) }),
          pixelSprite([252, 46, 36, 36], SPRITES.heart, PINK, { glow: glow(PINK, { blur: 10 }), animation: glowPulse({ intensity: 0.8, duration: 1800, delay: 400 }) }),
          hud([310, 38, 470, 22], 'NEW CHALLENGER', { fill: ref('accent'), size: 14, animation: anim('blink', { duration: 1600, loop: true, delay: 300 }) }),
          widget([310, 62, 470, 28], 'label', { id: 'follow', name: 'Latest follower', font: PIX, size: 18, fill: ref('ink'), align: 'left', transform: 'uppercase', config: { text: '{{latestFollow}}' } }),
          // socials bottom-right
          rect([1260, 1000, 620, 56], { fill: alpha('#100820', 0.85), shadow: softShadow('#00000066', { blur: 24, y: 8 }) }),
          pixelSprite([1276, 1012, 32, 32], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 12 }), animation: anim('spin', { duration: 3000, loop: true, easing: 'linear' }) }),
          widget([1320, 1002, 540, 52], 'rotator', { id: 'socials', name: 'Socials', font: PIX, size: 18, fill: ref('ink'), align: 'right', transform: 'uppercase', config: rotatorConfig(5000) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Follower label', x: 310, y: 32, width: 470, height: 64, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: GAME OVER */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'GAME OVER', { maxLength: 16 }),
    F.text('cta', 'Call to action', 'SUBSCRIBE TO CONTINUE', { maxLength: 28 }),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      ...sky(1920, 1080, 11),
      ...floor(900, 1920, 180),
      text([80, 70, 1100, 200], '{{headline}}', { id: 'headline', name: 'Headline', font: PIX, size: 110, fill: ref('primary'), maxLines: 1, valign: 'middle', shadow: drop(PINK, 12), transform: 'uppercase', animation: enter('scale-in', 0, { easing: 'spring' }) }),
      rect([96, 380, 800, 450], { fill: alpha('#100820', 0.8), innerShadow: innerShadow('#000000aa', { blur: 20, y: 6 }), animation: glowPulse({ intensity: 0.4, duration: 3000 }) }),
      pixelFrame([84, 368, 824, 474], ref('accent'), 12, { glow: glow(ref('accent'), { blur: 16 }), animation: enter('fade-in', 1) }),
      hud([96, 846, 600, 40], 'NEXT LEVEL ▶', { fill: ref('accent'), size: 22, animation: enter('fade-in', 2) }),
      rect([960, 380, 800, 450], { fill: alpha('#100820', 0.8), innerShadow: innerShadow('#000000aa', { blur: 20, y: 6 }), animation: glowPulse({ intensity: 0.4, duration: 3400, delay: 500 }) }),
      pixelFrame([948, 368, 824, 474], PINK, 12, { glow: glow(PINK, { blur: 16 }), animation: enter('fade-in', 2) }),
      hud([960, 846, 600, 40], 'BONUS ROUND ▶', { fill: PINK, size: 22, animation: enter('fade-in', 3) }),
      image([1520, 80, 220, 220], ref('avatar'), { id: 'avatar', name: 'Avatar', animation: enter('scale-in', 2) }),
      pixelFrame([1508, 68, 244, 244], ref('primary'), 10, { glow: glow(ref('primary'), { blur: 14 }), animation: enter('scale-in', 2) }),
      text([1060, 110, 420, 120], '{{cta}}', { id: 'cta', name: 'Call to action', font: PIX, size: 30, lineHeight: 1.4, fill: ref('ink'), align: 'right', valign: 'middle', maxLines: 2, transform: 'uppercase', animation: enter('fade-in', 3) }),
      hud([1060, 240, 420, 40], '@{{handle}}', { fill: ref('primary'), align: 'right', size: 20, transform: 'uppercase', animation: enter('fade-in', 4) }),
      ...crt(1920, 1080),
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
        { label: 'Subscribe element', x: 1520, y: 80, width: 220, height: 220, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    const top = v ? 320 : 80;
    return artboard(
      id,
      w,
      h,
      [
        ...sky(w, h, 13),
        ...floor(v ? 1400 : 860, w, v ? 520 : 220),
        image([w / 2 - 150, top, 300, 300], ref('avatar'), { id: 'avatar', name: 'Avatar', animation: enter('scale-in', 0) }),
        pixelFrame([w / 2 - 164, top - 14, 328, 328], ref('primary'), 12, { glow: glow(ref('primary'), { blur: 16 }), animation: glowPulse({ intensity: 0.45, duration: 2600 }) }),
        text([40, top + 350, w - 80, 220], '{{headline}}', { id: 'headline', name: 'Headline', font: PIX, size: 96, lineHeight: 1.3, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 2, shadow: drop(PINK, 10), transform: 'uppercase', animation: enter('scale-in', 1, { easing: 'spring' }) }),
        text([80, top + 600, w - 160, 120], '{{cta}}', { id: 'cta', name: 'Call to action', font: PIX, size: 34, lineHeight: 1.5, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 2, transform: 'uppercase', animation: anim('blink', { duration: 1200, loop: true, delay: 800 }) }),
        hud([40, top + 740, w - 80, 40], '@{{handle}}', { fill: ref('accent'), align: 'center', size: 22, transform: 'uppercase', animation: enter('fade-in', 3) }),
        ...crt(w, h),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, background: ref('bg'), ...DEPTH, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-retro-gameover',
    name: 'Game Over',
    kind: 'closing-card',
    style: 'retro-arcade',
    description: 'Pixel outro with a “Game Over / Subscribe to continue” message, framed end-screen slots and a blinking prompt. Includes 9:16 and 1:1 versions.',
    tags: ['end screen', 'outro', 'pixel', 'retro'],
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ panels */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-retro-cartridge',
    name: 'Cartridge',
    kind: 'panel',
    style: 'retro-arcade',
    description: 'Twitch panels with pixel borders in coin yellow, chunky pixel type and pixel icons. All seven labels included.',
    tags: ['twitch panels', 'pixel', 'retro'],
    fields: [...panelFields(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([6, 6, W - 12, H - 12], { fill: ref('bg') }),
          rect([6, H - 22, W - 12, 16], { fill: '#2A1450' }),
          pixelFrame([0, 0, W, H], ref('primary'), 6, { glow: glow(ref('primary'), { blur: 10 }), animation: glowPulse({ intensity: 0.2, duration: 3600 }) }),
          ...panelIcons([24, 30, 36, 36], ref('accent')),
          text([78, 6, 228, H - 20], '{{title}}', { id: 'title', name: 'Title', font: PIX, size: 22, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: 'uppercase', shadow: drop(PINK, 3) }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: MARQUEE (name first) */

function screensMarquee() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-retro-marquee',
    name: 'Marquee',
    kind: 'stream-screen',
    style: 'retro-arcade',
    description: 'Six screens with your name set large in the centre in pixel type inside a cabinet marquee frame, a small line above and below, a countdown and rotating socials over a checker floor.',
    tags: ['starting soon', 'brb', 'gamertag', 'name screen', 'pixel'],
    fields: [
      ...screenFields({
        starting: { headline: 'NOW LOADING', subline: 'STREAM STARTS SOON' },
        brb: { headline: 'GAME PAUSED', subline: 'BE RIGHT BACK' },
        intermission: { headline: 'BONUS STAGE', subline: 'NEXT LEVEL LOADING' },
        'just-chatting': { headline: 'LOBBY', subline: 'PLAYER 2 PRESS START' },
        ending: { headline: 'GAME OVER', subline: 'THANKS FOR PLAYING' },
        offline: { headline: 'ARCADE CLOSED', subline: 'OPENS AGAIN AT' },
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
          ...sky(W, H, 34),
          ...floor(836, W, 244),
          hud([80, 56, 600, 40], '1UP', { fill: PINK, size: 24 }),
          hud([660, 56, 600, 40], 'HI-SCORE 999990', { fill: ref('ink'), align: 'center', size: 24 }),
          hud([1240, 56, 600, 40], 'CREDIT 01', { fill: ref('accent'), align: 'right', size: 24 }),
          // top line
          text([260, 212, 1400, 56], '{{headline}}', { id: 'headline', name: 'Top line', font: PIX, size: 36, fill: ref('accent'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', shadow: drop('#000000', 4) }),
          // the marquee
          rect([48, 312, 1824, 400], { fill: alpha('#100820', 0.72), innerShadow: innerShadow('#000000AA', { blur: 24, y: 6 }) }),
          pixelFrame([36, 300, 1848, 424], ref('primary'), 12, { glow: glow(ref('primary'), { blur: 18 }), animation: glowPulse({ intensity: 0.3, duration: 2800 }) }),
          pixelSprite([76, 488, 48, 48], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 12 }), animation: anim('float', { duration: 1600, loop: true, intensity: 0.3 }) }),
          pixelSprite([1796, 488, 48, 48], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 12 }), animation: anim('float', { duration: 1600, delay: 400, loop: true, intensity: 0.3 }) }),
          text([150, 368, 1620, 360], '{{name}}', { id: 'name', name: 'Name', font: PIX, size: 300, lineHeight: 1.1, fill: ref('primary'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', autoFit: true, shadow: drop(PINK, 14) }),
          // bottom line
          text([260, 752, 1400, 50], '{{subline}}', { id: 'subline', name: 'Bottom line', font: PIX, size: 30, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', shadow: drop('#000000', 4) }),
          // countdown / schedule
          rect([760, 860, 400, 84], { fill: ref('bg'), innerShadow: innerShadow('#000000aa', { blur: 14, y: 4 }), visibleWhen: 'showCountdown' }),
          pixelFrame([752, 852, 416, 100], ref('accent'), 8, { glow: glow(ref('accent'), { blur: 12 }), visibleWhen: 'showCountdown' }),
          widget([760, 864, 400, 76], 'countdown', { id: 'countdown', name: 'Countdown', font: PIX, size: 48, fill: ref('ink'), align: 'center', config: countdownConfig('READY!'), visibleWhen: 'showCountdown' }),
          rect([400, 860, 1120, 84], { fill: ref('bg'), innerShadow: innerShadow('#000000aa', { blur: 14, y: 4 }), visibleWhen: 'showSchedule' }),
          pixelFrame([392, 852, 1136, 100], ref('accent'), 8, { glow: glow(ref('accent'), { blur: 12 }), visibleWhen: 'showSchedule' }),
          text([420, 864, 1080, 76], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: PIX, size: 30, fill: ref('ink'), align: 'center', valign: 'middle', maxLines: 1, transform: 'uppercase', visibleWhen: 'showSchedule' }),
          // socials
          rect([560, 980, 800, 52], { fill: alpha('#100820', 0.85), shadow: softShadow('#00000066', { blur: 18, y: 6 }) }),
          widget([560, 982, 800, 48], 'rotator', { id: 'socials', name: 'Socials', font: PIX, size: 20, fill: ref('ink'), align: 'center', transform: 'uppercase', config: rotatorConfig(4000) }),
          ...crt(W, H),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), panels(), screensMarquee()];
