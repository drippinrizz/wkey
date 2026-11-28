import 'server-only';
import crypto from 'node:crypto';
import { serverEnv } from '@/lib/env';

export function hmac(data: string, purpose: string): string {
  return crypto.createHmac('sha256', `${serverEnv().appSecret}:${purpose}`).update(data).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** `payload.signature` token with expiry (seconds since epoch). */
export function signToken(payload: Record<string, unknown>, purpose: string, ttlSeconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  return `${body}.${hmac(body, purpose)}`;
}

export function verifyToken<T extends Record<string, unknown>>(token: string | undefined | null, purpose: string): (T & { exp: number }) | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, hmac(body, purpose))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as T & { exp: number };
    if (typeof data.exp !== 'number' || data.exp < Date.now() / 1000) return null;
    return data;
  } catch {
    return null;
  }
}

/** URL-safe unguessable token (OBS browser-source URLs etc). */
export function randomToken(bytes = 18): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}
