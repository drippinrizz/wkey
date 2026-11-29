import 'server-only';
import { sql } from './db';

/**
 * First-party product analytics (no third-party trackers). Events since the pivot:
 *   page_view, signup, buddy_created, buddy_quip, purchase (credits/merch), admin_action.
 */
export type AnalyticsEvent =
  | 'page_view'
  | 'purchase'
  | 'signup'
  /** the buddy */
  | 'buddy_created'
  | 'buddy_quip'
  /** admin mutations (audit trail): props = { action, adminId, target… } */
  | 'admin_action';

export const CLIENT_EVENTS: AnalyticsEvent[] = ['page_view'];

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
