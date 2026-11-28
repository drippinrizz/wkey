import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { serverEnv, devAdaptersAllowed } from '@/lib/env';
import { sql } from './db';
import { signToken, verifyToken } from './crypto';
import { forbidden, unauthorized, HttpError } from './http';
import { supabaseServer } from './supabase/server';

export interface SessionUser {
  id: string;
  email: string | null;
  role: 'customer' | 'moderator' | 'admin';
  displayName: string | null;
  avatarUrl: string | null;
}

export const DEV_SESSION_COOKIE = 'wk_dev_session';
const SESSION_DAYS = 30;

async function loadProfile(id: string, email: string | null, meta: { name?: string; avatar?: string; emailVerified?: boolean } = {}): Promise<SessionUser> {
  // ADMIN_EMAILS only promotes a *verified* address (an unconfirmed sign-up must never become admin)
  const adminByEnv = !!email && meta.emailVerified !== false && serverEnv().adminEmails.includes(email.toLowerCase());
  const [row] = await sql<{ id: string; email: string | null; role: SessionUser['role']; display_name: string | null; avatar_url: string | null }[]>`
    insert into profiles (id, email, display_name, avatar_url, role)
    values (${id}, ${email}, ${meta.name ?? null}, ${meta.avatar ?? null}, ${adminByEnv ? 'admin' : 'customer'})
    on conflict (id) do update set
      email = coalesce(excluded.email, profiles.email),
      role = case when ${adminByEnv} then 'admin' else profiles.role end
    returning id, email, role, display_name, avatar_url`;
  return { id: row.id, email: row.email, role: row.role, displayName: row.display_name, avatarUrl: row.avatar_url };
}

/** Current user or null. Memoized per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  // Always read request cookies first: this opts every page that checks auth out of static
  // prerendering, whichever auth mode (or none) is configured at build time.
  const store = await cookies();
  const env = serverEnv();
  if (env.authMode === 'supabase') {
    const supabase = await supabaseServer();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const m = data.user.user_metadata ?? {};
    return loadProfile(data.user.id, data.user.email ?? null, { name: m.full_name ?? m.name, avatar: m.avatar_url, emailVerified: !!data.user.email_confirmed_at });
  }
  if (!devAdaptersAllowed()) return null;
  const tok = verifyToken<{ uid: string; email: string }>(store.get(DEV_SESSION_COOKIE)?.value, 'dev-session');
  if (!tok) return null;
  const exists = await sql`select 1 from auth.users where id = ${tok.uid}`;
  if (!exists.length) return null;
  return loadProfile(tok.uid, tok.email);
});

/** For route handlers: throws 401. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'admin') throw forbidden('Admins only');
  return user;
}

/** Moderators can work the creator-market safety queues; admins can do everything moderators can. */
export async function requireModerator(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'admin' && user.role !== 'moderator') throw forbidden('Moderators only');
  return user;
}

/** For pages: redirects to /login?next=… */
export async function requireUserPage(nextPath: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireAdminPage(): Promise<SessionUser> {
  const user = await requireUserPage('/admin');
  if (user.role !== 'admin') redirect(user.role === 'moderator' ? '/admin/market' : '/');
  return user;
}

export async function requireModeratorPage(): Promise<SessionUser> {
  const user = await requireUserPage('/admin/market');
  if (user.role !== 'admin' && user.role !== 'moderator') redirect('/');
  return user;
}

/** Dev-only email sign-in (no password). Refused in production. */
export async function devSignIn(email: string): Promise<SessionUser> {
  if (serverEnv().authMode !== 'dev' || !devAdaptersAllowed()) throw new HttpError(404, 'not_found', 'Not available');
  const normalized = email.trim().toLowerCase();
  const [u] = await sql<{ id: string }[]>`
    insert into auth.users (email) values (${normalized})
    on conflict (email) do update set email = excluded.email
    returning id`;
  const store = await cookies();
  store.set(DEV_SESSION_COOKIE, signToken({ uid: u.id, email: normalized }, 'dev-session', SESSION_DAYS * 86400), {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
  return loadProfile(u.id, normalized);
}

export async function signOut(): Promise<void> {
  const env = serverEnv();
  if (env.authMode === 'supabase') {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(DEV_SESSION_COOKIE);
}
