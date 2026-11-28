/** Public, client-safe site constants. */
export const SITE = {
  name: 'WKeyClub',
  tagline: 'Everything outside the game.',
  description:
    'Overlays, stream screens, thumbnails, widgets, media kits and full brand kits for streamers and creators — customize in the browser, export in seconds.',
  url: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  twitter: '@wkeyclub',
  sister: { name: 'ChatClipThat', url: 'https://chatclipthat.com' },
} as const;

export function absoluteUrl(path = '/') {
  return `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
}

export function formatPrice(cents: number, currency = 'usd') {
  if (cents === 0) return 'Free';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}
