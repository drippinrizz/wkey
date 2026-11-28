/**
 * CLEAN PROFESSIONAL — sponsor-safe layouts that read in a boardroom.
 * White and slate surfaces, navy type, cobalt primary, warm coral accent. Inter Tight + Space Grotesk.
 */
import {
  F, GUIDES, BANNER_SIZES, CLOSING_SIZES, SAMPLE, alpha, anim, artboard, bevel, brandField, countdownConfig, enter, glowPulse, grain, image, innerShadow, linear, panelFields, panelIcons,
  pattern, rect, ref, rotatorConfig, screenFields, sheen, styleFields, template, text, vec, vignette, widget, ICONS, type Box, type Obj, type StyleKit,
} from '../kit';

export const kit: StyleKit = {
  key: 'clean-professional',
  palette: { bg: '#FFFFFF', ink: '#1D2A3A', primary: '#3D7BFF', accent: '#FF6B3D' },
  display: 'Inter Tight',
  body: 'Inter Tight',
  bindDisplay: true,
  bindSurface: false,
};

const D = ref('displayFont');
const BODY = 'Inter Tight';
const LABEL = 'Space Grotesk';
const SLATE = '#F2F4F8';
const MUTED = '#5B6B80';
const soft = { color: '#1D2A3A1F', blur: 40, x: 0, y: 14 };
/** Light crisp edge for raised white cards. */
const lightBevel = bevel({ intensity: 0.12, light: '#FFFFFF', shadow: '#1D2A3A22' });
/** Recessed shadow for inset wells (partner slots, inputs). */
const well = innerShadow('#1D2A3A26', { blur: 14, y: 4 });
/** Shared crisp depth for the opaque artboards: faint neutral grain + faint vignette. */
const GRAIN = grain({ type: 'grain', intensity: 0.2, scale: 1, opacity: 0.35 });
const VIG = vignette({ color: '#1D2A3A', intensity: 0.16, size: 0.52 });
const DEPTH = { vignette: VIG, texture: GRAIN };

const card = (b: Box, o: Obj = {}) => rect(b, { fill: ref('bg'), radius: 20, shadow: soft, bevel: lightBevel, ...o });
const pill = (b: Box, s: string, o: Obj = {}): Obj[] => [
  rect(b, { fill: ref('primary'), radius: b[3] / 2 }),
  text([b[0] + 16, b[1], b[2] - 32, b[3]], s, { font: LABEL, weight: 700, size: 20, fill: '#FFFFFF', letterSpacing: 0.08, transform: 'uppercase', align: 'center', valign: 'middle', maxLines: 1, ...o }),
];
const label = (b: Box, s: string, o: Obj = {}) => text(b, s, { font: LABEL, weight: 700, size: 16, fill: MUTED, letterSpacing: 0.12, transform: 'uppercase', maxLines: 1, valign: 'middle', locked: true, ...o });

/* ------------------------------------------------------------------ thumbnail: BRIEFING */

