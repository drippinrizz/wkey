/**
 * Animated widget templates (kind `widget`): transparent artboards sized for OBS browser sources, each a
 * designed frame around live WidgetLayers (countdown, goal bar, rotator, ticker, session timer, clock).
 * Add one as a hosted source with "Get OBS URL" in the studio and set the browser source to the
 * artboard size. Loop animations are kept subtle: shimmer, pulse, slow light sweeps.
 */
import {
  F, alpha, anim, artboard, bevel, brandField, ellipse, glow, innerShadow, linear, pattern, poly, radial, rect, ref, softShadow, styleFields, sweepAnim, template, text, vec, widget,
  type Box, type Obj, type StyleKit,
} from '../kit';
import { brackets, chamferPts, hazard, pixelFrame, pixelSprite, segments, slantPts, SPRITES, ticks } from '../deco';
import type { StyleKey } from '../../schema';

const kitOf = (key: StyleKey, bg: string, ink: string, primary: string, accent: string, display: string, bindDisplay = false, bindSurface = false): StyleKit => ({
  key,
  palette: { bg, ink, primary, accent },
  display,
  body: display,
  bindDisplay,
  bindSurface,
});

const D = ref('displayFont');

/** Countdown fields (target time or minutes from when the source loads). */
function countdownFields(title: string, endText: string, minutes = 10): Obj[] {
  return [
    F.text('title', 'Label', title, { maxLength: 32 }),
    F.datetime('countdownTarget', 'Count down to', '', { help: 'Optional. Set the exact time, or leave it empty to count down the minutes below from when OBS loads the source.' }),
    F.number('countdownMinutes', 'Minutes', minutes, { group: 'widget', min: 1, max: 240, help: 'Used when no start time is set.' }),
    F.text('endText', 'Text at zero', endText, { group: 'widget', maxLength: 20 }),
  ];
}
const countdown = (fmt = 'mm:ss') => ({ target: ref('countdownTarget'), minutes: ref('countdownMinutes'), format: fmt, endText: '{{endText}}' });

/** Goal fields. Defaults start at zero: the creator sets the live value (or updates it from the source page). */
function goalFields(label: string, target = 100): Obj[] {
  return [
    F.text('goalLabel', 'Goal label', label, { maxLength: 32 }),
    F.number('goalCurrent', 'Current', 0, { group: 'widget', min: 0, help: 'Change it any time. The hosted browser source shows the new number on stream.' }),
    F.number('goalTarget', 'Target', target, { group: 'widget', min: 1 }),
  ];
}
const goalConfig = (showNumbers = true) => ({ label: '{{goalLabel}}', current: ref('goalCurrent'), target: ref('goalTarget'), showNumbers });

const obsGuide = (w: number, h: number) => ({ label: `OBS browser source: ${w}×${h}`, x: 0, y: 0, width: w, height: h, kind: 'note' as const });

function wtemplate(o: { id: string; name: string; style: StyleKey; description: string; tags: string[]; fields: Obj[]; w: number; h: number; layers: (Obj | Obj[] | false)[]; tier?: 'free' | 'premium'; label?: string }) {
  return template({
    id: o.id,
    name: o.name,
    kind: 'widget',
    style: o.style,
    description: o.description,
    tags: o.tags,
    tier: o.tier,
    fields: o.fields,
    artboards: [artboard('main', o.w, o.h, o.layers, { label: o.label ?? `Browser source ${o.w}×${o.h}`, platforms: ['obs', 'twitch', 'kick', 'youtube'], transparent: true, guides: [obsGuide(o.w, o.h)] })],
  });
}

/* ------------------------------------------------------------------ 1. clean countdown (free) */

