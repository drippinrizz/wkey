/**
 * Widget style presets — one per catalog style (STYLES in @wkey/templates), so a widget can match
 * an overlay pack, plus "use my brand colors" from the Brand Vault.
 */
import { STYLES, getFont, type BrandProfile, type StyleKey } from '@wkey/templates';
import type { WidgetStyle } from './schema';

type PresetValues = Omit<WidgetStyle, 'preset' | 'fontSize' | 'align'>;

export const WIDGET_STYLE_PRESETS: Record<StyleKey, PresetValues> = {
  tactical: { fontFamily: 'Chakra Petch', fontWeight: 700, textColor: '#E8E4D8', accentColor: '#C6FF3D', trackColor: '#E8E4D826', plate: 'solid', plateColor: '#1A1D16', uppercase: true, letterSpacing: 0.08, shadow: false },
  minimalist: { fontFamily: 'Inter Tight', fontWeight: 500, textColor: '#111111', accentColor: '#111111', trackColor: '#11111122', plate: 'solid', plateColor: '#F4F3EF', uppercase: false, letterSpacing: -0.01, shadow: false },
  cyberpunk: { fontFamily: 'Orbitron', fontWeight: 800, textColor: '#2EF2FF', accentColor: '#FF2E88', trackColor: '#2EF2FF26', plate: 'glass', plateColor: '#0A0614', uppercase: true, letterSpacing: 0.06, shadow: true },
  'retro-arcade': { fontFamily: 'Press Start 2P', fontWeight: 400, textColor: '#FFD23F', accentColor: '#3DDCFF', trackColor: '#FFD23F26', plate: 'solid', plateColor: '#100820', uppercase: true, letterSpacing: 0, shadow: false },
  'competitive-fps': { fontFamily: 'Russo One', fontWeight: 400, textColor: '#F2F2EE', accentColor: '#FF3B3B', trackColor: '#F2F2EE22', plate: 'solid', plateColor: '#0D0F12', uppercase: true, letterSpacing: 0.04, shadow: false },
  'japanese-streetwear': { fontFamily: 'Dela Gothic One', fontWeight: 400, textColor: '#111111', accentColor: '#E63B2E', trackColor: '#11111122', plate: 'solid', plateColor: '#F1EDE4', uppercase: true, letterSpacing: 0.02, shadow: false },
  vaporwave: { fontFamily: 'Syne', fontWeight: 800, textColor: '#FF71CE', accentColor: '#01CDFE', trackColor: '#FF71CE26', plate: 'glass', plateColor: '#1B0B3A', uppercase: true, letterSpacing: 0.05, shadow: true },
  'clean-professional': { fontFamily: 'Inter Tight', fontWeight: 700, textColor: '#1D2A3A', accentColor: '#3D7BFF', trackColor: '#1D2A3A1F', plate: 'solid', plateColor: '#FFFFFF', uppercase: false, letterSpacing: 0, shadow: false },
  cozy: { fontFamily: 'Fredoka', fontWeight: 700, textColor: '#5B3A29', accentColor: '#F29E4C', trackColor: '#5B3A2922', plate: 'solid', plateColor: '#F6EADB', uppercase: false, letterSpacing: 0, shadow: false },
  'dark-editorial': { fontFamily: 'Fraunces', fontWeight: 900, textColor: '#EDE7DA', accentColor: '#C6FF3D', trackColor: '#EDE7DA22', plate: 'solid', plateColor: '#0B0B0C', uppercase: false, letterSpacing: -0.01, shadow: false },
  scrapbook: { fontFamily: 'Caveat', fontWeight: 700, textColor: '#473A54', accentColor: '#E9619E', trackColor: '#473A5422', plate: 'solid', plateColor: '#F4E9F2', uppercase: false, letterSpacing: 0, shadow: false },
  'comic-book': { fontFamily: 'Bangers', fontWeight: 400, textColor: '#1B1430', accentColor: '#E5352E', trackColor: '#1B143022', plate: 'solid', plateColor: '#F8EFD8', uppercase: true, letterSpacing: 0.04, shadow: false },
  'hand-drawn': { fontFamily: 'Gochi Hand', fontWeight: 400, textColor: '#3A3330', accentColor: '#E2574C', trackColor: '#3A333022', plate: 'solid', plateColor: '#F6ECD4', uppercase: false, letterSpacing: 0.01, shadow: false },
  paint: { fontFamily: 'Comic Neue', fontWeight: 700, textColor: '#17171F', accentColor: '#E8252A', trackColor: '#17171F22', plate: 'solid', plateColor: '#FFFFFF', uppercase: false, letterSpacing: 0, shadow: false },
  'fireplace-ghost': { fontFamily: 'Patrick Hand', fontWeight: 400, textColor: '#2B2119', accentColor: '#E07A3A', trackColor: '#2B211922', plate: 'solid', plateColor: '#D9C2A7', uppercase: false, letterSpacing: 0, shadow: false },
  'technical-difficulties': { fontFamily: 'Patrick Hand', fontWeight: 400, textColor: '#2B2418', accentColor: '#D9622B', trackColor: '#2B241822', plate: 'solid', plateColor: '#EFE3C8', uppercase: true, letterSpacing: 0.06, shadow: false },
  'the-aquarium': { fontFamily: 'VT323', fontWeight: 400, textColor: '#9FE3D2', accentColor: '#D8E86B', trackColor: '#9FE3D226', plate: 'solid', plateColor: '#143A3F', uppercase: false, letterSpacing: 0, shadow: false },
  'motel-after-midnight': { fontFamily: 'Bangers', fontWeight: 400, textColor: '#1E1B2C', accentColor: '#F06D9C', trackColor: '#1E1B2C22', plate: 'solid', plateColor: '#FAC79F', uppercase: true, letterSpacing: 0.04, shadow: false },
};

export const PRESET_LIST = STYLES.map((s) => ({ key: s.key, name: s.name, swatch: s.swatch }));

export function applyPreset(style: WidgetStyle, key: StyleKey): WidgetStyle {
  return { ...style, ...WIDGET_STYLE_PRESETS[key], preset: key };
}

/** One-click "Use my brand colors": text, accent, plate and display font from the Brand Vault. */
export function applyBrand(style: WidgetStyle, brand: BrandProfile): WidgetStyle {
  const c = brand.colors;
  return {
    ...style,
    preset: null,
    textColor: (c.text || style.textColor).toUpperCase(),
    accentColor: (c.primary || style.accentColor).toUpperCase(),
    trackColor: `${(c.text || style.textColor).toUpperCase().slice(0, 7)}26`,
    plateColor: (c.background || style.plateColor).toUpperCase(),
    fontFamily: getFont(brand.fonts.display)?.family ?? style.fontFamily,
  };
}
