import Link from 'next/link';
import s from './clicker.module.css';

export function ModeTabs({active}:{active:'website'|'clicker'}){
  return <nav className={s.tabs} aria-label="WKeyClub mode">
    <Link href="/" prefetch={false} aria-current={active==='website'?'page':undefined}>Website</Link>
    <Link href="/clicker" prefetch={false} aria-current={active==='clicker'?'page':undefined}>Clicker</Link>
  </nav>;
}
