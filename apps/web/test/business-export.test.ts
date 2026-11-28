import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { CATALOG } from '@wkey/templates/catalog';
import { sql } from '@/server/db';
import { storage } from '@/server/storage';
import { HttpError } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { createProject } from '@/server/studio/projects';
import { requestExport } from '@/server/studio/exports';
import { PDF_POINTS_PER_PX, pdfPageScale } from '@/server/studio/export-core';
import { makeUser } from './studio-helpers';

const DECK = 'deck-clean-partner';
const CAL = 'calendar-clean-planner';
let deckProductId: string;
let alice: SessionUser;

async function expectHttp(p: Promise<unknown>, status: number, code?: string) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).status).toBe(status);
    if (code) expect((e as HttpError).code).toBe(code);
    return e as HttpError;
  }
  throw new Error(`expected HTTP ${status}`);
}

/** Load the PDF a finished job produced, straight from storage. */
async function pdfOf(jobId: string) {
  const [row] = await sql<{ storage_key: string; mime: string; meta: { pages: number } }[]>`
    select a.storage_key, a.mime, a.meta from export_jobs j join user_assets a on a.id = j.output_asset_id where j.id = ${jobId}`;
  expect(row.mime).toBe('application/pdf');
  const bytes = await storage().get(row.storage_key);
  expect(bytes).toBeTruthy();
  return { pdf: await PDFDocument.load(bytes!), meta: row.meta };
}

beforeAll(async () => {
  for (const t of CATALOG.templates.filter((x) => x.id === DECK || x.id === CAL)) {
    await sql`
      insert into templates (id, version, kind, style, name, tier, status, definition, sort, published_at)
      values (${t.id}, ${t.version}, ${t.kind}, ${t.style}, ${t.name}, ${t.license.tier}, 'published', ${sql.json(t as never)}, 950, now())
      on conflict (id) do update set definition = excluded.definition, tier = excluded.tier, status = 'published', version = excluded.version`;
    await sql`
      insert into template_versions (template_id, version, definition) values (${t.id}, ${t.version}, ${sql.json(t as never)})
      on conflict (template_id, version) do update set definition = excluded.definition`;
  }
  const [p] = await sql<{ id: string }[]>`
    insert into products (slug, name, tagline, kind, price_cents, status, published_at, tool)
    values ('deck-pdf-fixture', 'Deck fixture', 'Deck', 'template', 2400, 'published', now(), 'business')
    on conflict (slug) do update set status = 'published' returning id`;
  deckProductId = p.id;
  await sql`insert into product_templates (product_id, template_id) values (${deckProductId}, ${DECK}) on conflict do nothing`;
  alice = await makeUser('pdf');
});

afterAll(async () => {
  await sql.end();
});

describe('multi-page PDF export', () => {
  it('scales pages to print quality within the pixel cap', () => {
    expect(pdfPageScale(1920, 1080)).toBeCloseTo(1.25);
    expect(pdfPageScale(1275, 1650)).toBeCloseTo(2400 / 1650);
    expect(pdfPageScale(4000, 3000)).toBe(1);
    // a huge artboard never exceeds the global pixel cap
    const s = pdfPageScale(8000, 8000);
    expect(8000 * 8000 * s * s).toBeLessThanOrEqual(3840 * 2160 * 2 + 1);
  });

  it('renders every artboard of a free template into one PDF, page size = artboard aspect', async () => {
    const { id } = await createProject(alice, { templateId: CAL });
    const res = await requestExport(alice, { projectId: id, format: 'pdf' });
    expect(res.status).toBe('succeeded');
    expect(res.downloadUrl).toContain('/api/storage/users/');
    const { pdf, meta } = await pdfOf(res.jobId);
    expect(pdf.getPageCount()).toBe(2);
    expect(meta.pages).toBe(2);
    const [month, week] = pdf.getPages().map((p) => p.getSize());
    expect(month.width).toBeCloseTo(1920 * PDF_POINTS_PER_PX);
    expect(month.height).toBeCloseTo(1080 * PDF_POINTS_PER_PX);
    expect(week.width).toBeCloseTo(1080 * PDF_POINTS_PER_PX);
    expect(week.height).toBeCloseTo(1920 * PDF_POINTS_PER_PX);
    const [job] = await sql<{ format: string; artboard_id: string; output_pixels: string; input: { artboardIds: string[] } }[]>`
      select format, artboard_id, output_pixels, input from export_jobs where id = ${res.jobId}`;
    expect(job.format).toBe('pdf');
    expect(job.artboard_id).toBe('all');
    expect(job.input.artboardIds).toEqual(['month', 'week']);
    // print quality: long edge ≥ 2400 px on every page
    expect(Number(job.output_pixels)).toBe(2400 * 1350 * 2);
  });

  it('exports a chosen subset of pages in the requested order, counted as one export', async () => {
    const { id } = await createProject(alice, { templateId: CAL });
    const before = (await sql<{ n: number }[]>`select count(*)::int as n from export_jobs where user_id = ${alice.id}`)[0].n;
    const res = await requestExport(alice, { projectId: id, format: 'pdf', artboardIds: ['week'] });
    const { pdf } = await pdfOf(res.jobId);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getSize().height).toBeCloseTo(1920 * PDF_POINTS_PER_PX);
    const after = (await sql<{ n: number }[]>`select count(*)::int as n from export_jobs where user_id = ${alice.id}`)[0].n;
    expect(after - before).toBe(1);
    await expectHttp(requestExport(alice, { projectId: id, format: 'pdf', artboardIds: ['nope'] }), 400);
  });

  it('enforces entitlements: premium deck → 402 until owned, then an 8-page PDF', async () => {
    const { id } = await createProject(alice, { templateId: DECK });
    const err = await expectHttp(requestExport(alice, { projectId: id, format: 'pdf' }), 402, 'payment_required');
    expect((err.details as { unlockProducts: { slug: string }[] }).unlockProducts.map((u) => u.slug)).toContain('deck-pdf-fixture');
    await sql`insert into entitlements (user_id, product_id, source) values (${alice.id}, ${deckProductId}, 'grant') on conflict do nothing`;
    const res = await requestExport(alice, { projectId: id, format: 'pdf' });
    expect(res.status).toBe('succeeded');
    const { pdf } = await pdfOf(res.jobId);
    expect(pdf.getPageCount()).toBe(8);
    for (const page of pdf.getPages()) {
      expect(page.getSize().width).toBeCloseTo(921.6);
      expect(page.getSize().height).toBeCloseTo(518.4);
    }
  }, 60_000);

  it('refuses PDF for templates that do not offer it', async () => {
    const [t] = await sql<{ id: string }[]>`select id from templates where status = 'published' and not (definition->'exportFormats' ? 'pdf') and tier = 'free' limit 1`;
    if (!t) return;
    const { id } = await createProject(alice, { templateId: t.id });
    await expectHttp(requestExport(alice, { projectId: id, format: 'pdf' }), 400);
  });
});
