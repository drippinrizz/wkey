import 'server-only';
import { sql } from './db';

/**
 * Server-side entitlement checks — the ONLY source of truth for what a user may export/download.
 * A user can use a template when:
 *   - the template tier is 'free', or
 *   - they hold an active entitlement to a product that unlocks it (directly or via a bundle), or
 *   - they have an active membership and the product is membership_included (future).
 */
export async function entitledProductIds(userId: string): Promise<Set<string>> {
  const rows = await sql<{ product_id: string }[]>`
    select product_id from entitlements where user_id = ${userId} and revoked_at is null
    union
    select bi.product_id from entitlements e join bundle_items bi on bi.bundle_id = e.product_id
      where e.user_id = ${userId} and e.revoked_at is null`;
  return new Set(rows.map((r) => r.product_id));
}

export async function hasActiveMembership(userId: string): Promise<boolean> {
  const rows = await sql`select 1 from memberships where user_id = ${userId} and status in ('active','trialing') and (current_period_end is null or current_period_end > now())`;
  return rows.length > 0;
}

export async function entitledTemplateIds(userId: string): Promise<Set<string>> {
  const rows = await sql<{ template_id: string }[]>`
    with owned as (
      select product_id from entitlements where user_id = ${userId} and revoked_at is null
      union
      select bi.product_id from entitlements e join bundle_items bi on bi.bundle_id = e.product_id where e.user_id = ${userId} and e.revoked_at is null
    )
    select pt.template_id from product_templates pt join owned o on o.product_id = pt.product_id
    union
    select id from templates where tier = 'free'
    union
    select pt.template_id from product_templates pt join products p on p.id = pt.product_id
      where p.membership_included and exists (
        select 1 from memberships m where m.user_id = ${userId} and m.status in ('active','trialing') and (m.current_period_end is null or m.current_period_end > now()))`;
  return new Set(rows.map((r) => r.template_id));
}

export async function canUseTemplate(userId: string | null, templateId: string): Promise<boolean> {
  const [tpl] = await sql<{ tier: string }[]>`select tier from templates where id = ${templateId}`;
  if (!tpl) return false;
  if (tpl.tier === 'free') return true;
  if (!userId) return false;
  return (await entitledTemplateIds(userId)).has(templateId);
}

export async function ownsProduct(userId: string, productId: string): Promise<boolean> {
  return (await entitledProductIds(userId)).has(productId);
}
