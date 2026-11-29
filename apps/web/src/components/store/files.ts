/**
 * What a product's templates export, for the "Files and sizes" table on the product page,
 * plus storefront display names for template kinds. Pure: derived from template definitions
 * (artboards and exportFormats), nothing invented.
 */
import { STREAM_SCREEN_TYPES, type Template } from '@wkey/templates';

/** Sentence-case names for template kinds (the package's KIND_LABELS are title case). */
const TEMPLATE_KIND_NAMES: Record<string, string> = {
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

/** Kinds whose previews have transparent areas: shown on a checkerboard. */
export const TRANSPARENT_KINDS = new Set(['overlay', 'webcam-frame', 'alert']);

export function templateKindLabel(kind: string): string {
  return TEMPLATE_KIND_NAMES[kind] ?? kind.replace(/-/g, ' ');
}

/** Template names in the catalog use "Name — Description"; show them with a colon in the storefront. */
export function templateName(name: string): string {
  return name.replace(/\s+—\s+/g, ': ');
}

export interface FileRow {
  id: string;
  name: string;
  kind: string;
  /** what the template contains, e.g. its screens or sizes by name */
  parts: string[];
  /** unique pixel sizes, e.g. "1920 × 1080" */
  sizes: string[];
  formats: string[];
}

export function exportFormatLabels(t: Pick<Template, 'exportFormats' | 'artboards'>): string[] {
  const has = (f: Template['exportFormats'][number]) => t.exportFormats.includes(f);
  const transparent = t.artboards.some((a) => a.transparent);
  const animated = t.artboards.some((a) => a.durationMs > 0);
  const out: string[] = [transparent ? 'PNG with transparency' : 'PNG'];
  if (has('jpg')) out.push('JPG');
  if (has('webp')) out.push('WebP');
  if (has('pdf')) out.push(t.artboards.length > 1 ? 'Multi-page PDF' : 'PDF');
  if (has('webm') && animated) out.push('WebM video');
  if (has('browser-source')) out.push('OBS browser source');
  return out;
}

/** The screens a stream-screen template covers (a painted scene may be just one of the six). */
function screenLabels(t: Template): string[] {
  const opts = t.fields.find((f) => f.key === 'screen' && f.type === 'select')?.options;
  return STREAM_SCREEN_TYPES.filter((s) => !opts || opts.some((o) => o.value === s.value)).map((s) => s.label);
}

export function fileRows(templates: Template[]): FileRow[] {
  return templates.map((t) => ({
    id: t.id,
    name: templateName(t.name),
    kind: templateKindLabel(t.kind),
    parts: t.artboards.length > 1 ? t.artboards.map((a) => a.label) : t.kind === 'stream-screen' ? screenLabels(t) : [],
    sizes: [...new Set(t.artboards.map((a) => `${a.width} × ${a.height}`))],
    formats: exportFormatLabels(t),
  }));
}
