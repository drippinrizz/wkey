import type { Metadata } from 'next';
import Link from 'next/link';
import type { Template } from '@wkey/templates';
import { requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { listProjects } from '@/server/studio/projects';
import { loadStudioTemplate } from '@/server/studio/common';
import { hasSavedBrand } from '@/server/studio/pages';
import { Container } from '@/components/ui/primitives';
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
    <Container className="py-12 sm:py-16">
      <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="label">
            <span className="text-acid">[ studio ]</span> Saved work
          </div>
          <h1 className="display mt-4 text-6xl sm:text-7xl">Projects</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/brand" className="inline-flex h-10 items-center rounded-xs border border-line-2 px-4 font-mono text-[11px] uppercase tracking-[0.12em] hover:border-bone">Brand Vault</Link>
          <Link href="/tools" className="inline-flex h-10 items-center rounded-xs bg-acid px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone">New project</Link>
        </div>
      </div>
      <ProjectsGrid initial={cards} templates={templates} brand={saved ? brand : null} highlightKit={sp.kit === '1'} />
    </Container>
  );
}
