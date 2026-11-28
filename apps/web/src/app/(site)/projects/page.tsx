import type { Metadata } from 'next';
import Link from 'next/link';
import type { Template } from '@wkey/templates';
import { requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { listProjects } from '@/server/studio/projects';
import { loadStudioTemplate } from '@/server/studio/common';
import { hasSavedBrand } from '@/server/studio/pages';
import { Container } from '@/components/ui/primitives';
import { buttonClass } from '@/components/ui/button';
import { ProjectsGrid } from '@/components/studio/projects-grid';

export const metadata: Metadata = { title: 'Projects', robots: { index: false } };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ kit?: string }> }) {
  const user = await requireUserPage('/projects');
  const sp = await searchParams;
  const [projects, brand, saved] = await Promise.all([listProjects(user.id), getBrand(user.id), hasSavedBrand(user.id)]);
  const templates: Record<string, Template> = {};
  const keys = [...new Set(projects.map((p) => `${p.templateId}@${p.document.templateVersion || p.templateVersion}`))];
  await Promise.all(
    keys.map(async (k) => {
      const [id, v] = k.split('@');
      const st = await loadStudioTemplate(id, { version: Number(v), user, allowArchived: true }).catch(() => null);
      if (st) templates[k] = st.template;
    }),
  );
  const cards = projects.map((p) => ({ id: p.id, name: p.name, tool: p.tool, templateId: p.templateId, templateVersion: p.document.templateVersion || p.templateVersion, document: p.document, updatedAt: p.updatedAt }));
  return (
    <Container className="pb-24 pt-10 sm:pt-14">
      <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="display text-[32px] sm:text-4xl">Projects</h1>
          <p className="mt-3 text-bone-2">Designs you’ve made in the free tools. They save as you edit.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/brand" className={buttonClass('secondary')}>
            Brand vault
          </Link>
          <Link href="/tools" className={buttonClass('primary')}>
            New project
          </Link>
        </div>
      </div>
      <ProjectsGrid initial={cards} templates={templates} brand={saved ? brand : null} highlightKit={sp.kit === '1'} />
    </Container>
  );
}
