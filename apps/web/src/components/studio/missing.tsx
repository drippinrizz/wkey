import Link from 'next/link';
import { KeycapMark } from '@/components/site/logo';

export function StudioMissing({ title, body }: { title: string; body: string }) {
  return (
    <div className="grid-bg grid h-dvh place-items-center px-6 text-center">
      <div className="flex max-w-md flex-col items-center gap-5">
        <KeycapMark size={40} />
        <h1 className="display text-5xl">{title}</h1>
        <p className="text-sm text-mute">{body}</p>
        <div className="flex gap-2">
          <Link href="/tools" className="inline-flex h-9 items-center rounded-xs bg-acid px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone">Browse tools</Link>
          <Link href="/projects" className="inline-flex h-9 items-center rounded-xs border border-line-2 px-4 font-mono text-[11px] uppercase tracking-[0.12em] hover:border-bone">My projects</Link>
        </div>
      </div>
    </div>
  );
}
