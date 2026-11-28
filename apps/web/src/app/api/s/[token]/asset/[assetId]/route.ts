import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { getSourceAsset } from '@/server/sources';

type Ctx = { params: Promise<{ token: string; assetId: string }> };

/**
 * GET /api/s/[token]/asset/[assetId]?e=<exp>&s=<sig> — image bytes for a hosted source.
 * URLs are issued by GET /api/s/[token] only for assets the source renders; they expire, and die
 * immediately when the source token is rotated or the source is disabled.
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { token, assetId } = await ctx.params;
    await rateLimit(`s:asset:${clientIp(req)}`, 600, 60);
    const sp = req.nextUrl.searchParams;
    const asset = await getSourceAsset(token, assetId, sp.get('e'), sp.get('s'));
    if (!asset) return new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
    return new NextResponse(new Uint8Array(asset.bytes), {
      headers: {
        'Content-Type': asset.mime,
        'Cache-Control': 'private, max-age=900',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    if (err instanceof HttpError) return new NextResponse(err.message, { status: err.status });
    console.error('[api/s/asset] unhandled', err);
    return new NextResponse('Error', { status: 500 });
  }
}
