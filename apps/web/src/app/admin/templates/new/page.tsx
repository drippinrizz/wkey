import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { PageHeader } from '@/components/admin/ui';
import { TemplateEditor } from '@/components/admin/template-editor';
import { STARTER_TEMPLATE } from '@/components/admin/template-starter';

export const metadata = { title: 'New template' };

export default async function NewTemplatePage() {
  await requireAdminPage();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="[ 06 ] Catalog / Templates" title="New template">
        <Link href="/admin/templates" className="hover:text-acid">
          ← All templates
        </Link>
        <span className="mx-2 text-mute-2">·</span>Paste or upload a definition (see docs/TEMPLATES.md), validate, preview, then save a draft or publish.
      </PageHeader>
      <TemplateEditor templateId={null} initialText={JSON.stringify(STARTER_TEMPLATE, null, 2)} live={null} pendingVersion={null} />
    </div>
  );
}
