import { describe, expect, it } from 'vitest';
import { EXIT_START_MS, LANDED_MS, RUNWAY, RUNWAY_MS, runwayAt, runwayKeyframes } from '@/lib/buddy/runway';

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

  it('keyframes start on the queue slot, land unscaled on the mark, and leave stage left', () => {
    const frames = runwayKeyframes({ x: 60, y: -64 });
    const offsets = frames.map((f) => f.offset as number);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(offsets[0]).toBe(0);
    expect(offsets[offsets.length - 1]).toBe(1);
    expect(frames[0].transform).toContain('translate(60%, -64%)');
    expect(frames[0].transform).toContain('scale(0.16)');
    const landed = frames.find((f) => f.offset === LANDED_MS / RUNWAY_MS);
    expect(landed?.transform).toBe('translate(0%, 0%) scale(1) rotateY(0deg)');
    expect(frames[frames.length - 1].transform).toMatch(/^translate\(-1\d\d%/);
    expect(frames[frames.length - 1].opacity).toBe(0);
  });
});
