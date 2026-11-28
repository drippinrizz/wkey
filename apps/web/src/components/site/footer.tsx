import Link from 'next/link';
import { KeycapMark } from './logo';
import { SITE } from '@/lib/site';

const COLS = [
  {
    title: 'Shop',
    links: [
      ['Overlays and stream screens', '/shop/stream-essentials'],
      ['Thumbnails and end cards', '/shop/content-creation'],
      ['Brand kits', '/shop/creator-branding'],
      ['Media kits and sponsorship', '/shop/business'],
      ['OBS widgets', '/shop/widgets'],
      ['Free templates', '/shop?price=free'],
    ],
  },
  {
    title: 'Free tools',
    links: [
      ['Thumbnail maker', '/tools/thumbnail-maker'],
      ['Stream screen generator', '/tools/stream-screens'],
      ['Closing card maker', '/tools/closing-cards'],
      ['OBS overlay builder', '/tools/overlay-builder'],
      ['OBS widgets', '/tools/widgets'],
      ['Media kit builder', '/tools/media-kit'],
    ],
  },
  {
    title: 'Account',
    links: [
      ['Brand vault', '/brand'],
      ['Library', '/library'],
      ['OBS setup guides', '/guides'],
      ['License', '/licensing'],
      ['The original W key game', '/play/index.html'],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid w-full max-w-[1400px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr_1fr] lg:px-10">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5">
            <KeycapMark size={28} />
            <span className="text-lg font-extrabold tracking-[-0.02em]">WKeyClub</span>
          </div>
          <p className="mt-4 text-[14px] text-bone-2">
            Templates and browser tools for streamers. Every design is original and licensed for monetized channels. For clipping and captions, see{' '}
            <a href={SITE.sister.url} className="text-bone underline underline-offset-4" rel="noopener">
              {SITE.sister.name}
            </a>
            .
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="mb-3 text-[14px] font-semibold">{c.title}</div>
            <ul className="space-y-2">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-[14px] text-bone-2 hover:text-bone">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-2 px-4 py-5 text-[13px] text-mute sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <span>© {new Date().getFullYear()} WKeyClub. Fonts are SIL Open Font License.</span>
          <div className="flex gap-5">
            <Link href="/licensing" className="hover:text-bone">License</Link>
            <a href="/play/pp.html" className="hover:text-bone">Privacy</a>
            <Link href="/guides" className="hover:text-bone">Help</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
