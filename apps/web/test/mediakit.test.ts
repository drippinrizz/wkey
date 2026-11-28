import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCanvas } from '@napi-rs/canvas';
import { sql } from '@/server/db';
import { createKit, deleteKit, getKitForPdf, getOwnedKit, getPublishedKitBySlug, listKits, updateKit } from '@/server/media-kits';
import { renderKitPdf } from '@/server/media-kits/pdf';
import { Audience, KitSlug, MediaKitData, EMPTY_KIT, PlatformStats, MEDIA_KIT_LAYOUTS } from '@/lib/media-kit/schema';
import { buildKitView } from '@/lib/media-kit/present';
import { outreachTemplates } from '@/lib/media-kit/outreach';
import { ANALYTICS_SOURCES, mergeImportedStats } from '@/lib/media-kit/sources';

const run = Math.random().toString(36).slice(2, 8);
const BRAND = { colors: { primary: '#C6FF3D', secondary: '#F2F2EE', accent: '#FF4D2E', background: '#0B0B0C', text: '#F2F2EE' }, fonts: { display: 'Anton', body: 'Inter Tight' } };

async function makeUser(tag: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`insert into auth.users (email) values (${`${tag}-${run}@kit.test`}) returning id`;
  return u.id;
}

/** Extract text with pdf.js — proves the text is real, selectable text (not outlines or images). */
async function pdfText(bytes: Uint8Array): Promise<{ pages: number; text: string }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
  }
  return { pages: doc.numPages, text };
}

const FULL = MediaKitData.parse({
  title: 'Test kit',
  layout: 'dark-editorial',
  identity: { displayName: 'Night Owl', handle: '@nightowl_test', tagline: 'Late-night tactical shooters', bio: 'Calm, coaching-first streams.', location: 'Toronto', languages: ['English'] },
  platforms: [
    { platform: 'twitch', handle: 'nightowl', followers: 48200, avgLiveViewers: 610, asOf: '2026-11-20' },
    { platform: 'youtube', handle: '@owl', followers: null, avgViewsPerVideo: null },
  ],
  audience: { age: [{ label: '18–24', percent: 41 }], gender: [{ label: 'Men', percent: 78 }], countries: [{ label: 'Canada', percent: 21 }], interests: ['FPS'] },
  categories: ['Valorant'],
  partnerships: [{ brand: 'Example Co.', campaign: 'Launch', deliverables: '2 streams', outcome: '' }],
  rates: { currency: 'USD', items: [{ deliverable: 'Sponsored stream', platform: 'twitch', price: 900 }, { deliverable: 'Short', price: null }], packages: [{ name: 'Launch week', price: 3200 }], terms: 'Net 15', opportunities: ['Integrations'] },
  contact: { email: 'biz@owl.example', inquiriesUrl: 'https://owl.example/biz' },
});

let owner: string;
let other: string;

beforeAll(async () => {
  owner = await makeUser('owner');
  other = await makeUser('other');
});

afterAll(async () => {
  await sql`delete from auth.users where email like ${`%-${run}@kit.test`}`;
  await sql.end();
});

describe('media kit validation', () => {
  it('validates demographics: each value 0–100 and each group ≤ 100 total', () => {
    expect(Audience.safeParse({ age: [{ label: '18–24', percent: 60 }, { label: '25–34', percent: 40 }] }).success).toBe(true);
    expect(Audience.safeParse({ age: [{ label: '18–24', percent: 60 }, { label: '25–34', percent: 41 }] }).success).toBe(false);
    expect(Audience.safeParse({ gender: [{ label: 'Men', percent: 101 }] }).success).toBe(false);
    expect(Audience.safeParse({ gender: [{ label: 'Men', percent: -1 }] }).success).toBe(false);
    expect(Audience.safeParse({ countries: [{ label: 'US', percent: 70 }, { label: 'CA', percent: 31 }] }).success).toBe(false);
    expect(Audience.safeParse({ age: [{ label: '18–24', percent: 10 }, { label: '18–24', percent: 10 }] }).success).toBe(false);
    expect(Audience.safeParse({ age: [{ label: '9–12', percent: 10 }] }).success).toBe(false);
  });

  it('rejects negative and absurd stats, accepts null (not provided)', () => {
    const ok = PlatformStats.parse({ platform: 'twitch' });
    expect(ok.followers).toBeNull();
    expect(ok.engagementRate).toBeNull();
    expect(PlatformStats.safeParse({ platform: 'twitch', followers: -10 }).success).toBe(false);
    expect(PlatformStats.safeParse({ platform: 'twitch', followers: 1.5 }).success).toBe(false);
    expect(PlatformStats.safeParse({ platform: 'twitch', followers: 9e12 }).success).toBe(false);
    expect(PlatformStats.safeParse({ platform: 'twitch', engagementRate: 140 }).success).toBe(false);
    expect(PlatformStats.safeParse({ platform: 'twitch', hoursPerMonth: 800 }).success).toBe(false);
    expect(PlatformStats.safeParse({ platform: 'twitch', url: 'javascript:alert(1)' }).success).toBe(false);
    expect(MediaKitData.safeParse({ rates: { items: [{ deliverable: 'x', price: -1 }] } }).success).toBe(false);
    expect(MediaKitData.safeParse({ identity: { image: 'https://evil.example/x.png' } }).success).toBe(false);
  });

  it('validates slugs', () => {
    expect(KitSlug.safeParse('night-owl').success).toBe(true);
    expect(KitSlug.safeParse('ab').success).toBe(false);
    expect(KitSlug.safeParse('-owl').success).toBe(false);
    expect(KitSlug.safeParse('owl--x').success).toBe(false);
    expect(KitSlug.safeParse('admin').success).toBe(false);
    expect(KitSlug.safeParse('Night_Owl').success).toBe(false);
  });
});

