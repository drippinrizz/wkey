'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DripLines } from '@/components/brand/drip-lines';
import s from './home.module.css';

const steps = [
  {
    title: 'Make your buddy',
    text: 'Pick a body, colors and an accessory. Give it a name, a personality and a few quirks of its own.',
    file: 'setup-make',
    alt: 'Slime gently pulses on an operating table under a surgical lamp.',
  },
  {
    title: 'Paste the OBS link',
    text: 'Add the link as a browser source in OBS. Your buddy reads Twitch chat right from the overlay, without a separate Twitch login or download.',
    file: 'setup-link',
    alt: 'Paperclip stands beside a CRT monitor as a green scan line rolls across the screen.',
  },
  {
    title: 'Go live',
    text: 'Your buddy wanders around the stream, moves out of the HUD’s way and answers chat in a speech bubble. It remembers the last exchange so the bit can keep going.',
    file: 'setup-live',
    alt: 'Paper Bag waves from a streaming desk beside a keyboard, monitor and microphone.',
  },
] as const;

export function SetupBook() {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let onScreen = false;
    const sync = () => {
      setVisible(onScreen && !document.hidden);
      setQuiet(motion.matches);
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const play = visible && !quiet && !paused;
  useEffect(() => {
    if (!play || reading) return;
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % steps.length), 5600);
    return () => window.clearTimeout(timer);
  }, [index, play, reading]);

  return (
    <section id="setup" ref={section} aria-labelledby="setup-title" aria-roledescription="carousel" className={s.setup}>
      <div className={s.spread}>
        <div className={s.setupCopy}>
          <h2 className={s.headline} id="setup-title">Build a <br />buddy</h2>
          <ol className={s.steps}
            onPointerDown={() => setReading(false)}
            onFocus={event => setReading(event.target.matches(':focus-visible'))}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(false); }}>
            {steps.map((step, i) => (
              <li key={step.file}>
                <button type="button" aria-expanded={index === i} aria-labelledby={'setup-label-' + i}
                  aria-controls={'setup-step-' + i + ' setup-stage'} onClick={() => setIndex(i)}>
                  <span className={s.stepNumber}>{i + 1}</span>
                  <span id={'setup-label-' + i}>{step.title}</span>
                  <span className={s.toggleMark} aria-hidden>{index === i ? '−' : '+'}</span>
                </button>
                <p className={s.stepDetail} id={'setup-step-' + i} hidden={index !== i}>{step.text}</p>
              </li>
            ))}
          </ol>
          <Link className={s.button} href="/buddy">Make your buddy</Link>
        </div>
        <div id="setup-stage" className={s.setupStage}>
          <div className={s.setupScene} data-playing={play}>
            <DripLines tone="puddle" className={s.setupCutout} />
            {steps.map((step, i) => (
              <img key={step.file} data-current={index === i} aria-hidden={index !== i}
                src={'/home/' + step.file + (index === i && play ? '-loop.webp' : '.webp')}
                width="720" height="480" loading="lazy" alt={step.alt}
                onError={e => { if (e.currentTarget.src.endsWith('-loop.webp')) e.currentTarget.src = '/home/' + step.file + '.webp'; }} />
            ))}
          </div>
          {!quiet && <button type="button" className={s.setupPlayback} aria-label={paused ? 'Play setup carousel' : 'Pause setup carousel'}
            onClick={() => setPaused(p => !p)}>{paused ? 'Play' : 'Pause'}</button>}
        </div>
      </div>
    </section>
  );
}
