import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { createFileUpload, listProductFiles } from '@/server/admin/products';
import { uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z
    .string()
    .trim()
    .max(120)
    .regex(/^[\w.+-]+\/[\w.+-]+$/, 'invalid content type')
    .default('application/octet-stream'),
  bytes: z.number().int().min(1),
});

export const GET = withApi<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  return json({ files: await listProductFiles(id) });
});

/** Step 1 of an upload: presigned PUT URL for products/<productId>/<fileId>/<safe-filename>. */
export const POST = withApi<Ctx>(async (req, ctx) => {
  await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const body = await parseJson(req, Body);
  return json(await createFileUpload(id, body), { status: 201 });
});
