import { EMPTY_BRAND, newProjectDocument } from '@wkey/templates';
import { getUser } from '@/server/auth';
import { loadStudioTemplate, unlockProductsFor } from '@/server/studio/common';
import { firstTemplateForTool } from '@/server/studio/pages';
import { isToolKey } from '@/lib/studio/tools';
import { Editor } from '@/components/studio/editor';
import { ProjectBootstrap } from '@/components/studio/bootstrap';
import { StudioMissing } from '@/components/studio/missing';

type SP = Promise<{ template?: string; tool?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const st = typeof sp.template === 'string' ? await loadStudioTemplate(sp.template).catch(() => null) : null;
  return { title: st ? `${st.template.name} — free editor` : 'Editor' };
}

/**
 * Anonymous editor: everything works on a localStorage draft (the free-tool SEO funnel).
 * Saving to the cloud and exporting require sign-in; after sign-in the user lands back here and
 * the draft migrates into a project automatically.
 */
export default async function LocalEditorPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  let templateId = typeof sp.template === 'string' ? sp.template : null;
  if (!templateId && isToolKey(sp.tool)) templateId = await firstTemplateForTool(sp.tool);
  const user = await getUser().catch(() => null);
  const st = templateId ? await loadStudioTemplate(templateId, { user }) : null;
  if (!st) return <StudioMissing title="Template not found" body="That template doesn’t exist or isn’t published yet. Pick another from the tools." />;
  const tpl = st.template;
  if (user) return <ProjectBootstrap templateId={tpl.id} templateName={tpl.name} migrate />;
  const unlockProducts = st.tier === 'premium' ? await unlockProductsFor(tpl.id) : [];
  return (
    <Editor
      mode="local"
      projectId={null}
      initialName={tpl.name}
      initialDoc={newProjectDocument(tpl.id, tpl.version, tpl.artboards[0].id)}
      template={tpl}
      tier={st.tier}
      entitled={st.tier === 'free'}
      unlockProducts={unlockProducts}
      brand={EMPTY_BRAND}
      hasBrand={false}
      signedIn={false}
      signInHref={`/login?next=${encodeURIComponent(`/studio/local?template=${tpl.id}`)}`}
    />
  );
}
