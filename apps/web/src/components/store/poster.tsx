import { STYLE_MAP, type StyleKey } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { posterPalette } from './palette';

/**
 * Typographic poster used wherever a preview image is missing (or still loading):
 * the product's style swatch + its name set huge, like a drop poster. Purely CSS,
 * sized with container query units so it scales from a 160px card to a full gallery.
 */
export function Poster({ name, style, label, index, className }: { name: string; style?: string | null; label?: string; index?: string; className?: string }) {
  const info = style ? STYLE_MAP[style as StyleKey] : undefined;
  const swatch = info?.swatch ?? (['#121214', '#C6FF3D', '#F2F2EE'] as [string, string, string]);
  const pal = posterPalette(swatch);
  const words = name.trim().split(/\s+/);
  const long = name.length > 22;
  return (
    <div className={cn('absolute inset-0 overflow-hidden text-left [container-type:size]', className)} style={{ background: pal.bg, color: pal.ink }} aria-hidden>
      <Texture style={(style as StyleKey) ?? null} accent={pal.accent} ink={pal.ink} />
      {/* labels sit top-right: the top-left corner is reserved for card badges */}
      <div className="absolute right-[5cqw] top-[5cqh] flex items-start gap-[2cqw] font-mono uppercase" style={{ fontSize: 'max(9px, 2.4cqw)', letterSpacing: '0.14em', color: pal.muted }}>
        <span>{label ?? info?.name ?? 'WKeyClub'}</span>
        <span style={{ color: pal.ink }}>{index ?? 'WKC'}</span>
      </div>
      <div
        className="absolute inset-x-[5cqw] bottom-[13cqh] font-display uppercase"
        style={{ fontSize: long ? '10.5cqw' : '13cqw', lineHeight: 0.86, letterSpacing: '-0.01em' }}
      >
        {words.map((w, i) => (
          <span key={i} className="block" style={i === words.length - 1 ? { color: pal.accent } : undefined}>
            {w}
          </span>
        ))}
      </div>
      <div className="absolute inset-x-[5cqw] bottom-[5cqh] flex h-[1.6cqh] min-h-1 gap-[0.8cqw]">
        {swatch.map((c, i) => (
          <span key={i} className="flex-1" style={{ background: c, outline: `1px solid ${pal.muted}` }} />
        ))}
      </div>
    </div>
  );
}

function Texture({ style, accent, ink }: { style: StyleKey | null; accent: string; ink: string }) {
  switch (style) {
    case 'tactical':
      return (
        <div
          className="absolute inset-x-0 top-[38%] h-[9%] opacity-90"
          style={{ background: `repeating-linear-gradient(-45deg, ${accent} 0 12px, transparent 12px 24px)` }}
        />
      );
    case 'competitive-fps':
      return <div className="absolute -right-[10%] top-0 h-full w-[55%] -skew-x-[14deg]" style={{ background: accent, opacity: 0.92 }} />;
    case 'cyberpunk':
    case 'vaporwave':
      return (
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `linear-gradient(${accent}55 1px, transparent 1px), linear-gradient(90deg, ${accent}55 1px, transparent 1px)`,
            backgroundSize: '9% 14%',
            maskImage: 'linear-gradient(to bottom, transparent 30%, black)',
          }}
        />
      );
    case 'retro-arcade':
      return <div className="absolute inset-0 opacity-25" style={{ backgroundImage: `repeating-linear-gradient(0deg, ${ink} 0 1px, transparent 1px 4px)` }} />;
    case 'japanese-streetwear':
      return <div className="absolute right-[7%] top-[14%] aspect-square w-[30%] rounded-full" style={{ background: accent }} />;
    case 'cozy':
      return <div className="absolute -right-[12%] -top-[20%] aspect-square w-[60%] rounded-full opacity-60" style={{ background: accent }} />;
    case 'dark-editorial':
      return (
        <div className="absolute -right-[2%] -top-[12%] font-serif font-black italic leading-none opacity-15" style={{ fontSize: '70cqh', color: ink }}>
          Nº
        </div>
      );
    case 'clean-professional':
      return <div className="absolute inset-x-[5cqw] top-[14cqh] h-px" style={{ background: accent }} />;
    default:
      return null;
  }
}
