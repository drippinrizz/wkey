import type { Metadata } from 'next';
import { parseTemplate, type Template } from '@wkey/templates';
import { requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { brandPreviewTemplates } from '@/server/studio/pages';
import { Container } from '@/components/ui/primitives';
import { BrandVault } from '@/components/brand/brand-vault';

export const metadata: Metadata = { title: 'Brand Vault', robots: { index: false } };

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
    <Container className="py-12 sm:py-16">
      <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="label">
            <span className="text-acid">[ vault ]</span> Your brand, everywhere
          </div>
          <h1 className="display mt-4 text-6xl sm:text-7xl">Brand Vault</h1>
          <p className="mt-4 max-w-xl text-bone-2">Name, colors, type, socials and schedule — saved once. Every thumbnail, stream screen, closing card and overlay you open inherits it, and you can still override anything per project.</p>
        </div>
      </div>
      <BrandVault initial={brand} templates={templates} />
    </Container>
  );
}
