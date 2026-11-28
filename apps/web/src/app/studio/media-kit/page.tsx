import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { listKits, MAX_KITS_PER_USER } from '@/server/media-kits';
import { Badge } from '@/components/ui/primitives';
import { StudioBar } from '@/components/widgets/studio-bar';
import { NewKitButton } from '@/components/media-kit/new-kit-button';
import { LAYOUT_INFO } from '@/lib/media-kit/schema';
import { formatDate } from '@/lib/media-kit/present';

export const metadata: Metadata = { title: 'Media kits', robots: { index: false } };

export default async function MediaKitsPage() {
  const user = await requireUserPage('/studio/media-kit');
  const kits = await listKits(user.id);
  const atLimit = kits.length >= MAX_KITS_PER_USER;

  return (
    <div className="min-h-dvh bg-ink">
      <StudioBar active="media-kit" crumbs={[{ label: 'Media kits' }]} />
      <main className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h1 className="display text-[32px] sm:text-4xl">Media kits</h1>
            <p className="mt-3 text-bone-2">
              A media kit is a web page and a PDF you send to brands when you pitch a sponsorship. You type in every number yourself, and anything you leave blank stays off the kit.
            </p>
          </div>
          {kits.length > 0 && <NewKitButton disabled={atLimit} />}
        </div>

        <section className="mt-12" aria-labelledby="your-kits">
          {kits.length === 0 ? (
            <div className="max-w-2xl rounded-[8px] bg-ink-2 px-6 py-8">
              <h2 id="your-kits" className="text-lg font-semibold">
                You don’t have a media kit yet
              </h2>
              <p className="mt-1 text-[14px] text-bone-2">We copy your name, handle, profile image and socials from your brand vault. You add your numbers and rates.</p>
              <div className="mt-5">
                <NewKitButton label="Make a media kit" />
              </div>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-6">
                <h2 id="your-kits" className="text-lg font-semibold">
                  Your kits
                </h2>
                <span className="text-[14px] text-mute">
                  {kits.length} of {MAX_KITS_PER_USER}
                </span>
              </div>
              <ul className="border-t border-line">
                {kits.map((k) => (
                  <li key={k.id} className="border-b border-line">
                    <Link href={`/studio/media-kit/${k.id}`} className="group flex flex-col gap-1 px-1 py-3.5 transition-colors hover:bg-ink-2 sm:flex-row sm:items-center sm:gap-6 sm:px-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="truncate font-semibold group-hover:underline group-hover:underline-offset-4">{k.title || k.displayName || 'Untitled kit'}</span>
                        {k.published ? <Badge>Published</Badge> : <Badge tone="outline">Draft</Badge>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[14px] text-mute">
                        <span className="sm:w-36">{LAYOUT_INFO[k.layout].name}</span>
                        <span className="truncate font-mono text-[13px] sm:w-48">/kit/{k.slug}</span>
                        <span className="sm:w-40 sm:text-right">Updated {formatDate(new Date(k.updatedAt))}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {atLimit && <p className="mt-4 text-[14px] text-warn">You have {MAX_KITS_PER_USER} kits, which is the limit. Delete one to start another.</p>}
        </section>
      </main>
    </div>
  );
}
