/**
 * Development / test fixture templates for the Creator Studio (workstream D).
 * The real catalog lives in packages/templates/src/catalog (workstream A); these exist so the
 * studio can be built and tested independently. Ids end in `-fixture` so they never collide.
 */
import type { TemplateInput } from '@wkey/templates';

const SCREEN_OPTIONS = [
  { value: 'starting', label: 'Starting Soon' },
  { value: 'brb', label: 'Be Right Back' },
  { value: 'intermission', label: 'Intermission' },
  { value: 'just-chatting', label: 'Just Chatting' },
  { value: 'ending', label: 'Stream Ending' },
  { value: 'offline', label: 'Offline' },
];

export const thumbnailFixture: TemplateInput = {
  schemaVersion: 1,
  id: 'thumb-breach-fixture',
  version: 1,
  kind: 'thumbnail',
  name: 'Breach Point Thumbnail',
  description: 'Hard-cut tactical thumbnail with a slanted photo slot and a stencil headline.',
  style: 'tactical',
  tags: ['fps', 'tactical'],
  license: { tier: 'free' },
  exportFormats: ['png', 'jpg', 'webp'],
  maxExportScale: 2,
  fonts: ['Anton', 'JetBrains Mono'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', default: 'CLUTCH OR KICK', maxLength: 40, group: 'content' },
    { key: 'subtitle', label: 'Kicker', type: 'text', default: '1V5 RETAKE', maxLength: 30, group: 'content' },
    { key: 'photo', label: 'Photo', type: 'image', default: '', group: 'media', help: 'A face or gameplay still — cut-outs pop best.' },
    { key: 'accent', label: 'Accent', type: 'color', default: '#C6FF3D', bind: 'brand.colors.primary', group: 'brand' },
    { key: 'bg', label: 'Background', type: 'color', default: '#1A1D16', bind: 'brand.colors.background', group: 'brand' },
    { key: 'display', label: 'Headline font', type: 'font', default: 'Anton', bind: 'brand.fonts.display', group: 'style' },
    { key: 'handle', label: 'Handle', type: 'text', default: 'yourname', bind: 'brand.handle', group: 'brand' },
    { key: 'showBadge', label: 'Show badge', type: 'toggle', default: true, group: 'style' },
    { key: 'badge', label: 'Badge text', type: 'text', default: 'NEW', maxLength: 12, group: 'content' },
    { key: 'tilt', label: 'Title tilt', type: 'number', default: -4, min: -12, max: 12, group: 'style' },
  ],
  artboards: [
    {
      id: 'main',
      label: 'YouTube 16:9',
      width: 1280,
      height: 720,
      aspect: '16:9',
      platforms: ['youtube'],
      background: { ref: 'bg' },
      guides: [{ label: 'Timestamp', x: 1150, y: 660, width: 116, height: 48, kind: 'obscured' }],
      layers: [
        { id: 'grid', type: 'pattern', pattern: 'grid', color: '#ffffff10', spacing: 40, size: 1, x: 0, y: 0, width: 1280, height: 720, locked: true, name: 'Grid' },
        { id: 'photo', type: 'image', name: 'Photo', src: { ref: 'photo' }, placeholder: 'Drop your photo', mask: 'slant', x: 600, y: 0, width: 680, height: 720, editable: ['transform', 'content', 'style'] },
        { id: 'slab', type: 'shape', shape: 'polygon', name: 'Accent slab', points: [[0, 0], [1, 0], [0.86, 1], [0, 1]], fill: { ref: 'accent' }, x: 0, y: 470, width: 700, height: 120, opacity: 0.92 },
        {
          id: 'title', type: 'text', name: 'Title', text: '{{title}}', fontFamily: { ref: 'display' }, fontSize: 170, lineHeight: 0.9,
          fill: '#F2F2EE', stroke: { color: '#0B0B0C', width: 8 }, shadow: { color: '#000000cc', blur: 24, y: 10 },
          transform: 'uppercase', x: 56, y: 90, width: 720, height: 380, verticalAlign: 'bottom', maxLines: 3, rotation: 0,
          editable: ['transform', 'content', 'style'],
        },
        { id: 'subtitle', type: 'text', name: 'Kicker', text: '{{subtitle}}', fontFamily: 'Anton', fontSize: 84, fill: '#0B0B0C', transform: 'uppercase', x: 56, y: 482, width: 600, height: 96, verticalAlign: 'middle', skewX: 8 },
        { id: 'badge', type: 'text', name: 'Badge', text: '{{badge}}', visibleWhen: 'showBadge', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 34, letterSpacing: 0.12, fill: '#0B0B0C', background: { fill: { ref: 'accent' }, paddingX: 16, paddingY: 8, radius: 2 }, x: 72, y: 40, width: 220, height: 44 },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 26, fill: '#F2F2EE', x: 56, y: 640, width: 500, height: 36, locked: true },
        { id: 'corner', type: 'shape', shape: 'rect', name: 'Corner tick', fill: { ref: 'accent' }, x: 1236, y: 24, width: 20, height: 20, locked: true },
      ],
    },
  ],
};

