import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';

export const ProfilePatch = z
  .object({
    displayName: z
      .string()
      .trim()
      .max(60, 'Keep it under 60 characters')
      .transform((v) => (v.length ? v : null))
      .nullable(),
    marketingOptIn: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export interface Profile {
  id: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  marketingOptIn: boolean;
  createdAt: Date;
}

type Row = { id: string; email: string | null; display_name: string | null; avatar_url: string | null; marketing_opt_in: boolean; created_at: Date };
const map = (r: Row): Profile => ({ id: r.id, email: r.email, displayName: r.display_name, avatarUrl: r.avatar_url, marketingOptIn: r.marketing_opt_in, createdAt: r.created_at });

export async function getProfile(userId: string): Promise<Profile | null> {
  const [r] = await sql<Row[]>`select id, email::text as email, display_name, avatar_url, marketing_opt_in, created_at from profiles where id = ${userId}`;
  return r ? map(r) : null;
}

export async function updateProfile(userId: string, patch: z.infer<typeof ProfilePatch>): Promise<Profile> {
  const setName = patch.displayName !== undefined;
  const setOptIn = patch.marketingOptIn !== undefined;
  const [r] = await sql<Row[]>`
    update profiles set
      display_name = case when ${setName} then ${patch.displayName ?? null}::text else display_name end,
      marketing_opt_in = case when ${setOptIn} then ${patch.marketingOptIn ?? false}::boolean else marketing_opt_in end
    where id = ${userId}
    returning id, email::text as email, display_name, avatar_url, marketing_opt_in, created_at`;
  return map(r);
}
