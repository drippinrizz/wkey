/**
 * `npm run db:seed` — idempotent catalog seed (categories, templates, products, bundles, demo promo codes).
 * `npm run db:seed -- --force` also overwrites existing seeded rows from code (prices, copy, status).
 * Never deletes rows; admin-created rows are untouched. See scripts/seed-lib.ts for the full policy.
 */
import postgres from 'postgres';
import { CATALOG } from '@wkey/templates/catalog';
// @ts-expect-error - plain JS helper without types
import { loadEnv } from './env.mjs';
import { seedCatalog } from './seed-lib';

loadEnv();
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');

const force = process.argv.includes('--force');
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

try {
  const summary = await seedCatalog(sql, CATALOG, { force, log: (m) => console.log(`  · ${m}`) });
  console.log(`seeded catalog${force ? ' (force)' : ''}:`);
  console.log(`  categories   +${summary.categories.inserted} ~${summary.categories.updated}`);
  console.log(`  templates    +${summary.templates.inserted} ~${summary.templates.updated} (kept newer: ${summary.templates.skipped})`);
  console.log(`  products     +${summary.products.inserted} ~${summary.products.updated} (kept existing: ${summary.products.skipped})`);
  console.log(`  links        +${summary.productTemplates} product→template, +${summary.bundleItems} bundle items`);
  console.log(`  promo codes  +${summary.promoCodes.inserted} ~${summary.promoCodes.updated}`);
  if (!CATALOG.templates.length) console.log('  (catalog is empty — templates/products are authored in packages/templates/src/catalog)');
} catch (err) {
  console.error('seed failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
