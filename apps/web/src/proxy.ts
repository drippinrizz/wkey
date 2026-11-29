import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { strayAuthRedirect } from '@/lib/auth-redirect';

/**
 * Refreshes the Supabase auth session cookie on navigation (Server Components cannot write cookies).
 * No-op in dev-auth mode. Authorization itself is enforced in server code, never here.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  // a sign-in Supabase bounced to the Site URL instead of /auth/callback: finish it there
  const stray = strayAuthRedirect(request.nextUrl);
  if (stray) return NextResponse.redirect(stray);

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  // skip static assets, hosted OBS sources and webhooks
  matcher: ['/((?!_next/static|_next/image|fonts|play|previews|template-assets|brand|s/|api/webhooks|favicon.ico|robots.txt|sitemap.xml).*)'],
};
