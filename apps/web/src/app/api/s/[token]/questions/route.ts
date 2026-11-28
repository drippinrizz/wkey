import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { questionsForSource } from '@/server/widgets/questions';

/**
 * GET /api/s/[token]/questions — public, cross-origin (the hosted OBS page calls it while live).
 * Returns the source's current AI question batch, generating a fresh one server-side when stale.
 * 200 → { items, refreshInSeconds } (items [] = use the design's fallback questions) · 404 → no prompt consumer.
 */
type Ctx = { params: Promise<{ token: string }> };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Max-Age': '600',
};
const BASE_HEADERS = { ...CORS, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', Vary: 'Origin' };

function error(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { ...BASE_HEADERS, ...extra } });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { token } = await ctx.params;
    const ip = clientIp(req);
    await rateLimit(`s:q:ip:${ip}`, 120, 60);
    await rateLimit(`s:q:tok:${token.slice(0, 24)}:${ip}`, 20, 60);
    const result = await questionsForSource(token);
    if (!result) return error(404, 'not_found', 'Source not found');
    return NextResponse.json(result, { headers: BASE_HEADERS });
  } catch (err) {
    if (err instanceof HttpError) {
      const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
      return error(err.status, err.code, err.message, retry ? { 'Retry-After': String(retry) } : {});
    }
    console.error('[api/s/questions] unhandled', err);
    return error(500, 'internal', 'Something went wrong');
  }
}
