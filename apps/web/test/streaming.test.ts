import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { newProjectDocument } from '@wkey/templates';
import { registerNodeFonts, renderToBuffer } from '@wkey/renderer/node';
import { sql } from '@/server/db';
import { upsertTemplate } from '@/server/templates';
import {
  createSource,
  deleteSource,
  getOwnedSource,
  getPublicSource,
  getSourceAsset,
  listSources,
  rotateSourceToken,
  updateLiveData,
  updateSource,
} from '@/server/sources';
import { WIDGET_TYPES, WidgetConfig, defaultWidgetConfig, LiveDataUpdate } from '@/lib/widgets/schema';
import { WIDGET_SIZES, widgetArtboard, widgetRenderData } from '@/lib/widgets/artboard';
import { applyBrand, applyPreset } from '@/lib/widgets/presets';
import { zonedLocalToUtc } from '@/lib/widgets/time';
import { GET as publicGet } from '@/app/api/s/[token]/route';

const FONTS_DIR = path.resolve(__dirname, '../public/fonts');
const run = Math.random().toString(36).slice(2, 8);

async function makeUser(tag: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${`${tag}-${run}@stream.test`}) returning id`;
  await sql`insert into profiles (id, email) values (${u.id}, ${`${tag}-${run}@stream.test`}) on conflict do nothing`;
  return u.id;
}

const ctx = (token: string) => ({ params: Promise.resolve({ token }) });
const req = (token: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3105/api/s/${token}`, { headers: { 'x-forwarded-for': `10.${run.length}.0.${Math.floor(Math.random() * 250)}`, ...headers } });

let owner: string;
let other: string;

beforeAll(async () => {
  owner = await makeUser('owner');
  other = await makeUser('other');
  registerNodeFonts(FONTS_DIR);
});

afterAll(async () => {
  await sql`delete from auth.users where email like ${`%-${run}@stream.test`}`;
  await sql`delete from templates where id = ${`e-test-src-${run}`}`;
  await sql.end();
});

describe('widget config schemas', () => {
  it('produces a valid default config for every widget type', () => {
    for (const t of WIDGET_TYPES) {
      const cfg = defaultWidgetConfig(t);
      expect(cfg.type).toBe(t);
      expect(WidgetConfig.safeParse(cfg).success).toBe(true);
    }
  });

  it('rejects bad values per type', () => {
    expect(WidgetConfig.safeParse({ type: 'countdown', minutes: 0 }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'countdown', mode: 'target', target: 'tomorrow' }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'countdown', timezone: 'Mars/Olympus' }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'goal-bar', target: -5 }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'social-rotator', intervalSec: 0.5 }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'event-ticker', items: Array(31).fill('x') }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'announcement', text: 'x'.repeat(141) }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'clock', style: { fontFamily: 'Comic Sans MS' } }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'clock', style: { textColor: 'red' } }).success).toBe(false);
    expect(WidgetConfig.safeParse({ type: 'nope' }).success).toBe(false);
    expect(LiveDataUpdate.safeParse({}).success).toBe(false);
    expect(LiveDataUpdate.safeParse({ goalCurrent: -1 }).success).toBe(false);
    expect(LiveDataUpdate.safeParse({ goalCurrent: 3, extra: 1 }).success).toBe(false);
  });

  it('applies style presets and brand colors', () => {
    const base = defaultWidgetConfig('countdown').style;
    const cyber = applyPreset(base, 'cyberpunk');
    expect(cyber.preset).toBe('cyberpunk');
    expect(cyber.fontFamily).toBe('Orbitron');
    const branded = applyBrand(base, { colors: { primary: '#ff0000', secondary: '#ffffff', accent: '#00ff00', background: '#101010', text: '#fafafa' }, fonts: { display: 'bebas neue', body: 'Inter Tight' } } as never);
    expect(branded.accentColor).toBe('#FF0000');
    expect(branded.plateColor).toBe('#101010');
    expect(branded.fontFamily).toBe('Bebas Neue');
    expect(WidgetConfig.safeParse({ type: 'countdown', style: branded }).success).toBe(true);
  });

  it('converts wall time in a timezone to an absolute instant (DST aware)', () => {
    expect(new Date(zonedLocalToUtc('2026-07-01T19:00', 'America/New_York')!).toISOString()).toBe('2026-07-01T23:00:00.000Z');
    expect(new Date(zonedLocalToUtc('2026-12-01T19:00', 'America/New_York')!).toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(new Date(zonedLocalToUtc('2026-12-01T09:30', 'Asia/Kolkata')!).toISOString()).toBe('2026-12-01T04:00:00.000Z');
    expect(zonedLocalToUtc('not a date', 'UTC')).toBeNull();
  });
});

