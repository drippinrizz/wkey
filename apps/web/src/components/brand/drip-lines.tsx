import { useId } from 'react';
import { cn } from '@/lib/cn';
import { CENTERLINE, LINE, rows, VB_W, VB_H } from './drip-geometry';

/**
 * The brand's W drip: one bold meandering ribbon masked out of a field of topographic contour lines
 * that flow continuously downward (wkey-hero-flow in globals.css). Purely decorative.
 *
 * Two tones, each the inverse of the other:
 *  - acid: on the acid homepage hero, a slightly darker green body with darker green lines.
 *  - dark: on the near-black inverse pages, a barely lifted body with dark gray lines.
 */
const TONES = {
  acid: { body: '#9ed022', bodyOpacity: 0.3, line: '#5f7d3f', lineOpacity: 0.5 },
  dark: { body: '#ffffff', bodyOpacity: 0.018, line: '#2c2c30', lineOpacity: 0.9 },
  foil: { body: '#98b387', bodyOpacity: .94, line: '#25392d', lineOpacity: .64 },
} as const;

export function DripLines({ tone, className }: { tone: keyof typeof TONES; className?: string }) {
  const maskId = `wkey-drip-${useId().replace(/:/g, '')}`;
  const t = TONES[tone];
  return (
    <svg aria-hidden className={cn('pointer-events-none h-full w-full', className)} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none">
      <defs>
        {tone==='foil' && <linearGradient id={maskId+'-foil'} x1="0" y1=".8" x2="1" y2=".15" gradientUnits="objectBoundingBox">
          <stop stopColor="#66745f"/><stop offset=".15" stopColor="#dfe6c6"/><stop offset=".27" stopColor="#72887d"/>
          <stop offset=".37" stopColor="#e8e7e4"/><stop offset=".48" stopColor="#b4aeca"/><stop offset=".61" stopColor="#4e6f5b"/>
          <stop offset=".78" stopColor="#cde78c"/><stop offset=".87" stopColor="#f1f5d9"/><stop offset="1" stopColor="#79997e"/>
        </linearGradient>}
        <path id={maskId + '-line'} d={LINE} />
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={VB_W} height={VB_H}>
          <path d={CENTERLINE} fill="none" stroke="#fff" strokeWidth={104} strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect x="0" y="0" width={VB_W} height={VB_H} fill={tone==='foil'?`url(#${maskId}-foil)`:t.body} fillOpacity={t.bodyOpacity} />
        <g
          className="wkey-hero-flow"
          fill="none"
          stroke={t.line}
          strokeOpacity={t.lineOpacity}
          strokeWidth={2}
          strokeLinecap="round"
        >
          {rows.map((y, i) => <use key={y} href={'#' + maskId + '-line'} y={y} strokeDashoffset={(i % 13) * 12} />)}
        </g>
      </g>
    </svg>
  );
}
