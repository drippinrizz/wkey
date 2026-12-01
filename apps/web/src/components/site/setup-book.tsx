'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { dashboardLayout, stations, throughGlass, tuning } from './crt-layout';
import s from './home.module.css';

type Paint = (w: number, h: number, progress: number, station: number, time: number) => void;

export function SetupBook() {
  const track = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    screen = useRef<HTMLCanvasElement>(null);
  const [paint, setPaint] = useState<Paint | null>(null);
  const [quiet, setQuiet] = useState(false),
    [manual, setManual] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ inside: false, active: 0 });
  const lastView = useRef(view);
  const entryFocus = useRef(false);
  const stationButtons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const el = track.current,
      c = screen.current;
    if (!el || !c) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setQuiet(motion.matches);
    sync();
    motion.addEventListener('change', sync);
    let disposed = false;
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        preload.disconnect();
        import('./crt-receiver')
          .then(({ openReceiver }) => openReceiver(c))
          .then((draw) => {
            if (!disposed) setPaint(() => draw);
          })
          .catch(() => {
            /* The in-flow instructions remain available if the artwork cannot load. */
          });
      },
      { rootMargin: '1250px' },
    );
    preload.observe(el);
    return () => {
      disposed = true;
      preload.disconnect();
      motion.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    const el = track.current,
      panel = stage.current;
    if (!el || !panel || !paint) return;
    let visible = false,
      dirty = true,
      frame = 0,
      timer = 0,
      previous = 0,
      seconds = 0;
    let w = 0,
      h = 0,
      progress = 0;
    function stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = 0;
      timer = 0;
    }
    function request() {
      if (!visible || document.hidden || frame) return;
      clearTimeout(timer);
      frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      if (!el || !panel || !paint || !visible || document.hidden) return;
      if (dirty) {
        const box = el.getBoundingClientRect();
        w = panel.clientWidth;
        h = panel.clientHeight;
        // Keep the header off the broadcast until the incoming paper reaches it.
        const release = quiet ? h - 1 : Math.min(h * 0.1, 100) + 64;
        el.toggleAttribute('data-pinned', box.top <= 1 && box.bottom >= release);
        progress = quiet
          ? stations[manual].at
          : -box.top / Math.max(1, box.height - h);
        dirty = false;
      }
      if (previous) seconds += Math.min(0.15, (now - previous) / 1000);
      previous = now;
      const selection = quiet ? manual : tuning(progress);
      const active = Math.round(selection),
        inside = quiet || progress >= throughGlass;
      if (inside !== lastView.current.inside || active !== lastView.current.active) {
        lastView.current = { active, inside };
        setView(lastView.current);
      }
      paint(w, h, progress, selection, quiet ? 0 : seconds);
      if (!quiet) timer = window.setTimeout(request, 1000 / 20);
    }
    const geometry = () => {
      dirty = true;
      request();
    };
    const resize = new ResizeObserver(() => {
      setSize((prev) =>
        prev.w === panel.clientWidth && prev.h === panel.clientHeight
          ? prev
          : { w: panel.clientWidth, h: panel.clientHeight },
      );
      geometry();
    });
    const onscreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      previous = 0;
      if (visible) geometry();
      else {
        stop();
        el.removeAttribute('data-pinned');
      }
    });
    const visibility = () => {
      previous = 0;
      if (document.hidden) stop();
      else geometry();
    };
    resize.observe(panel);
    resize.observe(el);
    onscreen.observe(panel);
    window.addEventListener('scroll', geometry, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stop();
      el.removeAttribute('data-pinned');
      resize.disconnect();
      onscreen.disconnect();
      window.removeEventListener('scroll', geometry);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [paint, quiet, manual]);

  useEffect(() => {
    if (view.inside && entryFocus.current) {
      stationButtons.current[view.active]?.focus({ preventScroll: true });
      entryFocus.current = false;
    }
  }, [view]);
  function tune(index: number) {
    if (quiet) {
      setManual(index);
      return;
    }
    const el = track.current,
      panel = stage.current;
    if (!el || !panel) return;
    const bounds = el.getBoundingClientRect();
    window.scrollTo({
      top: window.scrollY + bounds.top + (bounds.height - panel.clientHeight) * stations[index].at,
      behavior: 'smooth',
    });
  }
  const layout = dashboardLayout(size.w, size.h || 1),
    { menu } = layout;
  function target(x: number, y: number, w: number, h: number) {
    return {
      left: layout.x + x * layout.scale,
      top: layout.y + y * layout.scale,
      width: w * layout.scale,
      height: h * layout.scale,
    };
  }
  return (
    <section id="setup" ref={track} aria-labelledby="setup-title" className={s.setup} data-ready={!!paint}>
      <h2 id="setup-title" className="sr-only">
        Build a buddy
      </h2>
      <div
        ref={stage}
        className={s.crtStage}
        id="setup-stage"
        data-inside={view.inside}
        data-channel={stations[view.active].channel}
      >
        <canvas ref={screen} className={s.crtView} aria-hidden data-crt />
        {paint && (
          <>
            <Link className={s.skipJourney} href="#pricing">
              Skip to pricing
            </Link>
            {!view.inside && (
              <button
                type="button"
                className={s.enterTube}
                onClick={(e) => {
                  entryFocus.current = e.currentTarget.matches(':focus-visible');
                  tune(0);
                }}
              >
                <span className="sr-only">Enter the setup dashboard</span>
              </button>
            )}
            {view.inside && (
              <nav className={s.dashControls} aria-label="Buddy setup channels">
                {stations.map((step, i) => (
                  <button
                    key={step.channel}
                    ref={(el) => {
                      stationButtons.current[i] = el;
                    }}
                    type="button"
                    aria-current={view.active === i ? 'step' : undefined}
                    aria-label={step.title + ', ' + step.channel}
                    aria-describedby={'station-copy-' + i}
                    className={s.hit}
                    style={target(menu.x, menu.y + i * menu.pitch, menu.w, menu.h)}
                    onClick={() => tune(i)}
                    onKeyDown={(event) => {
                      const destinations: Record<string, number> = {
                        ArrowDown: (i + 1) % stations.length,
                        ArrowUp: (i + stations.length - 1) % stations.length,
                        Home: 0,
                        End: stations.length - 1,
                      };
                      const next = destinations[event.key];
                      if (next === undefined) return;
                      event.preventDefault();
                      stationButtons.current[next]?.focus({ preventScroll: true });
                      tune(next);
                    }}
                  >
                    <span id={'station-copy-' + i} className="sr-only">
                      {step.copy}
                    </span>
                  </button>
                ))}
                <Link className={s.hit} style={target(menu.x - 3, layout.linkY - 6, 165, 48)} href="/buddy">
                  <span className="sr-only">Make your buddy</span>
                </Link>
              </nav>
            )}
          </>
        )}
        {!paint && (
          <div className={s.setupFallback}>
            <h3>Build a buddy</h3>
            {stations.map((step) => (
              <div key={step.channel}>
                <h4>{step.title}</h4>
                <p>{step.copy}</p>
              </div>
            ))}
            <Link href="/buddy">Make your buddy</Link>
          </div>
        )}
      </div>
    </section>
  );
}
