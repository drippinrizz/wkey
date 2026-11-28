import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { serverEnv } from '@/lib/env';
import { readTextCapped } from './body';

/** Throw from anywhere in server code; withApi() turns it into a JSON response. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, 'bad_request', message, details);
export const unauthorized = () => new HttpError(401, 'unauthorized', 'Sign in required');
export const forbidden = (message = 'Not allowed') => new HttpError(403, 'forbidden', message);
export const notFound = (what = 'Resource') => new HttpError(404, 'not_found', `${what} not found`);
export const paymentRequired = (message = 'Purchase required') => new HttpError(402, 'payment_required', message);

export function json<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export async function parseJson<T extends z.ZodTypeAny>(req: Request, schema: T, maxBytes = 512 * 1024): Promise<z.infer<T>> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > maxBytes) throw new HttpError(413, 'too_large', 'Request body too large');
  const text = await readTextCapped(req, maxBytes);
  if (text === null) throw new HttpError(413, 'too_large', 'Request body too large');
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw badRequest('Invalid JSON');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw badRequest('Invalid request', z.flattenError(parsed.error));
  return parsed.data;
}

/**
 * CSRF defense for cookie-authenticated mutations: require same-origin Origin/Referer.
 * (SameSite=Lax cookies already block most cross-site POSTs; this closes the rest.)
 */
export function assertSameOrigin(req: Request) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const origin = req.headers.get('origin') ?? req.headers.get('referer');
  if (!origin) throw forbidden('Missing origin');
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    throw forbidden('Bad origin');
  }
  const allowed = new Set([new URL(serverEnv().siteUrl).host, req.headers.get('host') ?? '']);
  if (!allowed.has(host)) throw forbidden('Cross-origin request blocked');
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response> | Response;

/**
 * Wrap a route handler: same-origin check for mutations, uniform error JSON, no stack leaks.
 * Use `{ public: true }` for endpoints called cross-origin (webhooks, OBS sources).
 */
export function withApi<C = unknown>(handler: Handler<C>, opts: { crossOrigin?: boolean } = {}): Handler<C> {
  return async (req, ctx) => {
    try {
      if (!opts.crossOrigin) assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
      }
      console.error('[api] unhandled', req.method, req.nextUrl.pathname, err);
      return NextResponse.json({ error: { code: 'internal', message: 'Something went wrong' } }, { status: 500 });
    }
  };
}

/**
 * Client IP for rate limiting. Prefer headers set by the hosting platform (Vercel / proxies overwrite
 * these); otherwise take the RIGHT-most X-Forwarded-For entry — the one appended by our own proxy —
 * because the left-most entries are client-controlled and trivially spoofed.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  const platform = h.get('x-vercel-forwarded-for') ?? h.get('cf-connecting-ip') ?? h.get('x-real-ip');
  if (platform) return platform.split(',')[0].trim();
  const xff = h.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return 'local';
}
