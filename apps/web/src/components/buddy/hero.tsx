'use client';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { Keycap3D } from '@/components/brand/keycap-3d';
import { DripLines } from '@/components/brand/drip-lines';
import { LandingDemo } from './landing-demo';

function sanitizeName(input: string) {
  return input.replace(/^@+/, '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 24);
}

/** "W" keycap + KEYCLUB, scaled so the wordmark runs edge to edge. */
function Wordmark() {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const fit = () => {
      // measure at 100px: text width + the 3D keycap box (1.3em wide)
      text.style.fontSize = '100px';
      const natural = text.getBoundingClientRect().width + 100 * 1.3;
      setSize(Math.floor((box.clientWidth / natural) * 100 * 0.995));
      text.style.fontSize = '';
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} aria-hidden className="w-full">
      <div className="flex items-end leading-[0.8]" style={{ fontSize: size ? `${size}px` : '15vw', visibility: size ? 'visible' : 'hidden' }}>
        <Keycap3D fallback="/brand/keycap.webp" shadow pressOnW className="-mb-[0.14em] -ml-[0.06em] -mr-[0.04em] h-[1.3em] w-[1.34em] shrink-0" label="W keycap. Drag to spin it, click or press W to push it." />
        <span ref={textRef} className="whitespace-nowrap font-extrabold tracking-[-0.055em]">
          KEYCLUB
        </span>
      </div>
    </div>
  );
}

/**
 * Homepage hero: the brand as a full-bleed acid field with the flowing W drip behind it, the wordmark
 * edge to edge with the W as a real spinnable keycap, and the live buddy on a dark stage underneath —
 * name it and it answers to that name.
 */
export function BuddyHero() {
  const [name, setName] = useState('');
  const buddyName = name || 'Buddy';

  return (
    <section className="relative overflow-hidden bg-acid text-[#111110] selection:bg-[#111110] selection:text-acid">
      <DripLines tone="acid" className="absolute inset-0" />
      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <h1 className="sr-only">WKeyClub: the AI buddy that lives on your stream</h1>
        <Wordmark />

        <div className="mt-8 grid gap-10 border-t-2 border-[#111110] pt-6 lg:mt-10 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-5">
            <p className="text-[34px] font-extrabold leading-[0.95] tracking-[-0.03em] sm:text-[44px]">
              A lil buddy
              <br />
              for your stream
            </p>
            <p className="mt-5 max-w-xl text-[19px] font-medium leading-snug xl:text-[21px]">
              It sits in the corner of your stream, watches your chat, hears your mic, and <em>reacts</em> — poses, particles, sleep, chaos — with an AI mouth on it. Your chat will talk to it more than to you.
            </p>

            <label className="mt-8 block w-full sm:max-w-[18rem]">
              <span className="text-[13px] font-semibold">Name your buddy</span>
              <span className="mt-1.5 flex h-12 items-center border-b-2 border-[#111110]">
                <input
                  value={name}
                  onChange={(e) => setName(sanitizeName(e.target.value))}
                  placeholder="Buddy"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  maxLength={24}
                  className="h-full w-full bg-transparent text-[20px] font-semibold text-[#111110] outline-none placeholder:text-[#111110]/35"
                />
              </span>
              <span className="mt-2 block text-[13px] text-[#111110]/70">Then say its name in the demo chat. It answers to it.</span>
            </label>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-auto lg:pt-10">
              <Link href="/buddy" className="inline-flex h-12 items-center rounded-full bg-[#111110] px-7 text-[15px] font-semibold text-acid hover:bg-black">
                Make your buddy
              </Link>
              <Link href="/credits" className="text-[15px] font-semibold underline underline-offset-4 hover:no-underline">
                See pricing
              </Link>
              <span className="w-full text-[14px] text-[#111110]/70">Free to set up · reflexes cost nothing · one OBS browser source.</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[14px] bg-[#111110] p-5 text-bone shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)] sm:p-7">
              <p className="mb-2 text-center text-[13px] font-semibold uppercase tracking-wide text-mute">Live demo — this is the actual rig</p>
              <LandingDemo buddyName={buddyName} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
