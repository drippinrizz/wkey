import Link from 'next/link';
import { CREDIT_PACKS, CREDIT_COSTS } from '@/lib/credits';
import { BurnCalculator } from './burn-calculator';
import s from './home.module.css';

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={s.pricing}>
      <div className={s.priceSpread}>
        <div className={s.pricePhoto}>
          <img
            src="/home/jars.webp"
            alt="Burnt toast eating a speech-bubble sticker on top of the biggest credit jar"
            width="1672"
            height="941"
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className={s.priceText}>
          <h2 id="pricing-title" className={s.headline}>
            Keep it <br />
            talking
          </h2>
          <p>
            Your buddy lives on stream for free. Each AI line costs {CREDIT_COSTS.buddy_quip} credit. You set
            the pace, and quiet stretches cost nothing.
          </p>
          <ul className={s.packs}>
            {CREDIT_PACKS.map((pack) => (
              <li key={pack.id}>
                <span>
                  <strong>{pack.label}</strong>
                  <small>
                    {pack.credits.toLocaleString('en-US')} lines{'note' in pack && ' · ' + pack.note}
                  </small>
                </span>
                <b>${pack.priceCents / 100}</b>
              </li>
            ))}
          </ul>
          <Link href="/credits" className={s.button}>
            Get credits
          </Link>
        </div>
      </div>
      <details className={s.estimate}>
        <summary>
          Estimate my stream cost<span aria-hidden>+</span>
        </summary>
        <BurnCalculator />
      </details>
    </section>
  );
}

export function Merch() {
  return (
    <section className={s.merch} aria-labelledby="merch-title">
      <div className={s.merchInner}>
        <div>
          <h2 id="merch-title" className={s.headline}>
            Club merch
          </h2>
          <p>Wear the W off stream.</p>
          <Link className={s.lightButton} href="/merch">
            Browse merch
          </Link>
        </div>
        <img
          alt="The W key patch in cream on black fabric"
          src="/home/key-patch.webp"
          width="232"
          height="337"
          loading="lazy"
        />
      </div>
    </section>
  );
}
