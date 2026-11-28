import { NextResponse } from 'next/server';
import { withApi } from '@/server/http';
import { getUser } from '@/server/auth';
import { previewDownloadUrl } from '@/server/market/listings';

type Ctx = { params: Promise<{ id: string; name: string }> };

/** Public preview image for a creator listing: 302 to a signed storage URL. */
export const GET = withApi<Ctx>(async (_req, ctx) => {
  const { id, name } = await ctx.params;
  const user = await getUser();
  const url = await previewDownloadUrl(id, name, user?.id ?? null, user?.role === 'admin');
  return NextResponse.redirect(url, { headers: { 'Cache-Control': 'private, max-age=300' } });
});
