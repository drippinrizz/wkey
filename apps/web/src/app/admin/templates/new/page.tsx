import { requireAdminPage } from '@/server/auth';
import { PageHeader } from '@/components/admin/ui';
import { TemplateEditor } from '@/components/admin/template-editor';
import { STARTER_TEMPLATE } from '@/components/admin/template-starter';

export const metadata = { title: 'New template' };

export default async function NewTemplatePage() {
  await requireAdminPage();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader back={{ href: '/admin/templates', label: 'All templates' }} title="New template">
        Paste or upload a definition (the format is in <code className="font-mono text-[13px]">docs/TEMPLATES.md</code>), validate it and check the preview. Then save a draft or publish.
      </PageHeader>
      <TemplateEditor templateId={null} initialText={JSON.stringify(STARTER_TEMPLATE, null, 2)} live={null} pendingVersion={null} />
    </div>
  );
}
