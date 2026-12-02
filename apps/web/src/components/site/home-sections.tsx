import Link from 'next/link';
import { BUDDY_PLANS, PLAN_IDS } from '@/lib/buddy/plans';
import { formatPrice } from '@/lib/site';
import { BurnCalculator } from './burn-calculator';
import { SiteFooter } from './footer';
import s from './receipt.module.css';

export function ClubReceipt() {
  return (
    <div className={s.roll}>
      <div id="club-receipt" className={s.paper}>
        <section id="pricing" className={s.pricing} aria-labelledby="pricing-title">
          <div className={s.imprint}>
            <span>WKeyClub</span>
            <span>Monthly plans / USD</span>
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
            React to your mic and chat with Chat React. Add gameplay watching and shared memories with Cohost, or choose Intelligence for enhanced replies.
          </p>
          <table className={s.rates}>
            <caption className="sr-only">Monthly buddy plans</caption>
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Visual hours</th>
                <th scope="col">Per month</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_IDS.map(id => (
                <tr key={id}>
                  <th scope="row">{BUDDY_PLANS[id].name}</th>
                  <td>{BUDDY_PLANS[id].visualHours || '—'}</td>
                  <td>{formatPrice(BUDDY_PLANS[id].monthlyCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.terms}>Visual hours count while your buddy receives gameplay. Mic and chat use no visual time.</p>
          <div className={s.links}>
            <Link className={s.action} href="/plans">
              Choose a plan <span aria-hidden>↗</span>
            </Link>
            <Link className={s.textLink} href="#stream-estimate">
              Estimate prepaid credits <span aria-hidden>↓</span>
            </Link>
          </div>
        </section>
        <section id="stream-estimate" className={s.estimate} aria-labelledby="estimate-title">
          <BurnCalculator />
        </section>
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
      </div>
    </div>
  );
}
