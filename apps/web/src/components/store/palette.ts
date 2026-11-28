/** Color helpers for typographic posters (pure). */

export function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * From a style swatch [background, accent, ink] pick readable roles:
 * the higher-contrast of swatch[1]/swatch[2] becomes the main ink, the other the accent
 * (unless the accent would be unreadable, then it falls back to the ink).
 */
export function posterPalette(swatch: readonly [string, string, string]) {
  const [bg, a, b] = swatch;
  const ink = contrast(a, bg) >= contrast(b, bg) ? a : b;
  let accent = ink === a ? b : a;
  if (contrast(accent, bg) < 1.8) accent = ink;
  const dark = luminance(bg) < 0.4;
  return { bg, ink, accent, muted: dark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)', dark };
}
