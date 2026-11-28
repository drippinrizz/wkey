/** Valid starting point for a new template (edit id/name/kind, then add layers). */
export const STARTER_TEMPLATE = {
  schemaVersion: 1,
  id: 'thumb-new-template',
  version: 1,
  kind: 'thumbnail',
  name: 'New Thumbnail',
  description: '',
  style: 'minimalist',
  tags: [],
  fields: [
    { key: 'headline', label: 'Headline', type: 'text', default: 'YOUR HEADLINE', maxLength: 40 },
    { key: 'accent', label: 'Accent', type: 'color', default: '#C6FF3D', bind: 'brand.colors.primary', group: 'brand' },
    { key: 'showTag', label: 'Show tag', type: 'toggle', default: true, group: 'style' },
  ],
  artboards: [
    {
      id: 'yt',
      label: 'YouTube 16:9',
      width: 1280,
      height: 720,
      aspect: '16:9',
      platforms: ['youtube'],
      background: '#0B0B0C',
      layers: [
        { id: 'bar', type: 'shape', shape: 'rect', x: 0, y: 640, width: 1280, height: 80, fill: { ref: 'accent' }, locked: true },
        {
          id: 'headline', type: 'text', text: '{{headline}}', x: 80, y: 200, width: 1120, height: 300,
          fontFamily: 'Anton', fontSize: 160, fill: '#F2F2EE', transform: 'uppercase', verticalAlign: 'middle',
        },
        {
          id: 'tag', type: 'text', text: 'NEW', visibleWhen: 'showTag', x: 80, y: 80, width: 200, height: 70,
          fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 44, fill: '#0B0B0C',
          background: { fill: { ref: 'accent' }, paddingX: 14, paddingY: 6, radius: 2 },
        },
      ],
    },
  ],
  fonts: ['Anton', 'JetBrains Mono'],
  assets: [],
  license: { tier: 'premium', type: 'standard' },
  exportFormats: ['png', 'jpg'],
  maxExportScale: 2,
};

/**
 * Postgres jsonb does not keep key order. Re-order a stored definition into schema order
 * (the order zod emits) WITHOUT adding defaults, so the editor shows a readable document.
 */
export function schemaOrdered(original: unknown, parsed: unknown): unknown {
  if (Array.isArray(original) && Array.isArray(parsed)) return original.map((v, i) => schemaOrdered(v, parsed[i]));
  if (original && typeof original === 'object' && !Array.isArray(original)) {
    const o = original as Record<string, unknown>;
    const p = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(p)) if (k in o) out[k] = schemaOrdered(o[k], p[k]);
    for (const k of Object.keys(o)) if (!(k in out)) out[k] = schemaOrdered(o[k], undefined);
    return out;
  }
  return original;
}
