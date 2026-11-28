import { STYLES, type BrandProfile, type StyleInfo } from '@wkey/templates';

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]) {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/** A full 5-color brand palette derived from a style's 3 swatches [background, primary, accent]. */
export function paletteFromStyle(style: StyleInfo): BrandProfile['colors'] {
  const [bg, primary, accent] = style.swatch.map((c) => c.toUpperCase());
  const text = luminance(bg) > 0.45 ? '#111111' : '#F2F2EE';
  return { primary, secondary: mix(bg, text, 0.7), accent, background: bg, text };
}

export const STYLE_PALETTES = STYLES.map((s) => ({ style: s, colors: paletteFromStyle(s) }));
