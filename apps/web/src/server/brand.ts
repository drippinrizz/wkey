import 'server-only';
import { BrandProfileSchema, EMPTY_BRAND, type BrandProfile } from '@wkey/templates';
import { sql } from './db';

/** The user's default Brand Vault profile (parsed + defaulted). */
export async function getBrand(userId: string | null | undefined): Promise<BrandProfile> {
  if (!userId) return EMPTY_BRAND;
  const [row] = await sql<{ data: unknown }[]>`select data from brand_profiles where user_id = ${userId} and is_default`;
  const parsed = BrandProfileSchema.safeParse(row?.data ?? {});
  return parsed.success ? parsed.data : EMPTY_BRAND;
}

export async function saveBrand(userId: string, input: unknown): Promise<BrandProfile> {
  const brand = BrandProfileSchema.parse(input);
  await sql`
    insert into brand_profiles (user_id, is_default, data) values (${userId}, true, ${sql.json(brand as never)})
    on conflict (user_id) where is_default do update set data = excluded.data`;
  return brand;
}
