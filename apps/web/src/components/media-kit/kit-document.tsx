import type { CSSProperties, ReactNode } from 'react';
import type { KitView, PercentView } from '@/lib/media-kit/present';
import type { KitTheme } from '@/lib/media-kit/theme';

/**
 * The media kit as a web document — three layouts (clean-professional, dark-editorial, minimalist)
 * driven by one theme object. Hook-free so it renders on the server (/kit/[slug]) and inside the
 * builder's live preview. Only data present in the KitView is rendered (see lib/media-kit/present).
 */

const fam = (f: string) => `"${f}", "Inter Tight", system-ui, sans-serif`;

function Label({ children, theme, accent = false, className = '' }: { children: ReactNode; theme: KitTheme; accent?: boolean; className?: string }) {
  return (
    <div className={`text-[10px] uppercase tracking-[0.16em] ${className}`} style={{ fontFamily: fam(theme.monoFamily), color: accent ? theme.accentText : theme.muted }}>
      {children}
    </div>
  );
}

function Section({ title, aside, theme, children }: { title: string; aside?: string; theme: KitTheme; children: ReactNode }) {
  return (
    <section className="mt-10 border-t pt-5" style={{ borderColor: theme.line }}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <Label theme={theme} accent>
          {title}
        </Label>
        {aside && <Label theme={theme}>{aside}</Label>}
      </div>
      {children}
    </section>
  );
}

