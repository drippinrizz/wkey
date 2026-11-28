/** Template kind ↔ studio tool mapping (client + server safe). */
import type { TemplateKind, ToolKey } from '@wkey/templates';

export type ToolMode = 'thumbnail' | 'stream-screen' | 'closing-card' | 'overlay' | 'widget' | 'social' | 'document' | 'generic';

export const TOOL_KINDS: Record<ToolKey, TemplateKind[]> = {
  thumbnail: ['thumbnail'],
  'stream-screens': ['stream-screen'],
  'closing-cards': ['closing-card'],
  overlay: ['overlay', 'webcam-frame', 'alert'],
  social: ['social-banner', 'social-post', 'panel'],
  widgets: ['widget'],
  // listed before 'media-kit' so projects from rate-card / media-kit templates are tagged 'business'
  business: ['pitch-deck', 'rate-card', 'media-kit', 'resume', 'content-calendar', 'report'],
  'media-kit': ['media-kit', 'rate-card'],
};

export const TOOL_KEYS = Object.keys(TOOL_KINDS) as ToolKey[];

export function isToolKey(v: unknown): v is ToolKey {
  return typeof v === 'string' && (TOOL_KEYS as string[]).includes(v);
}

export function toolKeyForKind(kind: string): ToolKey {
  for (const key of TOOL_KEYS) if ((TOOL_KINDS[key] as string[]).includes(kind)) return key;
  return 'social';
}

export function toolModeForKind(kind: string): ToolMode {
  switch (kind) {
    case 'thumbnail':
      return 'thumbnail';
    case 'stream-screen':
      return 'stream-screen';
    case 'closing-card':
      return 'closing-card';
    case 'overlay':
    case 'webcam-frame':
    case 'alert':
      return 'overlay';
    case 'social-banner':
    case 'social-post':
    case 'panel':
      return 'social';
    case 'widget':
      return 'widget';
    case 'pitch-deck':
    case 'rate-card':
    case 'media-kit':
    case 'resume':
    case 'content-calendar':
    case 'report':
      return 'document';
    default:
      return 'generic';
  }
}

export const TOOL_MODE_LABEL: Record<ToolMode, string> = {
  thumbnail: 'Thumbnail maker',
  'stream-screen': 'Stream screen generator',
  'closing-card': 'Closing card maker',
  overlay: 'Overlay builder',
  widget: 'Widget maker',
  social: 'Social graphics',
  document: 'Business documents',
  generic: 'Editor',
};

/** Words that keep their capitals when a catalog label is put in sentence case. */
const PROPER = new Set(['YouTube', 'OBS', 'Twitch', 'TikTok', 'BRB', 'PDF', 'X', 'FPS', 'AI']);

/** Catalog labels are Title Case ("YouTube Thumbnail"); the UI shows sentence case ("YouTube thumbnail"). */
export function sentenceCase(label: string): string {
  return label
    .split(' ')
    .map((w, i) => (i === 0 || PROPER.has(w) ? w : w.charAt(0).toLowerCase() + w.slice(1)))
    .join(' ');
}
