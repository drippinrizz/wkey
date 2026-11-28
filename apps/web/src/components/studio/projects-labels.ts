import type { ToolKey } from '@wkey/templates';

/** Filter labels on the projects page (plural, sentence case). */
export const TOOL_ROUTES_LABEL: Record<ToolKey, string> = {
  thumbnail: 'Thumbnails',
  'stream-screens': 'Stream screens',
  'closing-cards': 'Closing cards',
  overlay: 'Overlays',
  social: 'Social graphics',
  widgets: 'Widgets',
  business: 'Business documents',
  'media-kit': 'Media kits',
};