export const streamScreenFixture: TemplateInput = {
  schemaVersion: 1,
  id: 'screen-signal-fixture',
  version: 1,
  kind: 'stream-screen',
  name: 'Signal Lost Stream Screens',
  description: 'Neon grid stream screens: starting, BRB, intermission, just chatting, ending and offline.',
  style: 'cyberpunk',
  license: { tier: 'free' },
  exportFormats: ['png', 'jpg', 'browser-source'],
  maxExportScale: 2,
  fields: [
    {
      key: 'screen', label: 'Screen', type: 'select', default: 'starting', group: 'content', options: SCREEN_OPTIONS,
      optionPresets: {
        starting: { headline: 'STARTING SOON', sub: 'Grab a drink — we go live shortly', showCountdown: true },
        brb: { headline: 'BE RIGHT BACK', sub: 'Stretch break. Don’t go anywhere.', showCountdown: false },
        intermission: { headline: 'INTERMISSION', sub: 'Round two loading…', showCountdown: true },
        'just-chatting': { headline: 'JUST CHATTING', sub: 'Pull up a chair', showCountdown: false },
        ending: { headline: 'STREAM ENDING', sub: 'Thanks for hanging out — raid incoming', showCountdown: false },
        offline: { headline: 'OFFLINE', sub: 'See you next stream', showCountdown: false },
      },
    },
    { key: 'headline', label: 'Headline', type: 'text', default: 'STARTING SOON', maxLength: 32 },
    { key: 'sub', label: 'Sub line', type: 'text', default: 'Grab a drink — we go live shortly', maxLength: 60 },
    { key: 'showCountdown', label: 'Countdown', type: 'toggle', default: true, group: 'widget' },
    { key: 'countdownTarget', label: 'Countdown to', type: 'datetime', default: '', group: 'widget', help: 'Empty = 5 minutes from when the source loads.' },
    { key: 'socials', label: 'Socials rotator', type: 'list', default: ['Twitch  yourname', 'YouTube  @yourname'], bind: 'brand.socials.list', group: 'widget' },
    { key: 'handle', label: 'Handle', type: 'text', default: 'yourname', bind: 'brand.handle', group: 'brand' },
    { key: 'primary', label: 'Neon', type: 'color', default: '#FF2E88', bind: 'brand.colors.primary', group: 'brand' },
    { key: 'accent', label: 'Second neon', type: 'color', default: '#2EF2FF', bind: 'brand.colors.accent', group: 'brand' },
    { key: 'display', label: 'Display font', type: 'font', default: 'Orbitron', group: 'style' },
  ],
  artboards: [
    {
      id: 'main', label: '1080p', width: 1920, height: 1080, aspect: '16:9', platforms: ['twitch', 'kick', 'youtube'],
      background: { type: 'linear', angle: 90, stops: [{ offset: 0, color: '#0A0614' }, { offset: 1, color: '#1A0B2E' }] },
      layers: [
        { id: 'floor', type: 'pattern', pattern: 'perspective-grid', color: { ref: 'primary' }, spacing: 90, size: 2, x: 0, y: 640, width: 1920, height: 440, opacity: 0.45, locked: true },
        { id: 'scan', type: 'pattern', pattern: 'scanlines', color: '#ffffff', spacing: 4, size: 1, x: 0, y: 0, width: 1920, height: 1080, opacity: 0.05, locked: true },
        { id: 'headline', type: 'text', name: 'Headline', text: '{{headline}}', fontFamily: { ref: 'display' }, fontWeight: 800, fontSize: 150, align: 'center', fill: '#F2F2EE', shadow: { color: { ref: 'primary' }, blur: 40 }, x: 160, y: 300, width: 1600, height: 190, verticalAlign: 'middle', animation: { preset: 'glitch', duration: 2400, loop: true, intensity: 0.4 } },
        { id: 'sub', type: 'text', name: 'Sub line', text: '{{sub}}', fontFamily: 'Space Grotesk', fontWeight: 500, fontSize: 44, align: 'center', fill: { ref: 'accent' }, x: 260, y: 500, width: 1400, height: 60 },
        { id: 'countdown', type: 'widget', widget: 'countdown', name: 'Countdown', visibleWhen: 'showCountdown', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 96, fill: '#F2F2EE', x: 710, y: 590, width: 500, height: 120, config: { target: { ref: 'countdownTarget' }, minutes: 5, format: 'mm:ss', endText: 'LIVE NOW' } },
        { id: 'rotator', type: 'widget', widget: 'rotator', name: 'Socials', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 34, fill: '#F2F2EE', transform: 'uppercase', letterSpacing: 0.1, x: 560, y: 930, width: 800, height: 60, config: { items: { ref: 'socials' }, intervalMs: 4000 } },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 28, fill: { ref: 'primary' }, x: 60, y: 50, width: 600, height: 40, locked: true },
      ],
    },
  ],
};

