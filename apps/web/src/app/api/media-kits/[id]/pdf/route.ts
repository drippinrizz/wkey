import { NextResponse, type NextRequest } from 'next/server';
import { getUser } from '@/server/auth';
import { clientIp, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { getKitForPdf, kitBrand, kitPublicUrl, loadImageBytes } from '@/server/media-kits';
import { renderKitPdf } from '@/server/media-kits/pdf';
import { buildKitView } from '@/lib/media-kit/present';

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/media-kits/[id]/pdf[?variant=rate-card][&download=1]
 * Owner always; anyone when the kit is published. Rendered on demand (cheap: no rasterization).
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const user = await getUser().catch(() => null);
    await rateLimit(`kits:pdf:${user?.id ?? clientIp(req)}`, 30, 60);
    const kit = await getKitForPdf(id, user?.id ?? null);
    if (!kit) return NextResponse.json({ error: { code: 'not_found', message: 'Media kit not found' } }, { status: 404 });
    const variant = req.nextUrl.searchParams.get('variant') === 'rate-card' ? 'rate-card' : 'kit';
    const isOwner = user?.id === kit.ownerId;
    const [brand, image] = await Promise.all([kitBrand(kit.ownerId), kit.data.identity.image ? loadImageBytes(kit.ownerId, kit.data.identity.image) : null]);
    const view = buildKitView(kit.data, { updatedAt: kit.updatedAt });
    const pdf = await renderKitPdf({ kit: view, brand, image, kitUrl: kit.published ? kitPublicUrl(kit.slug) : null, variant });
    const base = (view.handle || view.displayName || 'media-kit').replace(/[^\w.-]+/g, '-').slice(0, 40);
    const filename = `${base}-${variant === 'rate-card' ? 'rate-card' : 'media-kit'}.pdf`;
    const disposition = req.nextUrl.searchParams.get('download') === '1' ? 'attachment' : 'inline';
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${filename}"`,
        'Cache-Control': isOwner ? 'private, no-store' : 'public, max-age=300',
        'X-Robots-Tag': kit.data.indexable ? 'all' : 'noindex',
      },
    });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    console.error('[api/media-kits/pdf] unhandled', err);
    return NextResponse.json({ error: { code: 'internal', message: 'Could not generate the PDF' } }, { status: 500 });
  }
}
