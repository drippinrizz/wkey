import { describe, it, expect, afterAll, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Authorization: requireAdmin()/requireAdminPage() behaviour with a mocked cookie store, plus a
 * static guard that EVERY /api/admin/** handler calls requireAdmin() before doing anything else.
 */
const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: () => {},
    delete: () => {},
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { url });
  },
}));

const { sql } = await import('@/server/db');
const { requireAdmin, requireAdminPage, requireModerator, DEV_SESSION_COOKIE } = await import('@/server/auth');
const { signToken } = await import('@/server/crypto');
const { HttpError } = await import('@/server/http');
const { makeUser } = await import('./admin-helpers');

const created: string[] = [];
afterAll(async () => {
  if (created.length) await sql`delete from auth.users where id in ${sql(created)}`;
  await sql.end();
});

async function signInAs(role: 'admin' | 'moderator' | 'customer') {
  const u = await makeUser();
  created.push(u.id);
  await sql`update profiles set role = ${role} where id = ${u.id}`;
  jar.set(DEV_SESSION_COOKIE, signToken({ uid: u.id, email: u.email }, 'dev-session', 600));
  return u;
}

describe('admin authorization helpers', () => {
  beforeEach(() => jar.clear());

  it('requireAdmin: 401 when signed out, 403 for customers, ok for admins', async () => {
    await expect(requireAdmin()).rejects.toMatchObject({ status: 401 });
    await signInAs('customer');
    const err = await requireAdmin().catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(403);
    const admin = await signInAs('admin');
    expect((await requireAdmin()).id).toBe(admin.id);
  });

  it('requireModerator: moderators and admins pass, customers do not, and moderators are not admins', async () => {
    await signInAs('moderator');
    expect((await requireModerator()).role).toBe('moderator');
    await expect(requireAdmin()).rejects.toMatchObject({ status: 403 });
    jar.clear();
    await signInAs('admin');
    expect((await requireModerator()).role).toBe('admin');
    jar.clear();
    await signInAs('customer');
    await expect(requireModerator()).rejects.toMatchObject({ status: 403 });
  });

  it('rejects forged / wrong-purpose session tokens', async () => {
    const u = await makeUser();
    created.push(u.id);
    await sql`update profiles set role = 'admin' where id = ${u.id}`;
    jar.set(DEV_SESSION_COOKIE, signToken({ uid: u.id, email: u.email }, 'storage', 600));
    await expect(requireAdmin()).rejects.toMatchObject({ status: 401 });
  });

  it('requireAdminPage redirects signed-out users to login and customers home', async () => {
    await expect(requireAdminPage()).rejects.toMatchObject({ url: '/login?next=%2Fadmin' });
    await signInAs('customer');
    await expect(requireAdminPage()).rejects.toMatchObject({ url: '/' });
  });
});

describe('every /api/admin handler is guarded', () => {
  const root = path.resolve(__dirname, '../src/app/api/admin');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'route.ts') files.push(p);
    }
  };
  walk(root);

  it('finds the admin routes', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
  });

  it.each(files.map((f) => [path.relative(root, f), f]))('%s', (_rel, file) => {
    const src = fs.readFileSync(file, 'utf8');
    const handlers = [...src.matchAll(/export (?:const|async function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    expect(handlers.length).toBeGreaterThan(0);
    for (const h of handlers) {
      // export const X = withApi<...>(async (...) => {  <first statement awaits requireAdmin() or requireModerator()>
      const re = new RegExp(`export const ${h} = withApi(?:<\\w+>)?\\(async \\([^)]*\\) => \\{\\s*(?:const \\w+ = )?await require(?:Admin|Moderator)\\(\\);`);
      expect(re.test(src), `${h} must be wrapped in withApi and call requireAdmin() or requireModerator() first`).toBe(true);
    }
  });
});
