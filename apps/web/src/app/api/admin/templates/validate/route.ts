import { z } from 'zod';
import { withApi, parseJson, json } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { validateTemplateDefinition } from '@/server/admin/validation';
import { TEMPLATE_BODY_LIMIT } from '@/server/admin/templates';
import { sql } from '@/server/db';

/**
 * Authoritative validation (schema + semantic checks) without saving. Also reports the stored
 * version of the template id so the editor can say whether a publish needs a version bump.
 */
export const POST = withApi(async (req) => {
  await requireAdmin();
  const { definition } = await parseJson(req, z.object({ definition: z.unknown() }), TEMPLATE_BODY_LIMIT);
  const v = validateTemplateDefinition(definition);
  let existing: { version: number; status: string; publishedAt: Date | null } | null = null;
  if (v.template) {
    const [row] = await sql<{ version: number; status: string; published_at: Date | null }[]>`select version, status, published_at from templates where id = ${v.template.id}`;
    if (row) existing = { version: row.version, status: row.status, publishedAt: row.published_at };
  }
  return json({ ok: v.ok, issues: v.issues, summary: v.template ? { id: v.template.id, version: v.template.version, kind: v.template.kind, artboards: v.template.artboards.length, fields: v.template.fields.length } : null, existing });
});
