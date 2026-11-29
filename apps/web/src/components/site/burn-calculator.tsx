'use client';

import { useId, useState } from 'react';
import { OWNER_DAILY_QUIP_LIMIT, QUIP_PACE, estimateBurn } from '@/lib/credits';

const INK = '#111110';

function dollars(cents: number) {
  const d = cents / 100;
  return d >= 100 ? `$${Math.round(d)}` : `$${d.toFixed(2)}`;
}

function runway(n: number, unit: string) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1) return `under 1 ${unit}`;
  const whole = Math.floor(n);
  return `${whole.toLocaleString('en-US')} ${unit}${whole === 1 ? '' : 's'}`;
}

function Slider({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-[15px] font-bold uppercase tracking-[0.08em]">
          {label}
        </label>
        <output htmlFor={id} className="text-[22px] font-extrabold tabular-nums tracking-[-0.02em]">
          {value}
          <span className="text-[15px] font-semibold"> {unit}</span>
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer"
        style={{ accentColor: INK }}
      />
    </div>
  );
}

/** Landing-page burn-rate calculator: the same Chattiness setting the buddy builder has, priced out. */
export function BurnCalculator() {
  const [quipsPerHour, setQph] = useState<number>(QUIP_PACE.default);
  const [hoursPerStream, setHours] = useState(3);
  const [streamsPerWeek, setStreams] = useState(4);
  const est = estimateBurn({ quipsPerHour, hoursPerStream, streamsPerWeek });
  const capped = est.creditsPerStream < est.quipsPerHour * hoursPerStream;

  return (
    <div className="mt-16 border-t-2 pt-6" style={{ borderColor: INK }} aria-labelledby="burn-title">
      <h3 id="burn-title" className="text-[30px] font-extrabold leading-none tracking-[-0.03em] sm:text-[40px]">
        What will it cost you?
      </h3>
      <p className="mt-3 max-w-2xl text-[17px] font-medium leading-snug">
        Set Chattiness the way you would in the builder. This is the most it can spend: it only talks when chat or you give it something to answer, so quiet stretches cost nothing.
      </p>

      <div className="mt-10 grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col gap-8 lg:col-span-5">
          <Slider label="Chattiness" value={quipsPerHour} min={QUIP_PACE.min} max={QUIP_PACE.max} unit="lines/hr" onChange={setQph} />
          <Slider label="Stream length" value={hoursPerStream} min={1} max={12} unit={hoursPerStream === 1 ? 'hour' : 'hours'} onChange={setHours} />
          <Slider label="Streams a week" value={streamsPerWeek} min={1} max={7} unit={streamsPerWeek === 1 ? 'stream' : 'streams'} onChange={setStreams} />
        </div>

        <div className="lg:col-span-7" aria-live="polite">
          <p className="text-[15px] font-bold uppercase tracking-[0.08em]">At most, per month</p>
          <p className="mt-2 text-[72px] font-extrabold leading-[0.85] tracking-[-0.05em] tabular-nums sm:text-[104px]">
            {dollars(est.monthCentsHigh)}
          </p>
          <p className="mt-3 text-[17px] font-semibold">
            {est.creditsPerMonth.toLocaleString('en-US')} credits · {dollars(est.monthCentsLow)} on Pro pricing
          </p>
          <p className="mt-1 text-[15px] font-medium">
            {est.creditsPerStream.toLocaleString('en-US')} credits per stream
            {capped && ` (the ${OWNER_DAILY_QUIP_LIMIT}-a-day cap kicks in)`}
          </p>

          <ul className="mt-8 grid border-t-2 sm:grid-cols-3" style={{ borderColor: INK }}>
            {est.packs.map((p, i) => (
              <li key={p.id} className={`pb-2 pt-4 ${i ? 'border-t-2 sm:border-l-2 sm:border-t-0 sm:pl-5' : ''}`} style={{ borderColor: INK }}>
                <span className="block text-[15px] font-bold">
                  {p.label} · {dollars(p.priceCents)}
                </span>
                <span className="mt-1 block text-[26px] font-extrabold leading-tight tracking-[-0.03em] tabular-nums">{runway(p.streams, 'stream')}</span>
                <span className="block text-[15px] font-medium tabular-nums">
                  {runway(p.weeks, 'week')} · {p.centsPerHour.toFixed(1)}¢/hr
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
