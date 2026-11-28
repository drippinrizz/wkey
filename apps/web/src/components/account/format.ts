/** Client-safe formatting helpers for library / account / checkout pages. */
export function formatDate(d: Date | string, withTime = false) {
  const date = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('en-US', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(date);
}

export function formatBytes(n: number) {
  if (!n) return 'Size unknown';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function money(cents: number, currency = 'usd') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

export function shortId(id: string) {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

export const KIND_LABEL: Record<string, string> = {
  template: 'Template',
  template_pack: 'Template pack',
  asset_pack: 'Asset pack',
  widget: 'Widget',
  document: 'Document',
  bundle: 'Bundle',
  thumbnail: 'Thumbnail',
  'stream-screen': 'Stream screen',
  'closing-card': 'Closing card',
  overlay: 'Overlay',
  'webcam-frame': 'Webcam frame',
  alert: 'Alert',
  panel: 'Panel',
  'social-banner': 'Social banner',
  'social-post': 'Social post',
  'media-kit': 'Media kit',
  'rate-card': 'Rate card',
};
