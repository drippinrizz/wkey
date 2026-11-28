import 'server-only';
import { sql } from './db';

/**
 * First-party product analytics (no third-party trackers). Funnel events:
 *   view_product, add_to_cart, begin_checkout, purchase, claim_free,
 *   open_tool, project_saved, export_requested, export_succeeded, export_failed,
 *   widget_created, ai_concepts, signup
 */
export type AnalyticsEvent =
  | 'page_view'
  | 'view_product'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'purchase'
  | 'claim_free'
  | 'open_tool'
  | 'project_saved'
  | 'export_requested'
  | 'export_succeeded'
  | 'export_failed'
  | 'widget_created'
  | 'ai_concepts'
  | 'ai_fill'
  | 'chat_prompts_generated'
  | 'signup'
  | 'paywall_shown'
  /** creator marketplace */
  | 'seller_opened'
  | 'listing_created'
  | 'listing_submitted'
  | 'payout_requested'
  /** admin mutations (audit trail): props = { action, adminId, target… } */
  | 'admin_action';

export const CLIENT_EVENTS: AnalyticsEvent[] = ['page_view', 'view_product', 'add_to_cart', 'open_tool', 'paywall_shown'];

export async function track(
  name: AnalyticsEvent,
  props: Record<string, unknown> = {},
  ctx: { userId?: string | null; anonId?: string | null; path?: string | null } = {},
): Promise<void> {
  try {
    await sql`insert into analytics_events (user_id, anon_id, name, path, props)
      values (${ctx.userId ?? null}, ${ctx.anonId ?? null}, ${name}, ${ctx.path ?? null}, ${sql.json(props as never)})`;
  } catch (err) {
    // analytics must never break a user flow
    console.warn('[analytics] failed', name, err);
  }
}
