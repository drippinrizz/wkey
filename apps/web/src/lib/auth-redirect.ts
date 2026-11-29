/**
 * Supabase sends a sign-in back to its configured Site URL (our homepage) whenever the requested
 * redirect (/auth/callback) is not on the project's allow-list. The ?code= then lands on a page that
 * never exchanges it, and the person stays signed out. This routes any stray Supabase auth code (or
 * auth error) to /auth/callback, so sign-in works whatever the dashboard's redirect list says.
 */
const SUPABASE_CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where a request carrying a stray auth code should go instead, or null to let it through. */
export function strayAuthRedirect(url: URL): URL | null {
  if (url.pathname.startsWith('/auth/')) return null;
  const code = url.searchParams.get('code');
  const failed = url.searchParams.has('error_description') && url.searchParams.has('error');
  if (!failed && !(code && SUPABASE_CODE.test(code))) return null;

  const rest = new URL(url);
  for (const key of ['code', 'error', 'error_code', 'error_description']) rest.searchParams.delete(key);
  const back = `${rest.pathname}${rest.search}`;
  const next = back === '/' || back.startsWith('/login') ? '/buddy' : back;

  if (failed) return new URL('/login?error=callback', url);
  const to = new URL('/auth/callback', url);
  to.searchParams.set('code', code!);
  to.searchParams.set('next', next);
  return to;
}
