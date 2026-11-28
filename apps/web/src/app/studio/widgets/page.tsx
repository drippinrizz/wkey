import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { listSources, MAX_SOURCES_PER_USER } from '@/server/sources';
import { getBrand } from '@/server/brand';
import { sql } from '@/server/db';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { StudioBar } from '@/components/widgets/studio-bar';
import { NewWidgetGrid } from '@/components/widgets/new-widget-grid';
import { WIDGET_INFO } from '@/lib/widgets/schema';
import type { OwnerSource } from '@/lib/widgets/payload';

export const metadata: Metadata = { title: 'Stream widgets', robots: { index: false } };

function lastSeen(s: OwnerSource) {
  if (!s.lastSeenAt) return 'Never loaded';
  const mins = Math.round((Date.now() - new Date(s.lastSeenAt).getTime()) / 60000);
  if (mins < 2) return 'Live in OBS now';
  if (mins < 60) return `Seen ${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `Seen ${h} h ago`;
  return `Seen ${new Date(s.lastSeenAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

function kindLabel(s: OwnerSource) {
  if (s.kind === 'widget' && s.widgetType) return WIDGET_INFO[s.widgetType].name;
  return s.kind === 'screen' ? 'Stream screen' : 'Overlay';
}

export default async function WidgetsPage() {
  const user = await requireUserPage('/studio/widgets');
  const [sources, brand, brandRows] = await Promise.all([
    listSources(user.id),
    getBrand(user.id),
    sql`select 1 from brand_profiles where user_id = ${user.id} and is_default`,
  ]);
  const hasBrand = brandRows.length > 0;
  const atLimit = sources.length >= MAX_SOURCES_PER_USER;

  return (
    <div className="min-h-dvh bg-ink">
      <StudioBar active="widgets" crumbs={[{ label: 'Widgets' }]} />
      <main className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-10 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="label">
              <span className="text-acid">[ OBS ]</span> Hosted browser sources
            </div>
            <h1 className="display mt-4 text-6xl sm:text-7xl">
              Stream <span className="text-acid">widgets</span>
            </h1>
            <p className="mt-4 text-bone-2">
              Countdowns, rotators, goals and tickers that live at a private URL. Paste it into OBS once — every edit you make here shows up on stream within seconds.
            </p>
          </div>
          <div className="label leading-relaxed md:text-right">
            {sources.length} / {MAX_SOURCES_PER_USER} sources
            <br />
            {hasBrand ? (
              'New widgets start in your brand colors'
            ) : (
              <Link href="/brand" className="text-acid hover:underline">
                Set up your Brand Vault →
              </Link>
            )}
          </div>
        </div>

        <section className="mt-10" aria-labelledby="new-widget">
          <h2 id="new-widget" className="label mb-4">
            New widget
          </h2>
          <NewWidgetGrid brand={hasBrand ? brand : null} atLimit={atLimit} />
          {atLimit && <p className="mt-3 text-sm text-warn">You have reached {MAX_SOURCES_PER_USER} sources. Delete one to create another.</p>}
        </section>

        <section className="mt-14" aria-labelledby="your-sources">
          <h2 id="your-sources" className="label mb-4">
            Your sources
          </h2>
          {sources.length === 0 ? (
            <EmptyState title="No sources yet" body="Create a widget above, or open an overlay project in the studio and choose “Get OBS URL”." />
          ) : (
            <ul className="divide-y divide-line rounded-sm border border-line">
              {sources.map((s) => (
                <li key={s.id}>
                  <Link href={`/studio/widgets/${s.id}`} className="flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-ink-2 sm:flex-row sm:items-center sm:gap-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className={`size-2 shrink-0 rounded-full ${s.enabled ? 'bg-acid' : 'bg-mute-2'}`} aria-hidden />
                      <span className="truncate font-bold">{s.name}</span>
                      <Badge tone="outline">{kindLabel(s)}</Badge>
                      {!s.enabled && <Badge>Disabled</Badge>}
                    </div>
                    <div className="flex items-center gap-6 pl-5 sm:pl-0">
                      <span className="label">{s.size ? `${s.size.width}×${s.size.height}` : '—'}</span>
                      <span className="label w-32 sm:text-right">{lastSeen(s)}</span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-acid">Open →</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
