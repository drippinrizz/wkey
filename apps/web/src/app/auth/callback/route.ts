import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/server/supabase/server';
import { serverEnv } from '@/lib/env';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
}

/** Supabase OAuth / magic-link callback: exchange the code for a session cookie. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  const base = serverEnv().siteUrl;
  if (code && serverEnv().authMode === 'supabase') {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${base}${next}`);
  }
  return NextResponse.redirect(`${base}/login?error=callback`);
}