describe('no-fabrication rule', () => {
  it('an empty kit has no numbers anywhere', () => {
    const view = buildKitView(EMPTY_KIT, { updatedAt: new Date('2026-11-28T00:00:00Z') });
    expect(view.platforms).toEqual([]);
    expect(view.audience).toBeNull();
    expect(view.rates).toBeNull();
    expect(view.contact).toBeNull();
    expect(view.provenance).toBe('Numbers are self-reported by the creator. Last updated Nov 28, 2026.');
  });

  it('omits empty stats and keeps only what the creator entered', () => {
    const view = buildKitView(FULL, { updatedAt: new Date() });
    const twitch = view.platforms.find((p) => p.platform === 'twitch')!;
    expect(twitch.stats.map((s) => s.key)).toEqual(['followers', 'avgLiveViewers']);
    expect(twitch.stats[0].value).toBe('48.2K');
    const yt = view.platforms.find((p) => p.platform === 'youtube')!;
    expect(yt.stats).toEqual([]);
    expect(view.rates!.items[1].price).toBe('On request');
    const all = JSON.stringify(view);
    expect(all).not.toMatch(/"value":"0"/);
    // outreach templates never mention stats that weren't entered
    const t = outreachTemplates(view, { brandName: 'Acme', contactName: '', campaign: 'Headset', kitUrl: '' });
    expect(t).toHaveLength(4);
    expect(t[0].body).toContain('48.2K followers');
    expect(t[0].body).not.toMatch(/YouTube: /);
    expect(t[0].body).toContain('start at $900');
    // reads like a person wrote it: no em dashes, no filler openers
    for (const x of t) {
      expect(`${x.subject}\n${x.body}`).not.toContain('—');
      expect(x.body).not.toMatch(/hope this (email )?finds you/i);
    }
  });

  it('ships no analytics adapters until authenticated integrations exist', () => {
    expect(ANALYTICS_SOURCES).toHaveLength(0);
    const merged = mergeImportedStats(PlatformStats.parse({ platform: 'twitch', followers: 10 }), { platform: 'twitch', handle: '', url: '', avgLiveViewers: 5, fetchedAt: '2026-11-28T10:00:00Z', provenance: 'platform-verified' });
    expect(merged).toMatchObject({ followers: 10, avgLiveViewers: 5, avgViewsPerVideo: null, asOf: '2026-11-28' });
  });
});

describe('media kit PDF', () => {
  it('produces a valid PDF with real, selectable text in every layout', async () => {
    for (const layout of MEDIA_KIT_LAYOUTS) {
      const kit = buildKitView({ ...FULL, layout }, { updatedAt: new Date('2026-11-28T00:00:00Z') });
      const bytes = await renderKitPdf({ kit, brand: BRAND, image: null, kitUrl: 'https://wkeyclub.com/kit/night-owl', variant: 'kit' });
      expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
      expect(Buffer.from(bytes.subarray(bytes.length - 8)).toString()).toContain('%%EOF');
      const { pages, text } = await pdfText(bytes);
      expect(pages).toBeGreaterThanOrEqual(1);
      expect(pages).toBeLessThanOrEqual(3);
      expect(text).toContain('@nightowl_test');
      expect(text).toContain('48.2K');
      expect(text).toContain('self-reported by the creator');
      expect(text).toContain('Sponsored stream');
    }
  });

  it('embeds the profile image and renders a single-page rate card', async () => {
    const c = createCanvas(64, 64);
    const g = c.getContext('2d');
    g.fillStyle = '#ff4d2e';
    g.fillRect(0, 0, 64, 64);
    const png = await c.encode('png');
    const webp = await c.encode('webp');
    const kit = buildKitView(FULL, { updatedAt: new Date() });
    const withImg = await renderKitPdf({ kit, brand: BRAND, image: { bytes: png, mime: 'image/png' }, kitUrl: null, variant: 'kit' });
    const withWebp = await renderKitPdf({ kit, brand: BRAND, image: { bytes: webp, mime: 'image/webp' }, kitUrl: null, variant: 'kit' });
    expect(Buffer.from(withImg).includes('/Subtype /Image')).toBe(true);
    expect(Buffer.from(withWebp).includes('/Subtype /Image')).toBe(true);
    const card = await renderKitPdf({ kit, brand: BRAND, image: { bytes: png, mime: 'image/png' }, kitUrl: null, variant: 'rate-card' });
    const { pages, text } = await pdfText(card);
    expect(pages).toBe(1);
    expect(text).toContain('$900');
    expect(text).toContain('On request');
  });

  it('omits empty sections from the PDF', async () => {
    const sparse = MediaKitData.parse({ identity: { displayName: 'Sparse Creator', handle: 'sparse' }, platforms: [{ platform: 'twitch', handle: 'sparse' }] });
    const bytes = await renderKitPdf({ kit: buildKitView(sparse, { updatedAt: new Date() }), brand: BRAND, image: null, kitUrl: null, variant: 'kit' });
    const { text } = await pdfText(bytes);
    expect(text).toContain('@sparse');
    expect(text).not.toMatch(/followers/i);
    expect(text).not.toMatch(/audience/i);
    expect(text).not.toMatch(/sponsorship rates/i);
    expect(text).not.toMatch(/\b0\b(?! \/)/); // no zero stats invented
  });
});

