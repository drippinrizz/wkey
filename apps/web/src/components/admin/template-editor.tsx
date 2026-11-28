'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Template } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { parseJsonWithLocation, sameDefinition, validateTemplateDefinition, type TemplateIssue } from '@/server/admin/validation';
import { AdminApiError, adminFetch, errorText } from './api';
import { Notice } from './fields';
import { locateJsonPath } from './json-locate';
import { TemplatePreview } from './template-preview';

export interface TemplateEditorProps {
  /** null = new template */
  templateId: string | null;
  initialText: string;
  /** stored row (for versioning hints) */
  live: { version: number; status: 'draft' | 'published' | 'archived'; everPublished: boolean; definition: unknown } | null;
  pendingVersion: number | null;
}

type Status = { tone: 'ok' | 'error' | 'info'; text: string; bump?: number } | null;

const LINE_H = 20;

export function TemplateEditor({ templateId, initialText, live, pendingVersion }: TemplateEditorProps) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [checked, setChecked] = useState(() => check(initialText));
  const [lastValid, setLastValid] = useState<Template | null>(checked.template);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [serverIssues, setServerIssues] = useState<TemplateIssue[] | null>(null);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [savedText, setSavedText] = useState(initialText);
  const dirty = text !== savedText;

  // live validation (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      const c = check(text);
      setChecked(c);
      if (c.template) setLastValid(c.template);
      setServerIssues(null);
    }, 250);
    return () => clearTimeout(t);
  }, [text]);

  // warn before leaving with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const lines = useMemo(() => text.split('\n').length, [text]);
  const issues = serverIssues ?? checked.issues;
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  const tpl = checked.template;
  const changedVsLive = !!(tpl && live && !sameDefinition(tpl, normalizeLive(live.definition)));
  const needsBump = !!(tpl && live && live.everPublished && changedVsLive && tpl.version <= live.version);
  const nextVersion = live ? Math.max(live.version, pendingVersion ?? 0) + 1 : 1;

  function issueLine(i: TemplateIssue): number | null {
    if (i.path.startsWith('json')) return activeLine;
    return locateJsonPath(text, i.path);
  }

  function jumpTo(line: number | null) {
    if (!line || !area.current) return;
    const ta = area.current;
    const idx = text.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
    ta.focus({ preventScroll: true });
    ta.scrollIntoView({ block: 'nearest' });
    ta.setSelectionRange(idx, idx + (text.split('\n')[line - 1]?.length ?? 0));
    ta.scrollTop = Math.max(0, (line - 6) * LINE_H);
    setActiveLine(line);
  }

  function format() {
    const p = parseJsonWithLocation(text);
    if (p.ok) setText(JSON.stringify(p.value, null, 2));
  }

  function bumpVersion(to = nextVersion) {
    const p = parseJsonWithLocation(text);
    if (!p.ok || !p.value || typeof p.value !== 'object') return;
    // targeted replace keeps the author's formatting; fall back to re-serializing
    const re = /("version"\s*:\s*)(\d+)/;
    const replaced = text.replace(re, `$1${to}`);
    const check2 = parseJsonWithLocation(replaced);
    if (check2.ok && (check2.value as { version?: number }).version === to) setText(replaced);
    else setText(JSON.stringify({ ...(p.value as object), version: to }, null, 2));
    setStatus({ tone: 'info', text: `Version set to ${to}` });
  }

  async function serverValidate() {
    const p = parseJsonWithLocation(text);
    if (!p.ok) {
      setStatus({ tone: 'error', text: `JSON syntax error${p.line ? ` at line ${p.line}:${p.column}` : ''}: ${p.message}` });
      jumpTo(p.line ?? null);
      return;
    }
    setBusy('validate');
    try {
      const r = await adminFetch<{ ok: boolean; issues: TemplateIssue[]; existing: { version: number; status: string } | null }>('/api/admin/templates/validate', 'POST', { definition: p.value });
      setServerIssues(r.issues);
      const e = r.issues.filter((i) => i.level === 'error').length;
      const w = r.issues.length - e;
      setStatus(
        r.ok
          ? { tone: 'ok', text: `Valid${w ? ` with ${w} warning${w > 1 ? 's' : ''}` : ''}.${r.existing ? ` Stored: v${r.existing.version} (${r.existing.status}).` : ' New template id.'}` }
          : { tone: 'error', text: `${e} error${e > 1 ? 's' : ''}. Click an issue to jump to its line.` },
      );
    } catch (err) {
      setStatus({ tone: 'error', text: errorText(err) });
    } finally {
      setBusy(null);
    }
  }

  async function save(action: 'draft' | 'publish') {
    const p = parseJsonWithLocation(text);
    if (!p.ok) {
      setStatus({ tone: 'error', text: `JSON syntax error${p.line ? ` at line ${p.line}:${p.column}` : ''}: ${p.message}` });
      jumpTo(p.line ?? null);
      return;
    }
    if (action === 'publish' && live?.status === 'published' && !changedVsLive) {
      setStatus({ tone: 'info', text: 'Nothing to publish. This matches the live version.' });
      return;
    }
    if (action === 'publish' && !confirm(`Publish ${tpl?.id ?? 'template'} v${tpl?.version ?? '?'}? It becomes available in the studio immediately.`)) return;
    setBusy(action);
    setStatus(null);
    try {
      const url = templateId ? `/api/admin/templates/${templateId}` : '/api/admin/templates';
      const r = await adminFetch<{ id: string; version: number; status: string; pending: boolean; warnings: TemplateIssue[] }>(url, templateId ? 'PUT' : 'POST', { definition: p.value, action });
      setSavedText(text);
      if (!templateId) {
        router.push(`/admin/templates/${r.id}?saved=${action}`);
        return;
      }
      setStatus({
        tone: 'ok',
        text:
          action === 'publish'
            ? `Published v${r.version}. Earlier versions stay in history for pinned projects.`
            : r.pending
              ? `Draft v${r.version} saved next to the live version. Customers won’t see it until you publish.`
              : `Draft v${r.version} saved.`,
      });
      router.refresh();
    } catch (err) {
      if (err instanceof AdminApiError) {
        const d = err.details as { issues?: TemplateIssue[]; currentVersion?: number } | undefined;
        if (d?.issues) setServerIssues(d.issues);
        if (err.code === 'version_bump_required' && d?.currentVersion) {
          setStatus({ tone: 'error', text: err.message, bump: Math.max(d.currentVersion, pendingVersion ?? 0) + 1 });
          return;
        }
      }
      setStatus({ tone: 'error', text: errorText(err) });
    } finally {
      setBusy(null);
    }
  }

  async function onFile(f: File) {
    if (f.size > 2 * 1024 * 1024) {
      setStatus({ tone: 'error', text: 'That file is too large. The limit is 2 MB.' });
      return;
    }
    const t = await f.text();
    const p = parseJsonWithLocation(t);
    setText(p.ok ? JSON.stringify(p.value, null, 2) : t);
    setStatus({ tone: p.ok ? 'info' : 'error', text: p.ok ? `Loaded ${f.name}` : `${f.name}: ${p.message}` });
  }

  const errLines = new Set(errors.map(issueLine).filter((x): x is number => !!x));
  const warnLines = new Set(warnings.map(issueLine).filter((x): x is number => !!x));
  const syntax = checked.syntax;
  if (syntax?.line) errLines.add(syntax.line);

  return (
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* ---------------- editor */}
      <section className="flex min-w-0 flex-col overflow-hidden rounded-[8px] bg-ink-2">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <div className="flex items-center gap-3">
            <h2 className="text-[15px] font-semibold text-bone">Definition JSON</h2>
            <span className={cn('text-[13px]', syntax || errors.length ? 'text-danger' : 'text-bone-2')} data-testid="validity">
              {syntax ? 'Syntax error' : errors.length ? `${errors.length} error${errors.length > 1 ? 's' : ''}` : warnings.length ? `Valid, ${warnings.length} warning${warnings.length > 1 ? 's' : ''}` : 'Valid'}
            </span>
            {dirty && <span className="text-[13px] text-warn">Unsaved changes</span>}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <ToolBtn onClick={format} disabled={!!syntax}>Format</ToolBtn>
            <ToolBtn onClick={() => fileInput.current?.click()}>Upload .json</ToolBtn>
            <ToolBtn onClick={() => bumpVersion()} disabled={!tpl}>Bump to v{nextVersion}</ToolBtn>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              data-testid="template-file-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </header>
        <div className="relative flex min-h-[420px] shrink-0 overflow-hidden font-mono text-[12px]" style={{ height: 'min(70vh, 720px)' }}>
          <div ref={gutter} aria-hidden className="w-12 shrink-0 select-none overflow-hidden border-r border-line bg-ink py-2 text-right text-mute-2" style={{ lineHeight: `${LINE_H}px` }}>
            {Array.from({ length: lines }, (_, i) => (
              <div key={i} className={cn('pr-2 tabular-nums', errLines.has(i + 1) ? 'bg-danger/15 text-danger' : warnLines.has(i + 1) ? 'text-warn' : '', activeLine === i + 1 && 'bg-ink-4 text-bone')}>
                {i + 1}
              </div>
            ))}
          </div>
          <textarea
            ref={area}
            value={text}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Template definition JSON"
            data-testid="template-json"
            onChange={(e) => setText(e.target.value)}
            onScroll={(e) => {
              if (gutter.current) gutter.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.currentTarget;
                const s = ta.selectionStart;
                const next = text.slice(0, s) + '  ' + text.slice(ta.selectionEnd);
                setText(next);
                requestAnimationFrame(() => ta.setSelectionRange(s + 2, s + 2));
              }
              if ((e.metaKey || e.ctrlKey) && e.key === 's') {
                e.preventDefault();
                void save('draft');
              }
            }}
            className="min-w-0 flex-1 resize-none whitespace-pre bg-transparent px-3 py-2 text-bone outline-none"
            style={{ lineHeight: `${LINE_H}px`, tabSize: 2 }}
            wrap="off"
          />
        </div>
        <IssuesPanel syntax={syntax} issues={issues} onJump={(i) => jumpTo(issueLine(i))} />
      </section>

      {/* ---------------- preview + actions */}
      <div className="flex min-w-0 flex-col gap-4">
        <section className="rounded-[8px] bg-ink-2">
          <header className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-3.5">
            <h2 className="text-[15px] font-semibold text-bone">Preview</h2>
            <span className="text-[13px] text-mute">Production renderer, template defaults, empty brand vault</span>
          </header>
          <div className="p-4">
            <TemplatePreview template={tpl ?? lastValid} stale={!tpl && !!lastValid} />
          </div>
        </section>

        <section className="rounded-[8px] bg-ink-2 p-4">
          <div className="mb-4 grid grid-cols-3 gap-3 text-[13px]">
            <Cell label="Editing" value={tpl ? `v${tpl.version}` : 'None'} />
            <Cell label="Live" value={live ? (live.status === 'published' ? `v${live.version}` : live.everPublished ? `v${live.version} (${live.status})` : 'Never published') : 'New template'} />
            <Cell label="Pending draft" value={pendingVersion ? `v${pendingVersion}` : 'None'} />
          </div>
          {needsBump && (
            <div className="mb-3">
              <Notice tone="info">
                v{live!.version} is published and can’t change. To publish these edits, use version {live!.version + 1} or higher.{' '}
                <button type="button" onClick={() => bumpVersion(Math.max(live!.version, pendingVersion ?? 0) + 1)} className="underline underline-offset-2 hover:text-bone">
                  Bump version
                </button>
              </Notice>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={serverValidate} disabled={!!busy} className={buttonClass('secondary', 'sm')}>
              {busy === 'validate' ? 'Validating…' : 'Validate'}
            </button>
            <button type="button" onClick={() => save('draft')} disabled={!!busy || !!syntax || errors.length > 0} className={buttonClass('bone', 'sm')}>
              {busy === 'draft' ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" onClick={() => save('publish')} disabled={!!busy || !!syntax || errors.length > 0} className={buttonClass('primary', 'sm')}>
              {busy === 'publish' ? 'Publishing…' : 'Publish'}
            </button>
          </div>
          {status && (
            <div className="mt-3" data-testid="editor-status">
              <Notice tone={status.tone} onClose={() => setStatus(null)}>
                {status.text}
                {status.bump && (
                  <>
                    {' '}
                    <button type="button" onClick={() => bumpVersion(status.bump)} className="underline underline-offset-2">
                      Bump to v{status.bump}
                    </button>
                  </>
                )}
              </Notice>
            </div>
          )}
          <p className="mt-3 text-[13px] leading-relaxed text-mute">
            Drafts never touch the live template. Publishing a changed definition requires a higher <code className="font-mono text-bone-2">version</code>; older versions stay in history so
            customer projects pinned to them keep rendering. <kbd className="font-mono text-[12px] text-bone-2">Ctrl/⌘+S</kbd> saves a draft.
          </p>
        </section>
      </div>
    </div>
  );
}

function normalizeLive(def: unknown): unknown {
  const v = validateTemplateDefinition(def);
  return v.template ?? def;
}

function check(text: string): { template: Template | null; issues: TemplateIssue[]; syntax: { message: string; line?: number; column?: number } | null } {
  const p = parseJsonWithLocation(text);
  if (!p.ok) return { template: null, issues: [], syntax: { message: p.message, line: p.line, column: p.column } };
  const v = validateTemplateDefinition(p.value);
  return { template: v.ok ? v.template : null, issues: v.issues, syntax: null };
}

function IssuesPanel({ syntax, issues, onJump }: { syntax: { message: string; line?: number; column?: number } | null; issues: TemplateIssue[]; onJump: (i: TemplateIssue) => void }) {
  if (!syntax && !issues.length) {
    return <div className="border-t border-line px-3 py-2 text-[13px] text-bone-2">No issues. Schema and semantic checks pass.</div>;
  }
  return (
    <div className="max-h-56 overflow-y-auto border-t border-line" data-testid="issues">
      {syntax && (
        <div className="flex gap-3 px-3 py-1.5 text-[13px] text-danger">
          <span className="shrink-0 font-medium">Syntax</span>
          <span>
            {syntax.line ? <span className="font-mono text-[12px]">line {syntax.line}:{syntax.column} </span> : ''}
            {syntax.message}
          </span>
        </div>
      )}
      {issues.map((i, k) => (
        <button
          key={k}
          type="button"
          onClick={() => onJump(i)}
          className="flex w-full gap-3 px-3 py-1.5 text-left text-[13px] hover:bg-ink-3"
        >
          <span className={cn('w-16 shrink-0 font-medium', i.level === 'error' ? 'text-danger' : 'text-warn')}>{i.level === 'error' ? 'Error' : 'Warning'}</span>
          <span className="w-[40%] shrink-0 truncate font-mono text-[12px] text-bone-2" title={i.path}>
            {i.path}
          </span>
          <span className="min-w-0 text-mute">{i.message}</span>
        </button>
      ))}
    </div>
  );
}

function ToolBtn({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="h-7 rounded-[6px] px-2 text-[13px] font-medium text-bone-2 hover:bg-ink-4 hover:text-bone disabled:opacity-30">
      {children}
    </button>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-mute">{label}</div>
      <div className="mt-0.5 text-bone">{value}</div>
    </div>
  );
}
