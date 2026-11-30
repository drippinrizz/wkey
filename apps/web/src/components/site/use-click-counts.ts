'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
type Totals={you:number;global:number;identity:string;account:boolean;guest:string};
type Batch={id:string;owner:string;count:number;ack:number};
const prefix='wk-click-batch:';
const cache='wk-click-totals';
const memory=new Map<string,Batch>();
function save(batch:Batch) {
  try{localStorage.setItem(prefix+batch.id,JSON.stringify(batch));memory.delete(batch.id);}
  catch{memory.set(batch.id,batch);}
}
function batches(owner:string){
  const entries=new Map<string,Batch>();
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const item=JSON.parse(localStorage.getItem(key)??'null') as Batch|null;
      if(item && item.id===key.slice(prefix.length) && Number.isInteger(item.count) && item.count>0 && item.count<=32
          && Number.isInteger(item.ack) && item.ack>=0 && item.ack<=item.count)entries.set(item.id,item);
    }
  }catch{}
  for(const item of memory.values())if(!entries.has(item.id))entries.set(item.id,item);
  return [...entries.values()].filter(b=>b.owner===owner || !b.owner);
}
function forget(id:string) {
  memory.delete(id);
  try{localStorage.removeItem(prefix+id);}catch{}
}
export function useClickCounts() {
  const base=useRef<Totals|null>(null), draft=useRef<Batch|null>(null);
  const schedule=useRef<(delay:number)=>void>(()=>{});
  const [view,setView]=useState({you:0,global:null as number|null,offline:false,account:false});
  const redraw=useCallback((offline=false)=>{
    const saved=base.current, pending=batches(saved?.identity??'').reduce((n,b)=>n+b.count-b.ack,0);
    setView({you:(saved?.you??0)+pending,global:saved?.global??null,offline,account:!!saved?.account});
  },[]);
  useEffect(()=>{
    let enabled=true,busy=false,timer=0,confirmed=false;
    const ctl=new AbortController();
    try{const previous=JSON.parse(localStorage.getItem(cache)??'null');if(previous && typeof previous.you==='number')base.current=previous;}catch{}
    redraw();
    function next(delay:number){
      if(!enabled)return;
      clearTimeout(timer);timer=window.setTimeout(sync,delay);
    }
    function accept(data:Totals){
      base.current=data;
      try{localStorage.setItem(cache,JSON.stringify(data));}catch{}
    }
    async function sync(){
      if(busy || !enabled)return;
      busy=true;
      let delay=10000;
      try{
        const pending=confirmed && base.current?batches(base.current.identity).slice(0,12):[];
        const resp=await fetch('/api/clicker',{
          method:pending.length?'POST':'GET',cache:'no-store',signal:ctl.signal,
          ...(pending.length?{headers:{'Content-Type':'application/json'},body:JSON.stringify({
            identity:base.current!.identity,batches:pending.map(({id,count})=>({id,count})),
          })}:{}),
        });
        if(!resp.ok){if(resp.status===400)confirmed=false;throw new Error('Awaiting sync');}
        const data:Totals=await resp.json();
        if(!enabled)return;
        confirmed=true;
        if(!pending.length){
          for(const unclaimed of batches(data.account?data.guest:data.identity)){
            if(unclaimed.owner===data.identity)continue;
            const moved={...unclaimed,owner:data.identity};save(moved);
            if(draft.current?.id===moved.id)draft.current=moved;
          }
        }
        for(const sent of pending){
          const latest=batches(data.identity).find(b=>b.id===sent.id);
          if(!latest || latest.count<=sent.count){forget(sent.id);if(draft.current?.id===sent.id)draft.current=null;}
          else{
            const saved={...latest,ack:Math.max(sent.count,latest.ack)};
            save(saved);if(draft.current?.id===sent.id)draft.current=saved;
          }
        }
        accept(data);redraw();
        if(batches(data.identity).length)delay=150;
      }catch{if(enabled)redraw(true);delay=4000;}
      finally{busy=false;if(enabled)next(delay);}
    }
    schedule.current=next;
    function flushOnLeave(){
      const saved=base.current;
      if(!confirmed || !saved)return;
      const queued=batches(saved.identity).slice(0,12);
      if(queued.length)void fetch('/api/clicker',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({identity:saved.identity,batches:queued.map(({id,count})=>({id,count}))})}).catch(()=>{});
    }
    const focus=()=>{if(!document.hidden)next(0);else flushOnLeave();};
    const storage=(e:StorageEvent)=>{
      if(draft.current && e.key===prefix+draft.current.id && !e.newValue)draft.current=null;
      if(e.key===cache && e.newValue){
      try{const latest:Totals=JSON.parse(e.newValue);if(latest.identity===base.current?.identity){base.current=latest;redraw();}}catch{}
    }};
    void sync();
    window.addEventListener('online',focus);window.addEventListener('pagehide',flushOnLeave);document.addEventListener('visibilitychange',focus);window.addEventListener('storage',storage);
    return ()=>{enabled=false;clearTimeout(timer);ctl.abort();flushOnLeave();schedule.current=()=>{};window.removeEventListener('online',focus);window.removeEventListener('pagehide',flushOnLeave);document.removeEventListener('visibilitychange',focus);window.removeEventListener('storage',storage);};
  },[redraw]);
  function press(){
    const owner=base.current?.identity??'';
    const current=draft.current;
    const batch=current && current.owner===owner && current.count<32?{...current,count:current.count+1}:{id:crypto.randomUUID(),owner,count:1,ack:0};
    draft.current=batch;save(batch);redraw(view.offline);schedule.current(batch.count===32?0:250);
  }
  return {...view,press};
}
