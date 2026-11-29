import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, HttpError, parseJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { BrainBody, buddyQuip } from '@/server/buddy';

/**
 * POST /api/s/[token]/brain — public, cross-origin (the hosted OBS page asks while live).
 * One AI quip for the buddy; the owner pays 1 credit. Server-side pace, caps, budget and refunds
 * live in server/buddy.ts; a 402/429 tells the page to lean on reflexes for a while.
 */
export const maxDuration = 30;

type Ctx = { params: Promise<{ token: string }> };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '600',
};
const BASE_HEADERS = { ...CORS, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', Vary: 'Origin' };

function error(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { ...BASE_HEADERS, ...extra } });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { token } = await ctx.params;
    const ip = clientIp(req);
    await rateLimit(`s:brain:ip:${ip}`, 30, 60);
    await rateLimit(`s:brain:tok:${token.slice(0, 24)}`, 10, 60);
    const body = await parseJson(req, BrainBody, 16384);
    const quip = await buddyQuip(token, body);
    return NextResponse.json(quip, { headers: BASE_HEADERS });
  } catch (err) {
    if (err instanceof HttpError) {
      const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
      return error(err.status, err.code, err.message, retry ? { 'Retry-After': String(retry) } : {});
    }
    console.error('[api/s/brain] unhandled', err);
    return error(500, 'internal', 'Something went wrong');
  }
}
