import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUserPage } from '@/server/auth';
import { getOwnedSource } from '@/server/sources';
import { getBrand } from '@/server/brand';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { WidgetBuilder } from '@/components/widgets/widget-builder';
import { ProjectSourceView } from '@/components/widgets/project-source-view';

export const metadata: Metadata = { title: 'Widget builder', robots: { index: false } };

export default async function WidgetBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(`/studio/widgets/${id}`);
  const source = await getOwnedSource(user.id, id).catch((err) => {
    if (err instanceof HttpError && err.status === 404) return null;
    throw err;
  });
  if (!source) notFound();

  if (source.kind !== 'widget') return <ProjectSourceView initial={source} />;
  if (!source.config) notFound();

  const [brand, brandRows] = await Promise.all([getBrand(user.id), sql`select 1 from brand_profiles where user_id = ${user.id} and is_default`]);
  return <WidgetBuilder initial={source} brand={brandRows.length ? brand : null} />;
}
