/** Public, client-safe site constants. */
export const SITE = {
  name: 'WKeyClub',
  tagline: 'Everything outside the game.',
  description:
    'Stream overlays, Starting Soon screens, YouTube thumbnails, OBS widgets and media kits for Twitch, YouTube and Kick creators. Edit in your browser and download, or add a live link to OBS.',
  url: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  twitter: '@wkeyclub',
  sister: { name: 'ChatClipThat', url: 'https://chatclipthat.com' },
  /** Fallback shop. /merch redirects here until WooCommerce (WOO_*) and Stripe are configured. */
  merch: { name: 'Merch', url: (process.env.NEXT_PUBLIC_MERCH_URL || 'https://wkeyclub-shop.fourthwall.com').replace(/\/$/, '') },
} as const;

export function absoluteUrl(path = '/') {
  return `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
}

export function formatPrice(cents: number, currency = 'usd') {
  if (cents === 0) return 'Free';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

/**
 * Validate a post-login `next` target: same-origin absolute path only. Rejects protocol-relative
 * (`//x`), backslash (`/\\x`), control characters and anything that resolves to another origin.
 */
export function safeNextPath(next: string | null | undefined, fallback = '/account'): string {
  if (!next || typeof next !== 'string' || !next.startsWith('/') || next.length > 1000) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(next) || next.startsWith('//')) return fallback;
  try {
    const base = 'https://wkeyclub.invalid';
    const u = new URL(next, base);
    if (u.origin !== base) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
