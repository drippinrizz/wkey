'use client';
import { useEffect, useRef, useState } from 'react';
import { Section, Toggle } from './controls';
import { Input } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import type { BuddyMemory } from '@/lib/buddy/memories';

export function MemoryPanel({ enabled, setEnabled }: { enabled: boolean; setEnabled: (on:boolean)=>void }) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<BuddyMemory[]>([]);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(async () => {
      setMessage('Loading memories…');
      try {
        const res = await fetch('/api/buddy/memories?q='+encodeURIComponent(query), { signal:controller.signal, cache:'no-store' });
        if (!res.ok) throw new Error();
        const { memories } = await res.json();
        if (!controller.signal.aborted) {
          setItems(memories);
          setMessage(memories.length ? '' : query ? 'No matching memories.' : 'No shared moments saved yet.');
        }
      } catch {
        if (!controller.signal.aborted) setMessage('Could not load memories.');
      }
    }, query ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, query, refresh]);
  async function forget(id: string) {
    request.current?.abort();
    try {
      const res = await fetch('/api/buddy/memories', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id}) });
      if (!res.ok) throw new Error();
      setItems(old => old.filter(m => m.id !== id));
      setRefresh(n => n+1);
    } catch { setMessage('Could not forget that memory.'); }
  }
  return <Section title="Memory">
    <Toggle label="Remember shared moments" checked={enabled} onChange={setEnabled}
      hint="Buddy can recall game results, memorable lines and conversations on future streams. Relevant memories can be used in AI replies." />
    <details onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-sm">Shared memories</summary>
      {open && <div className="mt-3 grid gap-3">
        <Input aria-label="Search shared memories" placeholder="Search past streams" value={query} onChange={e=>setQuery(e.target.value)} maxLength={240}/>
        <button className="justify-self-start text-sm underline" onClick={()=>setRefresh(n=>n+1)}>Refresh</button>
        <span role="status" className="text-xs text-mute">{message}</span>
        <ul className="grid gap-3">{items.map(m => <li key={m.id} className="rounded bg-ink-2 p-3 text-sm">
          <time className="text-xs text-mute" dateTime={m.happenedAt}>{new Date(m.happenedAt).toLocaleString()}</time>
          <p>{m.story}</p><Button size="sm" variant="secondary" onClick={()=>void forget(m.id)}>Forget</Button>
        </li>)}</ul>
      </div>}
    </details>
  </Section>;
}
