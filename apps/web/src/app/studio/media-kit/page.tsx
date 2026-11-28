import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { listKits, MAX_KITS_PER_USER } from '@/server/media-kits';
import { Badge, EmptyState } from '@/components/ui/primitives';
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
      <StudioBar active="media-kit" crumbs={[{ label: 'Media kit' }]} />
      <main className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="label">
              <span className="text-acid">[ Business ]</span> Media kit + rate card
            </div>
            <h1 className="display mt-4 text-6xl sm:text-7xl">
              Get <span className="text-acid">sponsored</span>
            </h1>
            <p className="mt-4 text-bone-2">
              A media kit brands actually read: your platforms, audience, past partners and rates — as a shareable page and a clean PDF. Every number is yours to enter; nothing is estimated or filled in for you.
            </p>
          </div>
          <NewKitButton disabled={atLimit} />
        </div>

        <section className="mt-10" aria-labelledby="your-kits">
          <h2 id="your-kits" className="label mb-4">
            Your kits {kits.length > 0 && `· ${kits.length} / ${MAX_KITS_PER_USER}`}
          </h2>
          {kits.length === 0 ? (
            <EmptyState title="No media kit yet" body="Start one — we’ll pull your name, handle, image and socials from your Brand Vault. You add the numbers." action={<NewKitButton label="Create my media kit" />} />
          ) : (
            <ul className="grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2 xl:grid-cols-3">
              {kits.map((k) => (
                <li key={k.id} className="bg-ink">
                  <Link href={`/studio/media-kit/${k.id}`} className="flex h-full flex-col gap-3 p-5 transition-colors hover:bg-ink-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="label">{LAYOUT_INFO[k.layout].name}</span>
                      {k.published ? <Badge tone="acid">Published</Badge> : <Badge tone="outline">Draft</Badge>}
                    </div>
                    <div className="display text-3xl">{k.displayName || k.title || 'Untitled'}</div>
                    <div className="mt-auto flex items-center justify-between gap-2 text-sm text-mute">
                      <span className="truncate font-mono text-xs">/kit/{k.slug}</span>
                      <span className="shrink-0 text-xs">Updated {formatDate(new Date(k.updatedAt))}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {atLimit && <p className="mt-3 text-sm text-warn">You’ve reached {MAX_KITS_PER_USER} kits. Delete one to start another.</p>}
        </section>
      </main>
    </div>
  );
}