export const closingCardFixture: TemplateInput = {
  schemaVersion: 1,
  id: 'close-curtain-fixture',
  version: 1,
  kind: 'closing-card',
  name: 'Curtain Call Closing Card',
  description: 'Editorial end card in three aspect ratios with staggered entrance animation.',
  style: 'dark-editorial',
  license: { tier: 'premium' },
  exportFormats: ['png', 'jpg', 'webm'],
  maxExportScale: 2,
  fields: [
    { key: 'headline', label: 'Headline', type: 'text', default: 'Thanks for watching', maxLength: 40 },
    { key: 'cta', label: 'Call to action', type: 'text', default: 'Subscribe for more', maxLength: 40 },
    { key: 'handle', label: 'Handle', type: 'text', default: 'yourname', bind: 'brand.handle', group: 'brand' },
    { key: 'avatar', label: 'Avatar', type: 'image', default: '', bind: 'brand.avatar', group: 'media' },
    { key: 'accent', label: 'Accent', type: 'color', default: '#C6FF3D', bind: 'brand.colors.primary', group: 'brand' },
    { key: 'paper', label: 'Paper', type: 'color', default: '#0B0B0C', bind: 'brand.colors.background', group: 'brand' },
  ],
  artboards: [
    {
      id: 'landscape', label: '16:9', width: 1920, height: 1080, aspect: '16:9', platforms: ['youtube'], durationMs: 6000, background: { ref: 'paper' },
      layers: [
        { id: 'rule', type: 'shape', shape: 'rect', fill: { ref: 'accent' }, x: 160, y: 300, width: 8, height: 480, locked: true, animation: { preset: 'scale-in', duration: 700 } },
        { id: 'headline', type: 'text', name: 'Headline', text: '{{headline}}', fontFamily: 'Fraunces', fontWeight: 900, italic: true, fontSize: 150, lineHeight: 0.95, fill: '#EDE7DA', x: 220, y: 290, width: 1100, height: 330, animation: { preset: 'slide-up', duration: 900, delay: 200 } },
        { id: 'cta', type: 'text', name: 'CTA', text: '{{cta}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 40, letterSpacing: 0.14, transform: 'uppercase', fill: { ref: 'accent' }, x: 224, y: 660, width: 1100, height: 56, animation: { preset: 'fade-in', duration: 600, delay: 1100 } },
        { id: 'avatar', type: 'image', name: 'Avatar', src: { ref: 'avatar' }, placeholder: 'Avatar', mask: 'circle', x: 1380, y: 330, width: 380, height: 380, stroke: { color: { ref: 'accent' }, width: 6 }, animation: { preset: 'scale-in', duration: 800, delay: 600, easing: 'spring' } },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'Inter Tight', fontWeight: 700, fontSize: 36, align: 'center', fill: '#EDE7DA', x: 1320, y: 740, width: 500, height: 50, animation: { preset: 'fade-in', duration: 600, delay: 1400 } },
      ],
    },
    {
      id: 'vertical', label: '9:16', width: 1080, height: 1920, aspect: '9:16', platforms: ['tiktok', 'shorts'], durationMs: 6000, background: { ref: 'paper' },
      guides: [{ label: 'Caption / UI', x: 0, y: 1560, width: 1080, height: 360, kind: 'obscured' }],
      layers: [
        { id: 'avatar', type: 'image', name: 'Avatar', src: { ref: 'avatar' }, placeholder: 'Avatar', mask: 'circle', x: 340, y: 300, width: 400, height: 400, stroke: { color: { ref: 'accent' }, width: 6 }, animation: { preset: 'scale-in', duration: 800, easing: 'spring' } },
        { id: 'headline', type: 'text', name: 'Headline', text: '{{headline}}', fontFamily: 'Fraunces', fontWeight: 900, italic: true, fontSize: 140, align: 'center', lineHeight: 0.95, fill: '#EDE7DA', x: 90, y: 780, width: 900, height: 420, verticalAlign: 'middle', animation: { preset: 'slide-up', duration: 900, delay: 300 } },
        { id: 'cta', type: 'text', name: 'CTA', text: '{{cta}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 40, letterSpacing: 0.14, align: 'center', transform: 'uppercase', fill: { ref: 'accent' }, x: 90, y: 1240, width: 900, height: 56, animation: { preset: 'fade-in', duration: 600, delay: 1100 } },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'Inter Tight', fontWeight: 700, fontSize: 40, align: 'center', fill: '#EDE7DA', x: 140, y: 1330, width: 800, height: 56, animation: { preset: 'fade-in', duration: 600, delay: 1400 } },
      ],
    },
    {
      id: 'square', label: '1:1', width: 1080, height: 1080, aspect: '1:1', platforms: ['instagram', 'x'], durationMs: 6000, background: { ref: 'paper' },
      layers: [
        { id: 'headline', type: 'text', name: 'Headline', text: '{{headline}}', fontFamily: 'Fraunces', fontWeight: 900, italic: true, fontSize: 130, lineHeight: 0.95, fill: '#EDE7DA', x: 90, y: 160, width: 900, height: 400, animation: { preset: 'slide-up', duration: 900, delay: 200 } },
        { id: 'cta', type: 'text', name: 'CTA', text: '{{cta}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 36, letterSpacing: 0.14, transform: 'uppercase', fill: { ref: 'accent' }, x: 94, y: 620, width: 900, height: 50, animation: { preset: 'fade-in', duration: 600, delay: 1100 } },
        { id: 'avatar', type: 'image', name: 'Avatar', src: { ref: 'avatar' }, placeholder: 'Avatar', mask: 'circle', x: 90, y: 760, width: 200, height: 200, stroke: { color: { ref: 'accent' }, width: 5 }, animation: { preset: 'scale-in', duration: 800, delay: 600 } },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'Inter Tight', fontWeight: 700, fontSize: 40, fill: '#EDE7DA', x: 320, y: 830, width: 680, height: 56, animation: { preset: 'fade-in', duration: 600, delay: 1400 } },
      ],
    },
  ],
};

export const overlayFixture: TemplateInput = {
  schemaVersion: 1,
  id: 'overlay-hairline-fixture',
  version: 1,
  kind: 'overlay',
  name: 'Hairline Overlay',
  description: 'Minimal transparent overlay: webcam frame, live tag and handle. Leaves the chat column free.',
  style: 'minimalist',
  license: { tier: 'free' },
  exportFormats: ['png', 'browser-source'],
  maxExportScale: 2,
  fields: [
    { key: 'handle', label: 'Handle', type: 'text', default: 'yourname', bind: 'brand.handle', group: 'brand' },
    { key: 'live', label: 'Live tag', type: 'text', default: 'LIVE', maxLength: 12 },
    { key: 'accent', label: 'Accent', type: 'color', default: '#C6FF3D', bind: 'brand.colors.primary', group: 'brand' },
    { key: 'plateOpacity', label: 'Plate opacity', type: 'number', default: 0.9, min: 0, max: 1, group: 'style' },
  ],
  artboards: [
    {
      id: 'main', label: '1080p', width: 1920, height: 1080, aspect: '16:9', platforms: ['obs'], transparent: true,
      guides: [
        { label: 'Webcam', x: 40, y: 700, width: 480, height: 270, kind: 'webcam' },
        { label: 'Chat', x: 1500, y: 40, width: 380, height: 1000, kind: 'chat' },
      ],
      layers: [
        { id: 'frame', type: 'shape', shape: 'rect', name: 'Webcam frame', stroke: { color: { ref: 'accent' }, width: 4, position: 'center' }, x: 40, y: 700, width: 480, height: 270, radius: 4 },
        { id: 'plate', type: 'shape', shape: 'rect', name: 'Name plate', fill: '#0B0B0C', opacity: 0.9, x: 40, y: 980, width: 480, height: 60 },
        { id: 'handle', type: 'text', name: 'Handle', text: '@{{handle}}', fontFamily: 'Inter Tight', fontWeight: 700, fontSize: 30, fill: '#F2F2EE', x: 60, y: 992, width: 340, height: 36, verticalAlign: 'middle' },
        { id: 'live', type: 'text', name: 'Live tag', text: '{{live}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 22, letterSpacing: 0.14, fill: '#0B0B0C', align: 'center', background: { fill: { ref: 'accent' }, paddingX: 10, paddingY: 6, radius: 2 }, x: 420, y: 998, width: 90, height: 28, animation: { preset: 'blink', duration: 1600, loop: true } },
      ],
    },
  ],
};

export const bannerFixture: TemplateInput = {
  schemaVersion: 1,
  id: 'banner-ledger-fixture',
  version: 1,
  kind: 'social-banner',
  name: 'Ledger Channel Banner',
  description: 'Sponsor-safe channel banner for Twitch and YouTube.',
  style: 'clean-professional',
  license: { tier: 'free' },
  exportFormats: ['png', 'jpg'],
  maxExportScale: 1,
  fields: [
    { key: 'name', label: 'Channel name', type: 'text', default: 'Your Channel', bind: 'brand.name' },
    { key: 'tagline', label: 'Tagline', type: 'text', default: 'Strategy games, explained.', bind: 'brand.tagline' },
    { key: 'schedule', label: 'Schedule', type: 'text', default: 'MON / WED / FRI — 7PM ET', bind: 'brand.schedule' },
    { key: 'primary', label: 'Primary', type: 'color', default: '#3D7BFF', bind: 'brand.colors.primary', group: 'brand' },
  ],
  artboards: [
    {
      id: 'twitch', label: 'Twitch 1200×480', width: 1200, height: 480, aspect: '5:2', platforms: ['twitch'], background: '#FFFFFF',
      layers: [
        { id: 'bar', type: 'shape', shape: 'rect', fill: { ref: 'primary' }, x: 0, y: 440, width: 1200, height: 40, locked: true },
        { id: 'name', type: 'text', name: 'Name', text: '{{name}}', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 96, fill: '#1D2A3A', x: 80, y: 120, width: 1040, height: 120 },
        { id: 'tagline', type: 'text', name: 'Tagline', text: '{{tagline}}', fontFamily: 'Inter Tight', fontWeight: 500, fontSize: 36, fill: '#1D2A3A', x: 84, y: 250, width: 1000, height: 50 },
        { id: 'schedule', type: 'text', name: 'Schedule', text: '{{schedule}}', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 22, fill: '#FFFFFF', x: 84, y: 448, width: 900, height: 26, verticalAlign: 'middle' },
      ],
    },
    {
      id: 'youtube', label: 'YouTube 2560×1440', width: 2560, height: 1440, aspect: '16:9', platforms: ['youtube'], background: '#FFFFFF',
      guides: [{ label: 'Safe area (all devices)', x: 507, y: 508, width: 1546, height: 423, kind: 'safe-area' }],
      layers: [
        { id: 'bar', type: 'shape', shape: 'rect', fill: { ref: 'primary' }, x: 0, y: 900, width: 2560, height: 31, locked: true },
        { id: 'name', type: 'text', name: 'Name', text: '{{name}}', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 150, align: 'center', fill: '#1D2A3A', x: 507, y: 560, width: 1546, height: 180 },
        { id: 'tagline', type: 'text', name: 'Tagline', text: '{{tagline}}', fontFamily: 'Inter Tight', fontWeight: 500, fontSize: 52, align: 'center', fill: '#1D2A3A', x: 507, y: 760, width: 1546, height: 70 },
      ],
    },
  ],
};

export const STUDIO_FIXTURES: TemplateInput[] = [thumbnailFixture, streamScreenFixture, closingCardFixture, overlayFixture, bannerFixture];

/** Premium product unlocking the closing card (paywall testing). */
export const PREMIUM_FIXTURE_PRODUCT = {
  slug: 'curtain-call-fixture',
  name: 'Curtain Call Closing Cards',
  priceCents: 900,
  templateIds: ['close-curtain-fixture'],
};