describe('media kit persistence + access', () => {
  it('creates from the Brand Vault without numbers and scopes kits to their owner', async () => {
    await sql`insert into brand_profiles (user_id, is_default, data) values (${owner}, true, ${sql.json({ name: 'Owl', handle: `owl${run}`, socials: { twitch: 'owl', youtube: '@owl' } } as never)})`;
    const kit = await createKit(owner);
    expect(kit.data.identity.handle).toBe(`owl${run}`);
    expect(kit.data.platforms.map((p) => p.platform)).toEqual(['twitch', 'youtube']);
    expect(kit.data.platforms.every((p) => p.followers === null && p.avgLiveViewers === null && p.engagementRate === null)).toBe(true);
    expect(kit.published).toBe(false);
    expect((await listKits(other)).some((k) => k.id === kit.id)).toBe(false);
    await expect(getOwnedKit(other, kit.id)).rejects.toMatchObject({ status: 404 });
    await expect(updateKit(other, kit.id, { published: true })).rejects.toMatchObject({ status: 404 });
    await expect(deleteKit(other, kit.id)).rejects.toMatchObject({ status: 404 });
  });

  it('only exposes published kits publicly; PDFs are owner-only until published', async () => {
    const kit = await createKit(owner, { title: 'Access' });
    expect(await getPublishedKitBySlug(kit.slug)).toBeNull();
    expect(await getKitForPdf(kit.id, other)).toBeNull();
    expect(await getKitForPdf(kit.id, null)).toBeNull();
    expect(await getKitForPdf(kit.id, owner)).not.toBeNull();
    await expect(updateKit(owner, kit.id, { data: { ...FULL, audience: { age: [{ label: '18–24', percent: 90 }, { label: '25–34', percent: 20 }] } } })).rejects.toMatchObject({ status: 400 });
    await updateKit(owner, kit.id, { data: FULL, published: true });
    const pub = await getPublishedKitBySlug(kit.slug);
    expect(pub?.data.identity.handle).toBe('nightowl_test');
    expect(await getKitForPdf(kit.id, null)).not.toBeNull();
    // profile images are served via a signed proxy URL — never a storage key (which contains the owner id)
    const assetId = crypto.randomUUID();
    await sql`insert into user_assets (id, user_id, kind, storage_key, mime) values (${assetId}, ${owner}, 'upload', ${`users/${owner}/uploads/${assetId}.png`}, 'image/png')`;
    const withImg = await updateKit(owner, kit.id, { data: { ...FULL, identity: { ...FULL.identity, image: `asset://${assetId}` } } });
    expect(withImg.imageUrl).toMatch(new RegExp(`^/api/media-kits/${kit.id}/image\\?e=\\d+&s=`));
    expect(withImg.imageUrl).not.toContain(owner);
    // unpublish → gone from public lookup again
    await updateKit(owner, kit.id, { published: false });
    expect(await getPublishedKitBySlug(kit.slug)).toBeNull();
  });

  it('enforces slug uniqueness and format', async () => {
    const a = await createKit(owner, { title: 'A' });
    const b = await createKit(owner, { title: 'B' });
    const slug = `owl-${run}`;
    await updateKit(owner, a.id, { slug });
    await expect(updateKit(owner, b.id, { slug })).rejects.toMatchObject({ status: 409 });
    await expect(updateKit(owner, b.id, { slug: 'Bad Slug!' })).rejects.toMatchObject({ status: 400 });
    await expect(updateKit(owner, b.id, { data: { identity: { image: `asset://${crypto.randomUUID()}` } } })).rejects.toMatchObject({ status: 400 });
  });
});
