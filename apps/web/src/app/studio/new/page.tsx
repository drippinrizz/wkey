import { redirect } from 'next/navigation';
import { getUser } from '@/server/auth';
import { loadStudioTemplate } from '@/server/studio/common';
import { firstTemplateForTool } from '@/server/studio/pages';
import { isToolKey } from '@/lib/studio/tools';
import { ProjectBootstrap } from '@/components/studio/bootstrap';
import { StudioMissing } from '@/components/studio/missing';

export const metadata = { title: 'New project' };

type SP = Promise<{ template?: string; tool?: string }>;

/** `/studio/new?template=<id>` or `?tool=<ToolKey>` → signed in: create project; anonymous: local draft. */
export default async function NewProjectPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (sp.tool === 'widgets') redirect('/studio/widgets');
  if (sp.tool === 'media-kit') redirect('/studio/media-kit');
  let templateId = typeof sp.template === 'string' ? sp.template : null;
  if (!templateId && isToolKey(sp.tool)) templateId = await firstTemplateForTool(sp.tool);
  const user = await getUser().catch(() => null);
  const st = templateId ? await loadStudioTemplate(templateId, { user }) : null;
  if (!st) return <StudioMissing title="Template not found" body="That template doesn’t exist or isn’t published yet. Pick another from the tools." />;
  if (!user) redirect(`/studio/local?template=${encodeURIComponent(st.template.id)}`);
  return <ProjectBootstrap templateId={st.template.id} templateName={st.template.name} migrate={false} />;
}
