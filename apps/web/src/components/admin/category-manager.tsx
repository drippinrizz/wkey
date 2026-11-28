'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { SEO_HINTS, SLUG_RE } from '@/server/admin/validation';
import { AdminApiError, adminFetch, errorText } from './api';
import { CharCount, FormField, Notice, inputCls, slugify } from './fields';

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  parentId: string | null;
  sort: number;
  seoTitle: string | null;
  seoDescription: string | null;
  products: number;
  published: number;
}

type Draft = Omit<CategoryRow, 'id' | 'products' | 'published'> & { id?: string };
const EMPTY: Draft = { slug: '', name: '', tagline: '', description: '', parentId: null, sort: 0, seoTitle: '', seoDescription: '' };

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  const open = (c: CategoryRow | null) => {
    setErrors({});
    setMsg(null);
    setSlugTouched(!!c);
    setEditing(c ? { ...c, seoTitle: c.seoTitle ?? '', seoDescription: c.seoDescription ?? '' } : { ...EMPTY, sort: (categories.at(-1)?.sort ?? -1) + 1 });
  };
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEditing((d) => (d ? { ...d, [k]: v } : d));

  async function save() {
    if (!editing) return;
    setBusy(true);
    try {
      const { id, ...body } = editing;
      if (id) await adminFetch(`/api/admin/categories/${id}`, 'PUT', body);
      else await adminFetch('/api/admin/categories', 'POST', body);
      setMsg({ tone: 'ok', text: id ? `Saved "${editing.name}"` : `Created "${editing.name}"` });
      setEditing(null);
      router.refresh();
    } catch (e) {
      if (e instanceof AdminApiError) setErrors(e.fieldErrors);
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: CategoryRow) {
    if (!confirm(`Delete the category "${c.name}"? ${c.products} product${c.products === 1 ? '' : 's'} will have no category.`)) return;
    try {
      await adminFetch(`/api/admin/categories/${c.id}`, 'DELETE');
      setMsg({ tone: 'ok', text: `Deleted "${c.name}"` });
      if (editing?.id === c.id) setEditing(null);
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
      <section className="min-w-0 rounded-[8px] bg-ink-2">
        <header className="flex items-center justify-between gap-3 px-4 pt-3.5">
          <h2 className="text-[15px] font-semibold text-bone">
            Categories <span className="ml-1.5 text-[13px] font-normal text-mute">{categories.length}</span>
          </h2>
          <button type="button" onClick={() => open(null)} className={buttonClass('primary', 'sm')}>
            New category
          </button>
        </header>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[13px] tabular-nums">
            <thead>
              <tr>
                {['Sort', 'Category', 'Products', 'SEO', ''].map((h, i) => (
                  <th key={i} className={cn('border-b border-line px-3 py-2.5 text-[13px] font-medium text-mute first:pl-4 last:pr-4', i === 2 && 'text-right')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className={cn('hover:bg-ink-3/60', editing?.id === c.id && 'bg-ink-3')}>
                  <td className="border-b border-line/70 px-3 py-2 pl-4 text-mute">{c.sort}</td>
                  <td className="border-b border-line/70 px-3 py-2">
                    <button type="button" onClick={() => open(c)} className="text-left font-medium text-bone hover:underline hover:underline-offset-4">
                      {c.name}
                    </button>
                    <div className="font-mono text-[12px] text-mute">/shop/{c.slug}</div>
                    {c.parentId && <div className="text-[12px] text-mute">Inside {categories.find((p) => p.id === c.parentId)?.name}</div>}
                  </td>
                  <td className="border-b border-line/70 px-3 py-2 text-right">
                    {c.published}
                    <span className="text-mute"> / {c.products}</span>
                  </td>
                  <td className="border-b border-line/70 px-3 py-2">
                    {c.seoTitle && c.seoDescription ? <span className="text-bone-2">Complete</span> : <span className="text-warn">{!c.seoTitle && !c.seoDescription ? 'Missing' : 'Partial'}</span>}
                  </td>
                  <td className="border-b border-line/70 px-3 py-2 pr-4 text-right">
                    <button type="button" onClick={() => open(c)} className="mr-3 text-[13px] font-medium text-bone-2 hover:text-bone">
                      Edit
                    </button>
                    <button type="button" onClick={() => remove(c)} className="text-[13px] font-medium text-mute hover:text-danger">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!categories.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[14px] text-mute">
                    No categories yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {msg && !editing && (
          <div className="p-3">
            <Notice tone={msg.tone} onClose={() => setMsg(null)}>
              {msg.text}
            </Notice>
          </div>
        )}
      </section>

      {editing && (
        <form
          className="flex min-w-0 flex-col gap-4 self-start rounded-[8px] bg-ink-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-bone">{editing.id ? 'Edit category' : 'New category'}</h2>
            <button type="button" onClick={() => setEditing(null)} className="text-[13px] font-medium text-mute hover:text-bone">
              Close
            </button>
          </div>
          <div className="grid grid-cols-[1fr_90px] gap-3">
            <FormField label="Name" htmlFor="c-name" error={errors.name}>
              <input id="c-name" value={editing.name} onChange={(e) => setEditing((d) => d && { ...d, name: e.target.value, slug: slugTouched ? d.slug : slugify(e.target.value) })} className={cn(inputCls, 'h-9')} />
            </FormField>
            <FormField label="Sort" htmlFor="c-sort" error={errors.sort}>
              <input id="c-sort" type="number" value={editing.sort} onChange={(e) => set('sort', parseInt(e.target.value || '0', 10) || 0)} className={cn(inputCls, 'h-9 text-right tabular-nums')} />
            </FormField>
          </div>
          <FormField label="Slug" htmlFor="c-slug" error={errors.slug ?? (editing.slug && !SLUG_RE.test(editing.slug) ? 'Use lowercase letters, numbers and dashes' : undefined)} hint={`/shop/${editing.slug || '…'}`}>
            <input
              id="c-slug"
              value={editing.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set('slug', e.target.value.toLowerCase());
              }}
              className={cn(inputCls, 'h-9 font-mono')}
            />
          </FormField>
          <FormField label="Parent" htmlFor="c-parent">
            <select id="c-parent" value={editing.parentId ?? ''} onChange={(e) => set('parentId', e.target.value || null)} className={cn(inputCls, 'h-9')}>
              <option value="">None (top level)</option>
              {categories
                .filter((c) => c.id !== editing.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </FormField>
          <FormField label="Tagline" htmlFor="c-tag" error={errors.tagline}>
            <input id="c-tag" value={editing.tagline} onChange={(e) => set('tagline', e.target.value)} className={cn(inputCls, 'h-9')} />
          </FormField>
          <FormField label="Description" htmlFor="c-desc" error={errors.description} hint="Shown on the category page. Light markdown works.">
            <textarea id="c-desc" value={editing.description} onChange={(e) => set('description', e.target.value)} className={cn(inputCls, 'min-h-24 py-2')} />
          </FormField>
          <FormField label="SEO title" htmlFor="c-seot" error={errors.seoTitle} right={<CharCount value={editing.seoTitle ?? ''} ideal={SEO_HINTS.title.ideal} max={SEO_HINTS.title.max} />}>
            <input id="c-seot" value={editing.seoTitle ?? ''} onChange={(e) => set('seoTitle', e.target.value)} className={cn(inputCls, 'h-9')} />
          </FormField>
          <FormField label="SEO description" htmlFor="c-seod" error={errors.seoDescription} right={<CharCount value={editing.seoDescription ?? ''} ideal={SEO_HINTS.description.ideal} max={SEO_HINTS.description.max} />}>
            <textarea id="c-seod" value={editing.seoDescription ?? ''} onChange={(e) => set('seoDescription', e.target.value)} className={cn(inputCls, 'min-h-20 py-2')} />
          </FormField>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={buttonClass('primary', 'sm')}>
              {busy ? 'Saving…' : editing.id ? 'Save' : 'Create'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className={buttonClass('ghost', 'sm')}>
              Cancel
            </button>
          </div>
          {msg && (
            <Notice tone={msg.tone} onClose={() => setMsg(null)}>
              {msg.text}
            </Notice>
          )}
        </form>
      )}
    </div>
  );
}
