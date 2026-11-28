import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { ArrowRight } from './bits';

const LINKS = [
  ['Shop', '/shop', 'Overlays, screens, thumbnails, kits'],
  ['Free tools', '/tools', 'Seven generators in your browser'],
  ['Guides', '/guides', 'OBS, Streamlabs, Twitch, Kick'],
  ['Free stuff', '/shop?price=free', 'Free downloads, clean exports'],
];

/** Site-styled 404 body, shared by app/not-found.tsx (unmatched URLs) and (site)/not-found.tsx (notFound() in pages). */
export function NotFoundContent() {
  return (
    <div className="grain relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
      <Container className="relative pb-8 pt-14 sm:pt-20">
        <div className="label flex items-center gap-3">
          <span className="text-signal">[ 404 ]</span> Respawn point
        </div>
        <h1 className="display mt-6 text-[clamp(4.5rem,17vw,16rem)] leading-[0.84]">
          Out of
          <br />
          <span className="text-transparent [-webkit-text-stroke:2px_var(--color-bone)]">bounds</span>
          <span className="text-signal">.</span>
        </h1>
        <div className="mt-10 grid gap-10 border-t border-line pt-8 md:grid-cols-12">
          <p className="text-lg text-bone-2 md:col-span-5">This page doesn’t exist, moved, or was never in the map. Everything outside the game is still right here.</p>
          <div className="flex flex-col gap-3 sm:flex-row md:col-span-7 md:justify-end">
            <ButtonLink href="/" size="lg">
              Back to base <ArrowRight />
            </ButtonLink>
            <ButtonLink href="/shop" size="lg" variant="secondary">
              Browse the shop
            </ButtonLink>
          </div>
        </div>
        <ul className="mt-16 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {LINKS.map(([label, href, sub]) => (
            <li key={href} className="bg-ink">
              <Link href={href} className="group flex h-full flex-col justify-between gap-6 p-5 hover:bg-ink-2">
                <ArrowRight className="text-mute group-hover:text-acid" />
                <span>
                  <span className="display block text-3xl group-hover:text-acid">{label}</span>
                  <span className="mt-1 block text-sm text-mute">{sub}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </div>
  );
}
