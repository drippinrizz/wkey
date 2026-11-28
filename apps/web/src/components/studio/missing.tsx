import Link from 'next/link';
import { KeycapMark } from '@/components/site/logo';
import { buttonClass } from '@/components/ui/button';

export function StudioMissing({ title, body }: { title: string; body: string }) {
  return (
    <div className="grid h-dvh place-items-center bg-ink px-6 text-center">
      <div className="flex max-w-md flex-col items-center gap-4">
        <KeycapMark size={36} />
        <h1 className="display text-[32px] sm:text-4xl">{title}</h1>
        <p className="text-bone-2">{body}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href="/tools" className={buttonClass('primary')}>
            Browse free tools
          </Link>
          <Link href="/projects" className={buttonClass('secondary')}>
            Your projects
          </Link>
        </div>
      </div>
    </div>
  );
}
