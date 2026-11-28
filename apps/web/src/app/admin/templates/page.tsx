import Link from 'next/link';
import { TemplateKind } from '@wkey/templates';
import { requireAdminPage } from '@/server/auth';
import { listAdminTemplates } from '@/server/admin/templates';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput } from '@/components/admin/ui';
import { buttonClass } from '@/components/ui/button';
import { ago, humanize, num } from '@/components/admin/format';
import { Thumb } from '@/components/admin/thumb';

export const metadata = { title: 'Templates' };

type SP = Promise<{ status?: string; kind?: string; q?: string }>;

export default async function TemplatesPage({ searchParams }: { searchParams: SP }) {
  await requireAdminPage();
  const sp = await searchParams;
  const status = ['draft', 'published', 'archived'].includes(sp.status ?? '') ? sp.status : undefined;
  const kind = TemplateKind.options.includes(sp.kind as never) ? sp.kind : undefined;
  const rows = await listAdminTemplates({ status, kind, q: sp.q?.slice(0, 100) || undefined });
  const filtered = !!(status || kind || sp.q);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Templates"
        actions={
          <Link href="/admin/templates/new" className={buttonClass('primary', 'sm')}>
            New template
          </Link>
        }
      >
        Templates are JSON definitions. Each save is validated and versioned, and the preview uses the production renderer.
      </PageHeader>
      <FilterBar action="/admin/templates" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="Id or name" />
        <FilterSelect name="status" label="Status" value={status} options={['published', 'draft', 'archived'].map((s) => ({ value: s, label: humanize(s) }))} />
        <FilterSelect name="kind" label="Kind" value={kind} options={TemplateKind.options.map((k) => ({ value: k, label: humanize(k) }))} />
      </FilterBar>
      <Section meta={`${rows.length} shown`} bodyClass="p-0 pt-1">
        <Table>
          <thead>
            <tr>
              <Th className="w-16">
                <span className="sr-only">Preview</span>
              </Th>
              <Th>Template</Th>
              <Th>Kind and style</Th>
              <Th>Tier</Th>
              <Th>Status</Th>
              <Th align="right">Version</Th>
              <Th align="right">Used by</Th>
              <Th align="right">Projects</Th>
              <Th align="right">Exports, 30 days</Th>
              <Th align="right">Updated</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <Tr key={t.id}>
                <Td>
                  <Thumb src={t.previewUrl} />
                </Td>
                <Td className="max-w-[320px]">
                  <Link href={`/admin/templates/${t.id}`} className="block truncate font-medium text-bone hover:underline hover:underline-offset-2">
                    {t.name}
                  </Link>
                  <div className="truncate font-mono text-[12px] text-mute">{t.id}</div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    <Tag>{t.kind}</Tag>
                    <span className="text-[12px] text-mute">{humanize(t.style)}</span>
                  </div>
                </Td>
                <Td>
                  <span className="text-bone-2">{t.tier === 'free' ? 'Free' : 'Premium'}</span>
                </Td>
                <Td>
                  <Pill status={t.status} />
                </Td>
                <Td align="right" num>
                  v{t.version}
                  {t.pendingVersion && <div className="text-[12px] text-mute">Draft v{t.pendingVersion}</div>}
                </Td>
                <Td align="right" num className={t.tier === 'premium' && !t.usedBy ? 'font-semibold text-warn' : ''} title={t.tier === 'premium' && !t.usedBy ? 'No product unlocks this premium template' : undefined}>
                  {num(t.usedBy)}
                </Td>
                <Td align="right" num>{num(t.projects)}</Td>
                <Td align="right" num>{num(t.exports30d)}</Td>
                <Td align="right" num className="whitespace-nowrap text-mute">{ago(t.updatedAt)}</Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={10}>{filtered ? 'No templates match' : 'No templates yet. Create one from JSON.'}</EmptyRow>}
          </tbody>
        </Table>
      </Section>
      <p className="text-[13px] text-mute">
        A highlighted <span className="font-semibold text-warn">0</span> under Used by means no product unlocks that premium template, so customers can only export it with a watermark.
      </p>
    </div>
  );
}
