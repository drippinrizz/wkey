import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Caveat } from 'next/font/google';
import { CREDIT_PACKS, QUIP_PACE } from '@/lib/credits';
import { BurnCalculator } from '@/components/site/burn-calculator';

/*
 * Homepage, below the hero. Every surface here is a photographed or rendered plate in public/home
 * (no CSS colour fields, gradients or solid panels). Code only lays the plates out and sets live text
 * into the open spots the plates leave: the CRT screen, the masking tape, the paper speech bubble,
 * the acid note on the wall, the jar labels.
 */

const hand = Caveat({ subsets: ['latin'], weight: ['700'] });

const INK = '#111110';
const BONE = '#f3f1ea';

/** Section background: a texture plate at full width, tiled down tall sections so it never blows up. */
function texture(name: 'acid' | 'ink'): CSSProperties {
  return { backgroundImage: `url(/home/${name}.webp)`, backgroundSize: 'max(100%, 1100px) auto', backgroundPosition: 'top center', backgroundRepeat: 'repeat-y' };
}

function Plate({ src, w, h, alt, children, className }: { src: string; w: number; h: number; alt: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`@container relative w-full overflow-hidden rounded-[6px] ${className ?? ''}`} style={{ aspectRatio: `${w} / ${h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- art plates, sized by the wrapper */}
      <img src={src} alt={alt} width={w} height={h} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      {children}
    </div>
  );
}

/** Live text pinned into a plate, positioned in % of the plate so it stays in its spot at every size. */
function Spot({ x, y, w, h, children, className, style }: { x: number; y: number; w: number; h?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`absolute ${className ?? ''}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: h ? `${h}%` : undefined, ...style }}>
      {children}
    </div>
  );
}

/** The rendered paper speech bubble (cut from the toast plate) with a line set inside it. */
function PaperBubble({ children, size }: { children: ReactNode; size: string }) {
  return (
    <div className="relative aspect-[374/326] w-full drop-shadow-[0_10px_14px_rgba(17,17,16,0.28)]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/bubble.webp" alt="" width={374} height={326} className="absolute inset-0 h-full w-full" />
      <p className="absolute inset-x-[13%] top-[15%] bottom-[27%] flex items-center justify-center text-center font-semibold leading-[1.15]" style={{ color: INK, fontSize: size }}>
        {children}
      </p>
    </div>
  );
}

