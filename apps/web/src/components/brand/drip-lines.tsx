import { useId } from 'react';
import { cn } from '@/lib/cn';

/**
 * The brand's W drip: one bold meandering ribbon masked out of a field of topographic contour lines
 * that flow continuously downward (wkey-hero-flow in globals.css). Purely decorative.
 *
 * Two tones, each the inverse of the other:
 *  - acid: on the acid homepage hero, a slightly darker green body with darker green lines.
 *  - dark: on the near-black inverse pages, a barely lifted body with dark gray lines.
 */
const VB_W = 1153;
const VB_H = 822;
// the drip silhouette, stroked thick into a mask (approximates the owner's drawn shape)
const CENTERLINE =
  'M0,180 C110,320 210,470 330,600 C390,650 440,666 500,640 C545,618 582,586 620,600 C676,620 720,668 782,648 C862,620 910,470 975,345 C1035,235 1085,165 1140,150';

function buildLines(): string {
  const spacing = 40; // vertical gap between contour lines; the flow loop (520px) is a multiple of this
  const cycles = 3; // whole wave cycles across the width → tidy, seamless horizontally
  const wobble = 15;
  // [normalized x, depth px, gaussian width] — the drip lobes that give the lines their bunched topo look
  const drips: [number, number, number][] = [
    [0.12, 70, 0.05],
    [0.46, 48, 0.065],
    [0.8, 84, 0.04],
  ];
  const shape = (x: number) => {
    const t = (x / VB_W) * cycles * Math.PI * 2;
    let v = Math.sin(t) * wobble + Math.sin(t * 2.17 + 1.3) * wobble * 0.35;
    for (const [px, depth, wd] of drips) {
      let d = Math.abs(x / VB_W - px);
      d = Math.min(d, 1 - d);
      v += depth * Math.exp(-(d * d) / (2 * wd * wd));
    }
    return v;
  };
  const pts: string[] = [];
  for (let x = 0; x <= VB_W; x += 8) pts.push(`${x} ${shape(x).toFixed(1)}`);
  const d = 'M' + pts.join(' L');
  const lines: string[] = [];
  for (let y = -560; y <= VB_H + 560; y += spacing) lines.push(`<path d="${d}" transform="translate(0 ${y})"/>`);
  return lines.join('');
}

const LINES = buildLines();

const TONES = {
  acid: { body: '#9ed022', bodyOpacity: 0.3, line: '#5f7d3f', lineOpacity: 0.5 },
  dark: { body: '#ffffff', bodyOpacity: 0.018, line: '#2c2c30', lineOpacity: 0.9 },
} as const;

export function DripLines({ tone, className }: { tone: keyof typeof TONES; className?: string }) {
  const maskId = `wkey-drip-${useId().replace(/:/g, '')}`;
  const t = TONES[tone];
  return (
    <svg aria-hidden className={cn('pointer-events-none h-full w-full', className)} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none">
      <defs>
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
          dangerouslySetInnerHTML={{ __html: LINES }}
        />
      </g>
    </svg>
  );
}
