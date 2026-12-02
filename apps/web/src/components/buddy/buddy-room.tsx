'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { BUDDY_PERSONALITIES, modelFor, type BuddyConfig } from '@/lib/buddy/schema';
import type { useBuddyMind } from './use-buddy-mind';
import { BuddyStage } from './stage';
import { DEMO_LINES } from '@/lib/buddy/demo-lines';
import s from './room.module.css';

const rooms = [
  { id: 'after-hours', label: 'After hours' },
  { id: 'golden-hour', label: 'Golden hour' },
  { id: 'studio', label: 'Portrait studio' },
] as const;

const tabs = [
  { id: 'room', label: 'Room', path: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z' },
  { id: 'look', label: 'Appearance', path: 'm8 4-6 4 3 5 3-2v10h8V11l3 2 3-5-6-4c-1 4-7 4-8 0Z' },
  { id: 'personality', label: 'Personality', path: 'M4 3h16v11a8 8 0 0 1-16 0Zm4 6h1m6 0h1m-8 5q4 5 8 0' },
  { id: 'memories', label: 'Memories', path: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1Zm9 1v15' },
  { id: 'stream', label: 'Stream', path: 'M2 4h20v13H2zM8 21h8m-4-4v4M6 11h2l2-3 3 6 2-4 2 1h1' },
] as const;

type RoomId = (typeof rooms)[number]['id'];
type Tab = (typeof tabs)[number]['id'];
type Panel = Exclude<Tab, 'room'>;

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function BuddyRoom({ buddyId, config, mind, saveBadge, saveError, sessionActive, onPoke, panels }: {
  buddyId: string;
  config: BuddyConfig;
  mind: ReturnType<typeof useBuddyMind>;
  saveBadge: string;
  saveError?: string | null;
  sessionActive: boolean;
  onPoke: (text: string) => void;
  panels: Record<Panel, ReactNode>;
}) {
  const [tab, setTab] = useState<Tab>('room');
  const [room, setRoom] = useState<RoomId>('after-hours');
  const [orbit, setOrbit] = useState(0);
  const [text, setText] = useState('');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const key = 'wkey.buddy.room.' + buddyId;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      setRoom(rooms.find(item => item.id === saved)?.id ?? 'after-hours');
    } catch { /* Storage is optional in private browsing. */ }
  }, [key]);
  function changeRoom(id: RoomId) {
    setRoom(id);
    try { localStorage.setItem(key, id); } catch { /* The scene still changes for this visit. */ }
  }
  function navigate(event: KeyboardEvent, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    buttons.current[next]?.focus();
    setTab(tabs[next].id);
  }

  const model = modelFor(config.look.body);
  const name = config.buddyName.trim() || 'Buddy';
  const personality = BUDDY_PERSONALITIES.find(item => item.value === config.personality)?.label;
  const plate = room === 'studio' ? `/home/club/${model?.value ?? 'gelatinous-slime'}-set.webp`
    : room === 'golden-hour' ? '/buddies/golden-hour.webp' : '/buddies/clubroom.webp';

  return (
    <div className={s.room} data-editing={tab !== 'room'} data-scenery={room}>
      <div className={s.set} key={plate} style={{ backgroundImage: `url("${plate}")` }} aria-hidden="true" />
      <div className={s.scene}>
        <header className={s.heading}>
          <div>
            <h1>{name}’s room</h1>
            <p>{model?.label} <span aria-hidden="true">/</span> {personality}</p>
          </div>
          <div className={s.viewMenu}>
            <label className={s.scenery}>
              <Icon path="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M16 9h.01" />
              <span className="sr-only">Room scenery</span>
              <select value={room} onChange={e => changeRoom(e.target.value as RoomId)}>
                {rooms.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            {room === 'after-hours' && (
              <label className={s.orbit}>View angle
                <input type="range" min="-26" max="26" step="1" value={orbit}
                  aria-valuetext={orbit === 0 ? 'Original view' : `${Math.abs(orbit)} degrees ${orbit < 0 ? 'left' : 'right'}`}
                  onChange={event => setOrbit(Number(event.target.value))} />
              </label>
            )}
          </div>
        </header>
        <div className={s.actor}>
          <BuddyStage key={room === 'after-hours' ? 'loft' : 'portrait'} portrait roomOrbit={room === 'after-hours' ? orbit : undefined}
            config={config} state={mind.state} bursts={mind.bursts} />
        </div>
        <div className={s.practice} role="tabpanel" id="panel-room" aria-labelledby="tab-room" hidden={tab !== 'room'}>
          <div className={s.pokes}>
            <button type="button" onClick={() => onPoke('hi there')}>Say hi</button>
            <button type="button" onClick={() => onPoke('POGGERS')}>Celebrate</button>
            <button type="button" onClick={() => onPoke('dance')}>Dance</button>
            <button type="button" onClick={() => mind.rehearseReply({say:DEMO_LINES[config.personality].mention, mood:'happy'})}>Ask buddy</button>
            <button type="button" onClick={mind.rehearseWatch}>Watch game</button>
          </div>
          <form onSubmit={event => {
            event.preventDefault();
            if (text.trim()) { onPoke(text); setText(''); }
          }}>
            <input aria-label="Practice chat message" placeholder="Try a chat message…" maxLength={200} value={text} onChange={e => setText(e.target.value)} />
            <button type="submit" disabled={!text.trim()}>Send</button>
          </form>
          <p>Free rehearsal · Only visible here</p>
        </div>
      </div>

      <nav className={s.dock} aria-label="Buddy room">
        <div role="tablist" aria-label="Room controls">
          {tabs.map((item, index) => (
            <button key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1}
              ref={node => { buttons.current[index] = node; }} onKeyDown={e => navigate(e, index)} onClick={() => setTab(item.id)}>
              <Icon path={item.path} />
              <span>{item.label}{item.id === 'stream' && sessionActive && <small> · Active</small>}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className={s.drawer} hidden={tab === 'room'}>
        <div className={s.drawerTitle}>
          <h2>{tabs.find(item => item.id === tab)?.label}</h2>
          <button type="button" aria-label="Return to room" onClick={() => { setTab('room'); buttons.current[0]?.focus(); }}>
            <Icon path="m6 6 12 12M18 6 6 18" />
          </button>
        </div>
        {tabs.map(({ id }) => id !== 'room' && (
          <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className={s.sheet} tabIndex={0} hidden={tab !== id}>
            {id === 'memories' && tab !== id ? null : panels[id]}
            {id === 'look' && <Link className={s.motion} href="/buddy/motion">Open motion studio</Link>}
          </div>
        ))}
      </div>
      <p role="status" className={s.save} data-attention={saveBadge !== 'Saved'} hidden={tab === 'room' && saveBadge === 'Saved'}>
        {saveBadge}{saveError && ` · ${saveError}`}
      </p>
    </div>
  );
}
