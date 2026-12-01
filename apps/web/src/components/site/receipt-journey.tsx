'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import s from './receipt.module.css';

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

function shapeBand(svg: SVGSVGElement, w: number, left: number, right: number, lift: number, h: number, index: number) {
  const top: string[] = [], bottom: string[] = [], railsA: string[] = [], railsB: string[] = [], line: string[] = [];
  const pad = Math.ceil(h * .4);
  const height = Math.max(left, right + lift) + 2 * pad;
  for (let i = 0; i <= 56; i++) {
    const t = i / 56, blend = ease(t), crest = Math.sin(Math.PI * t) ** 2;
    const y = pad + mix(left / 2, right / 2 + lift, blend)
      + h * crest * (.20 * Math.sin(Math.PI * (1.65 * t + .4 * index)) - .045);
    const shoulder = ease(clamp(t / .34, 0, 1)) * ease(clamp((1-t) / .34, 0, 1));
    const half = mix(mix(left, right, blend) * .5, clamp(h * .085, 44, 83), shoulder);
    const point = (offset: number) => (w * t).toFixed(1) + ' ' + (y + offset).toFixed(1);
    top.push(point(-half)); bottom.push(point(half)); line.push(point(0));
    railsA.push(point(-half + 10)); railsB.push(point(half - 10));
  }
  const path = (points: string[]) => 'M' + points.join('L');
  svg.style.width = w + 'px'; svg.style.height = height + 'px';
  svg.style.top = (-pad - (index === -1 ? lift : 0)) + 'px';
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + height);
  svg.querySelector('[data-ink-fade]')!.setAttribute('x2', String(w));
  svg.querySelector('[data-edge]')!.setAttribute('d', path(top) + 'L' + bottom.reverse().join('L') + 'Z');
  svg.querySelector('[data-rails]')!.setAttribute('d', path(railsA) + path(railsB));
  svg.querySelector('[data-line]')!.setAttribute('d', 'M-448 ' + (pad + left / 2) + 'L' + line.join('L'));
}