function Bars({ title, rows, theme }: { title: string; rows: PercentView[]; theme: KitTheme }) {
  return (
    <div>
      <Label theme={theme} className="mb-3">
        {title}
      </Label>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="flex justify-between text-sm">
              <span>{r.label}</span>
              <span className="font-semibold tabular-nums">{r.display}</span>
            </div>
            <div className="mt-1.5 h-1" style={{ background: theme.line }}>
              <div className="h-1" style={{ width: `${Math.min(100, r.percent)}%`, background: theme.accent }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chips({ items, theme }: { items: string[]; theme: KitTheme }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((c) => (
        <li key={c} className="border px-3 py-1.5 text-sm font-medium" style={{ borderColor: theme.line, background: theme.panel }}>
          {c}
        </li>
      ))}
    </ul>
  );
}

export function KitDocument({ kit, theme, actions, compact = false }: { kit: KitView; theme: KitTheme; actions?: ReactNode; compact?: boolean }) {
  const root: CSSProperties = { background: theme.bg, color: theme.fg, fontFamily: fam(theme.bodyFamily) };
  const display: CSSProperties = { fontFamily: fam(theme.displayFamily), fontWeight: theme.displayWeight };
  const editorial = theme.layout === 'dark-editorial';
  const band = theme.headerBand;
  const pad = compact ? 'px-5 sm:px-8' : 'px-5 sm:px-10 lg:px-14';

  return (
    <article style={root} className="w-full">
      {/* header */}
      <header style={band ? { background: band, color: theme.onHeader } : undefined} className={`${pad} ${compact ? 'pb-8 pt-8' : 'pb-10 pt-10 sm:pt-14'}`}>
        <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {editorial && <div className="mb-4 h-1 w-8" style={{ background: theme.accent }} />}
            <Label theme={theme} accent={!band} className={band ? 'opacity-90' : ''}>
              <span style={band ? { color: theme.accent } : undefined}>Media kit</span>
            </Label>
            <h1 className={`mt-3 break-words leading-[0.95] ${compact ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl lg:text-7xl'}`} style={display}>
              {kit.displayName}
            </h1>
            {(kit.handle || kit.tagline) && (
              <p className="mt-3 text-base font-semibold sm:text-lg">
                {[kit.handle ? `@${kit.handle}` : '', kit.tagline].filter(Boolean).join('  ·  ')}
              </p>
            )}
            {(kit.location || kit.languages.length > 0) && (
              <p className="mt-1.5 text-sm" style={{ color: band ? theme.headerMuted : theme.muted }}>
                {[kit.location, kit.languages.join(' / ')].filter(Boolean).join('  ·  ')}
              </p>
            )}
            {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
          </div>
          {kit.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={kit.imageUrl} alt={`${kit.displayName} profile`} className="size-24 shrink-0 rounded-full object-cover sm:size-32" style={{ boxShadow: `0 0 0 2px ${band ? theme.accent : theme.line}` }} />
          )}
        </div>
      </header>
      {band && <div className="h-1" style={{ background: theme.accent }} />}

      <div className={`${pad} pb-10`}>
        {kit.bio && <p className={`max-w-3xl whitespace-pre-line leading-relaxed ${band ? 'mt-8' : 'mt-2'} ${editorial ? 'text-lg' : 'text-base'}`}>{kit.bio}</p>}

        {kit.platforms.length > 0 && (
          <Section title="Platforms" theme={theme}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {kit.platforms.map((p) => (
                <div key={`${p.platform}-${p.handle}`} className="border p-4" style={{ borderColor: theme.line, background: theme.panel, borderTop: `3px solid ${theme.accent}` }}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Label theme={theme} accent>
                      {p.label}
                    </Label>
                    {p.asOf && <Label theme={theme}>as of {p.asOf}</Label>}
                  </div>
                  {p.handle &&
                    (p.url ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block truncate font-semibold underline-offset-4 hover:underline">
                        {p.handle}
                      </a>
                    ) : (
                      <div className="mt-2 truncate font-semibold">{p.handle}</div>
                    ))}
                  {p.stats.length > 0 && (
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
                      {p.stats.map((s) => (
                        <div key={s.key}>
                          <dd className="text-2xl leading-none tabular-nums" style={display}>
                            {s.value}
                          </dd>
                          <dt className="mt-1 text-xs" style={{ color: theme.muted }}>
                            {s.label}
                          </dt>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {kit.audience && (
          <Section title="Audience" aside={kit.audience.asOf ? `as of ${kit.audience.asOf}` : undefined} theme={theme}>
            <div className="grid gap-8 sm:grid-cols-3">
              {kit.audience.age.length > 0 && <Bars title="Age" rows={kit.audience.age} theme={theme} />}
              {kit.audience.gender.length > 0 && <Bars title="Gender" rows={kit.audience.gender} theme={theme} />}
              {kit.audience.countries.length > 0 && <Bars title="Top countries" rows={kit.audience.countries} theme={theme} />}
            </div>
            {kit.audience.interests.length > 0 && (
              <div className="mt-6">
                <Label theme={theme} className="mb-3">
                  Interests
                </Label>
                <Chips items={kit.audience.interests} theme={theme} />
              </div>
            )}
          </Section>
        )}

        {kit.categories.length > 0 && (
          <Section title="Content & games" theme={theme}>
            <Chips items={kit.categories} theme={theme} />
          </Section>
        )}

        {kit.partnerships.length > 0 && (
          <Section title="Previous partnerships" theme={theme}>
            <ul className="divide-y" style={{ borderColor: theme.line }}>
              {kit.partnerships.map((p, i) => (
                <li key={i} className="grid gap-1 py-3 sm:grid-cols-[200px_1fr] sm:gap-6" style={{ borderColor: theme.line }}>
                  <div>
                    <div className="font-semibold">{p.brand}</div>
                    {p.year && <Label theme={theme}>{p.year}</Label>}
                  </div>
                  <div className="text-sm">
                    {(p.campaign || p.deliverables) && <div>{[p.campaign, p.deliverables].filter(Boolean).join(' — ')}</div>}
                    {p.outcome && <div style={{ color: theme.muted }}>{p.outcome}</div>}
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {kit.rates && (
          <Section title="Sponsorship rates" aside={kit.rates.currency} theme={theme}>
            {kit.rates.opportunities.length > 0 && (
              <div className="mb-5">
                <Label theme={theme} className="mb-3">
                  Open to
                </Label>
                <Chips items={kit.rates.opportunities} theme={theme} />
              </div>
            )}
            {kit.rates.items.length > 0 && (
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Rate card</caption>
                <thead>
                  <tr>
                    <th scope="col" className="pb-2 text-left font-normal">
                      <Label theme={theme}>Deliverable</Label>
                    </th>
                    <th scope="col" className="hidden pb-2 text-left font-normal sm:table-cell">
                      <Label theme={theme}>Platform</Label>
                    </th>
                    <th scope="col" className="pb-2 text-right font-normal">
                      <Label theme={theme}>Rate</Label>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {kit.rates.items.map((r, i) => (
                    <tr key={i} className="border-t align-top" style={{ borderColor: theme.line }}>
                      <td className="py-3 pr-4">
                        <div className="font-semibold">{r.deliverable}</div>
                        {r.notes && <div className="text-xs" style={{ color: theme.muted }}>{r.notes}</div>}
                        {r.platform && <div className="text-xs sm:hidden" style={{ color: theme.muted }}>{r.platform}</div>}
                      </td>
                      <td className="hidden py-3 pr-4 sm:table-cell" style={{ color: theme.muted }}>
                        {r.platform}
                      </td>
                      <td className="whitespace-nowrap py-3 text-right text-lg tabular-nums" style={display}>
                        {r.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {kit.rates.packages.length > 0 && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {kit.rates.packages.map((p, i) => (
                  <div key={i} className="border p-4" style={{ borderColor: theme.line, background: theme.panel }}>
                    <Label theme={theme} accent>
                      Package
                    </Label>
                    <div className="mt-2 font-semibold">{p.name}</div>
                    <div className="mt-1 text-2xl tabular-nums" style={display}>
                      {p.price}
                    </div>
                    {p.includes && <p className="mt-2 text-sm" style={{ color: theme.muted }}>{p.includes}</p>}
                    {p.notes && <p className="mt-1 text-xs" style={{ color: theme.muted }}>{p.notes}</p>}
                  </div>
                ))}
              </div>
            )}
            {kit.rates.terms && <p className="mt-5 text-sm" style={{ color: theme.muted }}>{kit.rates.terms}</p>}
          </Section>
        )}

        {kit.contact && (
          <Section title="Contact" theme={theme}>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
              {kit.contact.email && (
                <a href={`mailto:${kit.contact.email}`} className="text-lg font-semibold underline-offset-4 hover:underline">
                  {kit.contact.email}
                </a>
              )}
              {kit.contact.inquiriesUrl && (
                <a href={kit.contact.inquiriesUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-4 hover:underline" style={{ color: theme.accentText }}>
                  {kit.contact.inquiriesUrl.replace(/^https?:\/\//, '')}
                </a>
              )}
            </div>
          </Section>
        )}

        <footer className="mt-12 border-t pt-4 text-xs" style={{ borderColor: theme.line, color: theme.muted }}>
          {kit.provenance}
        </footer>
      </div>
    </article>
  );
}
