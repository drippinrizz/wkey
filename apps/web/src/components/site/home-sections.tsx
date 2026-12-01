import Link from 'next/link';
import type { ReactNode } from 'react';
import { CREDIT_PACKS, CREDIT_COSTS } from '@/lib/credits';
import { formatPrice } from '@/lib/site';
import { BurnCalculator } from './burn-calculator';
import { SiteFooter } from './footer';
import { ReceiptJourney } from './receipt-journey';
import { ReceiptBand } from './receipt-band';
import s from './receipt.module.css';

function ReceiptPage({ id, title, index, children }: { id: string; title: string; index: number; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={title} className={s.stop} data-stop="">
      <div className={s.carrier} data-carrier="">
        {index === 0 && <ReceiptBand index={-1} />}
        <div className={s.paper} data-stock="">{children}</div>
        {index < 2 && <ReceiptBand index={index} />}
      </div>
    </section>
  );
}

export function ClubReceipt() {
  return (
    <ReceiptJourney>
      <ReceiptPage id="pricing" title="pricing-title" index={0}>
        <div>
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
            <Link className={s.textLink} href="#stream-estimate">
              Estimate my stream <span aria-hidden>↓</span>
            </Link>
          </div>
        </div>
      </ReceiptPage>
      <ReceiptPage id="stream-estimate" title="estimate-title" index={1}>
        <div className={s.estimate}>
          <BurnCalculator />
        </div>
      </ReceiptPage>
      <ReceiptPage id="merch" title="merch-title" index={2}>
        <div className={s.merch}>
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
        </div>
        <SiteFooter receipt />
      </ReceiptPage>
    </ReceiptJourney>
  );
}
