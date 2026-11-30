'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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

function SetupScene({ step, active }: { step: (typeof steps)[number]; active: boolean }) {
  const figure = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = figure.current;
    if (!el) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const sync = () => setPlaying(visible && !document.hidden && !motion.matches);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return <span ref={figure} className={s.setupScene}>
    <img src={'/home/' + step.file + (active && playing ? '-loop.webp' : '.webp')}
      width="420" height="280" loading="lazy" alt={step.alt} onError={() => setPlaying(false)} />
  </span>;
}

export function SetupBook() {
  const [index, setIndex] = useState(0);
  return (
    <section id="setup" aria-labelledby="setup-title" className={s.setup}>
      <div className={s.spread}>
        <h2 className={s.headline} id="setup-title">
          Build a <br />
          buddy
        </h2>
        <ol className={s.steps}>
          {steps.map((step, i) => (
            <li key={step.file}>
              <button
                type="button"
                aria-expanded={index === i}
                aria-labelledby={'setup-label-' + i}
                aria-controls={'setup-step-' + i}
                aria-describedby={index === i ? 'setup-step-' + i : undefined}
                onClick={() => setIndex(i)}
              >
                <span className={s.stepNumber}>{i + 1}</span>
                <span>
                  <span id={'setup-label-' + i}>{step.title}</span>
                  <span className={s.stepDetail} id={'setup-step-' + i} hidden={index !== i}>{step.text}</span>
                </span>
                <SetupScene step={step} active={index === i} />
                <span className={s.toggleMark} aria-hidden>
                  {index === i ? '−' : '+'}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <Link className={s.button} href="/buddy">
          Make your buddy
        </Link>
      </div>
    </section>
  );
}
