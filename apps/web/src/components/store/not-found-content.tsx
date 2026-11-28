import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';

const LINKS = [
  ['Shop', '/shop', 'Overlays, stream screens, thumbnails and brand kits'],
  ['Free tools', '/tools', 'Thumbnail maker, stream screens, overlays, widgets and more'],
  ['Setup guides', '/guides', 'How to add overlays and widgets to OBS, Streamlabs, Twitch and Kick'],
  ['Free templates', '/shop?price=free', 'Templates you can download and keep without paying'],
];

/** Site-styled 404 body, shared by app/not-found.tsx (unmatched URLs) and (site)/not-found.tsx (notFound() in pages). */
export function NotFoundContent() {
  return (
    <Container className="pb-8 pt-14 sm:pt-20">
      <div className="max-w-2xl">
        <h1 className="display text-[40px] sm:text-[52px]">Page not found</h1>
        <p className="mt-4 text-[17px] text-bone-2">There’s nothing at this address. The page may have moved, or the link may have a typo in it.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/" size="lg">
            Go to the homepage
          </ButtonLink>
          <ButtonLink href="/shop" size="lg" variant="secondary">
            Browse the shop
          </ButtonLink>
        </div>
      </div>
      <ul className="mt-16 grid max-w-4xl gap-x-10 sm:grid-cols-2">
        {LINKS.map(([label, href, sub]) => (
          <li key={href} className="border-t border-line py-4">
            <Link href={href} className="group block">
              <span className="font-semibold group-hover:underline group-hover:underline-offset-4">{label}</span>
              <span className="mt-1 block text-[14px] text-mute">{sub}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
