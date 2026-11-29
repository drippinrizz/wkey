'use client';
/**
 * The homepage demo: a real buddy running the real reflex engine, right in the hero, no sign-in.
 * Visitors type at it and it reacts — the product selling itself.
 */
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/primitives';
import { BuddyConfig, BUDDY_PERSONALITIES } from '@/lib/buddy/schema';
import { reflexFor } from '@/lib/buddy/reactions';
import { BuddyStage } from './stage';
import { useBuddyMind } from './use-buddy-mind';

const DEMO_LOOKS: Partial<BuddyConfig['look']>[] = [
  { body: 'blob', color: '#C6FF3D', accent: '#0B0B0C', accessory: 'headphones' },
  { body: 'ghost', color: '#9D8CFF', accent: '#14140F', accessory: 'crown' },
  { body: 'bean', color: '#FF8FAE', accent: '#14140F', accessory: 'bow' },
  { body: 'boxy', color: '#5DD3FF', accent: '#0B0B0C', accessory: 'glasses' },
];

const TRY_THESE = ['LUL', 'POGGERS', 'hi buddy!', 'this is so cute ❤️', 'rip the run'];

/** Canned demo lines so the homepage shows the talking, not just the posing. On stream the AI writes these. */
const DEMO_LINES: Record<BuddyConfig['personality'], Record<string, string>> = {
  hype: { laugh: 'HAHA I SAW THAT TOO', hype: 'LETS GOOOOO', love: 'CHAT. CHAT. They think we’re cute.', sad: 'We go again. WE GO AGAIN.', greeting: 'YOOO welcome in!!', mention: 'WHO SAID MY NAME. I’m so ready.' },
  chill: { laugh: 'okay that was pretty funny', hype: 'yeah that was clean', love: 'aw, we love you too', sad: 'eh, happens. next one’s ours', greeting: 'hey, welcome in. grab a seat', mention: 'sup. you rang?' },
  gremlin: { laugh: 'I laughed first. prove I didn’t', hype: 'acceptable. do it worse next time', love: 'cute?? I’m a MENACE', sad: 'hehe. anyway—', greeting: 'oh no, witnesses', mention: 'you DARE speak my name' },
  wholesome: { laugh: 'hehe you all have the best laughs', hype: 'I’m so proud of this chat', love: 'no YOU’RE adorable', sad: 'hey, it was a brave try', greeting: 'hi!! so glad you’re here', mention: 'yes! hi! I’m listening!' },
  deadpan: { laugh: 'ha.', hype: 'thrilling.', love: 'I suppose you’re tolerable too.', sad: 'shocking outcome. truly.', greeting: 'oh. hello.', mention: 'you have my attention. briefly.' },
};

export function LandingDemo({ buddyName = 'Buddy' }: { buddyName?: string } = {}) {
  const [lookIdx, setLookIdx] = useState(0);
  const [personality, setPersonality] = useState<BuddyConfig['personality']>('hype');
  const [text, setText] = useState('');
  const seq = useRef(0);

  const config = BuddyConfig.parse({ buddyName, personality, look: DEMO_LOOKS[lookIdx] });
  const mind = useBuddyMind({ buddyName, brainEnabled: false, quipsPerHour: 20 });

  const send = (t: string) => {
    const msg = t.trim();
    if (!msg) return;
    seq.current += 1;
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
      <div className="relative mx-auto aspect-[8/9] w-full max-w-[420px]">
        <BuddyStage config={config} state={mind.state} bursts={mind.bursts} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {TRY_THESE.map((t) => t.replace('buddy', buddyName)).map((t) => (
          <Button key={t} size="sm" variant="secondary" onClick={() => send(t)}>
            {t}
          </Button>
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
        <Input value={text} maxLength={200} placeholder="Type like you're chat…" onChange={(e) => setText(e.target.value)} aria-label="Pretend chat message" />
        <Button type="submit" size="md" disabled={!text.trim()}>
          Send
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-center gap-2 text-[13px] text-mute">
        <button type="button" onClick={() => setLookIdx((i) => (i + 1) % DEMO_LOOKS.length)} className="rounded-full bg-ink-3 px-3 py-1 font-semibold text-bone-2 hover:bg-ink-4 hover:text-bone">
          New look
        </button>
        {BUDDY_PERSONALITIES.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={personality === p.value}
            onClick={() => setPersonality(p.value)}
            className={`rounded-full px-3 py-1 font-semibold transition-colors ${personality === p.value ? 'bg-bone text-ink' : 'bg-ink-3 text-bone-2 hover:bg-ink-4 hover:text-bone'}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="text-center text-[13px] text-mute">Leave it alone for a few minutes and it falls asleep. Say anything to wake it up.</p>
    </div>
  );
}
