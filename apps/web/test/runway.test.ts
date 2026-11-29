import { describe, expect, it } from 'vitest';
import { EXIT_START_MS, LANDED_MS, RUNWAY, RUNWAY_MOTION, RUNWAY_MS, runwayAt, runwayKeyframes } from '@/lib/buddy/runway';

describe('homepage buddy runway', () => {
  it('pulls fast, drives slow, performs, then exits', () => {
    expect(RUNWAY.pullMs).toBeLessThan(RUNWAY.driveMs / 4);
    expect(runwayAt(0)).toEqual({ phase: 'pull', mood: 'wave' });
    expect(runwayAt(RUNWAY.pullMs + 10)).toEqual({ phase: 'drive', mood: 'wave' });
    expect(runwayAt(LANDED_MS)).toEqual({ phase: 'perform', mood: RUNWAY.perform[0].mood });
    expect(runwayAt(LANDED_MS + RUNWAY.perform[0].ms)).toEqual({ phase: 'perform', mood: RUNWAY.perform[1].mood });
    expect(runwayAt(EXIT_START_MS).phase).toBe('exit');
    expect(runwayAt(RUNWAY_MS - 1).phase).toBe('exit');
  });

  it('keyframes play only a tenth of the fly-in by default and land unscaled on the mark', () => {
    const full = runwayKeyframes({ x: 60, y: -64 }, 1);
    const offsets = full.map((f) => f.offset as number);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(offsets[0]).toBe(0);
    expect(offsets[offsets.length - 1]).toBe(1);
    expect(full[0].transform).toBe('translate(60%, -64%) scale(0.16) rotateY(-42deg)');

    const subtle = runwayKeyframes({ x: 60, y: -64 });
    expect(RUNWAY_MOTION).toBe(0.1);
    expect(subtle[0].transform).toBe('translate(6%, -6.4%) scale(0.92) rotateY(-4.2deg)');
    expect(subtle.find((f) => f.offset === LANDED_MS / RUNWAY_MS)?.transform).toBe('translate(0%, 0%) scale(1) rotateY(0deg)');
    expect(subtle[subtle.length - 1].transform).toBe('translate(-13.5%, 0.6%) scale(0.98) rotateY(3.8deg)');
    expect(subtle[0].opacity).toBe(0);
    expect(subtle[subtle.length - 1].opacity).toBe(0);
  });
});
