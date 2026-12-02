'use client';
/**
 * The homepage demo: a real buddy running the real reflex engine, right in the hero, no sign-in.
 * Visitors type at it and it reacts — the product selling itself.
 */
import { useRef, useState } from 'react';
import { BuddyConfig, BUDDY_PERSONALITIES } from '@/lib/buddy/schema';
import { DEMO_LINES } from '@/lib/buddy/demo-lines';
import { reflexFor } from '@/lib/buddy/reactions';
import { RunwayStage, RUNWAY_LOOKS } from './runway-stage';
import { useBuddyMind } from './use-buddy-mind';

const TRY_THESE = ['LUL', 'POGGERS', 'hi buddy!', 'this is so cute ❤️', 'rip the run'];

export function LandingDemo({ buddyName = 'Buddy' }: { buddyName?: string } = {}) {
  const [personality, setPersonality] = useState<BuddyConfig['personality']>('hype');
  const [text, setText] = useState('');
  const seq = useRef(0);
  const [pokedAt, setPokedAt] = useState(0);

  const config = BuddyConfig.parse({ buddyName, personality, look: RUNWAY_LOOKS[0] });
  const mind = useBuddyMind({ buddyName, brainEnabled: false, quipsPerHour: 20 });

  const send = (t: string) => {
    const msg = t.trim();
    if (!msg) return;
    seq.current += 1;
    setPokedAt(Date.now());
    const line = { user: `viewer_${(seq.current % 3) + 1}`, text: msg, at: Date.now() };
    const reflex = reflexFor(line, buddyName, new Set());
    mind.onChat(line);
    // every other poke also talks, from the canned demo bank (the AI writes these on stream)
    const canned = reflex && DEMO_LINES[personality][reflex.reason];
    if (canned && seq.current % 2 === 0) setTimeout(() => mind.speak({ say: canned, mood: reflex.mood }), 450);
    if (reflex?.reason === 'mention') setTimeout(() => mind.speak({ say: DEMO_LINES[personality].mention, mood: 'happy' }), 600);
  };

  return (
    <div className="flex flex-col gap-4">
      <RunwayStage config={config} state={mind.state} bursts={mind.bursts} pokedAt={pokedAt} />
      <div className="flex flex-wrap items-center justify-center gap-2">
        {TRY_THESE.map((t) => t.replace('buddy', buddyName)).map((t) => (
          <button key={t} type="button" onClick={() => send(t)} className="h-9 rounded-full bg-[#111110] px-4 text-[14px] font-semibold text-acid transition-colors hover:bg-black">
            {t}
          </button>
        ))}
      </div>
      <form
        className="mx-auto flex w-full max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
          setText('');
        }}
      >
        <input
          value={text}
          maxLength={200}
          placeholder="Type like you're chat…"
          onChange={(e) => setText(e.target.value)}
          aria-label="Pretend chat message"
          className="h-11 min-w-0 flex-1 rounded-full border-2 border-[#111110] bg-transparent px-4 text-[15px] font-medium text-[#111110] outline-none placeholder:text-[#111110]/45 focus:bg-[#111110]/[0.04]"
        />
        <button type="submit" disabled={!text.trim()} className="h-11 rounded-full bg-[#111110] px-6 text-[15px] font-semibold text-acid transition-colors hover:bg-black disabled:opacity-40">
          Send
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-center gap-2 text-[13px]">
        {BUDDY_PERSONALITIES.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={personality === p.value}
            onClick={() => setPersonality(p.value)}
            className={`rounded-full border-2 border-[#111110] px-3 py-0.5 font-semibold transition-colors ${personality === p.value ? 'bg-[#111110] text-acid' : 'text-[#111110] hover:bg-[#111110]/10'}`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
