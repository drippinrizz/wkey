import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { getSignedKitImage } from '@/server/media-kits';

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/media-kits/[id]/image?e=&s= — the kit's profile image via a short-lived signed URL. */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    await rateLimit(`kits:image:${clientIp(req)}`, 300, 60);
    const sp = req.nextUrl.searchParams;
    const img = await getSignedKitImage(id, sp.get('e'), sp.get('s'));
    if (!img) return new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return new NextResponse(new Uint8Array(img.bytes), {
      headers: {
        'Content-Type': img.mime,
        'Cache-Control': 'private, max-age=900',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    if (err instanceof HttpError) return new NextResponse(err.message, { status: err.status });
    console.error('[api/media-kits/image] unhandled', err);
    return new NextResponse('Error', { status: 500 });
  }
}
