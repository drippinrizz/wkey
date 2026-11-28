import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { completeFileUpload } from '@/server/admin/products';
import { logAdminAction, uuidParam } from '@/server/admin/audit';

type Ctx = { params: Promise<{ id: string }> };

/** Step 2: verify the uploaded object with storage().head() and record it in product_files. */
export const POST = withApi<Ctx>(async (req, ctx) => {
  const admin = await requireAdmin();
  const id = uuidParam((await ctx.params).id);
  const { ticket } = await parseJson(req, z.object({ ticket: z.string().min(10).max(4000) }));
  const file = await completeFileUpload(id, ticket);
  await logAdminAction(admin, 'product.file_add', { productId: id, fileId: file.id, filename: file.filename, bytes: file.bytes });
  return json({ file }, { status: 201 });
});
