'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import s from './receipt.module.css';

function shapeBand(svg: SVGSVGElement, paper: number, shift: number, height: number) {
  const edge = (t: number, side: number, margin = 0) => {
    const turn = t * t * (3 - 2 * t);
    const fold = Math.sin(Math.PI * t) ** 2;
    const center = paper / 2 + shift * turn + Math.min(72, paper * .12) * fold;
    const half = paper / 2 * (1 - .31 * fold);
    return (center + side * (half - margin)).toFixed(2) + ',' + (height * t).toFixed(2);
  };
  const points = Array.from({ length: 41 }, (_, i) => i / 40);
  const rail = (side: number, margin: number) => 'M' + points.map(t => edge(t, side, margin)).join('L');
  svg.setAttribute('viewBox', '0 0 ' + (paper + shift) + ' ' + height);
  svg.querySelector('[data-edge]')!.setAttribute('d',
    rail(-1, 0) + 'L' + points.map(t => edge(1 - t, 1)).join('L') + 'Z');
  svg.querySelector('[data-rails]')!.setAttribute('d', rail(-1, paper * .035) + rail(1, paper * .035));

  // Print across the fold. One shallow arc lets the ink follow the bowed stock.
  const width = paper + shift;
  svg.querySelector('[data-line]')!.setAttribute('d',
    `M-224,${height * .60} H0 C${width * .3},${height * .60} ${width * .68},${height * .37} ${width},${height * .43}`);
  svg.querySelector('[data-ink-fade]')!.setAttribute('x2', String(width));
}

export function ReceiptJourney({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const roll = root.current!;
    const stock = roll.querySelector<HTMLElement>('[data-stock]')!;
    const fold = roll.querySelector<SVGSVGElement>('[data-band]')!;
    const ink = fold.querySelector('textPath')!;
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let shift = 0, frame = 0, visible = false, previous = -1;

    function paint() {
      frame = 0;
      if (quiet.matches || !shift) return;
      const bounds = fold.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (innerHeight * .54 - bounds.top) / bounds.height));
      if (t === previous) return;
      previous = t;
      const turn = t * t * (3 - 2 * t);
      roll.style.setProperty('--follow', (shift * turn).toFixed(2) + 'px');
      ink.setAttribute('startOffset', String(-96 + turn * 88));
    }
    function schedule() {
      if (visible && !quiet.matches && !frame) frame = requestAnimationFrame(paint);
    }
    function measure() {
      roll.toggleAttribute('data-track', !quiet.matches);
      if (quiet.matches || !stock.offsetWidth || !fold.clientHeight) return;
      // Use the paper margins for travel so labels and controls stay on screen.
      const gutter = parseFloat(getComputedStyle(stock).paddingLeft);
      const clearance = (roll.clientWidth - stock.offsetWidth) / 2 + gutter - 9;
      shift = Math.min(270, roll.clientWidth * .27, clearance);
      roll.style.setProperty('--bend', shift.toFixed(2) + 'px');
      shapeBand(fold, stock.offsetWidth, shift, fold.clientHeight);
      previous = -1;
      cancelAnimationFrame(frame);
      paint();
    }
    const resize = new ResizeObserver(measure);
    resize.observe(stock);
    resize.observe(roll);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: '120px' });
    intersection.observe(roll);
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', measure);
    quiet.addEventListener('change', measure);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pageshow', measure);
      quiet.removeEventListener('change', measure);
    };
  }, []);
  return <div ref={root} id="club-receipt" className={s.roll}>{children}</div>;
}