function TexturedButton({ href, children, on }: { href: string; children: ReactNode; on: 'acid' | 'ink' }) {
  // the button face is the other texture: ink board on acid sections, acid card on ink sections
  const face = on === 'acid' ? 'ink' : 'acid';
  return (
    <Link
      href={href}
      className="inline-flex h-14 items-center rounded-full px-8 text-[17px] font-bold shadow-[0_10px_24px_-10px_rgba(0,0,0,0.6)] transition-transform hover:-translate-y-0.5"
      style={{ ...texture(face), color: face === 'ink' ? BONE : INK }}
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ how it works */

const STEPS = [
  {
    title: 'Make your buddy',
    body: 'Pick a body, colors and an accessory. Name it, choose a personality from hype beast to deadpan, then write in the quirks that make it yours.',
    plate: (
      <Plate src="/home/step-make.webp" w={1536} h={1024} alt="A burnt toast buddy laid out on a cutting mat with its spare eyes, butter and tools">
        {/* its name, written on the acid masking tape */}
        <Spot x={81.6} y={41} w={5.6} h={38} className="flex items-center justify-center">
          <span className={`${hand.className} block rotate-90 whitespace-nowrap`} style={{ color: INK, fontSize: '4.6cqw' }}>
            Gizmo
          </span>
        </Spot>
      </Plate>
    ),
  },
  {
    title: 'Paste one link into OBS',
    body: 'Add it as a browser source. The buddy reads your Twitch chat from inside the overlay, so there is no Twitch login, no permissions and nothing to install.',
    plate: (
      <Plate src="/home/step-link.webp" w={1536} h={1024} alt="The paperclip buddy as the first link of a paperclip chain clipped onto an old TV">
        {/* the link itself, on the CRT */}
        <Spot x={79.6} y={24.5} w={13.4} h={13} className="flex items-center justify-center">
          <span className="font-mono leading-tight [text-shadow:0_0_6px_rgba(255,255,255,0.6)]" style={{ color: '#2b2d26', fontSize: '1.05cqw' }}>
            wkeyclub.com/s/
            <br />
            7Fq2vN9xK4pR
          </span>
        </Spot>
      </Plate>
    ),
  },
  {
    title: 'It just lives there',
    body: 'Go live. It hangs out in your chat like a regular, answers whoever talks to it, keeps bits going and has opinions about your gameplay.',
    plate: (
      <Plate src="/home/step-live.webp" w={1536} h={1024} alt="The slime buddy sitting on a streamer's monitor at night">
        <Spot x={53} y={6} w={24}>
          <PaperBubble size="1.75cqw">@kirbymain 4 out of 10. The 4 is for confidence.</PaperBubble>
        </Spot>
      </Plate>
    ),
  },
] as const;

export function HowItWorks() {
  return (
    <section style={{ ...texture('ink'), color: BONE }} aria-labelledby="how-title">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
        <h2 id="how-title" className="max-w-5xl text-[48px] font-extrabold leading-[0.88] tracking-[-0.05em] sm:text-[88px]">
          Three steps, then it never shuts up
        </h2>

        <ol className="mt-16 space-y-20 lg:mt-24 lg:space-y-28">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className={`lg:col-span-8 ${i % 2 ? 'lg:order-2' : ''}`}>
                <div className="shadow-[0_40px_70px_-30px_rgba(0,0,0,0.9)]">{s.plate}</div>
              </div>
              <div className={`lg:col-span-4 ${i % 2 ? 'lg:order-1' : ''}`}>
                <span className="block text-[120px] font-extrabold leading-[0.75] tracking-[-0.07em] sm:text-[160px]">{i + 1}</span>
                <h3 className="mt-6 text-[32px] font-extrabold leading-[0.95] tracking-[-0.035em] sm:text-[40px]">{s.title}</h3>
                <p className="mt-4 max-w-md text-[18px] leading-snug opacity-80">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ co-host */

/** What the buddy is, in four verbs. Every line here has to be true of the shipped buddy. */
const PILLARS = [
  ['It moves', 'It runs around your screen on its own. Over to chat when someone talks to it, toward the game when a fight kicks off, out of the way of your HUD, home for a nap when the room goes quiet.'],
  ['It talks', 'Every line is written live about what is actually happening on your stream and pops up in its own speech bubble. Nothing canned, never the same twice.'],
  ['It chats back', 'It answers questions, argues with bad takes, asks chat things back and remembers what it just said, so a bit keeps going.'],
  ['It has a personality', 'Hype beast, chill co-host, chaos gremlin, wholesome or deadpan, plus your own quirks. Two buddies watching the same play say completely different things.'],
] as const;

/** One chat line, three personalities. Bubble spots sit on the empty wall above each buddy in band.webp. */
const SAME_PLAY = {
  chatter: 'kirbymain',
  line: 'gizmo be honest, was that throw my fault',
  replies: [
    { who: 'Deadpan', say: '@kirbymain Yes. I watched it in slow motion. It did not get better.', x: 13, y: 3, w: 23 },
    { who: 'Chaos gremlin', say: '@kirbymain Your fault and it was BEAUTIFUL. Do it again.', x: 38.5, y: 9, w: 23 },
    { who: 'Wholesome', say: '@kirbymain You were one frame off. Next fight is yours, I can feel it.', x: 59, y: 21, w: 23 },
  ],
} as const;

export function CoHost() {
  return (
    <section style={{ ...texture('acid'), color: INK }} aria-labelledby="cohost-title">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2 id="cohost-title" className="text-[48px] font-extrabold leading-[0.88] tracking-[-0.05em] sm:text-[88px] lg:col-span-8">
            A co-host with a mind of its own
          </h2>
          <p className="max-w-sm text-[19px] font-semibold leading-snug lg:col-span-4 lg:justify-self-end">
            Same message, three buddies. Every reply is written live, in its own voice.
          </p>
        </div>

        <div className="mt-12 shadow-[0_40px_70px_-30px_rgba(17,17,16,0.6)] lg:mt-16">
          <Plate src="/home/band.webp" w={1672} h={941} alt="Burnt toast, paperclip and slime buddies standing against a cinder-block wall">
            {/* kirbymain's message, in marker on the acid note taped to the wall */}
            <Spot x={85.2} y={27} w={5.8} h={17} className="flex items-center justify-center">
              <p className={`${hand.className} -rotate-[2deg] text-center leading-[0.95]`} style={{ color: INK, fontSize: '1.2cqw' }}>
                {SAME_PLAY.chatter}: {SAME_PLAY.line}
              </p>
            </Spot>
            {SAME_PLAY.replies.map((r) => (
              <Spot key={r.who} x={r.x} y={r.y} w={r.w} className="hidden sm:block">
                <PaperBubble size="1.55cqw">{r.say}</PaperBubble>
              </Spot>
            ))}
          </Plate>
        </div>

        {/* phones: the bubbles would be unreadable on the plate, so the replies run underneath */}
        <ul className="mt-6 grid gap-3 sm:hidden">
          {SAME_PLAY.replies.map((r) => (
            <li key={r.who} className="grid grid-cols-[92px_minmax(0,190px)] items-center gap-3">
              <span className="text-[14px] font-extrabold">{r.who}</span>
              <PaperBubble size="13.5px">{r.say}</PaperBubble>
            </li>
          ))}
        </ul>

        <ul className="mt-16 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4">
          {PILLARS.map(([t, b]) => (
            <li key={t} className="border-t-2 pt-5" style={{ borderColor: INK }}>
              <h3 className="text-[26px] font-extrabold leading-none tracking-[-0.03em]">{t}</h3>
              <p className="mt-3 text-[16px] font-medium leading-snug">{b}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ pricing */

/** The three blank labels on jars.webp, small to large, in % of the plate. */
const LABELS = [
  { x: 18.2, y: 70.3, w: 8.2, h: 5.6, price: 3.5, lines: 0.95 },
  { x: 38.3, y: 65.3, w: 11.4, h: 8.0, price: 4.6, lines: 1.15 },
  { x: 64.6, y: 60.8, w: 15.0, h: 10.0, price: 5.7, lines: 1.35 },
] as const;

export function Pricing() {
  return (
    <section aria-labelledby="pricing-title">
      {/* the jars are the whole section: full bleed, the headline on the empty wall, prices on the labels */}
      <Plate src="/home/jars.webp" w={1672} h={941} alt="Three jars of paper speech bubbles, the burnt toast buddy eating one" className="rounded-none">
        <Spot x={4} y={7} w={52} className="hidden sm:block">
          <h2 id="pricing-title" className="font-extrabold leading-[0.86] tracking-[-0.055em]" style={{ color: INK, fontSize: '6.4cqw' }}>
            It&rsquo;s free.
            <br />
            It eats words.
          </h2>
          <p className="mt-[1.4cqw] max-w-[34cqw] font-medium leading-snug" style={{ color: INK, fontSize: '1.35cqw' }}>
            The buddy costs nothing. Every line it says is 1 credit, you set how much it talks per hour, and quiet stretches cost nothing.
          </p>
        </Spot>
        {CREDIT_PACKS.map((p, i) => {
          const l = LABELS[i];
          return (
            <Spot key={p.id} x={l.x} y={l.y} w={l.w} h={l.h} className="flex flex-col items-center justify-center text-center leading-none" style={{ color: INK }}>
              <span className="font-extrabold tracking-[-0.05em]" style={{ fontSize: `${l.price}cqw` }}>
                ${p.priceCents / 100}
              </span>
              <span className="mt-[0.3cqw] font-bold" style={{ fontSize: `${l.lines}cqw` }}>
                {p.credits.toLocaleString('en-US')} lines
              </span>
            </Spot>
          );
        })}
      </Plate>

      <div style={{ ...texture('acid'), color: INK }}>
        <div className="mx-auto w-full max-w-[1400px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          {/* phones: the plate's headline and labels are too small to read, so they run here */}
          <div className="sm:hidden">
            <p className="text-[48px] font-extrabold leading-[0.88] tracking-[-0.05em]">
              It&rsquo;s free.
              <br />
              It eats words.
            </p>
            <p className="mt-4 text-[17px] font-medium leading-snug">
              The buddy costs nothing. Every line it says is 1 credit, you set how much it talks per hour, and quiet stretches cost nothing.
            </p>
          </div>
          <ul className="mb-12 mt-8 grid gap-3 border-y-2 py-4 text-[18px] font-bold sm:hidden" style={{ borderColor: INK }}>
            {CREDIT_PACKS.map((p) => (
              <li key={p.id} className="flex justify-between">
                <span>
                  {p.label} · {p.credits.toLocaleString('en-US')} lines
                </span>
                <span>${p.priceCents / 100}</span>
              </li>
            ))}
          </ul>

          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <p className="hidden text-[15px] font-bold sm:block">
                Starter ${CREDIT_PACKS[0].priceCents / 100} · Creator ${CREDIT_PACKS[1].priceCents / 100} with a 20% bonus · Pro ${CREDIT_PACKS[2].priceCents / 100} with a 50% bonus.
                At the default {QUIP_PACE.default} lines an hour, Starter covers at least {Math.floor(CREDIT_PACKS[0].credits / QUIP_PACE.default)} hours of stream.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
                <TexturedButton href="/credits" on="acid">
                  Get credits
                </TexturedButton>
                <Link href="/buddy" className="text-[16px] font-bold underline underline-offset-4 hover:no-underline">
                  Make your buddy first
                </Link>
              </div>
            </div>
            {/* the toast holding its own blank bubble, with a line set into it */}
            <div className="@container relative hidden aspect-square w-full max-w-[340px] justify-self-end drop-shadow-[0_20px_20px_rgba(17,17,16,0.35)] lg:col-span-4 lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/toast-bubble.webp" alt="" width={1254} height={1254} loading="lazy" className="absolute inset-0 h-full w-full" />
              <p className="absolute left-[66.5%] top-[29.5%] flex h-[17%] w-[25%] items-center justify-center text-center font-semibold leading-[1.1]" style={{ color: INK, fontSize: '4.2cqw' }}>
                Quiet stretches cost nothing.
              </p>
            </div>
          </div>

          <BurnCalculator />
        </div>
      </div>
    </section>
  );
}
