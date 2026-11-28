// Seed demo creator-market content: 2 creator stores, 7 listings (5 live, 1 pending, 1 rejected),
// 2 demo buyers with entitlements + reviews, so /market, /sell and /admin/market render with real rows.
// Idempotent: keyed on the demo emails/handles. Remove everything with: npx tsx scripts/seed-market-demo.ts --purge
// Demo users cannot sign in (no password, no identity). File rows are metadata only (no storage objects),
// which matches the current storage situation (R2 not configured yet).
import postgres from 'postgres';
// @ts-expect-error - plain JS helper
import { loadEnv } from './env.mjs';

loadEnv();
const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });

const DEMO_DOMAIN = 'market-demo.wkeyclub.local';

async function demoUser(name: string, display: string): Promise<string> {
  const email = `${name}@${DEMO_DOMAIN}`;
  const [existing] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  if (existing) return existing.id;
  const [u] = await sql<{ id: string }[]>`
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', ${email}, now(),
      '{"provider":"email","providers":["email"]}'::jsonb, ${sql.json({ full_name: display } as never)}, now(), now())
    returning id`;
  await sql`insert into profiles (id, email, display_name) values (${u.id}, ${email}, ${display}) on conflict (id) do update set display_name = excluded.display_name`;
  return u.id;
}

interface DemoListing {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  kind: 'asset_pack' | 'document';
  priceCents: number;
  review: 'approved' | 'pending_review' | 'rejected';
  rejectionReason?: string;
  preview: string;
  included: string[];
  files: { filename: string; mime: string; bytes: number }[];
}

async function listing(creatorId: string, l: DemoListing): Promise<string> {
  const status = l.review === 'approved' ? 'published' : 'draft';
  const media = [{ url: `/previews/${l.preview}`, alt: `${l.name} preview`, kind: 'image' }];
  const [p] = await sql<{ id: string }[]>`
    insert into products (slug, name, tagline, description, kind, price_cents, status, creator_id, review_status, rejection_reason,
      submitted_at, published_at, membership_included, included, media, license_type)
    values (${l.slug}, ${l.name}, ${l.tagline}, ${l.description}, ${l.kind}, ${l.priceCents}, ${status}, ${creatorId}, ${l.review},
      ${l.rejectionReason ?? null}, now() - interval '1 day', ${l.review === 'approved' ? sql`now()` : null}, false,
      ${l.included}, ${sql.json(media as never)}, 'standard')
    on conflict (slug) do update set
      name = excluded.name, tagline = excluded.tagline, description = excluded.description, price_cents = excluded.price_cents,
      status = excluded.status, review_status = excluded.review_status, rejection_reason = excluded.rejection_reason, media = excluded.media
    returning id`;
  await sql`delete from product_files where product_id = ${p.id} and storage_key like 'products/%/demo/%'`;
  for (const f of l.files) {
    await sql`insert into product_files (product_id, storage_key, filename, mime, bytes, status, uploaded_by)
      values (${p.id}, ${`products/${p.id}/demo/${f.filename}`}, ${f.filename}, ${f.mime}, ${f.bytes}, 'ready', ${creatorId})`;
  }
  return p.id;
}

async function review(productId: string, userId: string, rating: number, body: string) {
  await sql`insert into entitlements (user_id, product_id, source) values (${userId}, ${productId}, 'grant') on conflict (user_id, product_id) do nothing`;
  await sql`insert into product_reviews (product_id, user_id, rating, body) values (${productId}, ${userId}, ${rating}, ${body})
    on conflict (product_id, user_id) do update set rating = excluded.rating, body = excluded.body`;
}

async function purge() {
  const users = await sql<{ id: string }[]>`select id from auth.users where email like ${'%@' + DEMO_DOMAIN}`;
  const ids = users.map((u) => u.id);
  if (ids.length) {
    await sql`delete from product_reviews where user_id in ${sql(ids)}`;
    await sql`delete from entitlements where user_id in ${sql(ids)}`;
    await sql`delete from products where creator_id in ${sql(ids)}`;
    await sql`delete from creator_profiles where user_id in ${sql(ids)}`;
    await sql`delete from profiles where id in ${sql(ids)}`;
    await sql`delete from auth.users where id in ${sql(ids)}`;
  }
  console.log(`purged ${ids.length} demo users and their market content`);
}

