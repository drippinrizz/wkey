'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { drawReceiptBend, receiptStock } from './receipt-bend';
import s from './receipt.module.css';

export function ReceiptJourney({ children }: { children: ReactNode }) {
  const roll = useRef<HTMLDivElement>(null);
  const camera = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = roll.current, lens = camera.current;
    if (!stage || !lens) return;
    const paper = lens.querySelector<HTMLElement>('[data-stock]')!;
    const bends = Array.from(lens.querySelectorAll<HTMLCanvasElement>(':scope > canvas'));
    if (!bends.every(el => el.getContext('2d'))) {
      stage.removeAttribute('data-wind');
      return;
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let visible = false, disposed = false, raf = 0, timer = 0, lastDraw = -Infinity;
    let stocks: ImageData[][] | undefined;
    let lastScroll = NaN, windUntil = 0;
    function stop() {
      cancelAnimationFrame(raf); clearTimeout(timer);
      raf = timer = 0;
    }
    function schedule() {
      if (disposed || motion.matches || !visible || !stocks || document.hidden || raf) return;
      clearTimeout(timer);
      raf = requestAnimationFrame(paint);
    }
    function paint(now: number) {
      raf = 0;
      if (!stage || !lens || !stocks) return;
      const top = stage.getBoundingClientRect().top;
      if (Math.abs(top-lastScroll) > .25 || !Number.isFinite(lastScroll)) {
        lastScroll = top;
        windUntil = now + 700;
      }
      const width = stage.clientWidth, height = window.innerHeight;
      const center = height * .52 - top;
      let x = 0, y = 0, bank = 0, zoom = 1, flutter = false;
      const redraw = now - lastDraw >= 45;
      // Measure the untransformed paper so the camera never feeds back into scroll.
      bends.forEach((bend, i) => {
        const h = bend.clientHeight;
        if (!h) return;
        const at = (center - bend.offsetTop) / h;
        if (at > 0 && at < 1) {
          const envelope = Math.sin(at * Math.PI) ** 2;
          const dir = i === 1 ? 1 : -1;
          x = -dir * width * .18 * envelope;
          y = -height * .24 * envelope * Math.sin(2 * Math.PI * at);
          bank = -dir * 12 * envelope * Math.cos(Math.PI * at);
          zoom = 1 - .14 * envelope + .09 * envelope * Math.sin(2 * Math.PI * at);
        }
        const screenY = top + bend.offsetTop;
        if (screenY < height * 1.22 && screenY + h > -height * .22) {
          flutter = true;
          if (redraw || !bend.width || bend.dataset.drawn !== 'true') {
            drawReceiptBend(bend, paper.offsetWidth, width, i, now * .0015 + at * 2.2 + i * 2, stocks!);
            bend.dataset.drawn = 'true';
          }
        }
      });
      // Keep keyboard and range-input targets still while someone operates them.
      const active = document.activeElement;
      if (lens.contains(active) && active?.matches('input, :focus-visible')) {
        const item = active.getBoundingClientRect();
        if (item.bottom > 60 && item.top < height) { x = y = bank = 0; zoom = 1; }
      }
      lens.style.transformOrigin = '50% ' + center.toFixed(1) + 'px';
      lens.style.transform = x || y || bank ? `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${bank.toFixed(3)}deg) scale(${zoom.toFixed(4)})` : '';
      if (flutter) {
        if (redraw) lastDraw = now;
        if (now < windUntil) timer = window.setTimeout(schedule, 56);
      }
    }
    function sync() {
      stop();
      const enabled = !motion.matches;
      stage!.toggleAttribute('data-wind', enabled);
      if (!enabled) lens!.style.removeProperty('transform');
      bends.forEach(b => { delete b.dataset.drawn; });
      lastDraw = -Infinity;
      schedule();
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { if (!stocks) load(); else schedule(); }
      else { stop(); lens.style.removeProperty('transform'); }
    }, { rootMargin: '300px' });
    let loading = false;
    function load() {
      if (loading || motion.matches) return;
      loading = true;
      const images = ['/home/receipt-grain.png', '/home/receipt-paperbag.png', '/home/receipt-key.png'].map(url => {
        const image = new Image();
        image.src = url;
        return image;
      });
      Promise.all(images.map(img => img.decode().catch(() => undefined))).then(() => {
        if (disposed) return;
        const ink = [images[1], images[2]].map(stamp => [false, true].map(back => receiptStock(images[0], stamp, back)));
        stocks = [ink[0], ink[1], ink[0]];
        sync();
      });
    }
    const preferences = () => { if (visible && !stocks) load(); sync(); };
    const visibility = () => document.hidden ? stop() : schedule();
    function followAnchor(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (link && lens?.contains(document.getElementById(link.hash.slice(1)))) lens.style.removeProperty('transform');
    }
    const resize = new ResizeObserver(() => { lastDraw = -Infinity; schedule(); });
    resize.observe(stage); resize.observe(paper);
    sync();
    viewport.observe(stage);
    window.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('click', followAnchor, true);
    lens.addEventListener('focusin', schedule);
    lens.addEventListener('focusout', schedule);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preferences);
    return () => {
      disposed = true; stop(); viewport.disconnect(); resize.disconnect();
      window.removeEventListener('scroll', schedule);
      document.removeEventListener('click', followAnchor, true);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preferences);
      lens.removeEventListener('focusin', schedule); lens.removeEventListener('focusout', schedule);
      stage.removeAttribute('data-wind'); lens.style.removeProperty('transform');
    };
  }, []);

  return (
    <div ref={roll} className={s.roll} data-wind="">
      <div ref={camera} className={s.camera} id="club-receipt">
        {children}
      </div>
    </div>
  );
}