function thumb() {
  const W = 1280;
  const H = 720;
  return template({
    id: 'thumb-clean-briefing',
    name: 'Briefing',
    kind: 'thumbnail',
    style: 'clean-professional',
    description: 'High-contrast thumbnail for guides, reviews and sponsored videos, with a rounded photo card, a number badge, a category pill and an underlined headline.',
    tags: ['tutorial', 'guide', 'review', 'sponsored', 'clean'],
    fields: [
      F.text('title', 'Headline', 'The settings pros actually use', { maxLength: 48 }),
      F.text('tag', 'Category', 'GUIDE', { maxLength: 14 }),
      F.text('badge', 'Badge number', '7', { maxLength: 3 }),
      F.text('badgeLabel', 'Badge label', 'TIPS', { maxLength: 8 }),
      F.image('photo', 'Photo', SAMPLE.studio),
      F.toggle('showCutout', 'Add a cutout photo', false, { help: 'Off by default: the photo card reads finished on its own. Turn it on to drop a transparent PNG of you in front of the card.' }),
      F.image('cutout', 'Cutout photo', '', { help: 'A transparent PNG of you works best.' }),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([0, 0, W, H], { fill: SLATE }),
          pattern([0, 0, W, H], 'dots', { color: '#1D2A3A14', spacing: 28, size: 1.6 }),
          card([680, 60, 560, 600], { radius: 28 }),
          image([696, 76, 528, 568], ref('photo'), { id: 'photo', name: 'Photo', mask: 'rounded', radius: 20 }),
          sheen([696, 76, 528, 568], { color: '#FFFFFF', strength: 0.22, band: 0.1, intensity: 0.4, duration: 6000, delay: 400 }),
          image([740, 150, 470, 494], ref('cutout'), { id: 'cutout', name: 'Cutout', fit: 'contain', focusY: 1, visibleWhen: 'showCutout', shadow: { color: '#1D2A3A55', blur: 30, y: 10 } }),
          rect([1060, 40, 160, 160], { fill: ref('accent'), radius: 80, shadow: soft }),
          text([1060, 58, 160, 90], '{{badge}}', { id: 'badge', name: 'Badge number', font: D, weight: 800, size: 84, fill: '#FFFFFF', align: 'center', valign: 'middle', maxLines: 1 }),
          text([1060, 138, 160, 30], '{{badgeLabel}}', { id: 'badgeLabel', name: 'Badge label', font: LABEL, weight: 700, size: 20, fill: '#FFFFFF', align: 'center', letterSpacing: 0.1, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
          ...pill([64, 96, 170, 52], '{{tag}}', { id: 'tag', name: 'Category' }),
          text([60, 166, 590, 410], '{{title}}', { id: 'title', name: 'Headline', font: D, weight: 800, size: 96, lineHeight: 1.0, letterSpacing: -0.02, fill: ref('ink'), maxLines: 4, valign: 'middle' }),
          rect([64, 612, 120, 10], { fill: ref('primary'), radius: 5 }),
          rect([194, 612, 30, 10], { fill: ref('accent'), radius: 5 }),
        ],
        { label: 'YouTube 16:9', platforms: ['youtube'], background: ref('bg'), ...DEPTH, guides: [GUIDES.ytTimestamp(W, H)] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: STUDIO */

function screens() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-clean-studio',
    name: 'Studio',
    kind: 'stream-screen',
    style: 'clean-professional',
    description: 'Six light screens with a large headline, a countdown card, rotating socials and an optional partner slot for a sponsor’s logo.',
    tags: ['starting soon', 'brb', 'sponsor', 'clean', 'professional'],
    fields: [
      ...screenFields({
        starting: { headline: 'Starting soon', subline: 'Settle in. We start in a few minutes.' },
        brb: { headline: 'Be right back', subline: 'Short break. Back in a moment.' },
        intermission: { headline: 'Intermission', subline: 'Quick reset before the next segment.' },
        'just-chatting': { headline: 'Just chatting', subline: 'Questions welcome. Drop them in chat.' },
        ending: { headline: 'Thanks for watching', subline: 'The stream is wrapping up. See you next time.' },
        offline: { headline: 'Currently offline', subline: 'Catch the next stream:' },
      }),
      F.toggle('showSponsor', 'Show partner slot', true),
      F.text('sponsorLabel', 'Partner label', 'Today’s partner', { maxLength: 24 }),
      F.image('sponsorLogo', 'Partner logo', SAMPLE.partnerLight, { help: 'Use a transparent PNG of a light logo. It sits on a dark panel.' }),
      brandField.name(),
      brandField.handle(),
      brandField.logo(),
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
          rect([0, 0, W, H], { fill: SLATE }),
          rect([1260, 0, 660, H], { fill: ref('ink') }),
          pattern([1260, 0, 660, H], 'dots', { color: '#FFFFFF12', spacing: 30, size: 1.6 }),
          sheen([1260, 0, 660, H], { color: '#FFFFFF', strength: 0.16, intensity: 0.45, duration: 6000, delay: 400 }),
          rect([1260, 0, 660, 8], { fill: ref('primary'), animation: glowPulse({ intensity: 0.4, duration: 3200 }) }),
          image([96, 84, 64, 64], ref('logo'), { id: 'logo', name: 'Logo', fit: 'contain' }),
          text([176, 80, 700, 40], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 800, size: 30, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          label([176, 120, 700, 28], 'LIVE ON @{{handle}}', { fill: ref('primary') }),
          text([90, 320, 1100, 380], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 800, size: 170, lineHeight: 0.98, letterSpacing: -0.03, fill: ref('ink'), maxLines: 2, valign: 'bottom' }),
          text([96, 720, 1000, 60], '{{subline}}', { id: 'subline', name: 'Subline', font: BODY, weight: 500, size: 36, fill: MUTED, maxLines: 1, valign: 'middle' }),
          text([96, 790, 1000, 70], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 800, size: 48, fill: ref('primary'), maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          // countdown card
          card([1360, 300, 460, 300], { visibleWhen: 'showCountdown' }),
          label([1400, 336, 380, 30], 'Starting in', { visibleWhen: 'showCountdown' }),
          widget([1390, 380, 400, 150], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 130, fill: ref('ink'), align: 'left', letterSpacing: -0.02, config: countdownConfig('Live now'), visibleWhen: 'showCountdown' }),
          rect([1400, 548, 120, 8], { fill: ref('primary'), radius: 4, visibleWhen: 'showCountdown' }),
          // clock when no countdown
          label([1360, 336, 460, 30], 'Local time', { fill: '#FFFFFF99', visibleWhen: '!showCountdown' }),
          widget([1350, 380, 480, 150], 'clock', { id: 'clock', name: 'Clock', font: D, weight: 800, size: 120, fill: '#FFFFFF', align: 'left', config: { format: '12h' }, visibleWhen: '!showCountdown' }),
          // partner
          label([1360, 690, 460, 30], '{{sponsorLabel}}', { fill: '#FFFFFF99', visibleWhen: 'showSponsor' }),
          rect([1360, 730, 460, 130], { fill: '#FFFFFF14', radius: 16, stroke: { color: '#FFFFFF33', width: 1.5, position: 'center' }, innerShadow: well, visibleWhen: 'showSponsor' }),
          image([1390, 750, 400, 90], ref('sponsorLogo'), { id: 'sponsorLogo', name: 'Partner logo', fit: 'contain', placeholder: 'Partner logo', visibleWhen: 'showSponsor' }),
          // socials
          rect([96, 940, 620, 64], { fill: '#FFFFFF', radius: 32, shadow: soft, bevel: lightBevel }),
          vec([120, 958, 28, 28], ICONS.person, [0, 0, 24, 24], { fill: ref('primary') }),
          widget([164, 944, 530, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 26, fill: ref('ink'), align: 'left', config: rotatorConfig(4000) }),
          label([1360, 968, 460, 30], 'STREAMING WITH WKEYCLUB', { fill: '#FFFFFF55', size: 14 }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ overlay: DESK */

function overlay() {
  const W = 1920;
  const H = 1080;
  const cam: Box = [1440, 600, 440, 330];
  return template({
    id: 'overlay-clean-desk',
    name: 'Desk',
    kind: 'overlay',
    style: 'clean-professional',
    description: 'A rounded 4:3 camera card with your name and title, a follower notification, a partner card and a socials pill. Works for gameplay, talk shows and sponsored segments.',
    tags: ['overlay', 'sponsor', 'professional', 'webcam', 'podcast'],
    fields: [
      brandField.name(),
      F.text('role', 'Title line', 'Host · Creator', { maxLength: 28 }),
      brandField.socials(),
      F.text('latestFollow', 'Latest follower', 'username', { group: 'widget' }),
      F.toggle('showSponsor', 'Show partner card', true),
      F.image('sponsorLogo', 'Partner logo', SAMPLE.partnerDark),
      ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
    ],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([cam[0] - 8, cam[1] - 8, cam[2] + 16, cam[3] + 16], { radius: 22, stroke: { color: '#FFFFFF', width: 8, position: 'center' }, shadow: soft }),
          rect([cam[0], cam[1] + cam[3] + 16, cam[2], 92], { fill: '#FFFFFF', radius: 16, shadow: soft, bevel: lightBevel }),
          rect([cam[0] + 20, cam[1] + cam[3] + 36, 8, 52], { fill: ref('primary'), radius: 4, animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          text([cam[0] + 44, cam[1] + cam[3] + 26, cam[2] - 64, 44], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 800, size: 32, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([cam[0] + 44, cam[1] + cam[3] + 66, cam[2] - 64, 30], '{{role}}', { id: 'role', name: 'Title line', font: BODY, weight: 500, size: 20, fill: MUTED, maxLines: 1, valign: 'middle' }),
          // follower toast
          rect([40, 40, 420, 76], { fill: '#FFFFFF', radius: 38, shadow: soft, bevel: lightBevel }),
          rect([52, 52, 52, 52], { fill: ref('primary'), radius: 26 }),
          vec([64, 64, 28, 28], ICONS.heart, [0, 0, 24, 24], { fill: '#FFFFFF' }),
          label([120, 46, 320, 28], 'Latest follower'),
          widget([120, 72, 320, 36], 'label', { id: 'follow', name: 'Latest follower', font: BODY, weight: 700, size: 24, fill: ref('ink'), align: 'left', config: { text: '{{latestFollow}}' } }),
          // partner card
          rect([40, 920, 360, 120], { fill: '#FFFFFF', radius: 16, shadow: soft, bevel: lightBevel, visibleWhen: 'showSponsor' }),
          label([60, 932, 320, 26], 'Presented by', { visibleWhen: 'showSponsor' }),
          image([60, 962, 320, 66], ref('sponsorLogo'), { id: 'sponsorLogo', name: 'Partner logo', fit: 'contain', placeholder: 'Partner logo', visibleWhen: 'showSponsor' }),
          // socials pill
          rect([1440, 40, 440, 60], { fill: ref('ink'), radius: 30, shadow: soft, bevel: lightBevel }),
          widget([1460, 42, 400, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 24, fill: '#FFFFFF', align: 'center', config: rotatorConfig(5000) }),
        ],
        {
          label: '1080p canvas',
          platforms: ['obs', 'twitch', 'kick', 'youtube'],
          transparent: true,
          guides: [
            { label: 'Webcam (4:3)', x: cam[0], y: cam[1], width: cam[2], height: cam[3], kind: 'webcam' },
            { label: 'Partner logo', x: 40, y: 920, width: 360, height: 120, kind: 'note' },
          ],
        },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ closing: OUTRO CARD (transparent, free) */

function closing() {
  const fields = [
    F.text('headline', 'Headline', 'Thanks for watching', { maxLength: 32 }),
    F.text('cta', 'Button', 'Subscribe', { maxLength: 16 }),
    F.text('cta2', 'Line under name', 'New videos every Tuesday', { maxLength: 40 }),
    brandField.name(),
    brandField.handle(),
    brandField.avatar(),
    ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']),
  ];
  const cardBlock = (x: number, y: number, w: number, s: number, i0: number): Obj[] => [
    rect([x, y, w, 170 * s], { fill: '#FFFFFF', radius: 24 * s, shadow: soft, bevel: lightBevel, animation: enter('slide-up', i0) }),
    image([x + 24 * s, y + 25 * s, 120 * s, 120 * s], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', animation: enter('scale-in', i0 + 1) }),
    text([x + 168 * s, y + 26 * s, w - 400 * s, 56 * s], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 800, size: 40 * s, fill: ref('ink'), maxLines: 1, valign: 'middle', animation: enter('fade-in', i0 + 1) }),
    text([x + 168 * s, y + 84 * s, w - 400 * s, 34 * s], '@{{handle}} · {{cta2}}', { id: 'sub', name: 'Line under name', font: BODY, weight: 500, size: 22 * s, fill: MUTED, maxLines: 1, valign: 'middle', animation: enter('fade-in', i0 + 2) }),
    rect([x + w - 220 * s, y + 52 * s, 196 * s, 66 * s], { fill: ref('primary'), radius: 33 * s, animation: enter('scale-in', i0 + 3, { easing: 'spring' }) }),
    text([x + w - 220 * s, y + 52 * s, 196 * s, 66 * s], '{{cta}}', { id: 'cta', name: 'Button', font: D, weight: 700, size: 26 * s, fill: '#FFFFFF', align: 'center', valign: 'middle', maxLines: 1, animation: enter('scale-in', i0 + 3, { easing: 'spring' }) }),
  ];
  const landscape = artboard(
    'landscape',
    1920,
    1080,
    [
      text([96, 96, 1200, 120], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 800, size: 96, letterSpacing: -0.03, fill: '#FFFFFF', maxLines: 1, valign: 'middle', shadow: { color: '#0000004D', blur: 24, y: 4 }, animation: enter('slide-up', 0) }),
      rect([96, 340, 800, 450], { radius: 18, stroke: { color: '#FFFFFFB3', width: 3, position: 'center', dash: [14, 10] }, animation: enter('fade-in', 2) }),
      rect([960, 340, 800, 450], { radius: 18, stroke: { color: '#FFFFFFB3', width: 3, position: 'center', dash: [14, 10] }, animation: enter('fade-in', 3) }),
      ...cardBlock(96, 846, 1664, 1, 3),
      sheen([96, 846, 1664, 170], { color: '#1D2A3A', blend: 'multiply', strength: 0.1, band: 0.12, intensity: 0.3, duration: 6000, delay: 1800 }),
    ],
    {
      label: CLOSING_SIZES.landscape.label,
      platforms: CLOSING_SIZES.landscape.platforms,
      transparent: true,
      durationMs: 6000,
      guides: [
        { label: 'End-screen video', x: 96, y: 340, width: 800, height: 450, kind: 'note' },
        { label: 'End-screen video', x: 960, y: 340, width: 800, height: 450, kind: 'note' },
      ],
    },
  );
  const tall = (id: 'vertical' | 'square', w: number, h: number) => {
    const v = id === 'vertical';
    return artboard(
      id,
      w,
      h,
      [
        text([60, v ? 980 : 560, w - 120, 200], '{{headline}}', { id: 'headline', name: 'Headline', font: D, weight: 800, size: 96, lineHeight: 1, letterSpacing: -0.03, fill: '#FFFFFF', align: 'center', maxLines: 2, valign: 'bottom', shadow: { color: '#0000004D', blur: 24, y: 4 }, animation: enter('slide-up', 0) }),
        ...cardBlock(60, v ? 1210 : 800, w - 120, 0.95, 1),
        sheen([60, v ? 1210 : 800, w - 120, 162], { color: '#1D2A3A', blend: 'multiply', strength: 0.1, band: 0.12, intensity: 0.3, duration: 6000, delay: 1800 }),
      ],
      { label: CLOSING_SIZES[id].label, platforms: CLOSING_SIZES[id].platforms, transparent: true, durationMs: 6000, guides: v ? GUIDES.verticalUi() : [] },
    );
  };
  return template({
    id: 'closing-clean-outro',
    name: 'Outro',
    kind: 'closing-card',
    style: 'clean-professional',
    description: 'Transparent outro to lay over the last seconds of a video: an animated name card with your avatar and a subscribe button, plus guides for YouTube end-screen slots.',
    tags: ['free end screen', 'outro', 'transparent', 'lower third', 'clean', 'free'],
    tier: 'free',
    fields,
    artboards: [landscape, tall('vertical', 1080, 1920), tall('square', 1080, 1080)],
  });
}

/* ------------------------------------------------------------------ banner */

function banner() {
  const fields = [brandField.name(), brandField.tagline('Guides, reviews and live Q&A for players who like to improve.'), brandField.schedule(), brandField.handle(), brandField.logo(), F.image('photo', 'Photo', SAMPLE.studio), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])];
  const build = (id: 'twitch' | 'youtube' | 'x') => {
    const s = BANNER_SIZES[id];
    const { w, h } = s;
    const cb: Box = id === 'youtube' ? [507, 508, 1546, 423] : id === 'x' ? [380, 50, 1060, 400] : [60, 50, 1080, 380];
    const [cx, cy, cw, ch] = cb;
    const u = ch / 400;
    const photoX = cx + cw * 0.62;
    return artboard(
      id,
      w,
      h,
      [
        rect([0, 0, w, h], { fill: SLATE }),
        pattern([0, 0, w, h], 'dots', { color: '#1D2A3A12', spacing: 28 * u, size: 1.6 * u }),
        rect([photoX, 0, w - photoX, h], { fill: ref('ink') }),
        image([photoX + 30 * u, cy + 30 * u, Math.min(cw * 0.38, w - photoX) - 30 * u, ch - 60 * u], ref('photo'), { id: 'photo', name: 'Photo', mask: 'rounded', radius: 20 * u, shadow: soft }),
        image([cx, cy + 20 * u, 70 * u, 70 * u], ref('logo'), { id: 'logo', name: 'Logo', fit: 'contain' }),
        text([cx + (84 * u), cy + 20 * u, cw * 0.5, 70 * u], '@{{handle}}', { id: 'handleTop', name: 'Handle', font: LABEL, weight: 700, size: 26 * u, fill: ref('primary'), maxLines: 1, valign: 'middle' }),
        text([cx, cy + 110 * u, cw * 0.58, 120 * u], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 800, size: 110 * u, letterSpacing: -0.03, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        text([cx, cy + 236 * u, cw * 0.56, 70 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', font: BODY, weight: 500, size: 28 * u, lineHeight: 1.25, fill: MUTED, maxLines: 2, valign: 'top' }),
        rect([cx, cy + 324 * u, cw * 0.5, 52 * u], { fill: '#FFFFFF', radius: 26 * u, shadow: soft, bevel: lightBevel }),
        rect([cx + 16 * u, cy + 342 * u, 16 * u, 16 * u], { fill: ref('accent'), radius: 8 * u }),
        text([cx + 44 * u, cy + 324 * u, cw * 0.5 - 60 * u, 52 * u], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: LABEL, weight: 700, size: 22 * u, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      ],
      { label: s.label, platforms: s.platforms, background: ref('bg'), ...DEPTH, guides: id === 'youtube' ? [GUIDES.ytBannerSafe(), GUIDES.ytBannerDesktop()] : id === 'x' ? [GUIDES.xAvatar()] : [] },
    );
  };
  return template({
    id: 'banner-clean-profile',
    name: 'Profile',
    kind: 'social-banner',
    style: 'clean-professional',
    description: 'Twitch, YouTube and X banners with your logo, name, tagline, a schedule chip and a rounded photo panel.',
    tags: ['twitch banner', 'youtube banner', 'professional'],
    fields,
    artboards: [build('twitch'), build('youtube'), build('x')],
  });
}

/* ------------------------------------------------------------------ panels */

function panels() {
  const W = 320;
  const H = 100;
  return template({
    id: 'panels-clean-cards',
    name: 'Cards',
    kind: 'panel',
    style: 'clean-professional',
    description: 'White Twitch panels with a cobalt icon circle and clear type. All seven labels included.',
    tags: ['twitch panels', 'clean', 'professional'],
    fields: [...panelFields({ ABOUT: 'About', SCHEDULE: 'Schedule', RULES: 'Chat rules', DONATE: 'Support', SETUP: 'My setup', DISCORD: 'Community', SPONSORS: 'Partners' }), ...styleFields(kit, ['primary', 'accent', 'bg', 'ink', 'displayFont'])],
    artboards: [
      artboard(
        'main',
        W,
        H,
        [
          rect([2, 2, W - 4, H - 4], { fill: ref('bg'), radius: 14, stroke: { color: '#1D2A3A1F', width: 2, position: 'center' }, bevel: lightBevel }),
          rect([18, 22, 56, 56], { fill: ref('primary'), radius: 28 }),
          ...panelIcons([32, 36, 28, 28], '#FFFFFF'),
          text([92, 8, 200, H - 16], '{{title}}', { id: 'title', name: 'Title', font: D, weight: 800, size: 32, letterSpacing: -0.02, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          rect([W - 34, 44, 12, 12], { fill: ref('accent'), radius: 6 }),
        ],
        { label: 'Twitch panel', platforms: ['twitch'] },
      ),
    ],
  });
}

/* ------------------------------------------------------------------ stream screens: KEYNOTE (name first) */

function screensKeynote() {
  const W = 1920;
  const H = 1080;
  return template({
    id: 'screens-clean-keynote',
    name: 'Keynote',
    kind: 'stream-screen',
    style: 'clean-professional',
    description: 'Six light screens with your name set very large in the centre of a white card, a small line above and below, a countdown card and a rotating socials pill.',
    tags: ['starting soon', 'gamertag', 'name screen', 'clean', 'professional'],
    fields: [
      ...screenFields({
        starting: { headline: 'Starting soon', subline: 'Settle in. We start in a few minutes.' },
        brb: { headline: 'Be right back', subline: 'Short break. Back in a moment.' },
        intermission: { headline: 'Intermission', subline: 'Quick reset before the next segment.' },
        'just-chatting': { headline: 'Just chatting', subline: 'Questions welcome. Drop them in chat.' },
        ending: { headline: 'Thanks for watching', subline: 'The stream is wrapping up. See you next time.' },
        offline: { headline: 'Currently offline', subline: 'See the schedule below for the next stream.' },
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
          rect([0, 0, W, H], { fill: SLATE }),
          pattern([0, 0, W, H], 'dots', { color: '#1D2A3A14', spacing: 30, size: 1.6 }),
          card([96, 96, 1728, 764], { radius: 28 }),
          sheen([96, 96, 1728, 764], { color: '#FFFFFF', strength: 0.16, band: 0.12, intensity: 0.35, duration: 7000, delay: 400 }),
          rect([W / 2 - 9, 214, 18, 18], { fill: ref('accent'), radius: 9, animation: glowPulse({ intensity: 0.5, duration: 2600 }) }),
          text([260, 256, 1400, 46], '{{headline}}', { id: 'headline', name: 'Top line', font: LABEL, weight: 700, size: 28, fill: ref('primary'), letterSpacing: 0.16, transform: 'uppercase', align: 'center', maxLines: 1, valign: 'middle' }),
          text([130, 308, 1660, 370], '{{name}}', { id: 'name', name: 'Name', font: D, weight: 800, size: 340, lineHeight: 1, letterSpacing: -0.04, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle', autoFit: true }),
          rect([W / 2 - 75, 714, 110, 10], { fill: ref('primary'), radius: 5 }),
          rect([W / 2 + 45, 714, 30, 10], { fill: ref('accent'), radius: 5 }),
          text([260, 744, 1400, 52], '{{subline}}', { id: 'subline', name: 'Bottom line', font: BODY, weight: 500, size: 34, fill: MUTED, align: 'center', maxLines: 1, valign: 'middle' }),
          // local time card on screens without a countdown (the schedule card covers it on Offline)
          card([96, 900, 460, 112], { radius: 18, visibleWhen: '!showCountdown' }),
          label([132, 900, 160, 112], 'Local time', { visibleWhen: '!showCountdown' }),
          widget([296, 908, 240, 96], 'clock', { id: 'clock', name: 'Clock', font: D, weight: 800, size: 56, fill: ref('ink'), align: 'left', letterSpacing: -0.02, config: { format: '12h' }, visibleWhen: '!showCountdown' }),
          // countdown card
          card([96, 900, 460, 112], { radius: 18, visibleWhen: 'showCountdown' }),
          label([132, 900, 160, 112], 'Starting in', { visibleWhen: 'showCountdown' }),
          widget([296, 908, 240, 96], 'countdown', { id: 'countdown', name: 'Countdown', font: D, weight: 800, size: 64, fill: ref('ink'), align: 'left', letterSpacing: -0.02, config: countdownConfig('Live now'), visibleWhen: 'showCountdown' }),
          // schedule card
          card([96, 900, 960, 112], { radius: 18, visibleWhen: 'showSchedule' }),
          label([132, 900, 170, 112], 'Next stream', { visibleWhen: 'showSchedule' }),
          text([306, 900, 730, 112], '{{schedule}}', { id: 'schedule', name: 'Schedule', font: D, weight: 800, size: 40, fill: ref('primary'), maxLines: 1, valign: 'middle', visibleWhen: 'showSchedule' }),
          // socials
          rect([1204, 920, 620, 72], { fill: '#FFFFFF', radius: 36, shadow: soft, bevel: lightBevel }),
          vec([1232, 942, 28, 28], ICONS.person, [0, 0, 24, 24], { fill: ref('primary') }),
          widget([1276, 928, 524, 56], 'rotator', { id: 'socials', name: 'Socials', font: BODY, weight: 700, size: 26, fill: ref('ink'), align: 'left', config: rotatorConfig(4000) }),
        ],
        { label: '1080p', platforms: ['obs', 'twitch', 'kick', 'youtube'], background: ref('bg'), ...DEPTH },
      ),
    ],
  });
}

export const templates = [thumb(), screens(), overlay(), closing(), banner(), panels(), screensKeynote()];
void alpha;
void anim;
void linear;
