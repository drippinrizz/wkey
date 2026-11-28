import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/server/auth';
import { getAdminTemplate, getTemplateVersionDefinition } from '@/server/admin/templates';
import { TEMPLATE_ID_RE } from '@/server/admin/validation';
import { PageHeader, Pill, Section, Table, Th, Td, Tr, linkCls } from '@/components/admin/ui';
import { TemplateEditor } from '@/components/admin/template-editor';
import { TemplateStatusActions } from '@/components/admin/template-actions';
import { Notice } from '@/components/admin/fields';
import { schemaOrdered } from '@/components/admin/template-starter';
import { safeParseTemplate } from '@wkey/templates';
import { dt, num } from '@/components/admin/format';

export const metadata = { title: 'Edit template' };

export default async function EditTemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; saved?: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const sp = await searchParams;
  if (!TEMPLATE_ID_RE.test(id)) notFound();
  const t = await getAdminTemplate(id);
  if (!t) notFound();
  const fromVersion = sp.from ? Number(sp.from) : null;
  const fromDef = fromVersion && Number.isInteger(fromVersion) ? await getTemplateVersionDefinition(id, fromVersion) : null;
  const rawDef = fromDef ?? t.editorDefinition;
  const parsed = safeParseTemplate(rawDef);
  const editorDef = parsed.success ? schemaOrdered(rawDef, parsed.data) : rawDef;
  const pending = t.versions.find((v) => v.state === 'pending')?.version ?? null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="[ 06 ] Catalog / Templates"
        title={
          <span className="flex items-center gap-3">
            <span className="truncate">{id}</span> <Pill status={t.status} /> <span className="font-mono text-sm text-mute">v{t.version}</span>
          </span>
        }
      >
        <Link href="/admin/templates" className="hover:text-acid">
          ← All templates
        </Link>
        <span className="mx-2 text-mute-2">·</span>
        <span className="font-mono text-[12px]">
          {t.tier} · {t.publishedAt ? `first published ${dt(t.publishedAt)}` : 'never published'} · {num(t.usedBy.length)} product{t.usedBy.length === 1 ? '' : 's'}
        </span>
      </PageHeader>

      {sp.saved && <Notice tone="ok">{sp.saved === 'publish' ? 'Template created and published.' : 'Template created as a draft.'}</Notice>}
      {fromDef !== null && (
        <Notice tone="info">
          Editor loaded from history v{fromVersion}. Bump the version before publishing. <Link href={`/admin/templates/${id}`} className="underline">Back to current</Link>
        </Notice>
      )}
      {fromDef === null && t.editorVersion > t.version && <Notice tone="info">Editing pending draft v{t.editorVersion} — the live template is still v{t.version}.</Notice>}

      <TemplateEditor
        templateId={id}
        initialText={JSON.stringify(editorDef, null, 2)}
        live={{ version: t.version, status: t.status, everPublished: !!t.publishedAt, definition: t.currentDefinition }}
        pendingVersion={pending}
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Section title="Status & catalog">
          <TemplateStatusActions id={id} status={t.status} everPublished={!!t.publishedAt} pendingVersion={pending} sort={t.sort} previewUrl={t.previewUrl} />
        </Section>
        <Section title="Version history" meta="immutable once published" bodyClass="p-0">
          <Table>
            <thead>
              <tr>
                <Th>Version</Th>
                <Th>State</Th>
                <Th align="right">Projects</Th>
                <Th>Saved</Th>
                <Th> </Th>
              </tr>
            </thead>
            <tbody>
              {t.versions.map((v) => (
                <Tr key={v.version}>
                  <Td mono>v{v.version}</Td>
                  <Td>
                    <Pill status={v.state === 'pending' ? 'draft' : v.state}>{v.state}</Pill>
                  </Td>
                  <Td align="right" mono>{num(v.projects)}</Td>
                  <Td mono className="text-mute">
                    {dt(v.createdAt)}
                    {v.createdByEmail && <div className="text-[10px]">{v.createdByEmail}</div>}
                  </Td>
                  <Td align="right">
                    <Link href={`/admin/templates/${id}?from=${v.version}`} className="label hover:text-acid">
                      Load
                    </Link>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Section>
        <Section title="Unlocked by" meta="products">
          {t.usedBy.length ? (
            <ul className="flex flex-col gap-2 text-[13px]">
              {t.usedBy.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <Link href={`/admin/products/${p.id}`} className={linkCls}>
                    {p.name}
                  </Link>
                  <Pill status={p.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-mono text-[11px] text-mute">
              {t.tier === 'premium' ? (
                <span className="text-signal">No product unlocks this premium template yet. </span>
              ) : (
                'Free template — usable by everyone. '
              )}
              Attach it from a product&apos;s &quot;Templates unlocked&quot;.
            </p>
          )}
        </Section>
      </div>
    </div>
  );
}
