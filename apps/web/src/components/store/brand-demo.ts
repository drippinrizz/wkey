/** Pure helpers for the homepage live Brand Vault demo. */
import { BrandProfileSchema, type BrandProfile } from '@wkey/templates';

export const HOOK_SWATCHES = [
  { hex: '#C6FF3D', name: 'Acid' },
  { hex: '#FF4D2E', name: 'Signal' },
  { hex: '#4061FF', name: 'Cobalt' },
  { hex: '#FF5FCB', name: 'Bubblegum' },
  { hex: '#FFD23F', name: 'Arcade gold' },
  { hex: '#2EF2FF', name: 'Ice' },
  { hex: '#F2F2EE', name: 'Bone' },
];

/** Handle input → value allowed by the Brand Vault schema. */
export function sanitizeHandle(input: string): string {
  return input
    .replace(/^@+/, '')
    .replace(/[^A-Za-z0-9_.-]/g, '')
    .slice(0, 24);
}

export function buildDemoBrand(handle: string, primary: string): BrandProfile {
  const h = sanitizeHandle(handle);
  return BrandProfileSchema.parse({ name: h, handle: h, colors: { primary: /^#[0-9a-fA-F]{6}$/.test(primary) ? primary : '#C6FF3D' } });
}

