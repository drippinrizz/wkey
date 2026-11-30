'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DripLines } from '@/components/brand/drip-lines';
import s from './home.module.css';

const steps = [
  {
    title: 'Make your buddy',
    text: 'Pick a body, colors and an accessory. Give it a name, a personality and a few quirks of its own.',
    file: 'setup-make',
    alt: 'Slime squashes, springs up and lands on the exam table as a chrome scanner sweeps overhead.',
  },
  {
    title: 'Paste the OBS link',
    text: 'Add the link as a browser source in OBS. Your buddy reads Twitch chat right from the overlay, without a separate Twitch login or download.',
    file: 'setup-link',
    alt: 'Paperclip hops toward a purple CRT as two phosphor-green links snap together on screen.',
  },
  {
    title: 'Go live',
    text: 'Your buddy wanders around the stream, moves out of the HUD’s way and answers chat in a speech bubble. It remembers the last exchange so the bit can keep going.',
    file: 'setup-live',
    alt: 'Paper Bag dodges a swinging microphone, then leans in as the broadcast desk’s level meters jump.',
  },
] as const;

export function SetupBook() {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const section = useRef<HTMLElement>(null);
  const clipId = useId();
  const belt = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState<{ current: number; previous: number | null }>({ current: 0, previous: null });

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
  useLayoutEffect(() => {
    if (!visible || quiet) {
      if (slide.current !== index || slide.previous !== null) setSlide({ current: index, previous: null });
    } else if (slide.previous === null && slide.current !== index) {
      setSlide({ current: index, previous: slide.current });
    }
  }, [index, slide, quiet, visible]);

  useLayoutEffect(() => {
    if (slide.previous === null || !visible || quiet || !belt.current) return;
    // Both frames ride the same translation, including the last-to-first wrap.
    // If another step is picked mid-swipe, the latest selection follows this one.
    const swipe = belt.current.animate(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }],
      { duration: 680, easing: 'cubic-bezier(.42,0,.2,1)' },
    );
    swipe.onfinish = () => setSlide({ current: slide.current, previous: null });
    return () => { swipe.onfinish = null; swipe.cancel(); };
  }, [slide, quiet, visible]);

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
            <DripLines tone="puddle" className={s.setupCutout} puddleClipId={clipId} />
            <div className={s.setupWindow} style={{ clipPath: `url(#${clipId})` }}>
              <div ref={belt} className={s.setupBelt}>
                {steps.map((step, i) => (
                  <img key={step.file} data-current={slide.current === i} data-outgoing={slide.previous === i} aria-hidden={slide.current !== i}
                    src={'/home/' + step.file + ((slide.current === i || slide.previous === i) && play ? '-loop.webp' : '.webp')}
                    width="720" height="480" loading="lazy" alt={step.alt}
                    onError={e => { if (e.currentTarget.src.endsWith('-loop.webp')) e.currentTarget.src = '/home/' + step.file + '.webp'; }} />
                ))}
              </div>
            </div>
          </div>
          {!quiet && <button type="button" className={s.setupPlayback} aria-label={paused ? 'Play setup carousel' : 'Pause setup carousel'}
            onClick={() => setPaused(p => !p)}>{paused ? 'Play' : 'Pause'}</button>}
        </div>
      </div>
    </section>
  );
}