function cleanCountdown() {
  const kit = kitOf('clean-professional', '#FFFFFF', '#1D2A3A', '#3D7BFF', '#FF6B3D', 'Inter Tight', true);
  const W = 800;
  const H = 200;
  return wtemplate({
    id: 'widget-clean-countdown',
    name: 'Card',
    style: 'clean-professional',
    description: 'Countdown timer on a white rounded card with a label, your handle and large digits. A light sweep runs along the accent bar.',
    tags: ['free obs countdown timer', 'countdown', 'starting soon', 'browser source', 'free'],
    tier: 'free',
    w: W,
    h: H,
    fields: [...countdownFields('Starting in', 'Live now'), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'ink', 'displayFont'])],
    layers: [
      rect([16, 16, W - 32, H - 32], { fill: '#FFFFFF', radius: 28, shadow: { color: '#1D2A3A40', blur: 24, y: 8 }, bevel: bevel({ intensity: 0.12, size: 1, light: '#FFFFFF', shadow: '#1D2A3A' }) }),
      rect([40, 52, 10, 96], { fill: ref('primary'), radius: 5 }),
      text([72, 44, 330, 44], '{{title}}', { id: 'title', name: 'Label', font: 'Space Grotesk', weight: 700, size: 22, letterSpacing: 0.12, transform: 'uppercase', fill: '#5B6B80', maxLines: 1, valign: 'middle' }),
      text([72, 92, 330, 64], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 800, size: 40, letterSpacing: -0.02, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      widget([400, 36, 360, 128], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 112, letterSpacing: -0.03, fill: ref('ink'), align: 'right', config: countdown() }),
      rect([72, 158, 640, 4], { fill: alpha('#3D7BFF', 0.14), radius: 2, innerShadow: innerShadow('#1D2A3A33', { blur: 4, y: 1 }) }),
      rect([72, 158, 640, 4], { fill: linear(0, [0, '#3D7BFF00'], [0.45, ref('primary')], [0.55, ref('accent')], [1, '#3D7BFF00']), radius: 2, glow: glow(ref('primary'), { blur: 10, opacity: 0.5 }), animation: anim('marquee', { duration: 3200, loop: true, easing: 'linear' }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 2. cyberpunk countdown */

function cyberCountdown() {
  const kit = kitOf('cyberpunk', '#0A0614', '#EAF6FF', '#FF2E88', '#2EF2FF', 'Orbitron');
  const W = 800;
  const H = 200;
  const plate: Box = [20, 20, W - 40, H - 40];
  return wtemplate({
    id: 'widget-cyber-countdown',
    name: 'Uplink',
    style: 'cyberpunk',
    description: 'Neon countdown in a cut-corner glass plate, with glowing Orbitron digits, a glitching label and a light sweep every few seconds.',
    tags: ['obs countdown timer', 'cyberpunk', 'neon', 'starting soon'],
    w: W,
    h: H,
    fields: [...countdownFields('Uplink in', 'Online', 10), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'ink', 'displayFont'])],
    layers: [
      poly(plate, chamferPts(plate[2], plate[3], 28, ['tl', 'br']), { fill: '#0A0614D9', stroke: { color: ref('primary'), width: 3, position: 'center' }, shadow: { color: '#FF2E88', blur: 22 }, innerShadow: innerShadow('#000000aa', { blur: 18, y: 5 }) }),
      pattern([44, 30, W - 88, H - 60], 'scanlines', { color: '#2EF2FF14', spacing: 5, size: 1.5 }),
      rect([44, 30, 180, H - 60], { fill: linear(0, [0, '#2EF2FF00'], [0.5, '#2EF2FF2E'], [1, '#2EF2FF00']), animation: sweepAnim({ duration: 4200, intensity: 0.8 }) }),
      text([60, 48, 300, 34], '{{title}}', { id: 'title', name: 'Label', font: 'JetBrains Mono', weight: 700, size: 22, letterSpacing: 0.24, transform: 'uppercase', fill: ref('accent'), maxLines: 1, valign: 'middle', animation: anim('glitch', { duration: 3000, loop: true, intensity: 0.6 }) }),
      text([60, 112, 300, 34], '//@{{handle}}', { id: 'handle', name: 'Handle', font: 'JetBrains Mono', weight: 400, size: 20, fill: '#EAF6FF99', maxLines: 1, valign: 'middle' }),
      rect([60, 92, 120, 3], { fill: ref('primary') }),
      widget([330, 40, 420, 120], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 96, fill: ref('ink'), align: 'right', shadow: { color: '#2EF2FF', blur: 18 }, config: countdown() }),
      vec([W - 74, H - 54, 30, 14], 'M0 0H60L100 100H40Z', [0, 0, 100, 100], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 12 }), animation: anim('blink', { duration: 1400, loop: true }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 3. retro arcade countdown */

function retroCountdown() {
  const kit = kitOf('retro-arcade', '#100820', '#FFFFFF', '#FFD23F', '#3DDCFF', 'Press Start 2P');
  const W = 800;
  const H = 200;
  return wtemplate({
    id: 'widget-retro-countdown',
    name: 'Insert Coin',
    style: 'retro-arcade',
    description: 'Arcade countdown in a pixel frame: Press Start 2P digits, a blinking INSERT COIN label and a spinning coin on a dark CRT plate.',
    tags: ['obs countdown timer', 'retro', 'pixel', 'arcade'],
    w: W,
    h: H,
    fields: [...countdownFields('Insert coin', 'Ready!', 5), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'ink', 'displayFont'])],
    layers: [
      rect([16, 16, W - 32, H - 32], { fill: '#100820E6', innerShadow: innerShadow('#000000aa', { blur: 24, y: 0 }) }),
      pattern([16, 16, W - 32, H - 32], 'scanlines', { color: '#00000066', spacing: 4, size: 2 }),
      pixelFrame([16, 16, W - 32, H - 32], ref('accent'), 8),
      pixelFrame([32, 32, W - 64, H - 64], '#FF4D8D', 4),
      pixelSprite([56, 64, 56, 56], SPRITES.coin, ref('primary'), { glow: glow(ref('primary'), { blur: 14, opacity: 0.7 }), animation: anim('pulse', { duration: 900, loop: true, intensity: 0.8 }) }),
      text([132, 58, 300, 30], '{{title}}', { id: 'title', name: 'Label', font: D, size: 20, fill: ref('primary'), maxLines: 1, valign: 'middle', transform: 'uppercase', animation: anim('blink', { duration: 1200, loop: true }) }),
      text([132, 108, 300, 30], '1P @{{handle}}', { id: 'handle', name: 'Handle', font: D, size: 14, fill: ref('accent'), maxLines: 1, valign: 'middle', transform: 'uppercase' }),
      widget([420, 52, 340, 96], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 60, fill: ref('ink'), align: 'right', shadow: { color: '#FF4D8D', blur: 0, x: 5, y: 5 }, config: countdown() }),
    ],
  });
}

/* ------------------------------------------------------------------ 4. cozy goal (free) */

const LEAF = 'M50 0C82 18 94 58 52 100C50 70 50 40 50 0Z M48 0C16 18 6 58 48 100C50 70 50 40 48 0Z';

function cozyGoal() {
  const kit = kitOf('cozy', '#F6EADB', '#5B3A29', '#F29E4C', '#7E9A6B', 'Fredoka');
  const W = 800;
  const H = 180;
  return wtemplate({
    id: 'widget-cozy-goal',
    name: 'Little Goal',
    style: 'cozy',
    description: 'Goal bar on a cream pill with a sprig of leaves, a pulsing heart and a rounded progress bar. Update the current number while you’re live.',
    tags: ['free stream goal widget', 'follower goal', 'cozy', 'browser source', 'free'],
    tier: 'free',
    w: W,
    h: H,
    fields: [...goalFields('Follower goal'), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'ink', 'displayFont'])],
    layers: [
      rect([20, 30, W - 40, H - 50], { fill: '#FFF8EE', radius: 60, shadow: { color: '#5B3A2938', blur: 22, y: 8 }, bevel: bevel({ intensity: 0.12, size: 1, light: '#FFFFFF', shadow: '#5B3A29' }) }),
      vec([W - 120, 4, 64, 64], LEAF, [0, 0, 100, 100], { fill: ref('accent'), rotation: 28 }),
      vec([W - 160, 14, 48, 48], LEAF, [0, 0, 100, 100], { fill: '#A9BF8E', rotation: -24 }),
      ellipse([50, 60, 70, 70], { fill: ref('primary'), glow: glow(ref('primary'), { blur: 16, opacity: 0.5 }) }),
      pixelSprite([67, 79, 36, 34], SPRITES.heart, '#FFFFFF', { animation: anim('pulse', { duration: 1600, loop: true, intensity: 0.9 }) }),
      widget([144, 56, W - 210, 86], 'goal-bar', { id: 'goal', name: 'Goal bar', font: D, weight: 700, size: 34, fill: ref('ink'), accent: ref('primary'), track: '#5B3A291F', align: 'left', config: goalConfig(true) }),
      rect([144, 56 + 86 - 29, W - 210, 12], { fill: linear(0, [0, '#FFFFFF00'], [0.5, '#FFFFFF66'], [1, '#FFFFFF00']), radius: 6, opacity: 0.8, animation: anim('marquee', { duration: 3600, loop: true, easing: 'linear' }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 5. tactical goal */

function tacticalGoal() {
  const kit = kitOf('tactical', '#1A1D16', '#E8E4D8', '#C6FF3D', '#FF8A1F', 'Bebas Neue', true, true);
  const W = 800;
  const H = 180;
  return wtemplate({
    id: 'widget-tactical-goal',
    name: 'Objective',
    style: 'tactical',
    description: 'Goal tracker on a bracketed plate with a mono label, tick marks and a progress bar with a slow scan line. Use it for sub, follower or donation goals.',
    tags: ['stream goal widget', 'sub goal', 'tactical', 'hud'],
    w: W,
    h: H,
    fields: [...goalFields('Objective: sub goal', 50), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    layers: [
      rect([20, 20, W - 40, H - 40], { fill: alpha('#1A1D16', 0.88), stroke: { color: '#E8E4D833', width: 1.5, position: 'center' }, shadow: softShadow('#00000080', { blur: 20, y: 8 }), bevel: bevel({ intensity: 0.2, size: 1, light: '#E8E4D8', shadow: '#000000' }) }),
      brackets([12, 12, W - 24, H - 24], ref('primary'), 26, 3, { animation: anim('shimmer', { duration: 2400, loop: true, intensity: 0.8 }) }),
      ...hazard([20, 20, 120, 10], ref('accent'), '#1A1D16', 14),
      text([44, 40, 500, 26], 'OBJ-01 // @{{handle}}', { id: 'tag', name: 'Tag', font: 'JetBrains Mono', weight: 700, size: 15, letterSpacing: 0.18, fill: '#E8E4D899', maxLines: 1, valign: 'middle' }),
      widget([44, 70, W - 88, 76], 'goal-bar', { id: 'goal', name: 'Goal bar', font: D, size: 40, fill: ref('ink'), accent: ref('primary'), track: '#E8E4D81A', align: 'left', transform: 'uppercase', letterSpacing: 0.02, config: goalConfig(true) }),
      rect([44, 70 + 76 - 26, 140, 26], { fill: linear(0, [0, '#C6FF3D00'], [0.5, '#FFFFFF55'], [1, '#C6FF3D00']), animation: sweepAnim({ duration: 3000, intensity: 0.7 }), opacity: 0.7 }),
      ticks([44, H - 30, W - 88, 8], '#E8E4D84D', 40, { every: 10 }),
    ],
  });
}

/* ------------------------------------------------------------------ 6. competitive fps goal */

function fpsGoal() {
  const kit = kitOf('competitive-fps', '#0D0F12', '#F2F2EE', '#FF3B3B', '#FFB020', 'Russo One', true, true);
  const W = 800;
  const H = 160;
  return wtemplate({
    id: 'widget-fps-goal',
    name: 'Clutch',
    style: 'competitive-fps',
    description: 'Slanted goal plate with a red tab, a Russo One label and a hard-edged progress bar with a moving glint.',
    tags: ['stream goal widget', 'fps', 'esports', 'sub goal'],
    w: W,
    h: H,
    fields: [...goalFields('Sub goal', 25), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    layers: [
      poly([20, 24, W - 40, H - 48], slantPts(W - 40, 28), { fill: '#0D0F12E6', stroke: { color: '#F2F2EE26', width: 1.5, position: 'center' }, shadow: softShadow('#00000099', { blur: 20, y: 8 }) }),
      poly([20, 24, 170, H - 48], slantPts(170, 28), { fill: ref('primary'), glow: glow(ref('primary'), { blur: 14, opacity: 0.6 }) }),
      text([46, 24, 130, H - 48], 'GOAL', { font: D, size: 34, fill: '#0D0F12', maxLines: 1, valign: 'middle', align: 'center', skewX: 10, locked: true }),
      widget([210, 38, W - 310, 84], 'goal-bar', { id: 'goal', name: 'Goal bar', font: 'Chakra Petch', weight: 700, size: 30, fill: ref('ink'), accent: ref('primary'), track: '#F2F2EE1F', align: 'left', transform: 'uppercase', config: goalConfig(true) }),
      rect([210, 38 + 84 - 29, 90, 29], { fill: linear(0, [0, '#FFFFFF00'], [0.5, '#FFFFFF59'], [1, '#FFFFFF00']), animation: sweepAnim({ duration: 2600, intensity: 0.8 }) }),
      rect([W - 64, 30, 6, H - 60], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 12 }), animation: anim('blink', { duration: 1000, loop: true }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 7. dark editorial socials rotator */

function editorialSocials() {
  const kit = kitOf('dark-editorial', '#0B0B0C', '#EDE7DA', '#C6FF3D', '#D9C9A3', 'Fraunces', false, true);
  const W = 640;
  const H = 120;
  return wtemplate({
    id: 'widget-editorial-socials',
    name: 'Byline',
    style: 'dark-editorial',
    description: 'Black plate that cycles through your socials in an italic serif, with a small “Follow” label and an acid-green rule. Handles come from your brand vault.',
    tags: ['social rotator', 'socials widget', 'editorial', 'browser source'],
    w: W,
    h: H,
    fields: [brandField.socials(), brandField.handle(), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    layers: [
      rect([10, 10, W - 20, H - 20], { fill: alpha('#0B0B0C', 0.9), stroke: { color: '#EDE7DA33', width: 1, position: 'center' }, shadow: softShadow('#00000080', { blur: 22, y: 8 }) }),
      rect([10, 10, 6, H - 20], { fill: ref('primary'), glow: glow(ref('primary'), { blur: 10, opacity: 0.4 }) }),
      text([40, 22, 140, 28], 'Follow', { font: 'JetBrains Mono', size: 15, letterSpacing: 0.16, transform: 'uppercase', fill: ref('accent'), maxLines: 1, valign: 'middle', locked: true }),
      rect([40, 54, 90, 1], { fill: '#EDE7DA59' }),
      text([40, 62, 140, 28], 'No. 01', { font: 'JetBrains Mono', size: 13, letterSpacing: 0.16, fill: '#EDE7DA80', maxLines: 1, valign: 'middle', locked: true, animation: anim('shimmer', { duration: 3000, loop: true }) }),
      widget([180, 16, W - 210, H - 32], 'rotator', { id: 'socials', name: 'Socials', font: D, weight: 400, size: 40, fill: ref('ink'), align: 'left', config: { items: ref('socials'), intervalMs: 4500, transition: 'slide' } }),
    ],
  });
}

/* ------------------------------------------------------------------ 8. tactical ticker */

function tacticalTicker() {
  const kit = kitOf('tactical', '#1A1D16', '#E8E4D8', '#C6FF3D', '#FF8A1F', 'Bebas Neue', true, true);
  const W = 1920;
  const H = 80;
  return wtemplate({
    id: 'widget-tactical-ticker',
    name: 'Intel Feed',
    style: 'tactical',
    description: 'Full-width lower-third ticker with an INTEL tab, announcements scrolling in mono capitals, hazard stripes at both ends and a clock.',
    tags: ['stream ticker', 'lower third', 'tactical', 'announcements'],
    label: 'Lower third 1920×80',
    w: W,
    h: H,
    fields: [
      F.list('items', 'Ticker messages', ['New video every Tuesday', 'Squad night Friday 8PM', 'Use !discord to join the server', 'Thanks for the support'], { help: 'One message per line.' }),
      F.text('tab', 'Tab label', 'Intel', { maxLength: 10 }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    layers: [
      rect([0, 8, W, H - 16], { fill: alpha('#1A1D16', 0.92) }),
      rect([0, 8, W, 2], { fill: '#E8E4D833' }),
      rect([0, H - 10, W, 2], { fill: '#E8E4D833' }),
      ...hazard([0, 8, 36, H - 16], ref('accent'), '#1A1D16', 14),
      rect([36, 8, 210, H - 16], { fill: ref('primary'), bevel: bevel({ intensity: 0.22, size: 1, light: '#FFFFFF', shadow: '#1A1D16' }) }),
      text([36, 8, 210, H - 16], '{{tab}}', { id: 'tab', name: 'Tab label', font: D, size: 44, letterSpacing: 0.06, transform: 'uppercase', fill: '#1A1D16', align: 'center', maxLines: 1, valign: 'middle' }),
      ellipse([262, 34, 12, 12], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 10 }), animation: anim('blink', { duration: 1200, loop: true }) }),
      widget([290, 8, W - 290 - 300, H - 16], 'ticker', { id: 'ticker', name: 'Ticker', font: 'JetBrains Mono', weight: 700, size: 24, letterSpacing: 0.08, fill: ref('ink'), transform: 'uppercase', config: { items: ref('items'), speed: 90, separator: '   ///   ' } }),
      rect([W - 300, 8, 2, H - 16], { fill: '#E8E4D833' }),
      widget([W - 290, 8, 230, H - 16], 'clock', { id: 'clock', name: 'Clock', font: D, size: 44, fill: ref('ink'), align: 'center', config: { format: '24h' } }),
      ...hazard([W - 36, 8, 36, H - 16], ref('accent'), '#1A1D16', 14),
    ],
  });
}

/* ------------------------------------------------------------------ 9. vaporwave ticker */

function vaporTicker() {
  const kit = kitOf('vaporwave', '#1B0B3A', '#FFFFFF', '#FF71CE', '#01CDFE', 'Archivo Black');
  const W = 1920;
  const H = 80;
  return wtemplate({
    id: 'widget-vapor-ticker',
    name: 'Night Drive',
    style: 'vaporwave',
    description: 'Lower-third ticker on a sunset gradient, with a chrome “Now” tab and a neon grid drifting under your messages.',
    tags: ['stream ticker', 'lower third', 'vaporwave', 'synthwave'],
    label: 'Lower third 1920×80',
    w: W,
    h: H,
    fields: [
      F.list('items', 'Ticker messages', ['Chill stream all night', 'Requests open in chat', 'Follow for the next drive', 'Lo-fi and good vibes only'], { help: 'One message per line.' }),
      F.text('tab', 'Tab label', 'Now', { maxLength: 10 }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'displayFont']),
    ],
    layers: [
      rect([0, 6, W, H - 12], { fill: linear(0, [0, '#1B0B3AE6'], [0.5, '#3B1466E6'], [1, '#1B0B3AE6']) }),
      pattern([0, 6, W, H - 12], 'grid', { color: '#FF71CE26', spacing: 40, size: 1, animation: anim('marquee', { duration: 12000, loop: true, easing: 'linear' }) }),
      rect([0, 6, W, 3], { fill: linear(0, [0, ref('primary')], [1, ref('accent')]), glow: glow(ref('primary'), { blur: 12, opacity: 0.6 }) }),
      rect([0, H - 9, W, 3], { fill: linear(0, [0, ref('accent')], [1, ref('primary')]), glow: glow(ref('accent'), { blur: 12, opacity: 0.6 }) }),
      rect([40, 14, 200, H - 28], { fill: linear(90, [0, '#FFFFFF'], [0.48, '#B9E9FF'], [0.52, '#3B2A8C'], [1, '#FF9BE0']), radius: 6, bevel: bevel({ intensity: 0.3, size: 1.5, light: '#FFFFFF', shadow: '#1B0B3A' }) }),
      text([40, 14, 200, H - 28], '{{tab}}', { id: 'tab', name: 'Tab label', font: D, size: 34, letterSpacing: 0.04, transform: 'uppercase', fill: '#1B0B3A', align: 'center', maxLines: 1, valign: 'middle' }),
      widget([270, 6, W - 300, H - 12], 'ticker', { id: 'ticker', name: 'Ticker', font: 'Space Grotesk', weight: 700, size: 28, fill: '#FFFFFF', shadow: { color: '#FF71CE', blur: 10 }, config: { items: ref('items'), speed: 70, separator: '   •   ' } }),
    ],
  });
}

/* ------------------------------------------------------------------ 10. fps BRB / starting mini timer */

function fpsBrb() {
  const kit = kitOf('competitive-fps', '#0D0F12', '#F2F2EE', '#FF3B3B', '#FFB020', 'Russo One', true, true);
  const W = 640;
  const H = 220;
  return wtemplate({
    id: 'widget-fps-brb',
    name: 'Timeout',
    style: 'competitive-fps',
    description: 'Small timer for the corner of any scene, with three modes: starting soon, be right back and live. The label, countdown and live dot change with the mode.',
    tags: ['brb timer', 'be right back', 'starting soon timer', 'obs countdown timer', 'fps'],
    w: W,
    h: H,
    fields: [
      F.select(
        'mode',
        'Mode',
        [
          { value: 'starting', label: 'Starting soon' },
          { value: 'brb', label: 'Be right back' },
          { value: 'live', label: 'Now live' },
        ],
        'brb',
        { starting: { title: 'Starting soon', showCountdown: true }, brb: { title: 'Be right back', showCountdown: true }, live: { title: 'Now live', showCountdown: false } },
        { help: 'Picking a mode sets the label and shows or hides the timer.' },
      ),
      F.text('title', 'Label', 'Be right back', { maxLength: 24 }),
      F.toggle('showCountdown', 'Show timer', true, { group: 'widget' }),
      F.datetime('countdownTarget', 'Count down to', '', { help: 'Leave empty to count down the minutes below from when OBS loads the source.' }),
      F.number('countdownMinutes', 'Minutes', 5, { group: 'widget', min: 1, max: 120 }),
      F.text('endText', 'Text at zero', 'Back now', { group: 'widget', maxLength: 16 }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    layers: [
      poly([20, 20, W - 40, H - 40], chamferPts(W - 40, H - 40, 26, ['tl', 'br']), { fill: '#0D0F12EB', stroke: { color: '#F2F2EE26', width: 1.5, position: 'center' }, shadow: softShadow('#00000099', { blur: 22, y: 8 }) }),
      poly([20, 20, W - 40, 56], chamferPts(W - 40, 56, 26, ['tl']), { fill: ref('primary'), bevel: bevel({ intensity: 0.22, size: 1, light: '#FFFFFF', shadow: '#0D0F12' }) }),
      text([60, 20, W - 200, 56], '{{title}}', { id: 'title', name: 'Label', font: D, size: 32, fill: '#0D0F12', transform: 'uppercase', maxLines: 1, valign: 'middle', skewX: 10 }),
      ellipse([W - 92, 38, 20, 20], { fill: '#0D0F12', animation: anim('blink', { duration: 1000, loop: true }), visibleWhen: 'mode=live' }),
      text([W - 160, 20, 60, 56], 'REC', { font: 'Chakra Petch', weight: 700, size: 20, fill: '#0D0F12', align: 'right', maxLines: 1, valign: 'middle', locked: true, visibleWhen: 'mode=live' }),
      widget([60, 84, W - 120, 100], 'countdown', { id: 'countdown', name: 'Countdown', font: D, size: 88, fill: ref('ink'), align: 'left', config: countdown(), visibleWhen: 'showCountdown' }),
      text([60, 84, W - 120, 100], '@{{handle}}', { id: 'liveHandle', name: 'Handle (live)', font: D, size: 60, fill: ref('ink'), maxLines: 1, valign: 'middle', visibleWhen: '!showCountdown' }),
      segments([W - 200, H - 52, 140, 10], ref('accent'), 5, 6, { animation: anim('shimmer', { duration: 1600, loop: true, intensity: 1 }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 11. minimal session timer badge */

function minimalSession() {
  const kit = kitOf('minimalist', '#F4F3EF', '#111111', '#C6FF3D', '#8C8C86', 'Space Grotesk', true);
  const W = 480;
  const H = 120;
  return wtemplate({
    id: 'widget-minimal-session',
    name: 'Uptime',
    style: 'minimalist',
    description: 'Small off-white badge with a pulsing dot that shows how long you’ve been live. It counts from when OBS loads the source, or from a start time you set.',
    tags: ['session timer', 'uptime', 'live timer', 'minimal'],
    w: W,
    h: H,
    fields: [
      F.text('title', 'Label', 'Live for', { maxLength: 16 }),
      F.datetime('startedAt', 'Stream started at', '', { help: 'Leave empty to count from when OBS loads the source.' }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    layers: [
      rect([12, 12, W - 24, H - 24], { fill: ref('bg'), radius: (H - 24) / 2, stroke: { color: '#11111126', width: 1.5, position: 'center' }, shadow: { color: '#0000002E', blur: 16, y: 4 } }),
      ellipse([44, 48, 24, 24], { fill: ref('primary'), stroke: { color: '#111111', width: 1.5, position: 'center' }, glow: glow(ref('primary'), { blur: 8, opacity: 0.4 }), animation: anim('pulse', { duration: 1800, loop: true, intensity: 1 }) }),
      text([88, 30, 140, 30], '{{title}}', { id: 'title', name: 'Label', font: D, weight: 500, size: 18, letterSpacing: 0.06, transform: 'uppercase', fill: ref('accent'), maxLines: 1, valign: 'middle' }),
      text([88, 60, 160, 30], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 500, size: 16, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      widget([236, 24, W - 270, 72], 'session-timer', { id: 'timer', name: 'Session timer', font: D, weight: 500, size: 46, letterSpacing: -0.02, fill: ref('ink'), align: 'right', config: { startedAt: ref('startedAt'), format: 'hh:mm:ss' } }),
    ],
  });
}

/* ------------------------------------------------------------------ 12. cozy chat questions (free) */

function cozyQuestions() {
  const kit = kitOf('cozy', '#F6EADB', '#5B3A29', '#F29E4C', '#7E9A6B', 'Fredoka');
  const W = 1400;
  const H = 240;
  const paper: Box = [24, 28, W - 48, H - 52];
  return wtemplate({
    id: 'widget-cozy-questions',
    name: 'Pop Quiz',
    style: 'cozy',
    description:
      'A sheet of lined paper that asks your chat a question. While the source is live, AI writes fresh questions on the topic you pick and a new one appears every few seconds; your own backup list shows when AI is off.',
    tags: ['chat questions widget', 'ask chat', 'icebreaker', 'question of the day', 'browser source'],
    w: W,
    h: H,
    fields: [
      F.select(
        'topic',
        'Question topic',
        [
          { value: 'icebreakers', label: 'Icebreakers' },
          { value: 'would-you-rather', label: 'Would you rather' },
          { value: 'gaming', label: 'Gaming' },
          { value: 'this-or-that', label: 'This or that' },
          { value: 'hot-takes', label: 'Hot takes' },
          { value: 'custom', label: 'My own topic' },
        ],
        'icebreakers',
        undefined,
        { group: 'widget', help: 'AI writes fresh questions on this topic while the source is live in OBS.' },
      ),
      F.text('customTopic', 'My topic', '', { group: 'widget', maxLength: 120, help: 'Used with “My own topic”, for example “cooking fails”.' }),
      F.number('intervalSec', 'Seconds per question', 25, { group: 'widget', min: 5, max: 300 }),
      F.list('fallbacks', 'Backup questions', ['What game should I try next?', 'Best snack while gaming?', 'What was your first ever game?', 'Controller or keyboard, and why?'], {
        help: 'One per line. Shown until AI questions arrive, and whenever AI is unavailable.',
      }),
      F.text('title', 'Label', 'Chat, answer this', { maxLength: 28 }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'ink', 'displayFont']),
    ],
    layers: [
      rect(paper, { fill: '#FFFDF6', radius: 6, shadow: { color: '#5B3A2938', blur: 20, y: 8 }, rotation: -0.6 }),
      pattern([paper[0] + 8, paper[1] + 58, paper[2] - 16, paper[3] - 70], 'scanlines', { color: '#9DB8D94D', spacing: 44, size: 2 }),
      rect([128, paper[1] + 8, 3, paper[3] - 16], { fill: alpha('#E06B5C', 0.55) }),
      rect([Math.round(W / 2) - 70, 10, 140, 34], { fill: alpha('#F29E4C', 0.45), rotation: -2 }),
      text([152, paper[1] + 14, 520, 40], '{{title}}', { id: 'title', name: 'Label', font: 'JetBrains Mono', weight: 700, size: 24, letterSpacing: 0.14, transform: 'uppercase', fill: ref('accent'), maxLines: 1, valign: 'middle' }),
      text([W - 320, paper[1] + 14, 260, 40], '@{{handle}}', { id: 'handle', name: 'Handle', font: D, weight: 500, size: 24, fill: alpha('#5B3A29', 0.55), align: 'right', maxLines: 1, valign: 'middle' }),
      widget([152, paper[1] + 64, W - 340, 110], 'prompt', {
        id: 'question',
        name: 'Question',
        font: D,
        weight: 500,
        size: 56,
        fill: ref('ink'),
        align: 'left',
        config: { items: ref('fallbacks'), intervalSec: ref('intervalSec'), topic: ref('topic'), customTopic: ref('customTopic'), transition: 'fade' },
      }),
      ellipse([W - 150, H - 130, 66, 66], { fill: ref('primary'), animation: anim('float', { duration: 3200, loop: true, intensity: 0.5 }) }),
      text([W - 150, H - 130, 66, 66], '?', { font: D, weight: 700, size: 44, fill: '#FFFDF6', align: 'center', maxLines: 1, valign: 'middle', locked: true, animation: anim('float', { duration: 3200, loop: true, intensity: 0.5 }) }),
    ],
  });
}

/* ------------------------------------------------------------------ 13. japanese streetwear clock + date stamp */

function jpClock() {
  const kit = kitOf('japanese-streetwear', '#F1EDE4', '#111111', '#E63B2E', '#2340D9', 'Dela Gothic One');
  const W = 560;
  const H = 180;
  return wtemplate({
    id: 'widget-jp-clock',
    name: 'Jikan',
    style: 'japanese-streetwear',
    description: 'Clock and date in a poster style: bold time, a red hanko block and a date line. Set your time zone so viewers see your local time.',
    tags: ['obs clock', 'date stamp', 'japanese', 'streetwear'],
    w: W,
    h: H,
    fields: [
      F.text('timezone', 'Time zone', '', { group: 'widget', help: 'A time zone name such as America/New_York or Asia/Tokyo. Leave it empty to use the clock of the computer running OBS.' }),
      F.select('clockFormat', 'Clock format', [{ value: '24h', label: '24-hour' }, { value: '12h', label: '12-hour' }], '24h', undefined, { group: 'widget' }),
      F.text('jp', 'Stamp text', '時間', { maxLength: 4 }),
      brandField.handle(),
      ...styleFields(kit, ['primary', 'accent', 'displayFont']),
    ],
    layers: [
      rect([20, 20, W - 40, H - 40], { fill: '#F1EDE4', shadow: { color: '#11111159', blur: 0, x: 8, y: 8 } }),
      rect([20, 20, W - 40, H - 40], { stroke: { color: '#111111', width: 3, position: 'center' } }),
      rect([36, 36, 110, 108], { fill: ref('primary'), bevel: bevel({ intensity: 0.26, size: 1.5, light: '#FFFFFF', shadow: '#7A1810' }) }),
      text([36, 36, 110, 108], '{{jp}}', { id: 'jp', name: 'Stamp text', font: 'Dela Gothic One', size: 42, lineHeight: 1.0, fill: '#F1EDE4', align: 'center', maxLines: 2, valign: 'middle' }),
      widget([166, 32, W - 210, 80], 'clock', { id: 'clock', name: 'Clock', font: D, size: 72, fill: '#111111', align: 'left', config: { format: ref('clockFormat'), timezone: ref('timezone') } }),
      rect([166, 116, W - 210, 3], { fill: '#111111' }),
      widget([166, 122, W - 300, 34], 'clock', { id: 'date', name: 'Date', font: 'Space Mono', weight: 700, size: 20, letterSpacing: 0.1, transform: 'uppercase', fill: '#111111', align: 'left', config: { format: 'date', timezone: ref('timezone') } }),
      rect([W - 124, 128, 64, 20], { fill: ref('accent'), glow: glow(ref('accent'), { blur: 10, opacity: 0.6 }), animation: anim('shimmer', { duration: 2600, loop: true }) }),
      text([W - 124, 128, 64, 20], 'LIVE', { font: 'Space Mono', weight: 700, size: 13, fill: '#FFFFFF', align: 'center', maxLines: 1, valign: 'middle', locked: true }),
    ],
  });
}

export const templates = [
  cleanCountdown(),
  cyberCountdown(),
  retroCountdown(),
  cozyGoal(),
  tacticalGoal(),
  fpsGoal(),
  editorialSocials(),
  tacticalTicker(),
  vaporTicker(),
  fpsBrb(),
  minimalSession(),
  cozyQuestions(),
  jpClock(),
];

void radial;