export function ReceiptJourney({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const roll = root.current!;
    const stops = Array.from(roll.querySelectorAll<HTMLElement>('[data-stop]')).map(el => ({
      el, layer: el.querySelector<HTMLElement>('[data-carrier]')!, paper: el.querySelector<HTMLElement>('[data-stock]')!,
      start: 0, read: 0, dwell: 0, y: 0, height: 0,
    }));
    const bands = Array.from(roll.querySelectorAll<SVGSVGElement>('[data-band]')).map(svg => ({
      svg, index: Number(svg.dataset.band), ink: svg.querySelector<SVGTextPathElement>('textPath')!,
    }));
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(forced-colors: active)');
    const quiet = () => motion.matches || contrast.matches;
    let width = 0, height = 0, paper = 0, gap = 0, lead = 0, distance = 0, transfer = 0, inset = 80;
    let visible = false, ready = false, frame = 0, last = 0, visual = NaN, snap = true;
    let baseline = NaN, feed = 0, velocity = 0;
    let restore = history.state?.receiptPlace as { id: string; offset: number } | undefined;
    function schedule() {
      if (ready && visible && !quiet() && !document.hidden && !frame) frame = requestAnimationFrame(paint);
    }
    function resetClock() {
      cancelAnimationFrame(frame); frame = 0; last = 0; baseline = NaN; velocity = 0; snap = true;
    }
    function measure() {
      if (quiet()) {
        ready = false; resetClock(); roll.removeAttribute('data-pin'); roll.removeAttribute('data-track'); roll.style.removeProperty('padding-top');
        for (const stop of stops) { stop.el.style.height = ''; stop.layer.style.transform = ''; }
        return;
      }
      if (!roll.offsetWidth) return;
      roll.setAttribute('data-track', '');
      width = roll.clientWidth; height = window.innerHeight;
      const narrow = width <= 600;
      inset = narrow ? 79 : 88;
      paper = stops[0].paper.offsetWidth;
      gap = Math.round(clamp(width * 1.30, 570, 1960));
      distance = paper + gap - 2;
      transfer = clamp(distance * .83, height * .92, height * 2.2);
      lead = clamp(width * .8, height * .68, height * 1.14);
      roll.style.setProperty('--reading-top', inset + 'px');
      roll.style.paddingTop = lead + 'px';
      let start = lead;
      stops.forEach((stop, i) => {
        stop.height = stop.paper.offsetHeight;
        stop.start = start;
        stop.y = [0, height * .16, -height * .09][i];
        stop.read = Math.max(0, stop.height + 28 - (height - inset));
        stop.dwell = i === stops.length - 1 ? 0 : height * .13;
        const length = stop.read + stop.dwell + (i === stops.length - 1 ? height - inset : transfer);
        stop.el.style.height = length + 'px';
        start += length;
      });
      for (const { svg, index } of bands) {
        const a = stops[Math.max(0,index)], b = stops[index + 1];
        shapeBand(svg, index === -1 ? gap * 1.45 : gap, index === -1 ? height * .22 : a.height,
          b.height, index === -1 ? height * .12 : b.y - a.y, height, index);
      }
      if (restore) {
        const stop = stops.find(item => item.el.id === restore!.id);
        if (stop && document.querySelector('#inside-the-w[data-entered]')) {
          const y = scrollY + roll.getBoundingClientRect().top + stop.start + restore.offset - inset;
          window.scrollTo({top: y, behavior: 'instant'});
          history.replaceState({...history.state, receiptPlace: null}, '');
          restore = undefined;
        }
      }
      ready = true; snap = true;
      // Position every piece before the first enhanced frame is presented.
      paint(performance.now());
    }
    function paint(now: number) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!ready || quiet() || document.hidden) return;
      const top = roll.getBoundingClientRect().top;
      const raw = inset - top;
      const dt = last ? clamp(now - last, 0, 64) : 16;
      const immediate = snap || !Number.isFinite(visual) || Math.abs(raw - visual) > Math.max(height * 2.3, transfer * 1.5);
      visual = immediate ? raw : mix(visual, raw, -Math.expm1(-dt / 92));
      if (Math.abs(visual - raw) < .12) visual = raw;
      const speed = immediate || !Number.isFinite(baseline) ? 0 : (visual - baseline) / Math.max(dt, 1);
      velocity = mix(velocity, clamp(speed,-3,3), -Math.expm1(-dt / 105));
      baseline = visual; last = now; snap = false;
      const index = visual >= stops[2].start ? 2 : visual >= stops[1].start ? 1 : visual >= lead ? 0 : -1;
      let cameraX = 0, cameraY = 0, scale = 1, moving = false;
      if (index < 0) {
        const t = ease(clamp((visual + height * .55) / (lead + height * .55), 0, 1));
        cameraX = -(1-t) * (paper*.65 + gap);
        cameraY = -(1-t)*height*.23 + height*.12*Math.sin(t*Math.PI*2)*(1-t);
        scale = mix(.91,1,t);
        moving = raw > -height;
      } else {
        const here = stops[index], offset = Math.max(0, visual - here.start);
        cameraX = index * distance;
        cameraY = here.y + Math.min(offset, here.read);
        if (index < stops.length-1 && offset > here.read + here.dwell) {
          const t = clamp((offset-here.read-here.dwell)/transfer,0,1), travel = ease(t);
          const wave = Math.sin(Math.PI*t)**2;
          cameraX += distance * travel;
          cameraY = mix(here.y+here.read,stops[index+1].y,travel)
            + height * .16 * wave * Math.sin(Math.PI*(2*t+.42*index));
          scale = 1 - .092 * wave;
          moving = true;
        }
      }
      const ceiling = Math.max(top, inset);
      const pinned = top <= 0;
      roll.toggleAttribute('data-pin', pinned);
      for (const [i, stop] of stops.entries()) {
        const x = (i*distance-cameraX)*scale + paper*(1-scale)*.5;
        const y = ceiling + (stop.y-cameraY)*scale - (pinned ? 0 : top+stop.start);
        stop.layer.style.transform = 'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) scale('+scale.toFixed(5)+')';
      }
      // Only the ink advances while the lateral shot is held. Scrolling in
      // reverse reverses the feed and a wheel notch decays over several frames.
      if (moving && visible) {
        feed = (feed + dt*(.036 + velocity*.53)) % 224;
        const band = bands[index+1];
        band?.ink.setAttribute('startOffset', String(-224 - feed));
      }
      if (visible && (visual !== raw || moving)) schedule();
      else last = 0;
    }
    function focus(event: FocusEvent) {
      const item = event.target;
      if (!(item instanceof HTMLElement) || !ready) return;
      const stop = stops.find(s => s.el.contains(item));
      if (!stop) return;
      const rect = item.getBoundingClientRect();
      if (rect.left >= 0 && rect.right <= width && rect.top >= 62 && rect.bottom <= height) return;
      const offset = clamp(rect.top - stop.paper.getBoundingClientRect().top - height * .27, 0, stop.read);
      snap = true;
      window.scrollTo({top: scrollY + roll.getBoundingClientRect().top + stop.start + offset - inset, behavior:'instant'});
      schedule();
    }
    function remember(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (link.hash && link.pathname === location.pathname) { snap = true; return; }
      if (!ready || link.origin!==location.origin || link.target==='_blank') return;
      const stop = stops.find(s=>s.el.contains(link));
      if (stop) history.replaceState({...history.state,receiptPlace:{id:stop.el.id, offset:clamp(visual-stop.start,0,stop.read)}},'');
    }
    const changed = () => { resetClock(); measure(); };
    const show = () => { resetClock(); schedule(); };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) show(); else { resetClock(); roll.removeAttribute('data-pin'); }
    }, {rootMargin:'140px'});
    const resize = new ResizeObserver(measure);
    stops.forEach(stop => resize.observe(stop.paper));
    measure(); intersection.observe(roll);
    window.addEventListener('resize', changed);
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('hashchange', show);
    motion.addEventListener('change', changed); contrast.addEventListener('change', changed);
    window.addEventListener('pageshow', changed);
    document.addEventListener('visibilitychange', show);
    document.addEventListener('click', remember, true);
    roll.addEventListener('focusin', focus);
    return () => {
      resetClock(); resize.disconnect(); intersection.disconnect();
      window.removeEventListener('resize',changed); window.removeEventListener('scroll',schedule);
      window.removeEventListener('hashchange',show); motion.removeEventListener('change',changed);
      contrast.removeEventListener('change',changed); window.removeEventListener('pageshow',changed);
      document.removeEventListener('visibilitychange',show); document.removeEventListener('click',remember,true);
      roll.removeEventListener('focusin',focus);
    };
  }, []);
  return <div ref={root} id="club-receipt" className={s.roll}>{children}</div>;
}
