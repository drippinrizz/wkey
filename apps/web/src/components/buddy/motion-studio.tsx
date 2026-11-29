'use client';
import { useState } from 'react';
import { BUDDY_BODIES, BUDDY_MOODS, BuddyConfig, type BuddyMood } from '@/lib/buddy/schema';
import type { Gaze } from '@/lib/buddy/player';
import { BuddyStage } from './stage';
import { useBuddyMind } from './use-buddy-mind';

const defaults = BuddyConfig.parse({});
const field = 'rounded-lg border border-line-2 bg-ink-2 px-3 py-2 text-sm text-bone';
const chip = 'min-h-9 rounded-full border border-line-2 px-3 text-sm text-bone-2 hover:border-bone-2 aria-pressed:border-acid aria-pressed:text-acid';
const starts = ['The wall moved first.', 'Really. That was the plan?', 'I have a small correction.'];

function StudioTake({ modelIndex }: { modelIndex: number }) {
  const model = BUDDY_BODIES[modelIndex];
  const mind = useBuddyMind({ buddyName: model.label, brainEnabled: false, quipsPerHour: 0 });
  const [mood, setMood] = useState<BuddyMood>('idle');
  const [take, setTake] = useState(0);
  const [gaze, setGaze] = useState<Gaze>('viewer');
  const [energy, setEnergy] = useState(.32);
  const [line, setLine] = useState(starts[modelIndex] ?? 'Hello.');
  const config = { ...defaults, buddyName: model.label, look: { ...defaults.look, body: model.value,
    color: model.color, accent: model.accent, accessory: 'none' } };
  const state = { ...mind.state, mood, take, gaze, energy, asleep: mood === 'sleep' };
  return <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
    <section aria-label={model.label + ' interactive browser source'} className="relative overflow-hidden rounded-xl"
      style={{background: modelIndex === 1 ? '#dad6ca' : '#303b36', height:'clamp(300px, 63dvh, 660px)'}}>
      <BuddyStage config={config} state={state} bursts={[]} />
    </section>
    <div className="space-y-6">
      <p className="text-base leading-relaxed text-bone-2">{model.stageArea === 'source'
        ? 'Move your pointer to a wall, hold it there, then cross to the other side.'
        : 'Choose a gesture, then give the buddy a line to say while it moves.'}</p>
      <fieldset><legend className="mb-3 font-semibold">Performance</legend>
        <div className="flex flex-wrap gap-2">{BUDDY_MOODS.map(id =>
          <button key={id} className={chip} aria-pressed={mood === id} onClick={() => { setMood(id); setTake(n => n+1); }}>
            {id[0].toUpperCase()+id.slice(1)}</button>)}</div>
      </fieldset>
      <fieldset><legend className="mb-3 font-semibold">Look toward</legend><div className="flex flex-wrap gap-2">
        {(['viewer','chat','gameplay'] as const).map(id =>
          <button key={id} className={chip} aria-pressed={gaze === id} onClick={() => setGaze(id)}>
            {id[0].toUpperCase()+id.slice(1)}</button>)}
      </div></fieldset>
      <label className="block font-semibold">Energy
        <input type="range" min="0" max="1" step=".01" value={energy} onChange={e=>setEnergy(e.target.valueAsNumber)}
          className="mt-2 block w-full accent-acid" /></label>
      <form onSubmit={e => { e.preventDefault(); mind.speak({ say:line, mood }); }} className="space-y-2">
        <label className="block font-semibold" htmlFor="motion-line">Speech bubble</label>
        <div className="flex gap-2"><input id="motion-line" className={field+' min-w-0 flex-1'} maxLength={180}
          value={line} onChange={e=>setLine(e.target.value)} />
          <button className="rounded-lg bg-acid px-4 text-sm font-semibold text-ink" disabled={!line.trim()}>Say it</button></div>
      </form>
    </div>
  </div>;
}

export function MotionStudio() {
  const [model, setModel] = useState(0);
  return <main className="min-h-dvh bg-ink px-5 py-8 font-sans text-bone sm:px-8">
    <div className="mx-auto max-w-6xl">
      <a href="/buddy" className="text-sm text-bone-2 underline underline-offset-4">Buddy builder</a>
      <h1 className="mt-5 mb-6 text-4xl font-extrabold tracking-tight sm:text-5xl">Motion studio</h1>
      <div aria-label="Character" role="group" className="mb-5 flex flex-wrap gap-2">
        {BUDDY_BODIES.map((entry,i)=><button key={entry.value} className={chip} aria-pressed={i===model}
          onClick={()=>setModel(i)}>{entry.label}</button>)}
      </div>
      <StudioTake key={model} modelIndex={model} />
    </div>
  </main>;
}
