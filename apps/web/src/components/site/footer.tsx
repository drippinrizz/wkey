import Link from 'next/link';
import { Logo } from './logo';
import { SITE } from '@/lib/site';
import s from './receipt.module.css';

const COLS = [
  {
    title: 'The buddy',
    links: [['Make your buddy', '/buddy']],
  },
  {
    title: 'Club',
    links: [
      ['Merch', '/merch'],
      ['The original W key game', '/play/index.html'],
    ],
  },
  {
    title: 'Account',
    links: [
      ['Your account', '/account'],
      ['AI credits', '/credits'],
    ],
  },
];

export function SiteFooter({ receipt = false }: { receipt?: boolean } = {}) {
  return (
    <footer role="contentinfo" className={receipt ? s.footer : 'mt-24 border-t border-line'}>
      <div
        className={
          receipt
            ? s.directory
            : 'mx-auto grid w-full max-w-[1400px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr_1fr] lg:px-10'
        }
      >
        <div className="max-w-xs">
          {receipt ? (
            <Link className={s.wordmark} href="/">
              WKeyClub
            </Link>
          ) : (
            <Logo />
          )}
          <p className={receipt ? s.about : 'mt-4 text-[14px] text-bone-2'}>
            {SITE.tagline} An AI co-host that lives on your stream and talks with your chat. For clipping and
            captions, see{' '}
            <a
              href={SITE.sister.url}
              className={receipt ? s.inlineLink : 'text-bone underline underline-offset-4'}
              rel="noopener"
            >
              {SITE.sister.name}
            </a>
            .
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className={receipt ? s.navTitle : 'mb-3 text-[14px] font-semibold'}>{c.title}</div>
            <ul className="space-y-2">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className={receipt ? s.inlineLink : 'text-[14px] text-bone-2 hover:text-bone'}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className={receipt ? s.legal : 'border-t border-line'}>
        <div
          className={
            receipt
              ? s.legalLine
              : 'mx-auto flex w-full max-w-[1400px] flex-col gap-2 px-4 py-5 text-[13px] text-mute sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10'
          }
        >
          <span>© {new Date().getFullYear()} WKeyClub. Fonts are SIL Open Font License.</span>
          <div className="flex gap-5">
            <a href="/play/pp.html" className={receipt ? s.inlineLink : 'hover:text-bone'}>
              Privacy
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
