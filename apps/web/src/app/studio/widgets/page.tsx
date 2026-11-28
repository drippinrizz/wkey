import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { listSources, MAX_SOURCES_PER_USER } from '@/server/sources';
import { getBrand } from '@/server/brand';
import { sql } from '@/server/db';
import { Badge } from '@/components/ui/primitives';
import { StudioBar } from '@/components/widgets/studio-bar';
import { NewWidgetGrid } from '@/components/widgets/new-widget-grid';
import { WIDGET_INFO } from '@/lib/widgets/schema';
import type { OwnerSource } from '@/lib/widgets/payload';

export const metadata: Metadata = { title: 'Stream widgets', robots: { index: false } };

function lastSeen(s: OwnerSource) {
  if (!s.lastSeenAt) return 'Not loaded in OBS yet';
  const mins = Math.round((Date.now() - new Date(s.lastSeenAt).getTime()) / 60000);
  if (mins < 2) return 'Open in OBS now';
  if (mins < 60) return `Last loaded ${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `Last loaded ${h} h ago`;
  return `Last loaded ${new Date(s.lastSeenAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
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
        <div className="max-w-2xl">
          <h1 className="display text-[32px] sm:text-4xl">Stream widgets</h1>
          <p className="mt-3 text-bone-2">
            Each widget has its own private URL. Add it to OBS once as a browser source, and changes you make here show up on stream within about 5 seconds.
          </p>
        </div>

        <section className="mt-12" aria-labelledby="new-widget">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
            <h2 id="new-widget" className="text-lg font-semibold">
              New widget
            </h2>
            <p className="text-[14px] text-mute">
              {hasBrand ? (
                'New widgets start with your brand vault colors and font.'
              ) : (
                <>
                  <Link href="/brand" className="text-bone-2 underline underline-offset-4 hover:text-bone">
                    Set up your brand vault
                  </Link>{' '}
                  and new widgets start in your colors.
                </>
              )}
            </p>
          </div>
          <NewWidgetGrid brand={hasBrand ? brand : null} atLimit={atLimit} />
          {atLimit && <p className="mt-4 text-[14px] text-warn">You have {MAX_SOURCES_PER_USER} sources, which is the limit. Delete one to make another.</p>}
        </section>

        <section className="mt-16" aria-labelledby="your-sources">
          <div className="mb-3 flex items-baseline justify-between gap-6">
            <h2 id="your-sources" className="text-lg font-semibold">
              Your sources
            </h2>
            <span className="text-[14px] text-mute">
              {sources.length} of {MAX_SOURCES_PER_USER}
            </span>
          </div>
          <p className="mb-5 max-w-2xl text-[14px] text-mute">
            Overlays and stream screens are listed here too. To get a URL for one, open it in the editor and choose Get OBS URL.
          </p>
          {sources.length === 0 ? (
            <div className="rounded-[8px] bg-ink-2 px-6 py-8">
              <p className="font-semibold">No sources yet</p>
              <p className="mt-1 text-[14px] text-bone-2">Pick a widget type above to make your first one.</p>
            </div>
          ) : (
            <ul className="border-t border-line">
              {sources.map((s) => (
                <li key={s.id} className="border-b border-line">
                  <Link href={`/studio/widgets/${s.id}`} className="group flex flex-col gap-1 px-1 py-3.5 transition-colors hover:bg-ink-2 sm:flex-row sm:items-center sm:gap-6 sm:px-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="truncate font-semibold group-hover:underline group-hover:underline-offset-4">{s.name}</span>
                      {!s.enabled && <Badge>Disabled</Badge>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[14px] text-mute">
                      <span className="sm:w-32">{kindLabel(s)}</span>
                      <span className="font-mono text-[13px] sm:w-28">{s.size ? `${s.size.width} × ${s.size.height}` : ''}</span>
                      <span className="sm:w-44 sm:text-right">{lastSeen(s)}</span>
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
