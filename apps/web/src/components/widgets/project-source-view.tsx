'use client';
import { useState } from 'react';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import type { OwnerSource } from '@/lib/widgets/payload';
import { StudioBar } from './studio-bar';
import { SourcePanel } from './source-panel';
import { HostedSource } from './hosted-source';

/** Management view for overlay / stream-screen sources created from a studio project. */
export function ProjectSourceView({ initial }: { initial: OwnerSource }) {
  const [source, setSource] = useState(initial);
  const label = source.kind === 'screen' ? 'Stream screen' : 'Overlay';
  return (
    <div className="min-h-dvh bg-ink">
      <StudioBar active="widgets" crumbs={[{ href: '/studio/widgets', label: 'Widgets' }, { label: source.name }]} />
      <div className="grid gap-0 lg:grid-cols-[1fr_440px]">
        <div className="border-b border-line p-4 sm:p-6 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-bone-2">
              <span className="font-semibold text-bone">{label}</span>
              <span className="ml-2 text-mute">This is what OBS shows right now.</span>
            </p>
            {source.projectId && (
              <Link href={`/studio/${source.projectId}`} className={buttonClass('secondary', 'sm')}>
                Edit design in studio
              </Link>
            )}
          </div>
          <div className="checker relative aspect-[16/9] w-full overflow-hidden rounded-[8px]">
            {source.enabled ? (
              <HostedSource key={source.token} token={source.token} className="absolute inset-0" />
            ) : (
              <div className="absolute inset-0 grid place-items-center">
                <span className="text-[14px] text-mute">This source is off, so OBS shows nothing.</span>
              </div>
            )}
          </div>
          <p className="mt-3 text-[14px] text-mute">
            From the project <span className="text-bone-2">{source.projectName ?? '(deleted)'}</span>. Changes you save in the editor show up in OBS within about 5 seconds.
          </p>
        </div>
        <div className="p-4 sm:p-6">
          <SourcePanel source={source} onChange={setSource} />
        </div>
      </div>
    </div>
  );
}
