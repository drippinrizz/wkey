/**
 * Dev-only catalog auto-sync: on every `next dev` boot, upsert the code catalog
 * (packages/templates/src/catalog) into the DB with the same idempotent seed the
 * `npm run db:seed` script uses, so new templates/products show up without a manual
 * seed step. Never deletes; existing products keep admin edits (no --force here).
 *
 * Production is untouched: deploys keep running `npm run db:seed` as a release step.
 * Escape hatch: WKEY_DEV_SEED=0 skips the sync.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NODE_ENV !== 'development') return;
  if (process.env.WKEY_DEV_SEED === '0') return;
  const url = process.env.DATABASE_URL;
  if (!url) return;
  try {
    const [{ default: postgres }, { seedCatalog }, { CATALOG }] = await Promise.all([
      import('postgres'),
      import('../../../scripts/seed-lib'),
      import('@wkey/templates/catalog'),
    ]);
    const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10, onnotice: () => {} });
    try {
      const s = await seedCatalog(sql, CATALOG);
      const inserted = s.categories.inserted + s.templates.inserted + s.products.inserted;
      console.log(
        inserted
          ? `[dev-seed] catalog synced: +${s.templates.inserted} templates, +${s.products.inserted} products, +${s.categories.inserted} categories`
          : `[dev-seed] catalog in sync (${CATALOG.templates.length} templates, ${CATALOG.products.length} products)`,
      );
    } finally {
      await sql.end();
    }
  } catch (err) {
    console.warn('[dev-seed] catalog sync skipped:', err instanceof Error ? err.message : err);
  }
}
