import 'server-only';
import { z } from 'zod';
import { track } from '@/server/analytics';
import { badRequest } from '@/server/http';
import type { SessionUser } from '@/server/auth';

/**
 * Admin audit trail: every admin mutation is recorded as an `admin_action` analytics event
 * (props: action, admin id/email, target ids, small diff). Never throws.
 */
export async function logAdminAction(admin: Pick<SessionUser, 'id' | 'email'>, action: string, props: Record<string, unknown> = {}): Promise<void> {
  await track('admin_action', { action, adminEmail: admin.email, ...props }, { userId: admin.id, path: '/admin' });
}

/** Validate a dynamic route id that must be a uuid (avoids Postgres cast errors → 500). */
export function uuidParam(value: string, what = 'id'): string {
  const r = z.uuid().safeParse(value);
  if (!r.success) throw badRequest(`Invalid ${what}`);
  return r.data;
}
