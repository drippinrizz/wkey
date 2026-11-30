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
  puddle: { body: '#f4f6e8', bodyOpacity: 1, line: '#c2cba5', lineOpacity: .24 },
} as const;

// Broad liquid shoulders and a shallow sag along the lower edge of the setup stage.
const PUDDLE = 'M48 334 C53 202 136 90 252 108 C365 132 392 77 502 57 C638 32 672 92 781 76 C916 54 1045 88 1080 208 C1098 269 1081 321 1112 385 C1166 497 1091 611 1005 640 C931 666 950 744 862 755 C787 764 766 706 694 722 C584 746 551 822 447 783 C367 753 382 689 284 692 C163 699 95 654 99 567 C101 495 37 460 48 334 Z';

export function DripLines({ tone, className, puddleClipId }: { tone: keyof typeof TONES; className?: string; puddleClipId?: string }) {
  const maskId = `wkey-drip-${useId().replace(/:/g, '')}`;
  const t = TONES[tone];
  return (
    <svg aria-hidden className={cn('pointer-events-none h-full w-full', className)} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none">
      <defs>
        <path id={maskId + '-line'} d={LINE} />
        {puddleClipId && <clipPath id={puddleClipId} clipPathUnits="objectBoundingBox">
          <path d={PUDDLE} transform={`scale(${1 / VB_W} ${1 / VB_H})`} />
        </clipPath>}
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={VB_W} height={VB_H}>
          {tone === 'puddle' ? <path d={PUDDLE} fill="white" /> :
            <path d={CENTERLINE} fill="none" stroke="#fff" strokeWidth={104} strokeLinecap="round" strokeLinejoin="round" />}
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
