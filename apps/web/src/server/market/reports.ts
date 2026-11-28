import 'server-only';
import { z } from 'zod';
import { sql } from '@/server/db';
import { rateLimit } from '@/server/rate-limit';
import { notFound } from '@/server/http';

export const REPORT_REASONS = ['stolen_content', 'malware', 'misleading', 'inappropriate', 'other'] as const;

export const ReportBody = z.object({
  reason: z.enum(REPORT_REASONS),
  description: z.string().trim().max(2000).default(''),
});

export async function fileReport(userId: string, productId: string, body: z.infer<typeof ReportBody>): Promise<{ id: string }> {
  await rateLimit(`reports:${userId}`, 5, 86400);
  const [product] = await sql<{ id: string }[]>`select id from products where id = ${productId} and status = 'published'`;
  if (!product) throw notFound('Product');
  const [row] = await sql<{ id: string }[]>`
    insert into product_reports (product_id, reporter_id, reason, description)
    values (${productId}, ${userId}, ${body.reason}, ${body.description})
    returning id`;
  return { id: row.id };
}
