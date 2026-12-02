import { z } from 'zod';

export const games = [
  'Valorant',
  'Overwatch 2',
  'Apex Legends',
  'Warzone',
  'Fortnite',
  'Counter-Strike 2',
  'Marvel Rivals',
  'PUBG',
] as const;
export const LEASE_MS = 32_000;
export const REFLEX_TTL = 1900;
export const LINE_TTL = 6500;
export const EVIDENCE_MS = 15_000;
export const Moment = z.object({
  id: z.uuid(),
  end: z.number().int().positive(),
  trigger: z.enum(['chat', 'mention', 'streamer', 'gameplay']),
  evidence: z
    .array(
      z.object({
        at: z.number().int(),
        source: z.enum(['cam', 'twitch', 'streamer']),
        text: z.string().max(240),
      }),
    )
    .min(1)
    .max(32),
});
export type Moment = z.infer<typeof Moment>;
export type ModelWindow = Moment & { images: { at: number; jpeg: string }[] };
export interface Lease {
  sessionId: string;
  serverNow: number;
  serverReceivedAt?: number;
  cam?: string;
  watchEnded?: boolean;
  replyGapMs?: number;
  remainingVisualMs?: number;
}
export type Transition = 'speech' | 'spike';

// Sample RMS dB every ~20 ms. A high level must persist over several analysis windows.
// Independent rearming allows one startle when a talking streamer suddenly raises their voice.
export function voiceDetector() {
  let floor = -64,
    baseline = -55,
    active = false,
    loud = false;
  let above = 0,
    peak = 0,
    below = 0,
    lastOn = -Infinity,
    lastSpike = -Infinity;
  const calibration: number[] = [];
  let quietMin = 0,
    quietMax = -100,
    roomSamples = 0;
  return (db: number, now: number): Transition | null => {
    if (calibration.length < 16) {
      calibration.push(db);
      if (calibration.length === 16) {
        const background = [...calibration].sort((a, b) => a - b)[7];
        floor = Math.max(-76, Math.min(-32, background));
        baseline = floor;
      }
      return null;
    }
    quietMin = Math.min(quietMin, db);
    quietMax = Math.max(quietMax, db);
    if (++roomSamples >= 60) {
      if (quietMax - quietMin < 3 && quietMax < -32) floor = Math.max(-76, quietMin);
      roomSamples = 0;
      quietMin = 0;
      quietMax = -100;
    }
    const threshold = Math.max(-52, floor + 10);
    above = db > threshold ? above + 1 : 0;
    below = db < threshold - 4 ? below + 1 : 0;
    if (!active && !above) floor += 0.04 * (Math.max(-80, Math.min(-30, db)) - floor);
    if (below >= 10) active = false;
    if (db < Math.max(-25, floor + 12)) {
      loud = false;
      peak = 0;
    } else if (!loud && db > -21 && db > baseline + 9) peak++;
    else peak = 0;
    baseline += 0.035 * (db - baseline);
    if (!loud && peak >= 3) {
      loud = true;
      active = true;
      if (now - lastSpike >= 4000) {
        lastSpike = lastOn = now;
        return 'spike';
      }
    }
    if (!active && above >= 4) {
      active = true;
      if (now - lastOn >= 2400) {
        lastOn = now;
        return 'speech';
      }
    }
    return null;
  };
}
