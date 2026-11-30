import { useId } from 'react';
import { cn } from '@/lib/cn';
import { CENTERLINE, LINE, rows, VB_W, VB_H } from './drip-geometry';

/**
 * The brand's W drip: one bold meandering ribbon masked out of a field of topographic contour lines
 * that flow continuously downward (wkey-hero-flow in globals.css). Purely decorative.
 *
 * The hero and tour share the same outline and line motion:
 *  - acid: on the acid homepage hero, a slightly darker green body with darker green lines.
 *  - dark: on the near-black inverse pages, a barely lifted body with dark gray lines.
 *  - intro: the character's title card sets both colors.
 */
const TONES = {
  acid: { body: '#9ed022', bodyOpacity: 0.3, line: '#5f7d3f', lineOpacity: 0.5 },
  dark: { body: '#ffffff', bodyOpacity: 0.018, line: '#2c2c30', lineOpacity: 0.9 },
  intro: { body: 'var(--mark-body)', bodyOpacity: 1, line: 'var(--mark-line)', lineOpacity: .75 },
} as const;

export function DripLines({ tone, className }: { tone: keyof typeof TONES; className?: string }) {
  const maskId = `wkey-drip-${useId().replace(/:/g, '')}`;
  const t = TONES[tone];
  return (
    <svg aria-hidden className={cn('pointer-events-none h-full w-full', className)} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none">
      <defs>
        <path id={maskId + '-line'} d={LINE} />
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={VB_W} height={VB_H}>
          <path d={CENTERLINE} fill="none" stroke="#fff" strokeWidth={104} strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect x="0" y="0" width={VB_W} height={VB_H} fill={t.body} fillOpacity={t.bodyOpacity} />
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

/** A flat impression of the same W on the product stage. */
export function DripCutout() {
  const id=useId();
  return <svg aria-hidden="true" className="h-full w-full" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none">
    <defs>
      <filter id={id} colorInterpolationFilters="sRGB" x="-5%" y="-5%" width="110%" height="110%">
        <feOffset in="SourceAlpha" dy="3" />
        <feGaussianBlur stdDeviation="2" result="soft" />
        <feComposite in="SourceAlpha" in2="soft" operator="out" result="edge" />
        <feFlood floodColor="#58770d" floodOpacity=".3" />
        <feComposite in2="edge" operator="in" />
        <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode /></feMerge>
      </filter>
    </defs>
    <path d={CENTERLINE} fill="none" stroke="#baf136" strokeWidth={104}
      strokeLinecap="round" strokeLinejoin="round" filter={`url(#${id})`} />
  </svg>;
}
