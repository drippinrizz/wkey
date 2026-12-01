import Link from 'next/link';
import type { ReactNode } from 'react';
import { CREDIT_PACKS, CREDIT_COSTS } from '@/lib/credits';
import { formatPrice } from '@/lib/site';
import { BurnCalculator } from './burn-calculator';
import { SiteFooter } from './footer';
import { ReceiptJourney } from './receipt-journey';
import s from './receipt.module.css';

function ReceiptPage({ children }: { children: ReactNode }) {
  return (
    <>
      <canvas className={s.bend} aria-hidden="true" />
      <div className={s.paper} data-stock="">{children}</div>
    </>
  );
}

export function ClubReceipt() {
  return (
    <ReceiptJourney>
      <ReceiptPage>
        <section className={s.pricing} id="pricing" aria-labelledby="pricing-title">
          <div className={s.imprint}>
            <span>WKeyClub</span>
            <span>Stream credits / USD</span>
          </div>
          <div className={s.mast}>
            <h2 id="pricing-title">
              Keep it
              <br />
              talking.
            </h2>
            <figure>
              <img src="/home/receipt-paperbag.png" alt="Paper Bag" width="270" height="335" loading="lazy" />
              <figcaption>“Yeah, I kept the receipt.”</figcaption>
            </figure>
          </div>
          <p className={s.lead}>
            Your buddy hangs out on stream for free. Each AI line costs {CREDIT_COSTS.buddy_quip} credit. You
            set the pace.
          </p>
          <table className={s.rates}>
            <caption className="sr-only">Credit packs</caption>
            <thead>
              <tr>
                <th scope="col">Credit pack</th>
                <th scope="col">AI lines</th>
                <th scope="col">Price</th>
              </tr>
            </thead>
            <tbody>
              {CREDIT_PACKS.map((pack) => (
                <tr key={pack.id}>
                  <th scope="row">
                    {pack.label}
                    {'note' in pack && <small>{pack.note}</small>}
                  </th>
                  <td>{Math.floor(pack.credits / CREDIT_COSTS.buddy_quip).toLocaleString('en-US')}</td>
                  <td>{formatPrice(pack.priceCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.terms}>Quiet time is free. Credits never expire.</p>
          <div className={s.links}>
            <Link className={s.action} href="/credits">
              Get credits <span aria-hidden>↗</span>
            </Link>
            <a className={s.textLink} href="#stream-estimate">
              Estimate my stream <span aria-hidden>↓</span>
            </a>
          </div>
        </section>
      </ReceiptPage>
      <ReceiptPage>
        <section id="stream-estimate" className={s.estimate} aria-labelledby="estimate-title">
          <BurnCalculator />
        </section>
      </ReceiptPage>
      <ReceiptPage>
        <section id="merch" className={s.merch} aria-labelledby="merch-title">
          <div>
            <h2 id="merch-title" className={s.title}>
              Club merch
            </h2>
            <p>Wear the W off stream.</p>
            <Link className={s.action} href="/merch">
              Browse merch <span aria-hidden>→</span>
            </Link>
          </div>
          <img
            src="/home/receipt-key.png"
            width="340"
            height="275"
            alt="The club’s embroidered W key patch"
            loading="lazy"
          />
        </section>
        <SiteFooter receipt />
      </ReceiptPage>
    </ReceiptJourney>
  );
}
