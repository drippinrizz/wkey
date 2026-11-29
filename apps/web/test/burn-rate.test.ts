import { describe, expect, it } from 'vitest';
import { CREDIT_PACKS, OWNER_DAILY_QUIP_LIMIT, QUIP_PACE, estimateBurn } from '@/lib/credits';
import { BuddyConfig } from '@/lib/buddy/schema';

describe('estimateBurn (landing burn-rate calculator)', () => {
  it('prices the default buddy: 20 lines/hr, 3h streams, 4 a week', () => {
    const e = estimateBurn({ quipsPerHour: 20, hoursPerStream: 3, streamsPerWeek: 4 });
    expect(e.creditsPerStream).toBe(60);
    expect(e.creditsPerWeek).toBe(240);
    expect(e.creditsPerMonth).toBe(1040); // 240 × 52/12
    const rate = (id: string) => { const p = CREDIT_PACKS.find((x) => x.id === id)!; return p.priceCents / p.credits; };
    expect(e.monthCentsHigh).toBeCloseTo(1040 * rate('starter'));
    expect(e.monthCentsLow).toBeCloseTo(1040 * rate('pro'));
    const starter = e.packs.find((p) => p.id === 'starter')!;
    expect(starter.streams).toBeCloseTo(starter.credits / 60);
    expect(starter.weeks).toBeCloseTo(starter.credits / 240);
    expect(starter.centsPerHour).toBeCloseTo(20 * rate('starter'));
  });

  it('clamps the pace to what the builder allows', () => {
    expect(estimateBurn({ quipsPerHour: 1000, hoursPerStream: 1, streamsPerWeek: 1 }).quipsPerHour).toBe(QUIP_PACE.max);
    expect(estimateBurn({ quipsPerHour: 0, hoursPerStream: 1, streamsPerWeek: 1 }).quipsPerHour).toBe(QUIP_PACE.min);
    expect(estimateBurn({ quipsPerHour: Number.NaN, hoursPerStream: 1, streamsPerWeek: 1 }).quipsPerHour).toBe(QUIP_PACE.min);
  });

  it('applies the server daily cap to long streams', () => {
    const e = estimateBurn({ quipsPerHour: 60, hoursPerStream: 12, streamsPerWeek: 7 });
    expect(e.creditsPerStream).toBe(OWNER_DAILY_QUIP_LIMIT);
    expect(e.creditsPerWeek).toBe(OWNER_DAILY_QUIP_LIMIT * 7);
  });

  it('never divides by zero when nothing streams', () => {
    const e = estimateBurn({ quipsPerHour: 20, hoursPerStream: 0, streamsPerWeek: 0 });
    expect(e.creditsPerMonth).toBe(0);
    expect(e.packs.every((p) => p.streams === Infinity && p.weeks === Infinity)).toBe(true);
  });

  it('keeps every pack bonus label true against the Starter rate', () => {
    const base = CREDIT_PACKS[0].priceCents / CREDIT_PACKS[0].credits;
    for (const p of CREDIT_PACKS) {
      if (!('note' in p)) continue;
      const bonus = Math.round((p.credits / (p.priceCents / base) - 1) * 100);
      expect(p.note).toBe(`${bonus}% bonus`);
    }
  });

  it('covers every pack, cheapest-per-credit last', () => {
    const e = estimateBurn({ quipsPerHour: 30, hoursPerStream: 2, streamsPerWeek: 3 });
    expect(e.packs.map((p) => p.id)).toEqual(CREDIT_PACKS.map((p) => p.id));
    expect(e.packs.at(-1)!.centsPerHour).toBeLessThan(e.packs[0].centsPerHour);
  });

  it('shares its pace bounds with the buddy config the server enforces', () => {
    const shape = BuddyConfig.shape.quipsPerHour;
    expect(shape.safeParse(QUIP_PACE.min).success).toBe(true);
    expect(shape.safeParse(QUIP_PACE.max).success).toBe(true);
    expect(shape.safeParse(QUIP_PACE.min - 1).success).toBe(false);
    expect(shape.safeParse(QUIP_PACE.max + 1).success).toBe(false);
  });
});
