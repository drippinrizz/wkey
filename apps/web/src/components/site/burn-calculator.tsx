'use client';

import { useId, useState } from 'react';
import { OWNER_DAILY_QUIP_LIMIT, QUIP_PACE, estimateBurn } from '@/lib/credits';
import s from './receipt.module.css';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function runway(n: number, unit: string) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1) return 'under 1 ' + unit;
  const whole = Math.floor(n);
  return whole.toLocaleString('en-US') + ' ' + unit + (whole === 1 ? '' : 's');
}
function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className={s.slider}>
      <div>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>
          {value} {unit}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={value + ' ' + unit}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}
export function BurnCalculator() {
  const [quipsPerHour, setQph] = useState<number>(QUIP_PACE.default);
  const [hoursPerStream, setHours] = useState(3);
  const [streamsPerWeek, setStreams] = useState(4);
  const est = estimateBurn({ quipsPerHour, hoursPerStream, streamsPerWeek });
  const capped = est.creditsPerStream < est.quipsPerHour * hoursPerStream;
  return (
    <>
      <h2 id="estimate-title" className={s.title}>
        Your stream estimate
      </h2>
      <p className={s.explain}>Set your schedule and how often your buddy can speak.</p>
      <div className={s.settings}>
        <Slider
          label="Chattiness"
          value={quipsPerHour}
          min={QUIP_PACE.min}
          max={QUIP_PACE.max}
          unit="lines/hr"
          onChange={setQph}
        />
        <Slider
          label="Stream length"
          value={hoursPerStream}
          min={1}
          max={12}
          unit={hoursPerStream === 1 ? 'hour' : 'hours'}
          onChange={setHours}
        />
        <Slider
          label="Streams a week"
          value={streamsPerWeek}
          min={1}
          max={7}
          unit={streamsPerWeek === 1 ? 'stream' : 'streams'}
          onChange={setStreams}
        />
      </div>
      <div className={s.total} aria-live="polite" aria-atomic="true">
        <span>
          Monthly max <small>at Starter pricing</small>
        </span>
        <strong>{currency.format(est.monthCentsHigh / 100)}</strong>
      </div>
      <div className={s.usage}>
        <p>
          <span>Credits per stream</span>
          <b>{est.creditsPerStream.toLocaleString('en-US')}</b>
        </p>
        <p>
          <span>Credits per month</span>
          <b>{est.creditsPerMonth.toLocaleString('en-US')}</b>
        </p>
        <p>
          <span>Monthly max on Pro</span>
          <b>{currency.format(est.monthCentsLow / 100)}</b>
        </p>
      </div>
      {capped && <p className={s.explain}>The daily limit is {OWNER_DAILY_QUIP_LIMIT} AI lines.</p>}
      <h4 className={s.runwayTitle}>How long a pack lasts</h4>
      <ul className={s.runway}>
        {est.packs.map((pack) => (
          <li key={pack.id}>
            <span>
              <b>{pack.label}</b>
              <small>{pack.centsPerHour.toFixed(1)}¢ per hour</small>
            </span>
            <span>
              {runway(pack.streams, 'stream')}
              <small>{runway(pack.weeks, 'week')}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className={s.terms}>
        These figures assume your buddy speaks at the limit. Quiet stretches leave more credits for later.
      </p>
    </>
  );
}