describe('widget → artboard mapping', () => {
  it('renders every widget type server-side without throwing, at the recommended OBS size', async () => {
    const now = Date.parse('2026-11-28T12:00:00Z');
    for (const t of WIDGET_TYPES) {
      for (const plate of ['none', 'solid', 'glass'] as const) {
        const cfg = defaultWidgetConfig(t, { style: { plate } });
        const artboard = widgetArtboard(cfg, { brand: null });
        expect(artboard.width).toBe(WIDGET_SIZES[t].width);
        expect(artboard.transparent).toBe(true);
        expect(artboard.layers.some((l) => l.type === 'widget')).toBe(true);
        const { buffer, width, height } = await renderToBuffer(artboard, { now, time: 1234, data: widgetRenderData({ goalCurrent: 42 }, now - 60_000) });
        expect(width).toBe(WIDGET_SIZES[t].width);
        expect(height).toBe(WIDGET_SIZES[t].height);
        expect(buffer.subarray(1, 4).toString()).toBe('PNG');
      }
    }
  });

  it('maps countdown target + timezone to an absolute ISO target and duration mode to minutes', () => {
    const target = widgetArtboard(WidgetConfig.parse({ type: 'countdown', mode: 'target', target: '2026-12-24T20:00', timezone: 'Europe/Berlin' }));
    const w = target.layers.find((l) => l.type === 'widget')!;
    expect((w as { config: Record<string, unknown> }).config.target).toBe('2026-12-24T19:00:00.000Z');
    const dur = widgetArtboard(WidgetConfig.parse({ type: 'countdown', mode: 'duration', minutes: 7 }));
    expect((dur.layers.find((l) => l.type === 'widget') as { config: Record<string, unknown> }).config.minutes).toBe(7);
  });

  it('uses Brand Vault socials for brand-sourced rotators', () => {
    const brand = { socials: { twitch: 'owl', youtube: '', kick: '', tiktok: '@owl', x: '', instagram: '', discord: '', website: '' } } as never;
    const ab = widgetArtboard(WidgetConfig.parse({ type: 'social-rotator', source: 'brand' }), { brand });
    expect((ab.layers.find((l) => l.type === 'widget') as unknown as { config: { items: string[] } }).config.items).toEqual(['Twitch  owl', 'TikTok  @owl']);
  });
});

