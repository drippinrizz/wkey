import type { StyleKey, TemplateKind } from './schema';

export interface StyleInfo {
  key: StyleKey;
  name: string;
  blurb: string;
  /** swatch used in storefront filters */
  swatch: [string, string, string];
}

export const STYLES: StyleInfo[] = [
  { key: 'tactical', name: 'Tactical', blurb: 'HUD brackets and hazard tape on olive black.', swatch: ['#1A1D16', '#C6FF3D', '#E8E4D8'] },
  { key: 'minimalist', name: 'Minimalist', blurb: 'One typeface on a light background.', swatch: ['#F4F3EF', '#111111', '#C6FF3D'] },
  { key: 'cyberpunk', name: 'Cyberpunk', blurb: 'Pink and cyan neon with glitch effects.', swatch: ['#0A0614', '#FF2E88', '#2EF2FF'] },
  { key: 'retro-arcade', name: 'Retro arcade', blurb: 'Pixel type and CRT scanlines.', swatch: ['#100820', '#FFD23F', '#3DDCFF'] },
  { key: 'competitive-fps', name: 'Competitive FPS', blurb: 'Slanted type and red accents for shooters.', swatch: ['#0D0F12', '#FF3B3B', '#F2F2EE'] },
  { key: 'japanese-streetwear', name: 'Japanese streetwear', blurb: 'Poster layouts with Japanese headlines.', swatch: ['#F1EDE4', '#E63B2E', '#111111'] },
  { key: 'vaporwave', name: 'Vaporwave', blurb: 'Sunset gradients over a grid floor.', swatch: ['#1B0B3A', '#FF71CE', '#01CDFE'] },
  { key: 'clean-professional', name: 'Clean professional', blurb: 'White and navy layouts with room for a sponsor logo.', swatch: ['#FFFFFF', '#1D2A3A', '#3D7BFF'] },
  { key: 'cozy', name: 'Cozy', blurb: 'Warm paper colors and rounded type.', swatch: ['#F6EADB', '#5B3A29', '#F29E4C'] },
  { key: 'dark-editorial', name: 'Dark editorial', blurb: 'Serif headlines and large numerals on black.', swatch: ['#0B0B0C', '#EDE7DA', '#C6FF3D'] },
  { key: 'scrapbook', name: 'Scrapbook', blurb: 'Stickers, photo corners and doodles on pastel paper.', swatch: ['#F4E9F2', '#E9619E', '#7FA8E0'] },
  { key: 'comic-book', name: 'Comic book', blurb: 'Halftone dots, speech bubbles and bold inked panels.', swatch: ['#F8EFD8', '#E5352E', '#2E9BD6'] },
  { key: 'hand-drawn', name: 'Hand-drawn', blurb: 'Crayon strokes and construction paper cutouts.', swatch: ['#F6ECD4', '#E2574C', '#4C9A62'] },
  { key: 'paint', name: 'Paint', blurb: 'Hard shapes and primary colors from a 90s paint program.', swatch: ['#FFFFFF', '#E8252A', '#2653E8'] },
  { key: 'fireplace-ghost', name: 'Fireplace ghost', blurb: 'A felt ghost on a patched couch by a cardboard fire.', swatch: ['#3B3540', '#E07A3A', '#D9C2A7'] },
  { key: 'technical-difficulties', name: 'Technical difficulties', blurb: 'A grumpy TV fixing its own antenna, in pencil and ink.', swatch: ['#7A7F45', '#D9622B', '#EFE3C8'] },
  { key: 'the-aquarium', name: 'The aquarium', blurb: 'A pixel-art fish shop with a jellyfish at the window.', swatch: ['#143A3F', '#E59AC8', '#D8E86B'] },
  { key: 'motel-after-midnight', name: 'Motel after midnight', blurb: 'A rainy Florida motel and a flamingo, in flat ink.', swatch: ['#1E2140', '#F06D9C', '#FAC79F'] },
];

export const STYLE_MAP = Object.fromEntries(STYLES.map((s) => [s.key, s])) as Record<StyleKey, StyleInfo>;

/** Sentence-case display names for template kinds. */
export const KIND_LABELS: Record<TemplateKind, string> = {
  thumbnail: 'YouTube thumbnail',
  'stream-screen': 'Stream screen',
  'closing-card': 'Closing card',
  overlay: 'Stream overlay',
  'webcam-frame': 'Webcam frame',
  alert: 'Stream alert',
  panel: 'Twitch panel',
  'social-banner': 'Channel banner',
  'social-post': 'Social post',
  widget: 'OBS widget',
  'media-kit': 'Media kit',
  'rate-card': 'Rate card',
  'pitch-deck': 'Sponsorship deck',
  resume: 'Creator résumé',
  'content-calendar': 'Content calendar',
  report: 'Campaign report',
};

/** Multi-page business documents: open in the studio's document mode and export as one PDF. */
export const DOCUMENT_KINDS: TemplateKind[] = ['pitch-deck', 'rate-card', 'media-kit', 'resume', 'content-calendar', 'report'];

/** Stream screen types the Stream Screen Generator produces as a matching set. */
export const STREAM_SCREEN_TYPES = [
  { value: 'starting', label: 'Starting Soon' },
  { value: 'brb', label: 'Be Right Back' },
  { value: 'intermission', label: 'Intermission' },
  { value: 'just-chatting', label: 'Just Chatting' },
  { value: 'ending', label: 'Stream Ending' },
  { value: 'offline', label: 'Offline' },
] as const;
