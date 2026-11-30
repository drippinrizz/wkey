'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';
import s from './home.module.css';

const beats = [
  {
    at: 0,
    start: 0,
    name: 'The switch',
    title: 'Inside the W',
    text: 'Scroll to open the switch and meet the little crew that lives inside.',
  },
  {
    at: 25,
    start: 17,
    name: 'The parts',
    title: 'Under the cap',
    text: 'A stem, a steel spring, a circuit board. There’s room in here for company.',
  },
  {
    at: 66,
    start: 54,
    name: 'Toast',
    title: 'Burnt toast',
    text: '“Yes. I watched it in slow motion. It did not get better.”',
    voice: 'Deadpan',
  },
  {
    at: 99,
    start: 87,
    name: 'Bag',
    title: 'Paper bag',
    text: '“Give me a second. I have your alibi written down somewhere.”',
    voice: 'Chill co-host',
  },
  {
    at: 132,
    start: 120,
    name: 'Clip',
    title: 'Paperclip',
    text: '“Your fault and it was BEAUTIFUL. Do it again.”',
    voice: 'Chaos gremlin',
  },
  {
    at: 165,
    start: 153,
    name: 'Slime',
    title: 'Gelatinous slime',
    text: '“You were one frame off. Next fight is yours, I can feel it.”',
    voice: 'Wholesome',
  },
  {
    at: 200,
    start: 188,
    name: 'The club',
    title: 'Pick your co-host',
    text: 'Choose any body, give it a voice, and let it loose in your chat.',
  },
] as const;
const lastFrame = 206;
const art = '/home/key-reveal/';
const chapterAt = (frame: number) =>
  beats.reduce((current, beat, i) => (frame >= beat.start ? i : current), 0);

export function KeyReveal() {
  const track = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const player = useRef<AnimationItem | null>(null);
  const frame = useRef(0);
  const [chapter, setChapter] = useState(0);
  const [live, setLive] = useState(false);
  const [manual, setManual] = useState(false);
  const beat = beats[chapter];

  function draw(value: number) {
    const next = Math.max(0, Math.min(lastFrame, Math.round(value)));
    if (next === frame.current && slider.current?.hasAttribute('aria-valuetext')) return;
    frame.current = next;
    player.current?.goToAndStop(next, true);
    if (slider.current) {
      slider.current.value = String(next);
      slider.current.setAttribute('aria-valuetext', beats[chapterAt(next)].name);
    }
    pin.current?.style.setProperty('--reveal', String(next / lastFrame));
    setChapter(chapterAt(next));
  }

  useEffect(() => {
    const section = track.current;
    const sticky = pin.current;
    if (!section || !sticky) return;
    const media = matchMedia('(prefers-reduced-motion: reduce), (max-height: 540px)');
    let raf = 0,
      gone = false,
      near = false,
      starting = false;
    let animation: AnimationItem | null = null;
    const fit = () => {
      raf = 0;
      if (!near || media.matches) return;
      const inset = parseFloat(getComputedStyle(sticky).top) || 0;
      const travel = section.offsetHeight - sticky.offsetHeight;
      if (travel > 0) draw(((inset - section.getBoundingClientRect().top) / travel) * lastFrame);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(fit);
    };
    const start = async () => {
      if (starting || animation || media.matches || !canvas.current) return;
      starting = true;
      try {
        const { default: lottie } = await import('lottie-web/build/player/lottie_light_canvas');
        if (gone || media.matches || !canvas.current) return;
        animation = lottie.loadAnimation({
          container: canvas.current,
          renderer: 'canvas',
          loop: false,
          autoplay: false,
          path: art + 'inside-the-w.json',
          rendererSettings: { clearCanvas: true, dpr: Math.min(window.devicePixelRatio || 1, 1.5) },
        });
        animation.addEventListener('DOMLoaded', () => {
          if (gone || !animation) return;
          player.current = animation;
          animation.setSubframe(false);
          animation.goToAndStop(frame.current, true);
          if (!media.matches) setLive(true);
        });
        animation.addEventListener('data_failed', () => {
          if (!gone) setLive(false);
        });
      } catch {
        if (!gone) setLive(false);
      } finally {
        starting = false;
      }
    };
    const preference = () => {
      setManual(media.matches);
      if (media.matches) {
        setLive(false);
      } else if (animation?.isLoaded) {
        setLive(true);
      } else if (near) {
        void start();
      }
      schedule();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) {
          void start();
          schedule();
        }
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(section);
    preference();
    media.addEventListener('change', preference);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      media.removeEventListener('change', preference);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      player.current = null;
      animation?.destroy();
    };
  }, []);

  function seek(next: number) {
    draw(next);
    if (!manual && pin.current && track.current) {
      const top =
        track.current.getBoundingClientRect().top +
        window.scrollY -
        (parseFloat(getComputedStyle(pin.current).top) || 0);
      window.scrollTo({
        top: top + ((track.current.offsetHeight - pin.current.offsetHeight) * next) / lastFrame,
        behavior: 'instant',
      });
    }
  }
  return (
    <section
      id="inside-the-w"
      ref={track}
      className={s.track}
      aria-label="Inside the W, an interactive introduction to the club"
    >
      <div ref={pin} className={s.pin}>
        <div className={s.sceneShell}>
          <div className={s.sceneTop}>
            <span>WKeyClub / The cast</span>
            <a href="#setup">Skip to setup ↓</a>
          </div>
          <div className={s.sceneBody}>
            <div className={s.storyCopy} key={beat.name}>
              <h2>{beat.title}</h2>
              {'voice' in beat ? (
                <>
                  <p className={s.chatAsk}>
                    Chat asks <b>“Was that throw my fault?”</b>
                  </p>
                  <blockquote>{beat.text}</blockquote>
                  <p className={s.voice}>{beat.voice} personality</p>
                </>
              ) : (
                <p className={s.sceneDesc}>
                  {manual && chapter === 0
                    ? 'Choose a scene below to open the switch and meet the crew.'
                    : beat.text}
                </p>
              )}
              {chapter === beats.length - 1 && (
                <Link className={s.lightLink} href="/buddy">
                  Make your buddy
                </Link>
              )}
            </div>
            <div className={s.stage} role="img" aria-label={beat.title}>
              <div className={s.disc} aria-hidden />
              <img
                src={art + 'frame-' + beat.at + '.webp'}
                alt=""
                width="720"
                height="720"
                loading="lazy"
                className={s.poster}
                style={{ visibility: live ? 'hidden' : 'visible' }}
              />
              <div ref={canvas} className={s.motion} style={{ visibility: live ? 'visible' : 'hidden' }} />
            </div>
          </div>
          <div className={s.timeline}>
            <input
              ref={slider}
              aria-label="Scrub the key reveal"
              type="range"
              min="0"
              max={lastFrame}
              defaultValue="0"
              onChange={(e) => seek(Number(e.currentTarget.value))}
            />
            <div className={s.stops} aria-label="Jump to a scene">
              {beats.map((b, i) => (
                <button type="button" key={b.name} aria-pressed={chapter === i} onClick={() => seek(b.at)}>
                  {b.name}
                </button>
              ))}
            </div>
          </div>
          <noscript>
            <p>
              Meet Burnt toast, Paper bag, Paperclip, and Gelatinous slime in the{' '}
              <a href="/buddy">buddy builder</a>.
            </p>
          </noscript>
        </div>
      </div>
    </section>
  );
}
