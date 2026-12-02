import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { creditHistory, getBalance, getPurchase } from '@/server/credits';
import { CREDIT_COSTS, CREDIT_PACKS, FEATURE_LABEL, QUIP_PACE } from '@/lib/credits';
import { Container } from '@/components/ui/primitives';
import { BuyCreditsButton } from '@/components/account/buy-credits';
import { formatDate, money } from '@/components/account/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'AI credits', robots: { index: false } };
export const dynamic = 'force-dynamic';

const REASON_LABEL = { purchase: 'Bought', spend: 'Used', refund: 'Refunded (AI failed)', reversal: 'Payment refunded', grant: 'Added' } as const;

function PaidBanner({ status, credits }: { status: string; credits: number }) {
  const ok = status === 'paid';
  return (
    <div role="status" className={cn('mt-8 rounded-[8px] px-5 py-4 text-[15px]', ok ? 'bg-acid/15 text-bone' : 'bg-ink-2 text-bone-2')} data-testid="purchase-status">
      {ok ? (
        <>
          <strong className="font-semibold">Payment received.</strong> {credits.toLocaleString('en-US')} credits were added to your balance.
        </>
      ) : status === 'pending' ? (
        <>Your payment is being confirmed. Credits appear here within a minute. Refresh to check.</>
      ) : (
        <>This checkout didn’t go through, so nothing was charged. You can try again below.</>
      )}
    </div>
  );
}

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ paid?: string; canceled?: string }> }) {
  const user = await requireUserPage('/credits');
  const sp = await searchParams;
  const [balance, history, purchase] = await Promise.all([getBalance(user.id), creditHistory(user.id), typeof sp.paid === 'string' ? getPurchase(user.id, sp.paid) : null]);

  return (
    <Container className="py-10 sm:py-14">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="display text-[32px] sm:text-[40px]">AI credits</h1>
          <p className="mt-3 max-w-[560px] text-[16px] text-bone-2">
            Prepaid AI replies use one credit each. Monthly buddy plans include AI replies. <Link className="underline" href="/plans">View plans and visual hours</Link>
          </p>
        </div>
        <div className="rounded-[10px] bg-ink-2 px-6 py-4 text-right">
          <div className="text-[13px] text-mute">Your balance</div>
          <div className="display mt-1 text-[40px] leading-none tabular-nums" data-testid="credit-balance">
            {balance.toLocaleString('en-US')}
          </div>
        </div>
      </header>

      {purchase && <PaidBanner status={purchase.status} credits={purchase.credits} />}
      {sp.canceled && !purchase && (
        <div role="status" className="mt-8 rounded-[8px] bg-ink-2 px-5 py-4 text-[15px] text-bone-2">
          Checkout was canceled. Nothing was charged.
        </div>
      )}

      <section aria-labelledby="packs-title" className="mt-12">
        <h2 id="packs-title" className="display text-2xl">
          Buy credits
        </h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {CREDIT_PACKS.map((p, i) => (
            <li key={p.id} className={cn('flex flex-col gap-4 rounded-[10px] bg-ink-2 p-5', i === 1 && 'ring-1 ring-acid/60')}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-semibold">{p.label}</span>
                {'note' in p && <span className="rounded-[4px] bg-acid/15 px-1.5 py-0.5 text-[12px] font-medium text-acid">{p.note}</span>}
              </div>
              <div>
                <div className="display text-[34px] leading-none tabular-nums">{p.credits.toLocaleString('en-US')}</div>
                <div className="mt-1 text-[14px] text-mute">credits</div>
              </div>
              <div className="text-[13px] text-bone-2">
                About {Math.round(p.credits / CREDIT_COSTS.buddy_quip / QUIP_PACE.default)} stream hours if you use the full default budget of {QUIP_PACE.default} AI lines every hour.
              </div>
              <div className="mt-auto">
                <BuyCreditsButton pack={p.id} label={`Buy for ${money(p.priceCents)}`} primary={i === 1} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-mute">Credit packs are one-time purchases through Stripe.</p>
      </section>

      <div className="mt-14 grid gap-12 lg:grid-cols-[360px_1fr] lg:gap-16">
        <section aria-labelledby="costs-title">
          <h2 id="costs-title" className="display text-2xl">
            What things cost
          </h2>
          <ul className="mt-5 divide-y divide-line rounded-[8px] bg-ink-2 px-4">
            <li className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
              <span>
                <span className="text-bone">One generated AI line</span>
                <span className="block text-[13px] text-mute">A line uses a credit when generated, even if the conversation moves on before it appears.</span>
              </span>
              <span className="shrink-0 tabular-nums text-bone-2">{CREDIT_COSTS.buddy_quip} credit</span>
            </li>
          </ul>
          <p className="mt-4 text-[13px] text-mute">
            Choose the hourly AI line budget in your buddy’s Personality settings. Mic and chat reactions use no visual time. Watching a broadcast draws from your plan’s visual hours.{' '}
            <Link href="/buddy" className="text-bone-2 underline underline-offset-4 hover:text-bone">
              Open your buddy
            </Link>
          </p>
        </section>

        <section aria-labelledby="history-title">
          <h2 id="history-title" className="display text-2xl">
            History
          </h2>
          {history.length ? (
            <ul className="mt-5 divide-y divide-line rounded-[8px] bg-ink-2 px-4" data-testid="credit-history">
              {history.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
                  <span className="min-w-0">
                    <span className="text-bone">{REASON_LABEL[h.reason]}</span>
                    {h.feature && <span className="text-bone-2">, {FEATURE_LABEL[h.feature] ?? h.feature}</span>}
                    <span className="block text-[13px] text-mute">{formatDate(h.createdAt, true)}</span>
                  </span>
                  <span className={cn('shrink-0 tabular-nums', h.delta > 0 ? 'text-ok' : 'text-bone-2')}>
                    {h.delta > 0 ? '+' : '−'}
                    {Math.abs(h.delta).toLocaleString('en-US')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-[14px] text-mute">No credit activity yet. Purchases and AI runs show up here.</p>
          )}
        </section>
      </div>
    </Container>
  );
}
