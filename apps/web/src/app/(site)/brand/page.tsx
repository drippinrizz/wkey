import type { Metadata } from 'next';
import { parseTemplate, type Template } from '@wkey/templates';
import { requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { brandPreviewTemplates } from '@/server/studio/pages';
import { Container } from '@/components/ui/primitives';
import { BrandVault } from '@/components/brand/brand-vault';

export const metadata: Metadata = { title: 'Brand vault', robots: { index: false } };

export default async function BrandPage() {
  const user = await requireUserPage('/brand');
  const [brand, defs] = await Promise.all([getBrand(user.id), brandPreviewTemplates(4)]);
  const templates = defs.flatMap((d) => {
    try {
      return [parseTemplate(d)];
    } catch {
      return [];
    }
  }) as Template[];
  return (
    <Container className="pb-24 pt-10 sm:pt-14">
      <div className="mb-10 max-w-2xl">
        <h1 className="display text-[32px] sm:text-4xl">Brand vault</h1>
        <p className="mt-3 text-bone-2">
          Save your channel name, colors, fonts, socials and schedule here. Templates you open in the free tools fill them in for you, and you can still change anything in a single project.
        </p>
      </div>
      <BrandVault initial={brand} templates={templates} />
    </Container>
  );
}
