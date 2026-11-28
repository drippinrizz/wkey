import type { StyleKey, TemplateKind } from './schema';

export interface StyleInfo {
  key: StyleKey;
  name: string;
  blurb: string;
  /** swatch used in storefront filters */
  swatch: [string, string, string];
}

export const STYLES: StyleInfo[] = [
  { key: 'tactical', name: 'Tactical', blurb: 'Mil-spec HUD lines, hazard tape, stencil labels.', swatch: ['#1A1D16', '#C6FF3D', '#E8E4D8'] },
  { key: 'minimalist', name: 'Minimalist', blurb: 'One typeface, lots of air, nothing extra.', swatch: ['#F4F3EF', '#111111', '#C6FF3D'] },
  { key: 'cyberpunk', name: 'Cyberpunk', blurb: 'Neon on wet asphalt, glitch slices, data rain.', swatch: ['#0A0614', '#FF2E88', '#2EF2FF'] },
  { key: 'retro-arcade', name: 'Retro Arcade', blurb: 'Pixel type, CRT glow, insert coin energy.', swatch: ['#100820', '#FFD23F', '#3DDCFF'] },
  { key: 'competitive-fps', name: 'Competitive FPS', blurb: 'Slanted type, kill-feed red, tournament ready.', swatch: ['#0D0F12', '#FF3B3B', '#F2F2EE'] },
  { key: 'japanese-streetwear', name: 'Japanese Streetwear', blurb: 'Bold katakana, drop tags, poster grids.', swatch: ['#F1EDE4', '#E63B2E', '#111111'] },
  { key: 'vaporwave', name: 'Vaporwave', blurb: 'Sunset gradients, chrome type, endless grid.', swatch: ['#1B0B3A', '#FF71CE', '#01CDFE'] },
  { key: 'clean-professional', name: 'Clean Professional', blurb: 'Sponsor-safe layouts that read in a boardroom.', swatch: ['#FFFFFF', '#1D2A3A', '#3D7BFF'] },
  { key: 'cozy', name: 'Cozy Streaming', blurb: 'Warm paper tones, rounded type, soft light.', swatch: ['#F6EADB', '#5B3A29', '#F29E4C'] },
  { key: 'dark-editorial', name: 'Dark Editorial', blurb: 'Magazine serif, huge numerals, quiet luxury.', swatch: ['#0B0B0C', '#EDE7DA', '#C6FF3D'] },
];

export const STYLE_MAP = Object.fromEntries(STYLES.map((s) => [s.key, s])) as Record<StyleKey, StyleInfo>;

export const KIND_LABELS: Record<TemplateKind, string> = {
  thumbnail: 'YouTube Thumbnail',
  'stream-screen': 'Stream Screen',
  'closing-card': 'Closing Card',
  overlay: 'Stream Overlay',
  'webcam-frame': 'Webcam Frame',
  alert: 'Stream Alert',
  panel: 'Stream Panel',
  'social-banner': 'Social Banner',
  'social-post': 'Social Post',
  widget: 'Stream Widget',
  'media-kit': 'Media Kit',
  'rate-card': 'Rate Card',
  'pitch-deck': 'Sponsorship Deck',
  resume: 'Creator Résumé',
  'content-calendar': 'Content Calendar',
  report: 'Analytics Report',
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