describe('sources: ownership, rotation, public payload', () => {
  it('creates, lists and scopes widget sources to their owner', async () => {
    const s = await createSource(owner, { kind: 'widget', widgetType: 'goal-bar', config: { label: 'Subs', target: 50 } });
    expect(s.token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(s.url).toContain(`/s/${s.token}`);
    const mine = await listSources(owner);
    expect(mine.some((x) => x.id === s.id)).toBe(true);
    expect((await listSources(other)).some((x) => x.id === s.id)).toBe(false);
    await expect(getOwnedSource(other, s.id)).rejects.toMatchObject({ status: 404 });
    await expect(updateSource(other, s.id, { name: 'hijack' })).rejects.toMatchObject({ status: 404 });
    await expect(deleteSource(other, s.id)).rejects.toMatchObject({ status: 404 });
    await expect(rotateSourceToken(other, s.id)).rejects.toMatchObject({ status: 404 });
    await expect(updateLiveData(other, s.token, { goalCurrent: 9 })).rejects.toMatchObject({ status: 404 });
    // invalid config is rejected and not stored
    await expect(updateSource(owner, s.id, { config: { target: 0 } })).rejects.toMatchObject({ status: 400 });
    const updated = await updateSource(owner, s.id, { config: { label: 'Road to 50', target: 50 }, name: 'Goal' });
    expect(updated.config).toMatchObject({ type: 'goal-bar', label: 'Road to 50' });
  });

  it('updates live goal data atomically and clamps at zero', async () => {
    const s = await createSource(owner, { kind: 'widget', widgetType: 'goal-bar' });
    expect(await updateLiveData(owner, s.token, { goalIncrement: 5 })).toEqual({ goalCurrent: 5 });
    expect(await updateLiveData(owner, s.token, { goalIncrement: 1 })).toEqual({ goalCurrent: 6 });
    expect(await updateLiveData(owner, s.token, { goalIncrement: -100 })).toEqual({ goalCurrent: 0 });
    expect(await updateLiveData(owner, s.token, { goalCurrent: 42 })).toEqual({ goalCurrent: 42 });
    const pub = await getPublicSource(s.token);
    expect(pub?.payload.data).toEqual({ goalCurrent: 42 });
    const clock = await createSource(owner, { kind: 'widget', widgetType: 'clock' });
    await expect(updateLiveData(owner, clock.token, { goalCurrent: 1 })).rejects.toMatchObject({ status: 400 });
  });

  it('rotating the token invalidates the old URL immediately', async () => {
    const s = await createSource(owner, { kind: 'widget', widgetType: 'countdown' });
    expect(await getPublicSource(s.token)).not.toBeNull();
    const { token } = await rotateSourceToken(owner, s.id);
    expect(token).not.toBe(s.token);
    expect(await getPublicSource(s.token)).toBeNull();
    expect(await getPublicSource(token)).not.toBeNull();
    const oldRes = await publicGet(req(s.token), ctx(s.token));
    expect(oldRes.status).toBe(404);
    const newRes = await publicGet(req(token), ctx(token));
    expect(newRes.status).toBe(200);
  });

  it('disabled or unknown sources return 404 (page renders nothing)', async () => {
    const s = await createSource(owner, { kind: 'widget', widgetType: 'clock' });
    await updateSource(owner, s.id, { enabled: false });
    expect((await publicGet(req(s.token), ctx(s.token))).status).toBe(404);
    expect((await publicGet(req('does-not-exist-000000'), ctx('does-not-exist-000000'))).status).toBe(404);
    expect((await publicGet(req('../../etc'), ctx('../../etc'))).status).toBe(404);
  });

  it('public endpoint: CORS, no-store, ETag/304, and no owner data leaks', async () => {
    const s = await createSource(owner, { kind: 'widget', widgetType: 'social-rotator', config: { source: 'custom', items: ['Twitch  owl'] } });
    const res = await publicGet(req(s.token), ctx(s.token));
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const etag = res.headers.get('etag')!;
    expect(etag).toBeTruthy();
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.kind).toBe('widget');
    expect(body.config.items).toEqual(['Twitch  owl']);
    expect(text).not.toContain(owner);
    expect(text).not.toContain(s.id);
    expect(text).not.toContain('@stream.test');
    expect(Object.keys(body).sort()).toEqual(['brand', 'config', 'data', 'kind', 'updatedAt', 'watermark', 'widgetType']);
    const again = await publicGet(req(s.token, { 'if-none-match': etag }), ctx(s.token));
    expect(again.status).toBe(304);
    await updateSource(owner, s.id, { config: { source: 'custom', items: ['YouTube  owl'] } });
    const changed = await publicGet(req(s.token, { 'if-none-match': etag }), ctx(s.token));
    expect(changed.status).toBe(200);
  });

  it('overlay sources: ownership check, idempotent per project, signed asset map of the owner’s assets only', async () => {
    const tplId = `e-test-src-${run}`;
    await upsertTemplate({
      schemaVersion: 1,
      id: tplId,
      version: 1,
      kind: 'overlay',
      name: 'Src test',
      style: 'tactical',
      license: { tier: 'premium' },
      fields: [{ key: 'photo', label: 'Photo', type: 'image', default: '' }, { key: 'handle', label: 'Handle', type: 'text', bind: 'brand.handle', default: 'me' }],
      artboards: [
        {
          id: 'main', label: '1080p', width: 1920, height: 1080, aspect: '16:9', transparent: true,
          layers: [
            { id: 'img', type: 'image', src: { ref: 'photo' }, x: 0, y: 0, width: 200, height: 200 },
            { id: 'h', type: 'text', text: '@{{handle}}', fontFamily: 'Anton', fontSize: 40, fill: '#fff', x: 0, y: 300, width: 400, height: 60 },
            { id: 'cd', type: 'widget', widget: 'countdown', fontFamily: 'Anton', fontSize: 60, fill: '#fff', x: 0, y: 400, width: 300, height: 80, config: { minutes: 5 } },
          ],
        },
      ],
    });
    const assetId = crypto.randomUUID();
    const foreignAsset = crypto.randomUUID();
    await sql`insert into user_assets (id, user_id, kind, storage_key, mime) values (${assetId}, ${owner}, 'upload', ${`users/${owner}/uploads/${assetId}.png`}, 'image/png')`;
    await sql`insert into user_assets (id, user_id, kind, storage_key, mime) values (${foreignAsset}, ${other}, 'upload', ${`users/${other}/uploads/${foreignAsset}.png`}, 'image/png')`;
    const doc = newProjectDocument(tplId, 1, 'main', { photo: `asset://${assetId}` });
    const [p] = await sql<{ id: string }[]>`insert into projects (user_id, template_id, template_version, tool, name, document) values (${owner}, ${tplId}, 1, 'overlay-builder', 'Overlay', ${sql.json(doc as never)}) returning id`;
    // someone else's project is refused
    await expect(createSource(other, { kind: 'overlay', projectId: p.id })).rejects.toMatchObject({ status: 404 });
    // premium template the owner hasn't unlocked: can't go live in OBS
    await expect(createSource(owner, { kind: 'overlay', projectId: p.id })).rejects.toMatchObject({ status: 402 });
    const [prod] = await sql<{ id: string }[]>`insert into products (slug, name, kind, price_cents, status) values (${`e-src-prod-${run}`}, 'Src pack', 'template', 900, 'published') returning id`;
    await sql`insert into product_templates (product_id, template_id) values (${prod.id}, ${tplId})`;
    await sql`insert into entitlements (user_id, product_id, source) values (${owner}, ${prod.id}, 'grant')`;
    const a = await createSource(owner, { kind: 'overlay', projectId: p.id });
    const b = await createSource(owner, { kind: 'overlay', projectId: p.id });
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.id).toBe(a.id);
    expect(b.token).toBe(a.token);

    const pub = await getPublicSource(a.token);
    expect(pub).not.toBeNull();
    const payload = pub!.payload;
    if (payload.kind === 'widget') throw new Error('expected overlay');
    expect(payload.template.id).toBe(tplId);
    expect(payload.watermark).toBe(false); // premium, owner entitled
    expect(Object.keys(payload.assets)).toEqual([`asset://${assetId}`]);
    const json = JSON.stringify(payload);
    expect(json).not.toContain(owner); // storage keys (users/<uid>/…) never leave the server
    expect(json).not.toContain(p.id);

    // the signed asset URL is bound to the token; a foreign asset can't be fetched through it
    const url = new URL(payload.assets[`asset://${assetId}`], 'http://x');
    const e = url.searchParams.get('e');
    const sig = url.searchParams.get('s');
    expect(await getSourceAsset(a.token, foreignAsset, e, sig)).toBeNull();
    expect(await getSourceAsset(a.token, assetId, e, 'forged')).toBeNull();

    // a document pointing at someone else's asset gets no URL for it
    const evil = newProjectDocument(tplId, 1, 'main', { photo: `asset://${foreignAsset}` });
    await sql`update projects set document = ${sql.json(evil as never)} where id = ${p.id}`;
    const pub2 = await getPublicSource(a.token);
    expect(pub2!.payload.kind !== 'widget' && pub2!.payload.assets).toEqual({});

    // access revoked (refund) → the hosted source goes blank
    await sql`update entitlements set revoked_at = now() where user_id = ${owner} and product_id = ${prod.id}`;
    expect(await getPublicSource(a.token)).toBeNull();
  });
});
