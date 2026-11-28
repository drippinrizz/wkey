import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MAX_PROJECT_BYTES, newProjectDocument } from '@wkey/templates';
import { sql } from '@/server/db';
import { storage } from '@/server/storage';
import { HttpError } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { createProject, deleteProject, getProject, listProjects, updateProject } from '@/server/studio/projects';
import { requestExport, getExportStatus, authorizeClientExport, EXPORT_DAILY_LIMIT } from '@/server/studio/exports';
import { createUpload, completeUpload, inspectImage, UploadBody, assetSignedUrl } from '@/server/studio/uploads';
import { classifyImageSrc, claimNextJob, processClaimedJob, readPublicAsset, resolvePublicDir } from '@/server/studio/export-core';
import { sniffImage } from '@/server/studio/image-sniff';
import { saveBrandVault, generateKit } from '@/server/studio/brand-kit';
import { seedStudioFixtures } from './fixtures/seed-studio';
import { makeImage, makeUser } from './studio-helpers';

let productId: string;
let alice: SessionUser;
let bob: SessionUser;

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

async function readyAsset(user: SessionUser): Promise<string> {
  const png = await makeImage('png');
  const { assetId } = await createUpload(user.id, { filename: 'a.png', contentType: 'image/png', bytes: png.length, purpose: 'upload' });
  const [row] = await sql<{ storage_key: string }[]>`select storage_key from user_assets where id = ${assetId}`;
  await storage().put(row.storage_key, png, 'image/png');
  await completeUpload(user.id, assetId);
  return assetId;
}

beforeAll(async () => {
  ({ productId } = await seedStudioFixtures(sql));
  alice = await makeUser('alice');
  bob = await makeUser('bob');
});

afterAll(async () => {
  await sql.end();
});

describe('projects: ownership + validation', () => {
  it('creates, reads, renames and soft-deletes for the owner only', async () => {
    const { id } = await createProject(alice, { templateId: 'thumb-breach-fixture' });
    const p = await getProject(alice.id, id);
    expect(p.templateId).toBe('thumb-breach-fixture');
    expect(p.tool).toBe('thumbnail');
    expect(p.document.artboardId).toBe('main');

    await expectHttp(getProject(bob.id, id), 404);
    await expectHttp(updateProject(bob, id, { name: 'stolen' }), 404);
    await expectHttp(deleteProject(bob.id, id), 404);
    await expectHttp(getProject(alice.id, 'not-a-uuid'), 404);

    const renamed = await updateProject(alice, id, { name: 'My thumb' });
    expect(renamed.name).toBe('My thumb');
    expect((await listProjects(alice.id)).some((x) => x.id === id)).toBe(true);
    expect((await listProjects(bob.id)).some((x) => x.id === id)).toBe(false);

    await deleteProject(alice.id, id);
    await expectHttp(getProject(alice.id, id), 404);
  });

  it('rejects unknown/draft templates, foreign documents, invalid and oversized documents', async () => {
    await expectHttp(createProject(alice, { templateId: 'does-not-exist' }), 404);
    const { id } = await createProject(alice, { templateId: 'thumb-breach-fixture' });
    const foreign = newProjectDocument('screen-signal-fixture', 1, 'main');
    await expectHttp(updateProject(alice, id, { document: foreign }), 400);
    await expectHttp(updateProject(alice, id, { document: { templateId: 'thumb-breach-fixture', nope: true } }), 400);
    const huge = newProjectDocument('thumb-breach-fixture', 1, 'main', { title: 'x'.repeat(MAX_PROJECT_BYTES) });
    await expectHttp(updateProject(alice, id, { document: huge }), 413);
    const badLayer = newProjectDocument('thumb-breach-fixture', 1, 'main');
    badLayer.artboards.main = { overrides: {}, removed: [], added: [{ id: 'grid', type: 'shape', shape: 'rect', x: 0, y: 0, width: 1, height: 1 } as never] };
    await expectHttp(updateProject(alice, id, { document: badLayer }), 400);
    // valid edit round-trips; unknown artboards are dropped
    const ok = newProjectDocument('thumb-breach-fixture', 1, 'main', { title: 'HELLO' });
    (ok.artboards as Record<string, unknown>).ghost = { overrides: {}, added: [], removed: [] };
    await updateProject(alice, id, { document: ok });
    const p = await getProject(alice.id, id);
    expect(p.document.fields.title).toBe('HELLO');
    expect(p.document.artboards.ghost).toBeUndefined();
  });
});

