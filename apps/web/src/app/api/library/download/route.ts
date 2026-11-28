import { NextResponse } from 'next/server';
import { withApi, badRequest } from '@/server/http';
import { requireUser } from '@/server/auth';
import { rateLimit } from '@/server/rate-limit';
import { productFileDownloadUrl } from '@/server/commerce/library';

/** 302 → short-lived (10 min) signed URL, after checking the user owns the file's product (directly or via a bundle). */
export const GET = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit(`download:${user.id}`, 60, 60);
  const fileId = req.nextUrl.searchParams.get('file');
  if (!fileId) throw badRequest('Missing ?file');
  const url = await productFileDownloadUrl(user.id, fileId);
  return NextResponse.redirect(url, { status: 302, headers: { 'Cache-Control': 'no-store' } });
});
