'use client';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const LandingDemo = dynamic(() => import('./landing-demo').then(m => m.LandingDemo), { ssr: false });

function sanitizeName(input: string) {
  return input
    .replace(/^@+/, '')
    .replace(/[^A-Za-z0-9_.-]/g, '')
    .slice(0, 24);
}

export function BuddyProduct() {
  const [name, setName] = useState('');
  const product = useRef<HTMLElement>(null);
  const [demoReady, setDemoReady] = useState(false);
  useEffect(() => {
    if (!product.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setDemoReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(product.current);
    return () => observer.disconnect();
  }, []);
  const buddyName = name || 'Buddy';

  return (
    <section
      id="product"
      ref={product}
      tabIndex={-1}
      aria-label="Meet your stream buddy"
      className="relative scroll-mt-16 overflow-hidden bg-acid text-[#111110] selection:bg-[#111110] selection:text-acid"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <div className="mt-8 grid gap-10 border-t-2 border-[#111110] pt-6 lg:mt-10 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-5">
            <h2 className="text-[34px] font-extrabold leading-[0.95] tracking-[-0.03em] sm:text-[44px]">
              A lil buddy
              <br />
              for your stream
            </h2>
            <p className="mt-5 max-w-xl text-[19px] font-medium leading-snug xl:text-[21px]">
              It lives on your stream, watches your game, hangs out with your chat and talks back with a
              personality you pick. It&rsquo;s your co-host.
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
              <span className="mt-2 block text-[13px] text-[#111110]/70">
                Say its name in the demo chat. It answers.
              </span>
            </label>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-auto lg:pt-10">
              <Link
                href="/buddy"
                className="inline-flex h-12 items-center rounded-full bg-[#111110] px-7 text-[15px] font-semibold text-acid hover:bg-black"
              >
                Make your buddy
              </Link>
              <Link
                href="/credits"
                className="text-[15px] font-semibold underline underline-offset-4 hover:no-underline"
              >
                See pricing
              </Link>
              <span className="w-full text-[14px] text-[#111110]/70">
                Free to set up · reflexes cost nothing · one OBS browser source.
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">{demoReady && <LandingDemo buddyName={buddyName} />}</div>
        </div>
      </div>
    </section>
  );
}
