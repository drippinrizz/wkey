'use client';
import { useEffect, useRef, useState } from 'react';
import { IconBtn } from './ui';
import { cn } from '@/lib/cn';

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
    <div className="flex h-12 shrink-0 items-center gap-3 border-t border-line bg-ink-2 px-3" data-testid="timeline">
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
        className="h-4 min-w-0 flex-1 cursor-pointer accent-[#d3d0c6]"
        data-testid="timeline-scrub"
      />
      <span className="w-28 text-right font-mono text-[12px] tabular-nums text-bone-2">
        {(t / 1000).toFixed(2)}s / {(durationMs / 1000).toFixed(1)}s
      </span>
      <button
        type="button"
        onClick={() => (setPlaying(false), setTime(undefined))}
        aria-pressed={time === undefined}
        className={cn('hidden h-8 rounded-[6px] px-2.5 text-[13px] font-medium transition-colors sm:block', time === undefined ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}
        title="Show the last frame, which is what image exports use"
      >
        Last frame
      </button>
    </div>
  );
}