async function seed() {
  const nova = await demoUser('nova', 'Nova');
  const pixel = await demoUser('pixelbyte', 'PixelByte');
  const buyerA = await demoUser('buyer-ash', 'Ash');
  const buyerB = await demoUser('buyer-rook', 'Rook');

  await sql`insert into creator_profiles (user_id, handle, store_name, bio, payout_email)
    values (${nova}, 'nova', 'Nova Overlays', 'Animated overlays and scene packs for cozy and cyberpunk streams. Everything is hand-made in After Effects and exported for OBS.', ${'nova@' + DEMO_DOMAIN})
    on conflict (user_id) do nothing`;
  await sql`insert into creator_profiles (user_id, handle, store_name, bio, payout_email)
    values (${pixel}, 'pixelbyte', 'PixelByte Studio', 'Pixel-art emotes, badges and sound packs. 10 years of game-jam art, now for your channel.', ${'pixelbyte@' + DEMO_DOMAIN})
    on conflict (user_id) do nothing`;

  const frogPack = await listing(pixel, {
    slug: 'demo-frog-emote-pack',
    name: 'Frog Mood Emote Pack',
    tagline: '12 pixel frogs for every chat mood',
    description:
      'Twelve hand-pixelled frog emotes covering hype, lurk, rage, love, sadge and more. Each emote ships as PNG at 28, 56 and 112 pixels plus the animated GIF versions, named to Twitch’s upload rules so you can drop them straight in. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 700,
    review: 'approved',
    preview: 'overlay-retro-playerone.webp',
    included: ['12 static emotes (PNG, 3 sizes)', '6 animated emotes (GIF)', 'Twitch-ready file names'],
    files: [
      { filename: 'frog-emotes-png.zip', mime: 'application/zip', bytes: 4_830_000 },
      { filename: 'frog-emotes-gif.zip', mime: 'application/zip', bytes: 9_210_000 },
      { filename: 'README.txt', mime: 'text/plain', bytes: 1800 },
    ],
  });

  const lofiOverlay = await listing(nova, {
    slug: 'demo-lofi-rain-overlay',
    name: 'Lofi Rain Overlay Set',
    tagline: 'Animated rain scenes for cozy streams',
    description:
      'A full cozy scene set: starting soon, BRB, ending and in-game frames with looping animated rain, window glow and subtle film grain. WebM with alpha for OBS 28+, plus static PNG fallbacks. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 1900,
    review: 'approved',
    preview: 'overlay-cozy-nook--scene.webp',
    included: ['4 animated scenes (WebM + alpha)', '4 static fallbacks (PNG)', 'OBS scene collection'],
    files: [
      { filename: 'lofi-rain-webm.zip', mime: 'application/zip', bytes: 48_000_000 },
      { filename: 'lofi-rain-png.zip', mime: 'application/zip', bytes: 12_400_000 },
      { filename: 'obs-scene-collection.json', mime: 'application/json', bytes: 22_000 },
    ],
  });

  const killcam = await listing(nova, {
    slug: 'demo-killcam-stinger-pack',
    name: 'Killcam Stinger Transitions',
    tagline: 'FPS stingers with impact frames',
    description:
      'Six stinger transitions built for FPS streams: killcam wipe, flash cut, shell drop, radar sweep, breach and a clean minimal cut. 60 fps WebM with alpha, 1080p and 1440p renders, with a silent set and a set with sound design. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 1400,
    review: 'approved',
    preview: 'overlay-fps-killcam--scene.webp',
    included: ['6 stingers at 1080p + 1440p', 'With-audio and silent versions', 'OBS install notes'],
    files: [
      { filename: 'killcam-stingers-1080.zip', mime: 'application/zip', bytes: 61_000_000 },
      { filename: 'killcam-stingers-1440.zip', mime: 'application/zip', bytes: 104_000_000 },
      { filename: 'install-notes.pdf', mime: 'application/pdf', bytes: 180_000 },
    ],
  });

  const chimes = await listing(pixel, {
    slug: 'demo-8bit-alert-sounds',
    name: '8-bit Alert Sound Pack',
    tagline: '40 chiptune alerts, levels matched',
    description:
      'Forty chiptune alert sounds — follows, subs, raids, bits, hydrate — mastered to the same loudness so no alert ever blows out your stream. WAV and OGG, each under two seconds. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 0,
    review: 'approved',
    preview: 'overlay-retro-playerone--scene.webp',
    included: ['40 alerts (WAV + OGG)', 'Loudness-matched set', 'Free to keep'],
    files: [
      { filename: '8bit-alerts-wav.zip', mime: 'application/zip', bytes: 31_000_000 },
      { filename: '8bit-alerts-ogg.zip', mime: 'application/zip', bytes: 8_600_000 },
    ],
  });

  const guide = await listing(nova, {
    slug: 'demo-obs-color-guide',
    name: 'The OBS Color Grading Handbook',
    tagline: 'Make a webcam look like a camera',
    description:
      'A 38-page handbook on grading your webcam in OBS with LUTs and filters alone: exposure, white balance, skin tones, matching your overlay palette, and ready-made filter chains for six popular cams. Includes 12 bundled LUT files. Demo listing seeded for the market preview.',
    kind: 'document',
    priceCents: 900,
    review: 'approved',
    preview: 'overlay-editorial-byline.webp',
    included: ['38-page PDF handbook', '12 .cube LUT files', 'Filter-chain presets'],
    files: [
      { filename: 'obs-color-handbook.pdf', mime: 'application/pdf', bytes: 14_200_000 },
      { filename: 'luts.zip', mime: 'application/zip', bytes: 2_900_000 },
    ],
  });

  await listing(pixel, {
    slug: 'demo-neon-badge-pack',
    name: 'Neon Sub Badge Pack',
    tagline: '8 tiers of neon badges',
    description:
      'Eight subscriber badge tiers in a neon glass style, delivered at 18, 36 and 72 pixels with Twitch-ready naming. Waiting on review — this one shows the pending state. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 500,
    review: 'pending_review',
    preview: 'overlay-cyberpunk-netrunner.webp',
    included: ['8 badge tiers, 3 sizes each'],
    files: [{ filename: 'neon-badges.zip', mime: 'application/zip', bytes: 1_900_000 }],
  });

  await listing(nova, {
    slug: 'demo-vhs-frame-pack',
    name: 'VHS Frame Pack',
    tagline: 'Retro tape-damage webcam frames',
    description:
      'Five VHS-styled webcam frames with tape damage, tracking lines and timestamp corners. Rejected in review to demonstrate the rejected state. Demo listing seeded for the market preview.',
    kind: 'asset_pack',
    priceCents: 600,
    review: 'rejected',
    rejectionReason: 'Preview images don’t show the actual frames at stream size. Add at least one 1080p screenshot of a frame in use.',
    preview: 'overlay-vapor-plaza.webp',
    included: ['5 webcam frames (PNG)'],
    files: [{ filename: 'vhs-frames.zip', mime: 'application/zip', bytes: 7_200_000 }],
  });

  await review(frogPack, buyerA, 5, 'The lurk frog alone is worth it. Sizes are exactly what Twitch wants, zero resizing.');
  await review(frogPack, buyerB, 4, 'Great set — would love a few more rage variants.');
  await review(lofiOverlay, buyerA, 5, 'The rain loop is seamless, can’t find the seam even at 2x. BRB screen is gorgeous.');
  await review(killcam, buyerB, 4, 'Stingers hit hard and the silent set saved me a copyright headache.');
  await review(chimes, buyerB, 5, 'Levels actually matched. My ears thank you.');
  await review(guide, buyerA, 5, 'Chapter on matching the overlay palette changed how my whole stream looks.');

  console.log('seeded: 2 creator stores, 7 listings (5 live, 1 pending, 1 rejected), 6 reviews from 2 demo buyers');
}

if (process.argv.includes('--purge')) await purge();
else await seed();
await sql.end();
