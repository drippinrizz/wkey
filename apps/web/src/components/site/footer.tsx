import Link from 'next/link';
import { KeycapMark } from './logo';
import { SITE } from '@/lib/site';

const COLS = [
  {
    title: 'Shop',
    links: [
      ['Stream Essentials', '/shop/stream-essentials'],
      ['Content Creation', '/shop/content-creation'],
      ['Creator Branding', '/shop/creator-branding'],
      ['Business & Sponsorships', '/shop/business'],
      ['Widgets & Utilities', '/shop/widgets'],
      ['Free Stuff', '/shop?price=free'],
    ],
  },
  {
    title: 'Free Tools',
    links: [
      ['Thumbnail Maker', '/tools/thumbnail-maker'],
      ['Stream Screen Generator', '/tools/stream-screens'],
      ['Closing Card Maker', '/tools/closing-cards'],
      ['OBS Overlay Builder', '/tools/overlay-builder'],
      ['OBS Widgets', '/tools/widgets'],
      ['Media Kit Builder', '/tools/media-kit'],
    ],
  },
  {
    title: 'Club',
    links: [
      ['Brand Vault', '/brand'],
      ['Library', '/library'],
      ['OBS Guides', '/guides'],
      ['Licensing', '/licensing'],
      ['Play the W Key', '/play/index.html'],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-32 border-t border-line">
      <div className="mx-auto grid w-full max-w-[1400px] gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <div className="flex items-center gap-3">
            <KeycapMark size={36} />
            <span className="display text-4xl">WKeyClub</span>
          </div>
          <p className="display mt-6 text-5xl text-acid">Everything outside the game.</p>
          <p className="mt-4 max-w-sm text-sm text-mute">
            Clips, cuts and captions live at{' '}
            <a href={SITE.sister.url} className="text-bone underline decoration-acid underline-offset-4" rel="noopener">
              {SITE.sister.name}
            </a>
            . Your brand lives here.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="label mb-5">{c.title}</div>
            <ul className="space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-bone-2 hover:text-acid">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-6 text-xs text-mute sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <span className="font-mono uppercase tracking-[0.14em]">© {new Date().getFullYear()} WKeyClub · All designs original · Fonts SIL OFL</span>
          <div className="flex gap-5 font-mono uppercase tracking-[0.14em]">
            <Link href="/licensing" className="hover:text-bone">License</Link>
            <a href="/play/pp.html" className="hover:text-bone">Privacy</a>
            <Link href="/guides" className="hover:text-bone">Support</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
