/**
 * Storefront product seeds, derived from the template catalog.
 *
 * Per style:
 *   - one product per template group (thumbnails, stream screens, overlay package, closing cards, banners, panels)
 *     that contains at least one premium template
 *   - one free product per free template (the SEO / acquisition funnel)
 *   - a "Complete Kit" bundle of everything in the style (compare-at = sum of its parts)
 *
 * Prices are starting hypotheses; admins edit them in the dashboard (the DB is the price source of truth).
 */
import type { StyleKey, Template, TemplateKind } from '../schema';
import { STYLE_MAP } from '../styles';
import { previewPath, type CategorySlug, type ProductSeed, type ToolKey } from './types';

type Group = 'thumbnails' | 'screens' | 'overlay' | 'closing' | 'banners' | 'panels';

const GROUP_OF: Partial<Record<TemplateKind, Group>> = {
  thumbnail: 'thumbnails',
  'stream-screen': 'screens',
  overlay: 'overlay',
  'webcam-frame': 'overlay',
  'closing-card': 'closing',
  'social-banner': 'banners',
  panel: 'panels',
};

const GROUP_META: Record<Group, { slug: string; category: CategorySlug; tool: ToolKey; installGuide?: string; noun: string }> = {
  thumbnails: { slug: 'thumbnail-pack', category: 'content-creation', tool: 'thumbnail', noun: 'Thumbnail Pack' },
  screens: { slug: 'stream-screens', category: 'stream-essentials', tool: 'stream-screens', installGuide: 'obs-stream-screens', noun: 'Stream Screens' },
  overlay: { slug: 'overlay-pack', category: 'stream-essentials', tool: 'overlay', installGuide: 'obs-overlay', noun: 'Overlay Package' },
  closing: { slug: 'closing-cards', category: 'content-creation', tool: 'closing-cards', noun: 'Closing Cards' },
  banners: { slug: 'social-banners', category: 'content-creation', tool: 'social', noun: 'Channel Banners' },
  panels: { slug: 'twitch-panels', category: 'stream-essentials', tool: 'social', installGuide: 'twitch-panels', noun: 'Twitch Panels' },
};

const KIND_SLUG: Partial<Record<TemplateKind, string>> = {
  thumbnail: 'thumbnail',
  'stream-screen': 'stream-screens',
  overlay: 'overlay',
  'webcam-frame': 'webcam-frame',
  'closing-card': 'closing-card',
  'social-banner': 'social-banners',
  panel: 'twitch-panels',
};

/** Style-specific voice: who it is for, in a few plain words. */
const VOICE: Record<StyleKey, { for: string; look: string }> = {
  tactical: { for: 'tactical shooters, extraction games and milsim', look: 'HUD brackets, hazard tape and stencil type' },
  minimalist: { for: 'creators who want the content to do the talking', look: 'one typeface, generous space and a single accent dot' },
  cyberpunk: { for: 'sci-fi, open-world and late-night streams', look: 'neon glow, RGB glitch slices and data rain' },
  'retro-arcade': { for: 'retro games, speedruns and indie streams', look: 'pixel type, CRT scanlines and a neon checker floor' },
  'competitive-fps': { for: 'ranked grinders and tournament streams', look: 'slanted type, kill-feed red and chamfered plates' },
  'japanese-streetwear': { for: 'anime, JRPG and fashion-forward channels', look: 'poster grids, bilingual type and red hanko stamps' },
  vaporwave: { for: 'chill, music and nostalgia streams', look: 'sunset gradients, chrome type and an endless grid' },
  'clean-professional': { for: 'educators, reviewers and sponsored shows', look: 'calm white space, rounded cards and partner slots' },
  cozy: { for: 'cozy games, art streams and just-chatting', look: 'warm paper, rounded type, leaves and washi tape' },
  'dark-editorial': { for: 'video essays, retrospectives and podcasts', look: 'magazine serifs, huge numerals and hairlines' },
};

