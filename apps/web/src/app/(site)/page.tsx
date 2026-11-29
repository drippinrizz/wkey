import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { UtmCapture } from '@/components/store/utm-capture';
import { BuddyHero } from '@/components/buddy/hero';
import { CREDIT_PACKS } from '@/lib/credits';
import { BurnCalculator } from '@/components/site/burn-calculator';
import { DripLines } from '@/components/brand/drip-lines';

export const metadata: Metadata = pageMetadata({
  title: `${SITE.name}: the AI buddy that lives on your stream`,
  absoluteTitle: true,
  description: SITE.description,
  path: '/',
});

const STEPS = [
  { title: 'Make your buddy', body: 'Pick a body, colors and an accessory, name it, give it a personality — hype beast to deadpan — and your own quirks.' },
  { title: 'One link into OBS', body: 'Add a single browser source. The buddy reads your Twitch chat right from the overlay — no Twitch login, no permissions, no downloads.' },
  { title: 'It just… lives there', body: 'It hangs out in your chat like a regular: answers whoever talks to it, keeps bits going and has opinions about your gameplay.' },
] as const;

/** What the buddy is, in four verbs. Every line here has to be true of the shipped buddy. */
const PILLARS = [
  {
    title: 'It moves',
    body: 'It runs around your screen. It wanders off on its own, scurries over to chat when someone talks to it, dashes toward the game when a fight kicks off and hops out of the way of your HUD. A hype buddy zooms, a deadpan one shuffles, and when the room goes quiet it heads home for a nap.',
  },
  {
    title: 'It talks',
    body: 'Every line is written live about what is actually happening on your stream, and pops up on screen in its own speech bubble. Nothing canned, never the same twice.',
  },
  {
    title: 'It chats back',
    body: 'It is in the conversation, not reacting to it. It answers questions, argues with bad takes, asks chat things back and remembers what it just said, so a bit keeps going.',
  },
  {
    title: 'It has a personality',
    body: 'Hype beast, chill co-host, chaos gremlin, wholesome or deadpan, plus your own quirks. Two buddies watching the same play say completely different things.',
  },
] as const;

/** One chat line, three personalities: the conversation is the product. */
const SAME_PLAY = {
  chatter: 'kirbymain',
  line: 'gizmo be honest, was that throw my fault',
  replies: [
    { who: 'Deadpan', say: '@kirbymain Yes. I watched it in slow motion. It did not get better.' },
    { who: 'Chaos gremlin', say: '@kirbymain Your fault and it was BEAUTIFUL. Do it again.' },
    { who: 'Wholesome', say: '@kirbymain You were one frame off. Next fight is yours, I can feel it.' },
  ],
} as const;

export default function Home() {
  return (
    <>
      <JsonLdScript data={[organizationJsonLd(), websiteJsonLd()]} />
      <UtmCapture />

      {/* hero: the acid field, the W drip, the keycap wordmark, and the live buddy on stage */}
      <BuddyHero />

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

      {/* what it is: four verbs, then one chat line answered by three personalities */}
      <Container className="mt-24">
        <h2 className="display text-3xl sm:text-4xl">A co-host with a mind of its own</h2>
        <p className="mt-3 max-w-2xl text-bone-2">Not an alert, not a reaction GIF. A little character that lives on your stream, hangs out with your chat and talks.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {PILLARS.map((p) => (
            <div key={p.title} className="rounded-[10px] border border-line bg-ink-2 p-6">
              <h3 className="text-2xl font-extrabold tracking-[-0.02em] text-acid">{p.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-bone-2">{p.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-12 text-[13px] font-semibold uppercase tracking-[0.12em] text-mute">Same message, three buddies</p>
        <p className="mt-3 text-xl font-bold sm:text-2xl">
          <span className="text-bone-2">{SAME_PLAY.chatter}:</span> {SAME_PLAY.line}
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {SAME_PLAY.replies.map((r) => (
            <div key={r.who} className="rounded-[14px] bg-bone p-5 text-ink">
              <span className="block text-[12px] font-bold uppercase tracking-wide text-[#6b6b60]">{r.who}</span>
              <p className="mt-2 text-[16px] font-semibold leading-snug">{r.say}</p>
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
        <div className="relative mt-8 overflow-hidden rounded-[18px] bg-acid px-6 pb-8 text-[#111110] selection:bg-[#111110] selection:text-acid sm:px-8 [&>div]:relative [&>div]:mt-0 [&>div]:border-t-0">
          {/* the hero's W drip at its own aspect: covers the card like background-size: cover, sized by width so the W reads on phones too, tilted so it is not a copy of the hero */}
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 block aspect-[1153/822] w-[170%] -translate-x-1/2 -translate-y-1/2 -rotate-[14deg] sm:w-[135%] lg:w-[112%]">
            <DripLines tone="acid" className="absolute inset-0" />
          </span>
          <BurnCalculator />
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
