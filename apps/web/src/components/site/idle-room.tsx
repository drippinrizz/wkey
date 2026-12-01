'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import s from './club-room.module.css';

const narrowRoom = '(max-aspect-ratio: 1/1)';
const base = '/home/club/idle-room-';

type IdleRoomProps = {
  onReplay: () => void;
  live: boolean;
  paused: boolean;
  setPaused: (value: boolean) => void;
  children: ReactNode;
};

export function IdleRoom({ onReplay, live, paused, setPaused, children }: IdleRoomProps) {
  const room = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [playingAllowed, setPlayingAllowed] = useState(true);

  useEffect(() => {
    const area = room.current, video = film.current;
    if (!area || !video) return;
    const aspect = matchMedia(narrowRoom);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let active = true;
    function sync() {
      if (!video || !active) return;
      const allowed = !motion.matches && Boolean(video.canPlayType('video/mp4'));
      setPlayingAllowed(allowed);
      const src = base + (aspect.matches ? 'tall' : 'wide') + '.mp4';
      const eligible = visible && !document.hidden && allowed && !paused && !live;
      if (video.getAttribute('src') && video.getAttribute('src') !== src) {
        video.pause();
        video.hidden = true;
        video.removeAttribute('src');
        video.load();
      }
      if (!eligible) {
        video.pause();
        if (!allowed || live) video.hidden = true;
        return;
      }
      if (!video.hasAttribute('src')) video.src = src;
      void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .025;
      sync();
    }, { rootMargin: '-64px 0px 0px', threshold: [0, .025] });
    observer.observe(area);
    aspect.addEventListener('change', sync);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      active = false;
      observer.disconnect();
      aspect.removeEventListener('change', sync);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      video.pause();
    };
  }, [paused,live]);

  return <>
    <div ref={room} className={s.idleRoom} data-live={live} role="img"
      aria-label="Burnt toast, Paper bag, Paperclip and Gelatinous slime idling together in the green clubhouse.">
      {/* Keep the filled room under both players while the intro canvas moves here. */}
      <picture aria-hidden="true">
        <source media={narrowRoom} srcSet={base + 'tall.webp'} />
        <img src={base + 'wide.webp'} alt="" />
      </picture>
      <video ref={film} muted playsInline loop preload="none" hidden aria-hidden="true"
        onPlaying={event => { event.currentTarget.hidden = live; }}
        onError={event => { event.currentTarget.hidden = true; }} />
      {children}
    </div>
    <div className={s.roomControls}>
      <button onClick={onReplay}>Replay the intro</button>
      {(live || playingAllowed) && <button aria-label={paused ? 'Play character animations' : 'Pause character animations'}
        title={paused ? 'Play character animations' : 'Pause character animations'}
        onClick={() => setPaused(!paused)}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
          {paused ? <path d="M3 1.5 12 7l-9 5.5z" /> : <path d="M3 2h3v10H3zm5 0h3v10H8z" />}
        </svg>
      </button>}
      <Link href="#product">Meet your co-host <span aria-hidden="true">↓</span></Link>
    </div>
  </>;
}
