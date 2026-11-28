'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { KIND_LABELS, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { api, errorMessage } from '@/lib/studio/client';
import { TOOL_ROUTES_LABEL } from './projects-labels';
import { ArtboardPreview } from './artboard-preview';
import { Icon, Spinner } from './ui';
import { cn } from '@/lib/cn';

export interface ProjectCard {
  id: string;
  name: string;
  tool: string;
  templateId: string;
  templateVersion: number;
  document: ProjectDocument;
  updatedAt: string;
}

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ProjectsGrid({ initial, templates, brand, highlightKit }: { initial: ProjectCard[]; templates: Record<string, Template>; brand: BrandProfile | null; highlightKit?: boolean }) {
  const [projects, setProjects] = useState(initial);
  const [filter, setFilter] = useState<string>('all');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const tools = useMemo(() => [...new Set(projects.map((p) => p.tool))], [projects]);
  const shown = filter === 'all' ? projects : projects.filter((p) => p.tool === filter);

  const rename = async (p: ProjectCard, name: string) => {
    setRenaming(null);
    const clean = name.trim().slice(0, 80);
    if (!clean || clean === p.name) return;
    setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, name: clean } : x)));
    try {
      await api(`/api/projects/${p.id}`, { method: 'PATCH', json: { name: clean } });
    } catch (e) {
      setError(errorMessage(e));
      setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, name: p.name } : x)));
    }
  };
  const duplicate = async (p: ProjectCard) => {
    setBusy(p.id);
    setError('');
    try {
      const name = `${p.name} copy`.slice(0, 80);
      const { id } = await api<{ id: string }>('/api/projects', { method: 'POST', json: { templateId: p.templateId, name, document: p.document } });
      setProjects((ps) => [{ ...p, id, name, updatedAt: new Date().toISOString() }, ...ps]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const remove = async (p: ProjectCard) => {
    setConfirmId(null);
    setBusy(p.id);
    try {
      await api(`/api/projects/${p.id}`, { method: 'DELETE' });
      setProjects((ps) => ps.filter((x) => x.id !== p.id));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (!projects.length)
    return (
      <div className="grid-bg flex flex-col items-center justify-center gap-4 rounded-sm border border-dashed border-line-2 px-6 py-20 text-center" data-testid="projects-empty">
        <div className="display text-4xl">Nothing here yet.</div>
        <p className="max-w-md text-sm text-mute">Open any free tool — thumbnails, stream screens, closing cards, overlays — and your work saves here automatically.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/tools" className="inline-flex h-10 items-center rounded-xs bg-acid px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone">Browse tools</Link>
          <Link href="/brand" className="inline-flex h-10 items-center rounded-xs border border-line-2 px-4 font-mono text-[11px] uppercase tracking-[0.12em] hover:border-bone">Set up Brand Vault</Link>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      {highlightKit && <p className="rounded-xs border border-acid/40 bg-acid/5 px-4 py-3 text-sm text-bone-2">Your kit is ready — every project below already uses your Brand Vault.</p>}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter by tool">
        {['all', ...tools].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={filter === t} onClick={() => setFilter(t)} className={cn('h-8 rounded-xs border px-3 font-mono text-[10.5px] uppercase tracking-[0.12em] transition-colors', filter === t ? 'border-acid text-acid' : 'border-line text-mute hover:text-bone')}>
            {t === 'all' ? `All · ${projects.length}` : TOOL_ROUTES_LABEL[t] ?? t}
          </button>
        ))}
        {error && <span className="ml-2 text-sm text-danger" role="alert">{error}</span>}
      </div>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="projects-grid">
        {shown.map((p) => {
          const tpl = templates[`${p.templateId}@${p.templateVersion}`] ?? templates[p.templateId];
          return (
            <li key={p.id} className="group flex min-w-0 flex-col gap-3" data-project={p.id}>
              <Link href={`/studio/${p.id}`} className="relative block overflow-hidden rounded-xs border border-line bg-ink-2 transition-colors hover:border-acid" aria-label={`Open ${p.name}`}>
                <div className="grid aspect-[16/10] place-items-center p-3">
                  {tpl ? (
                    (() => {
                      const ab = tpl.artboards.find((a) => a.id === p.document.artboardId) ?? tpl.artboards[0];
                      const tall = ab.height / ab.width > 10 / 16;
                      return (
                        <div className="flex h-full w-full items-center justify-center">
                          <ArtboardPreview template={tpl} doc={p.document} brand={brand} width={340} className={cn('rounded-[2px]', tall ? 'h-full w-auto' : 'w-full')} />
                        </div>
                      );
                    })()
                  ) : (
                    <span className="font-mono text-[10px] uppercase text-mute">Template unavailable</span>
                  )}
                </div>
                {busy === p.id && <span className="absolute inset-0 grid place-items-center bg-ink/60"><Spinner className="text-acid" /></span>}
              </Link>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {renaming === p.id ? (
                    <input autoFocus defaultValue={p.name} maxLength={80} aria-label="Project name" className="h-7 w-full rounded-xs border border-acid bg-ink-3 px-2 text-sm outline-none" onBlur={(e) => void rename(p, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
                  ) : (
                    <Link href={`/studio/${p.id}`} className="block truncate text-[14px] font-medium hover:text-acid">{p.name}</Link>
                  )}
                  <div className="mt-1 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-mute">
                    <span>{tpl ? KIND_LABELS[tpl.kind] : p.tool}</span>
                    <span className="text-mute-2">·</span>
                    <span>{ago(p.updatedAt)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center opacity-100 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <CardBtn icon="text" label="Rename" onClick={() => setRenaming(p.id)} />
                  <CardBtn icon="copy" label="Duplicate" onClick={() => void duplicate(p)} />
                  <CardBtn icon="trash" label="Delete" onClick={() => setConfirmId(p.id)} danger />
                </div>
              </div>
              {confirmId === p.id && (
                <div className="flex items-center justify-between gap-2 rounded-xs border border-danger/40 bg-danger/5 px-3 py-2 text-xs" role="alertdialog">
                  <span>Delete “{p.name}”?</span>
                  <span className="flex gap-1">
                    <button type="button" onClick={() => setConfirmId(null)} className="h-7 rounded-xs px-2 font-mono text-[10px] uppercase tracking-[0.1em] text-mute hover:text-bone">Cancel</button>
                    <button type="button" onClick={() => void remove(p)} className="h-7 rounded-xs bg-danger px-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">Delete</button>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CardBtn({ icon, label, onClick, danger }: { icon: 'text' | 'copy' | 'trash'; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn('grid size-8 place-items-center rounded-xs text-mute hover:bg-ink-3', danger ? 'hover:text-danger' : 'hover:text-bone')}>
      <Icon name={icon} size={14} />
    </button>
  );
}
