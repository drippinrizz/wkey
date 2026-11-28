import { NextResponse } from 'next/server';
import { signOut } from '@/server/auth';
import { withApi } from '@/server/http';
import { serverEnv } from '@/lib/env';

export const POST = withApi(async () => {
  await signOut();
  return NextResponse.redirect(`${serverEnv().siteUrl}/`, { status: 303 });
});
