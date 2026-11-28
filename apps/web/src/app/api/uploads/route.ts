import { withApi, json, parseJson } from '@/server/http';
import { requireUser } from '@/server/auth';
import { UploadBody, createUpload } from '@/server/studio/uploads';

/** Reserve an upload: returns a short-lived presigned PUT URL. Finish with /api/uploads/[id]/complete. */
export const POST = withApi(async (req) => {
  const user = await requireUser();
  const body = await parseJson(req, UploadBody, 4096);
  return json(await createUpload(user.id, body), { status: 201 });
});
