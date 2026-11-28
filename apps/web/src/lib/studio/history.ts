/**
 * Snapshot undo/redo (pure). Continuous gestures (drags, typing, slider scrubs) pass a
 * `coalesce` key: consecutive pushes with the same key inside the window replace the
 * present snapshot instead of creating new steps, so one drag = one undo step.
 */
export const HISTORY_CAP = 100;
export const COALESCE_WINDOW_MS = 1000;

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  /** coalescing key of the last push (cleared by seal/undo/redo) */
  lastKey: string | null;
  lastAt: number;
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [], lastKey: null, lastAt: 0 };
}

export function pushHistory<T>(
  h: HistoryState<T>,
  next: T,
  opts: { coalesce?: string; now?: number; windowMs?: number; cap?: number } = {},
): HistoryState<T> {
  if (next === h.present) return h;
  const now = opts.now ?? Date.now();
  const windowMs = opts.windowMs ?? COALESCE_WINDOW_MS;
  const cap = opts.cap ?? HISTORY_CAP;
  if (opts.coalesce && h.lastKey === opts.coalesce && now - h.lastAt <= windowMs && h.past.length > 0) {
    return { ...h, present: next, future: [], lastAt: now };
  }
  const past = [...h.past, h.present];
  if (past.length > cap) past.splice(0, past.length - cap);
  return { past, present: next, future: [], lastKey: opts.coalesce ?? null, lastAt: now };
}

/** End the current coalescing run (e.g. on pointerup) so the next edit starts a new step. */
export function sealHistory<T>(h: HistoryState<T>): HistoryState<T> {
  return h.lastKey ? { ...h, lastKey: null } : h;
}

export function undoHistory<T>(h: HistoryState<T>): HistoryState<T> {
  if (!h.past.length) return h;
  const prev = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], lastKey: null, lastAt: 0 };
}

export function redoHistory<T>(h: HistoryState<T>): HistoryState<T> {
  if (!h.future.length) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest, lastKey: null, lastAt: 0 };
}

/** Replace present without creating a step (e.g. server-side normalisation). */
export function replacePresent<T>(h: HistoryState<T>, next: T): HistoryState<T> {
  return { ...h, present: next };
}
