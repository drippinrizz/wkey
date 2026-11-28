import { describe, it, expect, afterAll } from 'vitest';
import { sql } from '@/server/db';
import { signToken, verifyToken } from '@/server/crypto';
import { rateLimit } from '@/server/rate-limit';
import { HttpError } from '@/server/http';

describe('foundation', () => {
  afterAll(async () => {
    await sql.end();
  });
  it('signs and verifies tokens with purpose + expiry', () => {
    const t = signToken({ a: 1 }, 'p1', 60);
    expect(verifyToken(t, 'p1')?.a).toBe(1);
    expect(verifyToken(t, 'p2')).toBeNull();
    expect(verifyToken(t.slice(0, -2) + 'xx', 'p1')).toBeNull();
    expect(verifyToken(signToken({ a: 1 }, 'p1', -10), 'p1')).toBeNull();
  });
  it('rate limits per key', async () => {
    const key = `test:${Math.random()}`;
    await rateLimit(key, 2, 60);
    await rateLimit(key, 2, 60);
    await expect(rateLimit(key, 2, 60)).rejects.toBeInstanceOf(HttpError);
  });
});
