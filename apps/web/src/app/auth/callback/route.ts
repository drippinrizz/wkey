import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/server/supabase/server';
import { serverEnv } from '@/lib/env';
import { safeNextPath } from '@/lib/site';

/** Supabase OAuth / magic-link callback: exchange the code for a session cookie. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNextPath(req.nextUrl.searchParams.get('next'), '/buddy');
  const base = serverEnv().siteUrl;
  if (code && serverEnv().authMode === 'supabase') {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${base}${next}`);
  }
  return NextResponse.redirect(`${base}/login?error=callback`);
}
