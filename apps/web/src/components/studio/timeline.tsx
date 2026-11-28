'use client';
import { useEffect, useRef, useState } from 'react';
import { IconBtn, MicroLabel } from './ui';

/** Play / pause / scrub the artboard's animation timeline. `undefined` time = settled final frame. */
export function Timeline({ durationMs, time, setTime }: { durationMs: number; time: number | undefined; setTime: (t: number | undefined) => void }) {
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const from = time === undefined || time >= durationMs ? 0 : time;
    const start = performance.now() - from;
    const loop = () => {
      const t = performance.now() - start;
      if (t >= durationMs) {
        setTime(durationMs);
        setPlaying(false);
        return;
      }
      setTime(t);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, durationMs]);
  const t = time ?? durationMs;
  return (
    <div className="flex h-11 shrink-0 items-center gap-3 border-t border-line bg-ink-2 px-3" data-testid="timeline">
      <IconBtn
        icon={playing ? 'pause' : 'play'}
        label={playing ? 'Pause' : 'Play'}
        onClick={() => {
          if (!playing && (time === undefined || time >= durationMs)) setTime(0);
          setPlaying((p) => !p);
        }}
        data-testid="timeline-play"
      />
      <input
        type="range"
        min={0}
        max={durationMs}
        step={10}
        value={t}
        onChange={(e) => {
          setPlaying(false);
          setTime(parseFloat(e.target.value));
        }}
        aria-label="Scrub timeline"
        className="h-4 min-w-0 flex-1 cursor-pointer accent-[#C6FF3D]"
        data-testid="timeline-scrub"
      />
      <span className="w-24 text-right font-mono text-[11px] tabular-nums text-bone-2">
        {(t / 1000).toFixed(2)}s / {(durationMs / 1000).toFixed(1)}s
      </span>
      <button type="button" onClick={() => (setPlaying(false), setTime(undefined))} className="hidden sm:block" title="Show the final (export) frame">
        <MicroLabel className={time === undefined ? 'text-acid' : 'hover:text-bone'}>Final frame</MicroLabel>
      </button>
    </div>
  );
}