describe('exports: authorization', () => {
  it('exports a free template and returns a signed download', async () => {
    const { id } = await createProject(alice, { templateId: 'thumb-breach-fixture' });
    const res = await requestExport(alice, { projectId: id, format: 'png', scale: 4 });
    expect(res.status).toBe('succeeded');
    expect(res.downloadUrl).toContain('/api/storage/users/');
    // scale clamped to template.maxExportScale (2)
    expect(res.width).toBe(2560);
    const [job] = await sql<{ scale: string; render_ms: number; output_pixels: string; input: { document: unknown } }[]>`select scale, render_ms, output_pixels, input from export_jobs where id = ${res.jobId}`;
    expect(Number(job.scale)).toBe(2);
    expect(Number(job.output_pixels)).toBe(2560 * 1440);
    expect(job.input.document).toBeTruthy();
    const status = await getExportStatus(alice.id, res.jobId);
    expect(status.status).toBe('succeeded');
    await expectHttp(getExportStatus(bob.id, res.jobId), 404);
    await expectHttp(requestExport(bob, { projectId: id, format: 'png' }), 404);
  });

  it('premium without entitlement → 402 with unlock products; entitled → ok', async () => {
    const { id } = await createProject(alice, { templateId: 'close-curtain-fixture' });
    const err = await expectHttp(requestExport(alice, { projectId: id, format: 'png' }), 402, 'payment_required');
    const unlock = (err.details as { unlockProducts: { slug: string }[] }).unlockProducts;
    expect(unlock.map((u) => u.slug)).toContain('curtain-call-fixture');
    await expectHttp(authorizeClientExport(alice, { projectId: id, format: 'webm' }), 402);

    await sql`insert into entitlements (user_id, product_id, source) values (${alice.id}, ${productId}, 'grant') on conflict do nothing`;
    const res = await requestExport(alice, { projectId: id, format: 'png', artboardId: 'vertical' });
    expect(res.status).toBe('succeeded');
    expect(res.height).toBe(1920);
    const auth = await authorizeClientExport(alice, { projectId: id, format: 'webm' });
    expect(auth.ok).toBe(true);
    expect(auth.token).toContain('.');
  });

  it('refuses another user’s asset and external URLs (never fetched)', async () => {
    const bobAsset = await readyAsset(bob);
    const { id } = await createProject(alice, { templateId: 'thumb-breach-fixture' });
    await updateProject(alice, id, { document: newProjectDocument('thumb-breach-fixture', 1, 'main', { photo: `asset://${bobAsset}` }) });
    const e1 = await expectHttp(requestExport(alice, { projectId: id, format: 'png' }), 422, 'image_refused');
    expect(JSON.stringify(e1.details)).toContain('asset not found');
    await expectHttp(assetSignedUrl(alice.id, bobAsset), 404);

    await updateProject(alice, id, { document: newProjectDocument('thumb-breach-fixture', 1, 'main', { photo: 'http://169.254.169.254/latest/meta-data' }) });
    const e2 = await expectHttp(requestExport(alice, { projectId: id, format: 'png' }), 422, 'image_refused');
    expect(JSON.stringify(e2.details)).toContain('external');

    // own asset is fine
    const mine = await readyAsset(alice);
    await updateProject(alice, id, { document: newProjectDocument('thumb-breach-fixture', 1, 'main', { photo: `asset://${mine}` }) });
    expect((await requestExport(alice, { projectId: id, format: 'jpg' })).status).toBe('succeeded');
  });

  it('classifies image sources and blocks path traversal', async () => {
    expect(classifyImageSrc('asset://00000000-0000-4000-8000-000000000000').kind).toBe('asset');
    expect(classifyImageSrc('/template-assets/a/b.png').kind).toBe('static');
    for (const bad of ['https://evil.test/x.png', '//evil.test/x.png', 'file:///etc/passwd', 'data:image/png;base64,AAAA', '/template-assets/../../.env', '/template-assets/%2e%2e/x.png', '/fonts/anton-400.ttf', '/template-assets/x.svg']) {
      expect(classifyImageSrc(bad).kind).toBe('refused');
    }
    expect(await readPublicAsset(resolvePublicDir(), '/template-assets/../../package.json')).toBeNull();
  });

  it('rejects unsupported formats and enforces the daily quota', async () => {
    const { id } = await createProject(alice, { templateId: 'overlay-hairline-fixture' });
    await expectHttp(requestExport(alice, { projectId: id, format: 'jpg' }), 400);
    const carol = await makeUser('carol');
    const { id: pid } = await createProject(carol, { templateId: 'overlay-hairline-fixture' });
    for (let i = 0; i < EXPORT_DAILY_LIMIT; i++) {
      await sql`insert into export_jobs (user_id, template_id, artboard_id, format, status, input) values (${carol.id}, 'overlay-hairline-fixture', 'main', 'png', 'succeeded', '{}')`;
    }
    await expectHttp(requestExport(carol, { projectId: pid, format: 'png' }), 429, 'quota_exceeded');
  });

  it('screen sets: forceSelect renders an option with its presets; unknown option → 400', async () => {
    const { id } = await createProject(alice, { templateId: 'screen-signal-fixture' });
    await updateProject(alice, id, { document: newProjectDocument('screen-signal-fixture', 1, 'main', { headline: 'CUSTOM' }) });
    const res = await requestExport(alice, { projectId: id, format: 'png', forceSelect: { key: 'screen', value: 'brb' } });
    expect(res.status).toBe('succeeded');
    const [job] = await sql<{ input: { forceFields: Record<string, unknown> } }[]>`select input from export_jobs where id = ${res.jobId}`;
    expect(job.input.forceFields).toMatchObject({ screen: 'brb', headline: 'BE RIGHT BACK' });
    await expectHttp(requestExport(alice, { projectId: id, format: 'png', forceSelect: { key: 'screen', value: 'hacked' } }), 400);
  });

  it('worker path drains queued jobs with skip-locked claiming', async () => {
    const { id } = await createProject(alice, { templateId: 'banner-ledger-fixture' });
    const doc = (await getProject(alice.id, id)).document;
    const [job] = await sql<{ id: string }[]>`
      insert into export_jobs (user_id, project_id, template_id, artboard_id, format, scale, status, input)
      values (${alice.id}, ${id}, 'banner-ledger-fixture', 'twitch', 'webp', 1, 'queued', ${sql.json({ document: doc, templateVersion: 1, brand: null } as never)})
      returning id`;
    let claimed;
    while ((claimed = await claimNextJob(sql))) {
      const done = await processClaimedJob({ sql, storage: storage(), publicDir: resolvePublicDir() }, claimed);
      if (done.id === job.id) {
        expect(done.status).toBe('succeeded');
        break;
      }
    }
    const [row] = await sql<{ status: string; output_asset_id: string }[]>`select status, output_asset_id from export_jobs where id = ${job.id}`;
    expect(row.status).toBe('succeeded');
    const [asset] = await sql<{ kind: string; mime: string; user_id: string }[]>`select kind, mime, user_id from user_assets where id = ${row.output_asset_id}`;
    expect(asset).toMatchObject({ kind: 'export', mime: 'image/webp', user_id: alice.id });
  });
});

