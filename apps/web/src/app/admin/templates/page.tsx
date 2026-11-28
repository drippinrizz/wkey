import Link from 'next/link';
import { TemplateKind } from '@wkey/templates';
import { requireAdminPage } from '@/server/auth';
import { listAdminTemplates } from '@/server/admin/templates';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput } from '@/components/admin/ui';
import { buttonClass } from '@/components/ui/button';
import { ago, num } from '@/components/admin/format';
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
        eyebrow="[ 06 ] Catalog"
        title="Templates"
        actions={
          <Link href="/admin/templates/new" className={buttonClass('primary', 'sm')}>
            New template
          </Link>
        }
      >
        Ship new templates as JSON — validated, previewed with the production renderer, versioned.
      </PageHeader>
      <FilterBar action="/admin/templates" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="id or name" />
        <FilterSelect name="status" label="Status" value={status} options={['published', 'draft', 'archived'].map((s) => ({ value: s, label: s }))} />
        <FilterSelect name="kind" label="Kind" value={kind} options={TemplateKind.options.map((k) => ({ value: k, label: k }))} />
      </FilterBar>
      <Section title="All templates" meta={`${rows.length} shown`} bodyClass="p-0">
        <Table>
          <thead>
            <tr>
              <Th className="w-16"> </Th>
              <Th>Template</Th>
              <Th>Kind · style</Th>
              <Th>Tier</Th>
              <Th>Status</Th>
              <Th align="right">Version</Th>
              <Th align="right">Used by</Th>
              <Th align="right">Projects</Th>
              <Th align="right">Exports 30d</Th>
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
                  <Link href={`/admin/templates/${t.id}`} className="block truncate font-medium text-bone hover:text-acid">
                    {t.name}
                  </Link>
                  <div className="truncate font-mono text-[11px] text-mute">{t.id}</div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    <Tag>{t.kind}</Tag>
                    <Tag className="bg-transparent text-mute">{t.style}</Tag>
                  </div>
                </Td>
                <Td>
                  <span className={t.tier === 'free' ? 'font-mono text-[11px] uppercase text-acid' : 'font-mono text-[11px] uppercase text-bone-2'}>{t.tier}</span>
                </Td>
                <Td>
                  <Pill status={t.status} />
                </Td>
                <Td align="right" mono>
                  v{t.version}
                  {t.pendingVersion && <div className="text-[10px] text-warn">draft v{t.pendingVersion}</div>}
                </Td>
                <Td align="right" mono className={t.usedBy ? '' : 'text-signal'} title={t.usedBy ? undefined : 'No product unlocks this template'}>
                  {t.tier === 'premium' && !t.usedBy ? '0 !' : num(t.usedBy)}
                </Td>
                <Td align="right" mono>{num(t.projects)}</Td>
                <Td align="right" mono>{num(t.exports30d)}</Td>
                <Td align="right" mono className="text-mute">{ago(t.updatedAt)}</Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={10}>{filtered ? 'No templates match' : 'No templates yet — create one from JSON'}</EmptyRow>}
          </tbody>
        </Table>
      </Section>
      <p className="font-mono text-[11px] text-mute">
        <span className="text-signal">0 !</span> = premium template that no product unlocks (customers can only use it watermarked).
      </p>
    </div>
  );
}
