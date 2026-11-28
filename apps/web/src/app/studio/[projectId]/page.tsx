import { getUser, requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { HttpError } from '@/server/http';
import { getProject } from '@/server/studio/projects';
import { loadStudioTemplate, templateAccess } from '@/server/studio/common';
import { hasSavedBrand } from '@/server/studio/pages';
import { Editor } from '@/components/studio/editor';
import { StudioMissing } from '@/components/studio/missing';

type Params = Promise<{ projectId: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { projectId } = await params;
  const user = await getUser().catch(() => null);
  const project = user ? await getProject(user.id, projectId).catch(() => null) : null;
  return { title: project?.name ?? 'Editor' };
}

export default async function ProjectEditorPage({ params }: { params: Params }) {
  const { projectId } = await params;
  const user = await requireUserPage(`/studio/${projectId}`);
  const project = await getProject(user.id, projectId).catch((e) => {
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!project) return <StudioMissing title="Project not found" body="It may have been deleted, or it belongs to another account." />;
  const st = await loadStudioTemplate(project.templateId, { version: project.document.templateVersion || project.templateVersion, user, allowArchived: true });
  if (!st) return <StudioMissing title="Template unavailable" body="The template behind this project was removed. Your other projects are unaffected." />;
  const [brand, saved, access] = await Promise.all([getBrand(user.id), hasSavedBrand(user.id), templateAccess(user.id, st.template.id, st.tier)]);
  return (
    <Editor
      mode="cloud"
      projectId={project.id}
      initialName={project.name}
      initialDoc={project.document}
      template={st.template}
      tier={st.tier}
      entitled={access.entitled}
      unlockProducts={access.unlockProducts}
      brand={brand}
      hasBrand={saved}
      signedIn
      signInHref={`/login?next=${encodeURIComponent(`/studio/${project.id}`)}`}
    />
  );
}