describe('uploads: validation', () => {
  it('sniffs magic bytes and dimensions for png / jpeg / webp', async () => {
    for (const f of ['png', 'jpeg', 'webp'] as const) {
      const s = sniffImage(await makeImage(f, 120, 70));
      expect(s).toMatchObject({ mime: `image/${f}`, width: 120, height: 70 });
    }
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffImage(Buffer.from('GIF89a................'))).toBeNull();
  });

  it('only accepts png/jpeg/webp ≤ 15 MB in the reservation', () => {
    expect(UploadBody.safeParse({ filename: 'x.svg', contentType: 'image/svg+xml', bytes: 10 }).success).toBe(false);
    expect(UploadBody.safeParse({ filename: 'x.gif', contentType: 'image/gif', bytes: 10 }).success).toBe(false);
    expect(UploadBody.safeParse({ filename: 'x.png', contentType: 'image/png', bytes: 16 * 1024 * 1024 }).success).toBe(false);
    expect(UploadBody.safeParse({ filename: 'x.png', contentType: 'image/png', bytes: 1000 }).success).toBe(true);
  });

  it('rejects content that does not match the declared type and deletes it', async () => {
    const jpeg = await makeImage('jpeg');
    expect('problem' in (await inspectImage(jpeg, 'image/png'))).toBe(true);
    const { assetId } = await createUpload(alice.id, { filename: 'fake.png', contentType: 'image/png', bytes: 100, purpose: 'upload' });
    const [row] = await sql<{ storage_key: string }[]>`select storage_key from user_assets where id = ${assetId}`;
    await storage().put(row.storage_key, Buffer.from('<?php echo "hi"; ?>'.repeat(10)), 'image/png');
    await expectHttp(completeUpload(alice.id, assetId), 422, 'invalid_image');
    const [after] = await sql<{ status: string }[]>`select status from user_assets where id = ${assetId}`;
    expect(after.status).toBe('rejected');
    expect(await storage().get(row.storage_key)).toBeNull();
    await expectHttp(completeUpload(bob.id, assetId), 404);
  });

  it('accepts a real image and records its dimensions', async () => {
    const id = await readyAsset(alice);
    const [row] = await sql<{ status: string; width: number; height: number }[]>`select status, width, height from user_assets where id = ${id}`;
    expect(row).toMatchObject({ status: 'ready', width: 64, height: 48 });
    expect((await assetSignedUrl(alice.id, id)).url).toContain('t=');
  });
});

describe('brand vault', () => {
  it('validates image refs and generates a style kit', async () => {
    await expect(saveBrandVault(alice.id, { logoUrl: 'https://evil.test/logo.png' })).rejects.toBeInstanceOf(HttpError);
    const asset = await readyAsset(bob);
    await expect(saveBrandVault(alice.id, { avatarUrl: `asset://${asset}` })).rejects.toBeInstanceOf(HttpError);
    const saved = await saveBrandVault(alice.id, { name: 'Night Owl', handle: 'nightowl', colors: { primary: '#FF00AA' } });
    expect(saved.colors.primary).toBe('#FF00AA');
    expect(saved.colors.background).toBe(''); // unset = template keeps its palette
    const kit = await generateKit(alice, 'tactical');
    expect(kit.kinds).toContain('thumbnail');
    await expectHttp(generateKit(alice, 'not-a-style'), 400);
  });
});
