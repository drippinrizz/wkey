import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { TOKEN_RE, getPublicBuddy, touchLastSeen } from '@/server/buddy';

/**
 * GET /api/s/[token] — public, cross-origin (OBS / Streamlabs / any browser). No cookies are read.
 * 200 → buddy render payload · 304 → unchanged (If-None-Match) · 404 → unknown/disabled (render nothing).
 */
type Ctx = { params: Promise<{ token: string }> };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'If-None-Match',
  'Access-Control-Expose-Headers': 'ETag',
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
    const requestAt=Date.now();
    const { token } = await ctx.params;
    const ip = clientIp(req);
    // per-IP ceiling (also bounds token guessing) + per-token+IP (a scene polling every ~5 s)
    await rateLimit(`s:ip:${ip}`, 600, 60);
    if (!TOKEN_RE.test(token)) return error(404, 'not_found', 'Buddy not found');
    await rateLimit(`s:tok:${token.slice(0, 24)}:${ip}`, 90, 60);

    const result = await getPublicBuddy(token);
    if (!result) return error(404, 'not_found', 'Buddy not found');
    void touchLastSeen(result.sourceId, result.lastSeenAt);

    const headers = { ...BASE_HEADERS, ETag: result.etag, 'X-Buddy-Time': String(Date.now()), 'X-Buddy-Received':String(requestAt) };
    const inm = req.headers.get('if-none-match');
    if (inm && inm.split(',').map((s) => s.trim()).includes(result.etag)) {
      return new NextResponse(null, { status: 304, headers });
    }
    return NextResponse.json(result.payload, { headers });
  } catch (err) {
    if (err instanceof HttpError) {
      const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
      return error(err.status, err.code, err.message, retry ? { 'Retry-After': String(retry) } : {});
    }
    console.error('[api/s] unhandled', err);
    return error(500, 'internal', 'Something went wrong');
  }
}