const PLATFORM_NAMES: Record<string, string> = { obs: 'OBS', twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok', reels: 'Reels', shorts: 'Shorts', x: 'X', 'twitch-clips': 'Twitch Clips' };

function platformsOf(templates: Template[]): string[] {
  const set = new Set<string>();
  for (const t of templates) for (const a of t.artboards) for (const p of a.platforms) set.add(p);
  return [...set].filter((p) => p in PLATFORM_NAMES);
}

function priceFor(group: Group, templates: Template[]): number {
  switch (group) {
    case 'thumbnails':
      return templates.length > 1 ? 1700 : 1200;
    case 'screens':
      return 1600;
    case 'overlay':
      return templates.length > 1 ? 3200 : 2400;
    case 'closing':
      return 1100;
    case 'banners':
      return 800;
    case 'panels':
      return 600;
  }
}

function includedFor(group: Group, templates: Template[]): string[] {
  const has = (k: TemplateKind) => templates.some((t) => t.kind === k);
  const transparent = templates.some((t) => t.artboards.every((a) => a.transparent));
  switch (group) {
    case 'thumbnails':
      return [
        `${templates.length} editable YouTube thumbnail template${templates.length > 1 ? 's' : ''} (1280×720)`,
        'Export PNG, JPG or WebP up to 2560×1440',
        'Swap photos, headline and colors in the browser',
        'YouTube timestamp safe-zone guide',
        'Brand Vault sync: colors, fonts and handle',
      ];
    case 'screens':
      return [
        '6 screens: Starting Soon, Be Right Back, Intermission, Just Chatting, Stream Ending, Offline',
        'Live countdown on Starting Soon, schedule on Offline',
        'Rotating socials from your Brand Vault',
        'Hosted OBS browser source or 1920×1080 PNG',
        'Subtle loop animation, exportable as WebM',
      ];
    case 'overlay':
      return [
        has('overlay') ? '1920×1080 gameplay overlay with transparent background' : '',
        has('webcam-frame') ? 'Matching webcam frame' : '',
        has('overlay') ? 'Latest follower / subscriber event labels' : '',
        'Rotating socials and name plate',
        'Transparent PNG + hosted OBS browser source (Twitch, Kick, YouTube)',
      ].filter(Boolean);
    case 'closing':
      return [
        '3 aspect ratios: 16:9, 9:16 and 1:1',
        'Animated 5–8 second outro (WebM) or still PNG',
        'YouTube end-screen slot guides',
        'Safe zones for TikTok, Reels and Shorts buttons',
        transparent ? 'Transparent background to lay over your last shot' : 'Avatar, handle and call to action from your Brand Vault',
      ];
    case 'banners':
      return ['Twitch (1200×480), YouTube (2560×1440) and X (1500×500) sizes', 'YouTube all-devices safe-area guide', 'Name, tagline and schedule from your Brand Vault', 'PNG and JPG export'];
    case 'panels':
      return ['7 Twitch panels: About, Schedule, Rules, Donate, Setup, Discord, Sponsors', '320×100 PNG, exports up to 4× for crisp displays', 'Matching icons, editable titles'];
  }
}

function copyFor(group: Group, style: StyleKey, free: boolean): { tagline: string; description: string; seoTitle: string; seoDescription: string } {
  const s = STYLE_MAP[style].name;
  const v = VOICE[style];
  const freeLead = free ? 'Free to use on monetized channels. ' : '';
  switch (group) {
    case 'thumbnails':
      return {
        tagline: `${s} thumbnails with ${v.look}.`,
        description: `${freeLead}Thumbnail templates built for ${v.for}. Drop in your photo, type the headline, and the layout keeps it readable at phone size.\n\nEvery text and photo layer is editable; the design layers stay locked so the result still looks designed.`,
        seoTitle: `${free ? 'Free ' : ''}${s} Gaming Thumbnail Template for YouTube`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} YouTube gaming thumbnail template with ${v.look}. Edit online, export 1280×720 or 2560×1440 PNG.`,
      };
    case 'screens':
      return {
        tagline: `Starting Soon, BRB, Ending and Offline screens in one ${s.toLowerCase()} set.`,
        description: `${freeLead}A matching set of six stream screens for ${v.for}: ${v.look}. Pick a screen and its headline, countdown and schedule switch with it.\n\nUse the hosted OBS browser source so the countdown and socials stay live, or export 1080p stills.`,
        seoTitle: `${free ? 'Free ' : ''}${s} Starting Soon Screen + BRB & Offline Screens`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} starting soon screen with live countdown, plus BRB, intermission, just chatting, stream ending and offline screens for Twitch, Kick and YouTube.`,
      };
    case 'overlay':
      return {
        tagline: `A ${s.toLowerCase()} gameplay overlay with webcam frame and live labels.`,
        description: `${freeLead}An OBS overlay for ${v.for}, styled with ${v.look}. Your webcam slots into the frame, and follower, sub and socials labels update live through the hosted browser source.\n\nPrefer a static file? Export a transparent PNG instead.`,
        seoTitle: free ? `Free Twitch Overlay — ${s} Webcam Overlay for OBS & Kick` : `${s} Stream Overlay & Webcam Frame for Twitch and Kick`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} stream overlay with webcam frame, follower labels and socials. Transparent PNG or hosted OBS browser source for Twitch, Kick and YouTube.`,
      };
    case 'closing':
      return {
        tagline: `A ${s.toLowerCase()} outro in 16:9, 9:16 and 1:1.`,
        description: `${freeLead}An animated closing card for ${v.for}, with ${v.look}. The landscape cut frames your YouTube end-screen elements; vertical and square cuts keep clear of app buttons.\n\nExport a WebM with the animation or a still PNG.`,
        seoTitle: `${free ? 'Free ' : ''}${s} YouTube End Screen & Stream Ending Screen Template`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} end screen template for YouTube, Shorts, TikTok and Reels. Animated outro with subscribe call to action in three aspect ratios.`,
      };
    case 'banners':
      return {
        tagline: `${s} Twitch, YouTube and X banners that match.`,
        description: `${freeLead}Channel art for ${v.for}: ${v.look}. One design, three platform sizes, with the YouTube version kept inside the safe area so nothing gets cropped on phones or TVs.`,
        seoTitle: `${free ? 'Free ' : ''}${s} Twitch Banner & YouTube Banner Template`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} Twitch banner, YouTube channel art and X header template. Correct sizes and safe areas, edit online.`,
      };
    case 'panels':
      return {
        tagline: `Seven ${s.toLowerCase()} Twitch panels with matching icons.`,
        description: `${freeLead}About, Schedule, Rules, Donate, Setup, Discord and Sponsors panels for ${v.for}, styled with ${v.look}. Pick a label, adjust the title, export.`,
        seoTitle: `${free ? 'Free ' : ''}${s} Twitch Panels — About, Schedule, Rules, Donate`,
        seoDescription: `${free ? 'Free ' : ''}${s.toLowerCase()} Twitch panels for your channel About section: about, schedule, rules, donate, setup, discord and sponsors.`,
      };
  }
}

function mediaFor(templates: Template[]): NonNullable<ProductSeed['media']> {
  const out: NonNullable<ProductSeed['media']> = [];
  const img = (url: string, alt: string) => out.push({ url, alt, kind: 'image' });
  for (const t of templates) {
    const def = t.artboards[0];
    if (t.kind === 'stream-screen') {
      img(previewPath(t.id), `${t.name}: Starting Soon`);
      for (const [screen, label] of [
        ['brb', 'Be Right Back'],
        ['intermission', 'Intermission'],
        ['just-chatting', 'Just Chatting'],
        ['ending', 'Stream Ending'],
        ['offline', 'Offline'],
      ])
        img(`/previews/${t.id}--${screen}.webp`, `${t.name}: ${label}`);
      continue;
    }
    if (def.transparent) img(`/previews/${t.id}--scene.webp`, `${t.name} shown over a sample scene`);
    if (t.artboards.length > 1) for (const a of t.artboards) img(previewPath(t.id, a.id), `${t.name}: ${a.label}`);
    else img(previewPath(t.id), t.name);
  }
  return out;
}

const FEATURED = new Set([
  'tactical-complete-kit',
  'cyberpunk-complete-kit',
  'competitive-fps-complete-kit',
  'cozy-complete-kit',
  'dark-editorial-complete-kit',
  'free-competitive-fps-overlay',
  'free-minimalist-stream-screens',
  'free-japanese-streetwear-thumbnail',
]);

const GROUP_ORDER: Group[] = ['screens', 'overlay', 'thumbnails', 'closing', 'banners', 'panels'];

export function buildProducts(all: Template[]): ProductSeed[] {
  // style kits cover the stream / content kinds; business documents and widgets have their own products
  const templates = all.filter((t) => GROUP_OF[t.kind]);
  const out: ProductSeed[] = [];
  const styles = [...new Set(templates.map((t) => t.style))];
  styles.forEach((style, si) => {
    const styleName = STYLE_MAP[style].name;
    const own = templates.filter((t) => t.style === style);
    const paid: ProductSeed[] = [];
    const free: ProductSeed[] = [];
    const covered = new Set<string>();

    GROUP_ORDER.forEach((group, gi) => {
      const list = own.filter((t) => GROUP_OF[t.kind] === group);
      if (!list.length) return;
      const meta = GROUP_META[group];
      // paid product: every template in the group, if at least one is premium
      if (list.some((t) => t.license.tier === 'premium')) {
        const c = copyFor(group, style, false);
        const p: ProductSeed = {
          slug: `${style}-${meta.slug}`,
          name: `${styleName} ${list.length === 1 && group === 'thumbnails' ? 'Thumbnail Template' : list.length === 1 && group === 'overlay' ? 'Stream Overlay' : meta.noun}`,
          tagline: c.tagline,
          description: c.description,
          category: meta.category,
          kind: list.length > 1 || group === 'screens' || group === 'panels' || group === 'banners' || group === 'closing' ? 'template_pack' : 'template',
          style,
          priceCents: priceFor(group, list),
          templateIds: list.map((t) => t.id),
          platforms: platformsOf(list),
          included: includedFor(group, list),
          tool: meta.tool,
          sort: si * 100 + gi * 10 + 1,
          media: mediaFor(list),
          ...(meta.installGuide ? { installGuide: meta.installGuide } : {}),
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
        };
        paid.push(p);
        list.forEach((t) => covered.add(t.id));
      }
      // free product per free template
      for (const t of list.filter((x) => x.license.tier === 'free')) {
        const c = copyFor(group, style, true);
        free.push({
          slug: `free-${style}-${KIND_SLUG[t.kind]}`,
          name: `${t.name.replace(' — ', ' ')} (Free)`,
          tagline: c.tagline,
          description: c.description,
          category: GROUP_META[group].category,
          kind: 'template',
          style,
          priceCents: 0,
          templateIds: [t.id],
          platforms: platformsOf([t]),
          included: [...includedFor(group, [t]), 'Free for personal and monetized creator use'],
          tool: meta.tool,
          sort: si * 100 + gi * 10,
          media: mediaFor([t]),
          ...(meta.installGuide ? { installGuide: meta.installGuide } : {}),
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
        });
      }
    });

    const parts = [...paid, ...free.filter((f) => !f.templateIds.every((id) => covered.has(id)))];
    const sum = paid.reduce((n, p) => n + p.priceCents, 0);
    const kitPrice = Math.min(7900, Math.max(3900, Math.round((sum * 0.62) / 1000) * 1000 - 100));
    const v = VOICE[style];
    const counts = GROUP_ORDER.map((g) => {
      const n = own.filter((t) => GROUP_OF[t.kind] === g).length;
      if (!n) return '';
      if (g === 'screens') return '6 stream screens (Starting Soon, BRB, Intermission, Just Chatting, Ending, Offline)';
      if (g === 'panels') return '7 Twitch panels';
      if (g === 'banners') return 'Twitch, YouTube and X banners';
      if (g === 'closing') return 'Closing card in 16:9, 9:16 and 1:1';
      if (g === 'overlay') return own.some((t) => t.kind === 'webcam-frame') && own.some((t) => t.kind === 'overlay') ? 'Gameplay overlay + webcam frame' : own.some((t) => t.kind === 'overlay') ? 'Gameplay overlay with webcam frame' : 'Webcam frame';
      return `${n} thumbnail template${n > 1 ? 's' : ''}`;
    }).filter(Boolean);
    out.push({
      slug: `${style}-complete-kit`,
      name: `${styleName} Complete Kit`,
      tagline: `Every ${styleName.toLowerCase()} template in one matching brand kit.`,
      description: `The full ${styleName.toLowerCase()} system for ${v.for}: ${v.look}, carried across your stream, your videos and your channel pages.\n\nSet your colors, fonts, handle and socials once in the Brand Vault and every piece in the kit updates to match. New templates added to this style are included.`,
      category: 'creator-branding',
      kind: 'bundle',
      style,
      priceCents: kitPrice,
      compareAtCents: sum,
      templateIds: own.map((t) => t.id),
      bundleOf: parts.map((p) => p.slug),
      platforms: platformsOf(own),
      included: [...counts, 'Brand Vault sync across every template', 'Hosted OBS browser sources for screens and overlays', 'Standard license: personal and monetized creator use'],
      tool: 'overlay',
      sort: si * 100,
      media: mediaFor(own).slice(0, 10),
      installGuide: 'obs-overlay',
      seoTitle: `${styleName} Stream Overlay Package & Branding Kit for Twitch, Kick and YouTube`,
      seoDescription: `Complete ${styleName.toLowerCase()} streamer branding kit: overlay, webcam frame, starting soon and offline screens, thumbnails, end screens, banners and Twitch panels.`,
    });
    out.push(...paid, ...free);
  });
  for (const p of out) if (FEATURED.has(p.slug)) p.featured = true;
  return out;
}
