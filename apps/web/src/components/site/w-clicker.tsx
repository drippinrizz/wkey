'use client';
import { useEffect, useRef, useState } from 'react';
import { DripLines } from '../brand/drip-lines';
import { EntranceKey } from './entrance-key';
import { keyFinishes } from './key-finishes';
import { ModeTabs } from './mode-tabs';
import { useClickCounts } from './use-click-counts';
import s from './clicker.module.css';
const idle=()=>{};
const format=new Intl.NumberFormat('en-US');

export function WClicker(){
  const [style,setStyle]=useState(0);
  const totals=useClickCounts(),press=useRef(totals.press);
  press.current=totals.press;
  const cap=useRef<HTMLSpanElement>(null), emptyRoom=useRef<HTMLDivElement>(null);
  const bounce=useRef<Animation|null>(null);
  function hit(){
    press.current();bounce.current?.cancel();
    if(!cap.current || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    bounce.current=cap.current.animate([
      {transform:'translateY(0) scale(1)'},
      {transform:'translateY(12px) scale(1.035,.90)',offset:.20},
      {transform:'translateY(-4px) scale(.985,1.035)',offset:.58},
      {transform:'none'},
    ],{duration:235,easing:'cubic-bezier(.19,.7,.24,1)'});
  }
  useEffect(()=>{
    try{const saved=localStorage.getItem('wk-keycap');const idx=keyFinishes.findIndex(f=>f.name===saved);if(idx>=0)setStyle(idx);}catch{}
    const keyboard=(e:KeyboardEvent)=>{
      if(e.key.toLowerCase()!=='w'||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.isComposing)return;
      if(e.target instanceof HTMLElement && (e.target.isContentEditable || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)))return;
      e.preventDefault();hit();
    };
    window.addEventListener('keydown',keyboard);
    return ()=>{window.removeEventListener('keydown',keyboard);bounce.current?.cancel();};
  },[]);
  function choose(index:number){
    const next=(index+keyFinishes.length)%keyFinishes.length;
    setStyle(next);try{localStorage.setItem('wk-keycap',keyFinishes[next].name);}catch{}
  }
  return <main className={s.clicker}>
    <h1 className="sr-only">W Key Clicker</h1>
    <div className={s.drip}><DripLines tone="acid" /></div>
    <ModeTabs active="clicker" />
    <dl className={s.scores}>
      <div title={totals.account?'Your account total':'Your total on this browser'}><dt>You</dt><dd>{format.format(totals.you)}</dd></div>
      <div title="All players"><dt>Global</dt><dd>{totals.global===null?'—':format.format(totals.global)}</dd></div>
    </dl>
    <button type="button" className={s.key} onClick={hit} aria-label="Press the W key" aria-keyshortcuts="W">
      <span ref={cap} className={s.cap}><EntranceKey room={emptyRoom} onEntered={idle} opening={false} finish={keyFinishes[style]}/></span>
    </button>
    <div className={s.tray}>
      <div className={s.picker}>
        <button type="button" onClick={()=>choose(style-1)} aria-label="Previous keycap">‹</button>
        <select aria-label="Keycap finish" value={style} onChange={e=>choose(Number(e.target.value))}>
          {keyFinishes.map((f,i)=><option key={f.name} value={i}>{f.name}</option>)}
        </select>
        <button type="button" onClick={()=>choose(style+1)} aria-label="Next keycap">›</button>
      </div>
      <p className={s.hint}>{totals.offline?'Waiting to sync':'Tap the key or press W'}</p>
    </div>
  </main>;
}
