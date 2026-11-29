import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { LandingDemo } from '@/components/buddy/landing-demo';
import { CREDIT_PACKS } from '@/lib/credits';

export const metadata: Metadata = pageMetadata({
  title: `${SITE.name}: the AI buddy that lives on your stream`,
  absoluteTitle: true,
  description: SITE.description,
  path: '/',
});

const STEPS = [
  { title: 'Make your buddy', body: 'Pick a body, colors and an accessory, name it, give it a personality — hype beast to deadpan — and your own quirks.' },
  { title: 'One link into OBS', body: 'Add a single browser source. The buddy reads your Twitch chat right from the overlay — no Twitch login, no permissions, no downloads.' },
  { title: 'It just… lives there', body: 'It waves at new chatters, loses it when chat spams LUL, dances, falls asleep when chat dies and wakes up screaming. Chat says its name, it answers.' },
] as const;

const MOMENTS = [
  ['Chat spams POG', 'It bounces off the screen with star eyes'],
  ['Someone says its name', 'It answers them, by name, in character'],
  ['You whiff the play', 'A deadpan buddy sighs. A gremlin celebrates'],
  ['Chat goes quiet', 'It falls asleep on stream until someone types'],
  ['You talk on mic', 'It hears you and reacts to what you said'],
  ['New chatter says hi', 'It waves and makes them feel seen'],
] as const;

export default function Home() {
  return (
    <>
      <JsonLdScript data={[organizationJsonLd(), websiteJsonLd()]} />
      <UtmCapture />

      {/* hero: the product, running, right here */}
      <Container className="pt-12 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="display text-[44px] leading-[0.98] tracking-[-0.03em] sm:text-[64px]">
              A lil buddy
              <br />
              for your stream
            </h1>
            <p className="mt-5 max-w-xl text-lg text-bone-2">
              It sits in the corner of your stream, watches your chat, hears your mic, and <em>reacts</em> — poses, particles, sleep, chaos — with an AI mouth on it. Your chat will talk to it more than to you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/buddy" className="inline-flex h-12 items-center rounded-[8px] bg-acid px-6 text-[16px] font-bold text-acid-ink transition-colors hover:bg-acid-2">
                Make your buddy
              </Link>
              <span className="text-[14px] text-mute">Free to set up · reflexes cost nothing · AI quips run on credits</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-ink-2 p-5 sm:p-7">
            <p className="mb-2 text-center text-[13px] font-semibold uppercase tracking-wide text-mute">Live demo — this is the actual rig</p>
            <LandingDemo />
          </div>
        </div>
      </Container>

      {/* how it works */}
      <Container className="mt-24">
        <h2 className="display text-3xl sm:text-4xl">Three steps, then it never shuts up</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-[10px] bg-ink-2 p-6">
              <div className="mb-3 grid size-8 place-items-center rounded-full bg-acid text-[15px] font-bold text-acid-ink">{i + 1}</div>
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-bone-2">{s.body}</p>
            </div>
          ))}
        </div>
      </Container>

      {/* the moments */}
      <Container className="mt-24">
        <h2 className="display text-3xl sm:text-4xl">Built for clips</h2>
        <p className="mt-3 max-w-2xl text-bone-2">Every reaction is a reason for chat to type, and everything chat types is a reason for the buddy to react. That loop is the product.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MOMENTS.map(([cause, effect]) => (
            <div key={cause} className="rounded-[10px] border border-line bg-ink-2 p-5">
              <p className="text-[14px] font-semibold text-bone">{cause}</p>
              <p className="mt-1 text-[14px] text-bone-2">→ {effect}</p>
            </div>
          ))}
        </div>
      </Container>

      {/* pricing */}
      <Container className="mt-24">
        <h2 className="display text-3xl sm:text-4xl">Pricing that matches how it talks</h2>
        <p className="mt-3 max-w-2xl text-bone-2">
          The buddy itself is free: reflexes, poses, chat awareness, the OBS link. Its AI mouth runs on credits — 1 credit per quip, and you set the max pace per hour.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {CREDIT_PACKS.map((p) => (
            <div key={p.id} className="flex flex-col rounded-[10px] bg-ink-2 p-6">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-bold">{p.label}</h3>
                {'note' in p && p.note && <span className="rounded-[4px] bg-acid px-2 py-0.5 text-[12px] font-bold text-acid-ink">{p.note}</span>}
              </div>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">
                {p.credits.toLocaleString('en-US')} <span className="text-base font-semibold text-mute">quips</span>
              </p>
              <p className="mt-1 text-[14px] text-bone-2">${(p.priceCents / 100).toFixed(0)}</p>
            </div>
          ))}
        </div>
        <Link href="/credits" className="mt-6 inline-block text-[14px] font-semibold text-bone underline underline-offset-4 hover:text-bone-2">
          Get credits
        </Link>
      </Container>

      {/* merch */}
      <Container className="mb-8 mt-24">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[12px] bg-ink-2 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="display text-2xl sm:text-3xl">The merch stays</h2>
            <p className="mt-2 max-w-xl text-[14px] text-bone-2">W key forever. Shirts, caps and keycaps from the club.</p>
          </div>
          <Link href="/merch" className="inline-flex h-11 items-center rounded-[8px] bg-bone px-5 text-[15px] font-bold text-ink transition-colors hover:bg-bone-2">
            Browse merch
          </Link>
        </div>
      </Container>
    </>
  );
}
