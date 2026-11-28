import 'server-only';
import { EMPTY_BRAND, type BrandProfile, type ToolKey } from '@wkey/templates';
import { sql } from '@/server/db';
import { TOOL_KINDS } from '@/lib/studio/tools';

/** First published template for a tool (free first). */
export async function firstTemplateForTool(tool: ToolKey): Promise<string | null> {
  const kinds = TOOL_KINDS[tool];
  const [row] = await sql<{ id: string }[]>`
    select id from templates where status = 'published' and kind in ${sql(kinds)}
    order by (tier = 'free') desc, sort asc, name asc limit 1`;
  return row?.id ?? null;
}

export function brandIsEmpty(brand: BrandProfile): boolean {
  return JSON.stringify(brand) === JSON.stringify(EMPTY_BRAND);
}

/** Whether the user has ever saved a Brand Vault (an unsaved vault must not override template palettes). */
export async function hasSavedBrand(userId: string): Promise<boolean> {
  const rows = await sql`select 1 from brand_profiles where user_id = ${userId} and is_default`;
  return rows.length > 0;
}

/** Published templates used for Brand Vault live previews (one per kit kind). */
export async function brandPreviewTemplates(limit = 4): Promise<unknown[]> {
  const rows = await sql<{ definition: unknown }[]>`
    select distinct on (kind) kind, definition from templates
    where status = 'published' and kind in ('thumbnail', 'stream-screen', 'closing-card', 'overlay', 'social-banner')
    order by kind, (tier = 'free') desc, sort asc`;
  const order = ['thumbnail', 'stream-screen', 'closing-card', 'overlay', 'social-banner'];
  return rows
    .map((r) => r.definition as { kind: string })
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .slice(0, limit);
}
