/**
 * Layout themes for media kits (client-safe). Shared by the React layouts and the PDF renderer so the
 * shareable page and the PDF match. Brand-aware: accent = Brand Vault primary, fonts from the vault
 * where the layout allows it; text colors are contrast-checked so a pale brand color never becomes
 * unreadable body text.
 */
import { getFont, type BrandProfile } from '@wkey/templates';
import type { MediaKitLayout } from './schema';

export interface KitTheme {
  layout: MediaKitLayout;
  bg: string;
  fg: string;
  muted: string;
  line: string;
  panel: string;
  accent: string;
  /** readable text on accent fills */
  onAccent: string;
  /** accent for text on bg (falls back to fg when the brand color is low-contrast) */
  accentText: string;
  headerBand: string | null;
  onHeader: string;
  headerMuted: string;
  displayFamily: string;
  displayWeight: number;
  bodyFamily: string;
  monoFamily: string;
}

export type KitBrandInput = Pick<BrandProfile, 'colors' | 'fonts'>;

function channel(hex: string, i: number) {
  return parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
}

export function luminance(hex: string): number {
  if (!/^#[0-9a-fA-F]{6}/.test(hex)) return 0;
  const f = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(channel(hex, 0)) + 0.7152 * f(channel(hex, 1)) + 0.0722 * f(channel(hex, 2));
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const known = (family: string | undefined, fallback: string) => getFont(family ?? '')?.family ?? fallback;

export function kitTheme(layout: MediaKitLayout, brand: KitBrandInput): KitTheme {
  const accent = /^#[0-9a-fA-F]{6}$/.test(brand.colors.primary) ? brand.colors.primary.toUpperCase() : '#C6FF3D';
  let base: Omit<KitTheme, 'onAccent' | 'accentText'>;
  switch (layout) {
    case 'clean-professional':
      base = {
        layout,
        bg: '#FFFFFF',
        fg: '#1D2A3A',
        muted: '#5C6675',
        line: '#E3E6EA',
        panel: '#F6F7F9',
        accent,
        headerBand: '#1D2A3A',
        onHeader: '#FFFFFF',
        headerMuted: '#C7D0DB',
        displayFamily: known(brand.fonts.display, 'Archivo'),
        displayWeight: 800,
        bodyFamily: known(brand.fonts.body, 'Inter Tight'),
        monoFamily: 'JetBrains Mono',
      };
      break;
    case 'minimalist':
      base = {
        layout,
        bg: '#F7F6F2',
        fg: '#111111',
        muted: '#6B6B66',
        line: '#DDDBD4',
        panel: '#F7F6F2',
        accent,
        headerBand: null,
        onHeader: '#111111',
        headerMuted: '#6B6B66',
        displayFamily: 'Space Grotesk',
        displayWeight: 700,
        bodyFamily: 'Space Grotesk',
        monoFamily: 'JetBrains Mono',
      };
      break;
    default:
      base = {
        layout,
        bg: '#0B0B0C',
        fg: '#EDE7DA',
        muted: '#8C8C86',
        line: '#2A2A2F',
        panel: '#121214',
        accent,
        headerBand: null,
        onHeader: '#EDE7DA',
        headerMuted: '#8C8C86',
        displayFamily: 'Fraunces',
        displayWeight: 900,
        bodyFamily: known(brand.fonts.body, 'Inter Tight'),
        monoFamily: 'JetBrains Mono',
      };
  }
  const onAccent = contrastRatio(accent, '#0B0B0C') >= contrastRatio(accent, '#FFFFFF') ? '#0B0B0C' : '#FFFFFF';
  const accentText = contrastRatio(accent, base.bg) >= 3 ? accent : base.fg;
  return { ...base, onAccent, accentText };
}
