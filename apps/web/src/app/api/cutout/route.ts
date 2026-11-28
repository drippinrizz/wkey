import { withApi, json, badRequest, HttpError } from '@/server/http';
import { requireUser } from '@/server/auth';
import { removeBackground, cutoutAvailable } from '@/server/studio/cutout';

export const maxDuration = 60;

/** multipart `image` → background removed, stored as a new `cutout` asset. 501 when not configured. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  if (!cutoutAvailable()) throw new HttpError(501, 'not_configured', 'Server background removal is not configured');
  const len = Number(req.headers.get('content-length') || 0);
  if (len > 16 * 1024 * 1024) throw new HttpError(413, 'too_large', 'Images must be under 15 MB');
  const form = await req.formData().catch(() => null);
  const file = form?.get('image');
  if (!file || typeof file === 'string') throw badRequest('Attach an image as `image`');
  return json(await removeBackground(user.id, file));
});
