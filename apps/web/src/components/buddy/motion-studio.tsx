'use client';
import { useEffect, useRef, useState } from 'react';
import { BUDDY_BODIES, BUDDY_MOODS, BuddyConfig, type BuddyMood } from '@/lib/buddy/schema';
import type { Gaze } from '@/lib/buddy/player';
import type { HudRegion } from '@/lib/buddy/placement';
import { BuddyStage } from './stage';
import { useBuddyMind } from './use-buddy-mind';

const defaults = BuddyConfig.parse({});
const field = 'rounded-lg border border-line-2 bg-ink-2 px-3 py-2 text-sm text-bone';
const chip = 'min-h-9 rounded-full border border-line-2 px-3 text-sm text-bone-2 hover:border-bone-2 aria-pressed:border-acid aria-pressed:text-acid';
const starts = ['I’ll give your cursor some room.', 'Really. That was the plan?', 'I have a small correction.'];
const hudLayouts:Record<string,HudRegion[]> = {
  Clear:[],
  'Lower HUD':[{x:.04,y:.83,w:.16,h:.11,label:'Map'},{x:.8,y:.84,w:.15,h:.10,label:'Ammo'}],
  'Upper HUD':[{x:.04,y:.08,w:.15,h:.11,label:'Score'},{x:.81,y:.08,w:.15,h:.11,label:'Map'}],
};

function StudioTake({ modelIndex }: { modelIndex: number }) {
  const model = BUDDY_BODIES[modelIndex];
  const mind = useBuddyMind({ buddyName: model.label, brainEnabled: false, quipsPerHour: 0, roam: false });
  const [mood, setMood] = useState<BuddyMood>('idle');
  const [take, setTake] = useState(0);
  const [gaze, setGaze] = useState<Gaze>('viewer');
  const [energy, setEnergy] = useState(.32);
  const [line, setLine] = useState(starts[modelIndex] ?? 'Hello.');
  const [puppeteerHand,setHand]=useState(false);
  const [hud,setHud]=useState('Clear');
  const stage=useRef<HTMLElement>(null);
  const sequence=useRef(0);
  const {onSignal}=mind;
  useEffect(()=>{
    if (model.stageArea!=='source') return;
    const publish=()=>onSignal({source:'cam',id:'studio-'+(++sequence.current),receivedAt:Date.now(),
      observation:{kind:'screen',action:0,hud:hudLayouts[hud]}},stage.current?.getBoundingClientRect());
    publish();
    const timer=setInterval(publish,1000);
    return ()=>clearInterval(timer);
  },[hud,model.stageArea,onSignal]);
  const config = { ...defaults, buddyName: model.label, look: { ...defaults.look, body: model.value,
    color: model.color, accent: model.accent, accessory: 'none', puppeteerHand } };
  const state = { ...mind.state, mood, take, gaze, energy, asleep: mood === 'sleep' };
  return <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
    <section ref={stage} aria-label={model.label + ' interactive browser source'} className="relative overflow-hidden rounded-xl"
      style={{background: modelIndex === 1 ? '#dad6ca' : '#303b36', height:'clamp(300px, 63dvh, 660px)'}}>
      {hudLayouts[hud].map(r=><div key={r.label} aria-hidden="true" className="pointer-events-none absolute flex items-center justify-center rounded border border-white/40 bg-black/30 text-xs text-white"
        style={{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'}}>{r.label}</div>)}
      <BuddyStage config={config} state={state} bursts={[]} />
    </section>
    <div className="space-y-6">
      <p className="text-base leading-relaxed text-bone-2">{model.stageArea === 'source'
        ? 'Bring the pointer close to the jelly to make it duck. Try a HUD layout while it speaks.'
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
      {model.puppeteer && <label className="flex items-center gap-3 font-semibold"><input type="checkbox"
        checked={puppeteerHand} onChange={e=>setHand(e.target.checked)} className="size-4 accent-acid" />Puppeteer’s hand</label>}
      {model.stageArea === 'source' && <fieldset><legend className="mb-3 font-semibold">Simulated game HUD</legend>
        <div className="flex flex-wrap gap-2">{Object.keys(hudLayouts).map(layout=><button key={layout}
          aria-pressed={hud===layout} className={chip} onClick={()=>setHud(layout)}>{layout}</button>)}</div></fieldset>}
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
