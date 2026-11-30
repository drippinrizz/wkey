'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import s from './home.module.css';

const steps = [
  {
    channel: 'CH 03', title: 'Make your buddy',
    text: 'Pick a body, colors and an accessory. Give it a name, a personality and a few quirks of its own.',
    picture: 'Slime assembles from the bottom up in a ring of light.',
  },
  {
    channel: 'CH 04', title: 'Paste the OBS link',
    text: 'Add the link as a browser source in OBS. Your buddy reads Twitch chat right from the overlay, without a separate Twitch login or download.',
    picture: 'A patch cable connects beside Wireclip and carries the signal into OBS.',
  },
  {
    channel: 'AUX 2', title: 'Go live',
    text: 'Your buddy wanders around the stream, moves out of the HUD’s way and answers chat in a speech bubble. It remembers the last exchange so the bit can keep going.',
    picture: 'Paper Bag answers chat on air as the audio meter moves.',
  },
] as const;

export function SetupBook() {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const [approaching, setApproaching] = useState(false);
  const [paint, setPaint] = useState<((channel: number, elapsed: number) => void) | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef({ channel: -1, seconds: 0 });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const sync = () => { setQuiet(motion.matches); setVisible(inView && !document.hidden); };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .18;
      sync();
    }, { threshold: [0, .18] });
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setApproaching(true); preload.disconnect(); }
    }, { rootMargin: '240px' });
    observer.observe(el); preload.observe(el); sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect(); preload.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  useEffect(() => {
    const screen = canvas.current;
    if (!approaching || !screen) return;
    let disposed = false;
    import('./crt-receiver').then(({ openReceiver }) => openReceiver(screen)).then(draw => {
      if (!disposed) setPaint(() => draw);
    }).catch(() => { /* The receiver photograph and all three text steps are available. */ });
    return () => { disposed = true; };
  }, [approaching]);

  useEffect(() => {
    if (!visible || !paint) return;
    const time = clock.current;
    if (time.channel !== index) {
      time.channel = index;
      time.seconds = quiet || paused ? 4 : 0;
    }
    if (quiet) time.seconds = 4;
    paint(index, time.seconds);
    if (paused || quiet) return;
    let last = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      time.seconds += (now - last) / 1000;
      last = now; paint(index, time.seconds);
    }, 1000 / 12);
    return () => window.clearInterval(interval);
  }, [index, paint, paused, quiet, visible]);

  useEffect(() => {
    if (!paint || !visible || quiet || paused || reading) return;
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % steps.length), 6800);
    return () => window.clearTimeout(timer);
  }, [index, paint, paused, quiet, reading, visible]);

  const step = steps[index];
  return (
    <section id="setup" aria-labelledby="setup-title" className={s.setup}
      onFocus={event => setReading(event.target.matches(':focus-visible'))}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(false); }}>
      <div className={s.spread}>
        <div className={s.setupCopy}>
          <h2 className={s.headline} id="setup-title">Build a <br />buddy</h2>
          <ol className={s.steps}>
            {steps.map((item, i) => (
              <li key={item.channel}>
                <button type="button" aria-expanded={index === i} aria-controls={'setup-step-' + i + ' setup-stage'}
                  aria-label={item.title + ', ' + item.channel} onClick={() => setIndex(i)}>
                  <span className={s.stepNumber}>{item.channel}</span>{item.title}
                </button>
                <p className={s.stepDetail} id={'setup-step-' + i} hidden={index !== i}>{item.text}</p>
              </li>
            ))}
          </ol>
          <Link className={s.setupLink} href="/buddy">Make your buddy <span aria-hidden>↗</span></Link>
        </div>
        <div id="setup-stage" ref={stage} className={s.setupStage} data-channel={step.channel}>
          <button className={s.receiver} type="button" aria-label={'Tune next channel. ' + step.channel + '. ' + step.picture}
            onClick={() => setIndex(i => (i + 1) % steps.length)}>
            {!paint && <img src="/home/tv/receiver.webp" width={1040} height={810} loading="lazy" alt="" />}
            <canvas ref={canvas} data-crt width={1040} height={810} hidden={!paint} aria-hidden />
          </button>
          {!quiet && <button type="button" className={s.setupPlayback}
            onClick={() => setPaused(p => !p)}>{paused ? 'Resume tuning' : 'Pause tuning'}</button>}
        </div>
      </div>
    </section>
  );
}
