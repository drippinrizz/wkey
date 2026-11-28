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
        back={{ href: '/admin/templates', label: 'All templates' }}
        title={
          <span className="flex items-center gap-3">
            <span className="truncate font-mono text-[22px] font-semibold">{id}</span> <Pill status={t.status} /> <span className="text-[15px] font-medium tabular-nums text-mute">v{t.version}</span>
          </span>
        }
      >
        {t.tier === 'free' ? 'Free' : 'Premium'}. {t.publishedAt ? `First published ${dt(t.publishedAt)}` : 'Never published'}. Used by {num(t.usedBy.length)} product{t.usedBy.length === 1 ? '' : 's'}.
      </PageHeader>

      {sp.saved && <Notice tone="ok">{sp.saved === 'publish' ? 'Template created and published.' : 'Template created as a draft.'}</Notice>}
      {fromDef !== null && (
        <Notice tone="info">
          The editor has v{fromVersion} from history. Raise the version number before you publish. <Link href={`/admin/templates/${id}`} className="underline underline-offset-2">Back to the current version</Link>
        </Notice>
      )}
      {fromDef === null && t.editorVersion > t.version && <Notice tone="info">You&apos;re editing draft v{t.editorVersion}. The live template is still v{t.version}.</Notice>}

      <TemplateEditor
        templateId={id}
        initialText={JSON.stringify(editorDef, null, 2)}
        live={{ version: t.version, status: t.status, everPublished: !!t.publishedAt, definition: t.currentDefinition }}
        pendingVersion={pending}
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Section title="Status and sort order">
          <TemplateStatusActions id={id} status={t.status} everPublished={!!t.publishedAt} pendingVersion={pending} sort={t.sort} previewUrl={t.previewUrl} />
        </Section>
        <Section title="Version history" meta="Published versions can’t be changed" bodyClass="p-0 pt-1">
          <Table>
            <thead>
              <tr>
                <Th>Version</Th>
                <Th>State</Th>
                <Th align="right">Projects</Th>
                <Th>Saved</Th>
                <Th>
                  <span className="sr-only">Action</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {t.versions.map((v) => (
                <Tr key={v.version}>
                  <Td num>v{v.version}</Td>
                  <Td>
                    <Pill status={v.state === 'pending' ? 'draft' : v.state}>{v.state === 'pending' ? 'Draft' : v.state.charAt(0).toUpperCase() + v.state.slice(1)}</Pill>
                  </Td>
                  <Td align="right" num>{num(v.projects)}</Td>
                  <Td num className="whitespace-nowrap text-mute">
                    {dt(v.createdAt)}
                    {v.createdByEmail && <div className="text-[12px]">{v.createdByEmail}</div>}
                  </Td>
                  <Td align="right">
                    <Link href={`/admin/templates/${id}?from=${v.version}`} className="text-[13px] font-medium text-bone-2 hover:text-bone hover:underline hover:underline-offset-2">
                      Open in editor
                    </Link>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Section>
        <Section title="Products that unlock it">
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
            <p className="text-[13px] text-mute">
              {t.tier === 'premium' ? (
                <span className="text-warn">No product unlocks this premium template yet. </span>
              ) : (
                'This is a free template, so everyone can use it. '
              )}
              To attach it, open a product and add it under &quot;Templates unlocked&quot;.
            </p>
          )}
        </Section>
      </div>
    </div>
  );
}
