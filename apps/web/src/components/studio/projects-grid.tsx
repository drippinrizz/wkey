'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { KIND_LABELS, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { api, errorMessage } from '@/lib/studio/client';
import { buttonClass } from '@/components/ui/button';
import { sentenceCase } from '@/lib/studio/tools';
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
  if (s < 60) return 'Edited just now';
  const m = Math.round(s / 60);
  if (m < 60) return `Edited ${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `Edited ${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `Edited ${d} day${d === 1 ? '' : 's'} ago`;
  return `Edited ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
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
      <div className="flex flex-col items-start gap-3 rounded-[8px] bg-ink-2 px-6 py-10" data-testid="projects-empty">
        <h2 className="text-xl font-semibold">No projects yet</h2>
        <p className="max-w-lg text-bone-2">Open a free tool, such as the thumbnail maker or the stream screen generator. Your design saves here as you edit.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <Link href="/tools" className={buttonClass('primary')}>
            Browse free tools
          </Link>
          <Link href="/brand" className={buttonClass('secondary')}>
            Set up your brand vault
          </Link>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      {highlightKit && <p className="rounded-[8px] bg-ink-2 px-4 py-3 text-[15px] text-bone-2">Your kit is ready. The new projects below use your brand vault.</p>}
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Filter by tool">
        {['all', ...tools].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={filter === t} onClick={() => setFilter(t)} className={cn('h-8 rounded-[6px] px-3 text-[14px] font-medium transition-colors', filter === t ? 'bg-ink-3 text-bone' : 'text-bone-2 hover:text-bone')}>
            {t === 'all' ? (
              <>
                All <span className="ml-1 tabular-nums text-mute">{projects.length}</span>
              </>
            ) : (
              ((TOOL_ROUTES_LABEL as Record<string, string>)[t] ?? t)
            )}
          </button>
        ))}
        {error && <span className="ml-2 text-[14px] text-danger" role="alert">{error}</span>}
      </div>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="projects-grid">
        {shown.map((p) => {
          const tpl = templates[`${p.templateId}@${p.templateVersion}`] ?? templates[p.templateId];
          return (
            <li key={p.id} className="group flex min-w-0 flex-col gap-3" data-project={p.id}>
              <Link href={`/studio/${p.id}`} className="relative block overflow-hidden rounded-[8px] bg-ink-2 transition-colors hover:bg-ink-3" aria-label={`Open ${p.name}`}>
                <div className="relative grid aspect-[16/10] place-items-center">
                  {tpl ? (
                    (() => {
                      const ab = tpl.artboards.find((a) => a.id === p.document.artboardId) ?? tpl.artboards[0];
                      const tall = ab.height / ab.width > 10 / 16;
                      return (
                        <div className="absolute inset-3 flex items-center justify-center">
                          <ArtboardPreview template={tpl} doc={p.document} brand={brand} width={340} className={cn('rounded-[4px]', tall ? 'h-full w-auto max-w-full' : 'w-full')} />
                        </div>
                      );
                    })()
                  ) : (
                    <span className="text-[13px] text-mute">Template unavailable</span>
                  )}
                </div>
                {busy === p.id && <span className="absolute inset-0 grid place-items-center bg-ink/60"><Spinner className="text-bone-2" /></span>}
              </Link>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {renaming === p.id ? (
                    <input autoFocus defaultValue={p.name} maxLength={80} aria-label="Project name" className="h-8 w-full rounded-[6px] border border-bone-2 bg-ink-3 px-2 text-[14px] outline-none" onBlur={(e) => void rename(p, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
                  ) : (
                    <Link href={`/studio/${p.id}`} className="block truncate text-[15px] font-semibold hover:underline hover:underline-offset-4">{p.name}</Link>
                  )}
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] text-mute">
                    <span>{tpl ? sentenceCase(KIND_LABELS[tpl.kind]) : p.tool}</span>
                    <span aria-hidden>·</span>
                    <span className="truncate">{ago(p.updatedAt)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center opacity-100 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <CardBtn icon="text" label="Rename" onClick={() => setRenaming(p.id)} />
                  <CardBtn icon="copy" label="Duplicate" onClick={() => void duplicate(p)} />
                  <CardBtn icon="trash" label="Delete" onClick={() => setConfirmId(p.id)} danger />
                </div>
              </div>
              {confirmId === p.id && (
                <div className="flex items-center justify-between gap-2 rounded-[6px] bg-ink-2 py-1.5 pl-3 pr-1.5 text-[13px]" role="alertdialog" aria-label={`Delete ${p.name}?`}>
                  <span className="min-w-0 truncate">Delete this project?</span>
                  <span className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => setConfirmId(null)} className={buttonClass('ghost', 'sm', 'h-7 px-2.5')}>
                      Cancel
                    </button>
                    <button type="button" onClick={() => void remove(p)} className="h-7 rounded-[6px] bg-danger px-2.5 text-[13px] font-semibold text-ink hover:bg-danger/90">
                      Delete
                    </button>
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
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn('grid size-8 place-items-center rounded-[6px] text-mute hover:bg-ink-3', danger ? 'hover:text-danger' : 'hover:text-bone')}>
      <Icon name={icon} size={14} />
    </button>
  );
}
