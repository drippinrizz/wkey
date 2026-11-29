/** Regression tests for the 2026-11-28 security review fixes (the pieces that survived the pivot). */
import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { safeNextPath } from '@/lib/site';
import { clientIp } from '@/server/http';

afterAll(async () => {
  await sql.end();
});

describe('open redirect guard', () => {
  it.each([
    ['/buddy', '/buddy'],
    ['/credits?paid=x', '/credits?paid=x'],
    ['//evil.com', '/account'],
    ['/\\evil.com', '/account'],
    ['/%5Cevil.com', '/%5Cevil.com'],
    ['/\tevil.com', '/account'],
    ['https://evil.com', '/account'],
    ['javascript:alert(1)', '/account'],
    [undefined, '/account'],
  ])('%s → %s', (input, out) => {
    expect(safeNextPath(input as string | undefined)).toBe(out);
  });
});

describe('client IP', () => {
  it('ignores spoofable left-most X-Forwarded-For entries', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.9' } });
    expect(clientIp(req)).toBe('10.0.0.9');
    const vercel = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4', 'x-vercel-forwarded-for': '8.8.8.8' } });
    expect(clientIp(vercel)).toBe('8.8.8.8');
  });
});
