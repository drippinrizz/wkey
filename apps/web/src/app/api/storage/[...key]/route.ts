import { NextResponse, type NextRequest } from 'next/server';
import { storage, verifyLocalStorageToken } from '@/server/storage';
import { serverEnv } from '@/lib/env';
import { sql } from '@/server/db';

/**
 * Local-dev stand-in for R2 signed URLs. Disabled when R2 is configured.
 * GET  → download (signed), PUT → direct upload (signed, size-capped).
 */
const MAX_PUT_BYTES = 25 * 1024 * 1024;

type Ctx = { params: Promise<{ key: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  if (serverEnv().storageMode !== 'local' || serverEnv().isProd) return new NextResponse('Not found', { status: 404 });
  const key = (await ctx.params).key.join('/');
  const tok = verifyLocalStorageToken(req.nextUrl.searchParams.get('t'), key, 'get');
  if (!tok) return new NextResponse('Link expired', { status: 403 });
  const s = storage();
  const [body, head] = await Promise.all([s.get(key), s.head(key)]);
  if (!body) return new NextResponse('Not found', { status: 404 });
  const headers: Record<string, string> = {
    'Content-Type': head?.contentType ?? 'application/octet-stream',
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  };
  if (tok.f) headers['Content-Disposition'] = `${tok.i ? 'inline' : 'attachment'}; filename="${String(tok.f).replace(/[^\w.\- ]+/g, '_')}"`;
  return new NextResponse(new Uint8Array(body), { headers });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  if (serverEnv().storageMode !== 'local' || serverEnv().isProd) return new NextResponse('Not found', { status: 404 });
  const key = (await ctx.params).key.join('/');
  const tok = verifyLocalStorageToken(req.nextUrl.searchParams.get('t'), key, 'put');
  if (!tok) return new NextResponse('Link expired', { status: 403 });
  const declared = Number(req.headers.get('content-length') || 0);
  const cap = typeof tok.len === 'number' ? tok.len : MAX_PUT_BYTES;
  if (declared > cap) return new NextResponse('Too large', { status: 413 });
  // user uploads: only while the asset is still pending (no rewriting after validation)
  if (key.startsWith('users/')) {
    const [row] = await sql<{ status: string }[]>`select status from user_assets where storage_key = ${key}`;
    if (!row || row.status !== 'pending') return new NextResponse('Upload closed', { status: 409 });
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > cap || buf.length > MAX_PUT_BYTES) return new NextResponse('Too large', { status: 413 });
  if (typeof tok.len === 'number' && buf.length !== tok.len) return new NextResponse('Size mismatch', { status: 400 });
  await storage().put(key, buf, String(tok.ct ?? 'application/octet-stream'));
  return new NextResponse(null, { status: 200 });
}
