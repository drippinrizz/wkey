import Link from 'next/link';

/**
 * Members-only merch marquee shown under the hero. A single brand link to the shop:
 * an auto-scrolling row of WKEY CLUB tiles in the brand palette. Pauses on hover and
 * freezes under prefers-reduced-motion (see globals.css .wkey-merch).
 */

type Tile = { bg: string; fg: string };

// brand palette (globals.css @theme): ink / acid / bone / cobalt / bubble
const TILES: Tile[] = [
  { bg: 'var(--color-ink)', fg: 'var(--color-acid)' },
  { bg: 'var(--color-ink)', fg: 'var(--color-bone)' },
  { bg: 'var(--color-bone)', fg: 'var(--color-ink)' },
  { bg: 'var(--color-acid)', fg: 'var(--color-ink)' },
  { bg: 'var(--color-cobalt)', fg: 'var(--color-bone)' },
  { bg: 'var(--color-bubble)', fg: 'var(--color-ink)' },
];

function MerchTile({ bg, fg }: Tile) {
  return (
    <span
      aria-hidden
      className="flex h-[150px] w-[150px] shrink-0 flex-col items-center justify-center rounded-[6px] px-4 text-center sm:h-[180px] sm:w-[180px]"
      style={{ background: bg, color: fg }}
    >
      <span className="font-display text-[34px] font-extrabold leading-[0.82] tracking-[-0.04em] sm:text-[42px]">
        WKEY
        <br />
        CLUB
      </span>
      <span className="mt-2 text-[9px] font-semibold uppercase tracking-[0.3em] sm:text-[10px]">Members only</span>
    </span>
  );
}

export function MerchMarquee() {
  // two identical runs so the -50% scroll loops seamlessly
  const run = [...TILES, ...TILES];
  return (
    <section aria-label="WKeyClub members-only merch" className="border-y border-line bg-ink py-6">
      <Link
        href="/merch"
        aria-label="Shop WKeyClub members-only merch"
        className="wkey-merch group block overflow-hidden focus-visible:outline-none"
      >
        <div className="flex w-max gap-4 wkey-merch-track">
          {run.map((t, i) => (
            <MerchTile key={i} {...t} />
          ))}
          {run.map((t, i) => (
            <MerchTile key={`b-${i}`} {...t} />
          ))}
        </div>
      </Link>
    </section>
  );
}
