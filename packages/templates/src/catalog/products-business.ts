/**
 * Storefront products for the Business & Sponsorships and Widgets & Utilities categories.
 * Hand-written (not derived per style like the stream kits): each document type has its own buyer.
 * Prices are starting hypotheses; admins edit them in the dashboard.
 */
import type { Template } from '../schema';
import { STYLE_MAP } from '../styles';
import { previewPath, type ProductSeed } from './types';

type Media = NonNullable<ProductSeed['media']>;

function mediaFor(byId: Map<string, Template>, ids: string[], limit = 10): Media {
  const out: Media = [];
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) continue;
    out.push({ url: previewPath(id), alt: `${t.name}, overview`, kind: 'image' });
  }
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) continue;
    for (const ab of t.artboards) out.push({ url: previewPath(id, ab.id), alt: `${t.name}, ${ab.label}`, kind: 'image' });
  }
  return out.slice(0, limit);
}

const BUSINESS_PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok'];
const WIDGET_PLATFORMS = ['obs', 'twitch', 'kick', 'youtube'];

interface Def extends Omit<ProductSeed, 'media' | 'platforms' | 'category' | 'style'> {
  platforms?: string[];
}

export function buildBusinessProducts(templates: Template[]): ProductSeed[] {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const has = (id: string) => byId.has(id);
  const styleOf = (id: string) => byId.get(id)?.style;
  const styleName = (id: string) => STYLE_MAP[byId.get(id)!.style].name;

  const business = (d: Def): ProductSeed => ({ ...d, category: 'business', style: styleOf(d.templateIds[0]), platforms: d.platforms ?? BUSINESS_PLATFORMS, media: mediaFor(byId, d.templateIds) });
  const widgets = (d: Def): ProductSeed => ({ ...d, category: 'widgets', style: d.templateIds.length === 1 ? styleOf(d.templateIds[0]) : undefined, platforms: d.platforms ?? WIDGET_PLATFORMS, media: mediaFor(byId, d.templateIds) });

  const deckIncluded = (slides: number) => [
    `${slides} editable 1920×1080 slides: cover, about, audience, content, partners, packages${slides > 7 ? ', rate card' : ''} and contact`,
    'Export one PDF of every slide, or PNG / JPG per slide',
    'Audience numbers, prices and partner logos are placeholders you replace with your own',
    'Audience bars fill from the shares you type (0–100)',
    'Brand Vault sync: name, handle, colors, logo, avatar and socials',
  ];
  const deck = (id: string, slug: string, price: number, look: string, sort: number, featured = false): ProductSeed =>
    business({
      slug,
      name: `${styleName(id)} Sponsorship Pitch Deck`,
      tagline: `${byId.get(id)!.artboards.length} slides at 1920×1080 that export as one PDF.`,
      description: `A sponsorship deck that answers what a brand manager asks, in the order they ask it: who you are, who watches, what you make, who you have worked with, what it costs and how to reach you.\n\nEvery number is yours to fill in. Every number starts as a placeholder (00K, $0,000) until you type your own, with a source line under the audience figures so brands know where they come from.\n\nThe look: ${look}.\n\nEdit in the browser, then export a single PDF to attach to your pitch email.`,
      kind: 'template',
      priceCents: price,
      templateIds: [id],
      included: deckIncluded(byId.get(id)!.artboards.length),
      tool: 'business',
      sort,
      featured,
      seoTitle: `${styleName(id)} Twitch Sponsorship Deck Template: Streamer Pitch Deck (PDF)`,
      seoDescription: `Twitch sponsorship deck template in the ${styleName(id).toLowerCase()} style. Slides for audience, content, partners, packages and rates. Edit online, export PDF.`,
    });

  const rateIncluded = ['Social 4:5 card (1080×1350) and US Letter page', 'Six deliverables with your prices, plus three headline numbers', 'Export PDF, PNG or JPG', 'Placeholder prices and stats until you add yours', 'Brand Vault sync: name, avatar, colors and contact'];
  const out: ProductSeed[] = [
    deck('deck-clean-partner', 'clean-professional-sponsorship-deck', 2400, 'calm white space, rounded cards and a cobalt accent', 1000, true),
    deck('deck-editorial-feature', 'dark-editorial-sponsorship-deck', 2900, 'serif headlines, big numerals and hairline tables', 1010),
    deck('deck-minimal-plain', 'minimalist-sponsorship-deck', 2400, 'one typeface, lots of air and a single acid dot', 1020),
    deck('deck-tactical-brief', 'tactical-sponsorship-deck', 2400, 'stencil headings, HUD grid and hazard tape', 1030),
    business({
      slug: 'free-clean-rate-card',
      name: 'Simple Rate Card (Free)',
      tagline: 'A free streamer sponsorship rate card for socials and email.',
      description: 'Free to use on monetized channels. List what you offer and what it costs, with three headline numbers and your contact details, in a 4:5 social card and a US Letter page.\n\nPrices and stats start as placeholders so nothing goes out that you did not write.',
      kind: 'template',
      priceCents: 0,
      templateIds: ['ratecard-clean-simple'],
      included: [...rateIncluded, 'Free for personal and monetized creator use'],
      tool: 'business',
      sort: 1100,
      seoTitle: 'Free Streamer Sponsorship Rate Card Template (PDF + Social)',
      seoDescription: 'Free streamer sponsorship rate card template: deliverables, prices and headline stats in a social card and a printable PDF. Edit online.',
    }),
    business({
      slug: 'dark-editorial-rate-card',
      name: 'Dark Editorial Rate Card',
      tagline: 'A rate card set like a magazine price list.',
      description: 'Serif masthead, black-and-white portrait and a hairline price table. Two sizes: a 4:5 card to post or DM and a US Letter page to attach.\n\nEvery price and number is a placeholder until you enter your own.',
      kind: 'template',
      priceCents: 1200,
      templateIds: ['ratecard-editorial-tariff'],
      included: rateIncluded,
      tool: 'business',
      sort: 1110,
      seoTitle: 'Dark Editorial Streamer Sponsorship Rate Card Template',
      seoDescription: 'Editorial streamer sponsorship rate card template with deliverables, prices and stats. Social 4:5 card and printable US Letter PDF.',
    }),
    business({
      slug: 'cyberpunk-rate-card',
      name: 'Cyberpunk Neon Rate Card',
      tagline: 'A 4:5 social card and a Letter page with neon price tags.',
      description: 'A rate card for sci-fi, late-night and tech channels: glowing header, neon price tags and a perspective grid. Social 4:5 and US Letter sizes.\n\nEvery price and number is a placeholder until you enter your own.',
      kind: 'template',
      priceCents: 1200,
      templateIds: ['ratecard-cyber-neon'],
      included: rateIncluded,
      tool: 'business',
      sort: 1120,
      seoTitle: 'Cyberpunk Streamer Sponsorship Rate Card Template',
      seoDescription: 'Cyberpunk streamer sponsorship rate card template with neon price tags. Social card and printable PDF, edit online.',
    }),
    business({
      slug: 'clean-media-kit-template',
      name: 'Clean Professional Media Kit Template',
      tagline: 'A designed one-page media kit, ready to attach as a PDF.',
      description: 'For creators who want a designed PDF beyond the media kit builder. One US Letter page with a hero portrait, headline numbers, audience bars that fill from your real shares, three packages, partner logos and a contact strip.\n\nEvery figure is a placeholder with a source line underneath until you fill it in.',
      kind: 'template',
      priceCents: 1900,
      templateIds: ['mediakit-clean-onepager'],
      included: ['One-page US Letter media kit', 'Four headline numbers + four audience bars', 'Three packages with "from" prices', 'Four partner logo slots', 'PDF, PNG or JPG export', 'Brand Vault sync'],
      tool: 'business',
      sort: 1200,
      seoTitle: 'Streamer Media Kit Template (PDF), One Page',
      seoDescription: 'One-page streamer media kit template: stats, audience, packages, partners and contact. Edit online and export a PDF for sponsors.',
    }),
    business({
      slug: 'cozy-media-kit-template',
      name: 'Cozy Streaming Media Kit Template',
      tagline: 'A warm one-page media kit with paper cards and leaves.',
      description: 'For cozy, art and just-chatting creators. One US Letter page with your photo, headline numbers, audience mix, packages and partners, in soft paper tones.\n\nEvery figure is a placeholder with a source line underneath until you fill it in.',
      kind: 'template',
      priceCents: 1900,
      templateIds: ['mediakit-cozy-onepager'],
      included: ['One-page US Letter media kit', 'Four headline numbers + four audience bars', 'Three packages with "from" prices', 'Four partner logo slots', 'PDF, PNG or JPG export', 'Brand Vault sync'],
      tool: 'business',
      sort: 1210,
      seoTitle: 'Cozy Streamer Media Kit Template (PDF)',
      seoDescription: 'Cozy streamer media kit template with stats, audience mix, packages and partners. Edit online, export PDF.',
    }),
    business({
      slug: 'creator-resume-template',
      name: 'Minimalist Creator Résumé',
      tagline: 'A one-page résumé for agencies, studios and brand teams.',
      description: 'Profile, experience, skills, tools, channel numbers and contact on one US Letter page. Built for creators applying to host, edit or work in-house, and for agency rosters.',
      kind: 'template',
      priceCents: 900,
      templateIds: ['resume-minimal-cv'],
      included: ['One-page US Letter résumé', 'Experience, skills, tools and channel sections', 'PDF, PNG or JPG export', 'Brand Vault sync: name, avatar, socials'],
      tool: 'business',
      sort: 1300,
      seoTitle: 'Creator Resume Template for Streamers & YouTubers (PDF)',
      seoDescription: 'Creator resume template for streamers, hosts and editors. Profile, experience, skills and channel stats on one page. Edit online, export PDF.',
    }),
    business({
      slug: 'free-content-calendar-template',
      name: 'Content Calendar Planner (Free)',
      tagline: 'A free month planner plus a weekly schedule story.',
      description: 'Free to use. Plan streams, videos, shorts and sponsor slots on a 16:9 month grid with color-coded chips you drag into place, then post the matching 9:16 weekly schedule every Monday.',
      kind: 'template',
      priceCents: 0,
      templateIds: ['calendar-clean-planner'],
      included: ['16:9 month planner with movable content chips', '9:16 weekly schedule story', 'Stream / video / short / sponsor color key', 'PDF, PNG or JPG export', 'Free for personal and monetized creator use'],
      tool: 'business',
      sort: 1400,
      seoTitle: 'Free Content Calendar Template for Streamers & YouTubers',
      seoDescription: 'Free content calendar template: monthly planner for streams, videos, shorts and sponsors, plus a weekly stream schedule story. Edit online.',
    }),
    business({
      slug: 'cozy-content-calendar-template',
      name: 'Cozy Content Calendar',
      tagline: 'A paper-toned month planner and weekly schedule story.',
      description: 'The content calendar in cozy tones: leaves, cream cards and soft color-coded chips. Month planner for your desk, weekly story for your followers.',
      kind: 'template',
      priceCents: 700,
      templateIds: ['calendar-cozy-planner'],
      included: ['16:9 month planner with movable content chips', '9:16 weekly schedule story', 'PDF, PNG or JPG export', 'Brand Vault sync'],
      tool: 'business',
      sort: 1410,
      seoTitle: 'Cozy Content Calendar Template & Weekly Stream Schedule',
      seoDescription: 'Cozy content calendar template with a monthly planner and a weekly stream schedule story for Instagram and TikTok.',
    }),
    business({
      slug: 'brand-collaboration-proposal',
      name: 'Brand Collaboration Proposal',
      tagline: 'Three US Letter pages you send after the first call.',
      description: 'Send it after the first call: a cover letter, the campaign idea with deliverables and a four-week timeline, then three priced options, terms and signature lines.\n\nWritten in plain language you can keep or replace; prices are placeholders.',
      kind: 'template',
      priceCents: 1500,
      templateIds: ['proposal-clean-collab'],
      included: ['Three US Letter pages', 'Idea, deliverables by phase and timeline', 'Three priced options + recommended total', 'Terms and signature lines', 'One-click multi-page PDF'],
      tool: 'business',
      sort: 1500,
      seoTitle: 'Brand Collaboration Proposal Template for Streamers (PDF)',
      seoDescription: 'Brand collaboration proposal template for streamers and creators: concept, deliverables, timeline, pricing options and terms. Export PDF.',
    }),
    business({
      slug: 'campaign-analytics-report',
      name: 'Campaign Analytics Report',
      tagline: 'Four slides that report campaign results to a brand.',
      description: 'Four slides for the end of a campaign: headline numbers, a results page with a bar chart that draws from the values you type, highlights and next steps.\n\nEvery value starts as a placeholder until you type your results.',
      kind: 'template',
      priceCents: 1200,
      templateIds: ['report-clean-recap'],
      included: ['Four 1920×1080 slides', 'Seven placeholder KPI fields with editable labels', 'Bar chart driven by your numbers (0–100)', 'Highlights and next-steps slides', 'One-click multi-page PDF'],
      tool: 'business',
      sort: 1600,
      seoTitle: 'Sponsorship Campaign Report Template for Creators (PDF)',
      seoDescription: 'Campaign and analytics report template for streamers: KPIs, chart, highlights and next steps for brand partners. Edit online, export PDF.',
    }),
  ].filter((p) => p.templateIds.every(has));

  // Sponsorship Starter Bundle: deck + rate card + proposal + media kit, all clean professional
  const starterParts = ['clean-professional-sponsorship-deck', 'free-clean-rate-card', 'brand-collaboration-proposal', 'clean-media-kit-template'];
  const parts = starterParts.map((s) => out.find((p) => p.slug === s)).filter((p): p is ProductSeed => !!p);
  if (parts.length === starterParts.length) {
    const sum = parts.reduce((n, p) => n + p.priceCents, 0);
    out.push({
      slug: 'sponsorship-starter-bundle',
      name: 'Sponsorship Starter Bundle',
      tagline: 'Four matching documents in the Clean Professional style.',
      description: 'Everything you send a brand, in one clean professional system: the eight-slide pitch deck, the rate card, a one-page media kit and the three-page proposal for after the first call.\n\nSet your name, colors and contact once in the Brand Vault and all four update together. Every stat and price is a placeholder until you add yours.',
      category: 'business',
      kind: 'bundle',
      style: 'clean-professional',
      priceCents: 3900,
      compareAtCents: sum,
      templateIds: [...new Set(parts.flatMap((p) => p.templateIds))],
      bundleOf: parts.map((p) => p.slug),
      platforms: BUSINESS_PLATFORMS,
      included: ['Sponsorship pitch deck (8 slides)', 'Rate card (social + Letter)', 'One-page media kit', 'Three-page collaboration proposal', 'Multi-page PDF export', 'Brand Vault sync across all four'],
      tool: 'business',
      sort: 990,
      featured: true,
      media: mediaFor(byId, parts.flatMap((p) => p.templateIds), 10),
      seoTitle: 'Streamer Sponsorship Kit: Pitch Deck, Rate Card, Media Kit and Proposal',
      seoDescription: 'Sponsorship starter bundle for streamers: Twitch sponsorship deck, rate card, media kit template and brand proposal. Edit online, export PDF.',
    });
  }

  /* ------------------------------------------------------------------ widgets */

  const widgetIncluded = (ids: string[], extra: string[] = []) => [
    ...ids.map((id) => {
      const t = byId.get(id)!;
      const ab = t.artboards[0];
      return `${t.name.split(' · ')[0] ?? t.name} (${ab.width}×${ab.height} browser source)`;
    }),
    ...extra,
    'Hosted OBS browser source: paste one URL, edits update live',
    'Transparent background, subtle loop animation',
  ];
  const freeWidget = (id: string, slug: string, what: string, seoTitle: string, seoDescription: string, sort: number): ProductSeed =>
    widgets({
      slug,
      name: `${byId.get(id)!.name.replace(' · ', ' ')} (Free)`,
      tagline: `A free ${what} for OBS, styled and ready to paste in.`,
      description: `Free to use on monetized streams. ${byId.get(id)!.description}\n\nOpen it in the studio, click Get OBS URL, and add it as a Browser source at the size shown.`,
      kind: 'widget',
      priceCents: 0,
      templateIds: [id],
      included: [...widgetIncluded([id]), 'Free for personal and monetized creator use'],
      tool: 'overlay',
      installGuide: 'obs-widgets',
      sort,
      seoTitle,
      seoDescription,
    });
  const pack = (slug: string, name: string, ids: string[], price: number, tagline: string, look: string, sort: number, seo: [string, string]): ProductSeed =>
    widgets({
      slug,
      name,
      tagline,
      description: `${look}\n\nEach widget is a hosted browser source: open it in the studio, set your labels, times or goal, click Get OBS URL and paste it into OBS at the size shown. Change it later from any device and the stream updates within seconds.`,
      kind: ids.length > 1 ? 'template_pack' : 'widget',
      priceCents: price,
      templateIds: ids,
      included: widgetIncluded(ids),
      tool: 'overlay',
      installGuide: 'obs-browser-source',
      sort,
      seoTitle: seo[0],
      seoDescription: seo[1],
    });

  const w: ProductSeed[] = [
    freeWidget('widget-clean-countdown', 'free-obs-countdown-timer', 'countdown timer', 'Free OBS Countdown Timer Widget (Browser Source)', 'Free OBS countdown timer: counts to a start time or for a set number of minutes. Hosted browser source for Twitch, Kick and YouTube.', 2000),
    freeWidget('widget-cozy-goal', 'free-stream-goal-widget', 'stream goal bar', 'Free Stream Goal Widget for OBS: Follower and Sub Goal Bar', 'Free stream goal widget: a follower or sub goal bar you update live. Hosted OBS browser source for Twitch, Kick and YouTube.', 2010),
    pack('tactical-widget-pack', 'Tactical Widget Pack', ['widget-tactical-goal', 'widget-tactical-ticker'], 1400, 'A HUD goal tracker and a full-width intel ticker.', 'An objective-style goal bar with brackets and a scan sweep, plus a 1920×80 lower-third ticker with a live clock and hazard caps.', 2100, ['Tactical OBS Widgets: Stream Goal Bar & Ticker', 'Tactical stream goal widget and lower-third ticker for OBS. Hosted browser sources with live updates.']),
    pack('competitive-fps-widget-pack', 'Competitive FPS Widget Pack', ['widget-fps-goal', 'widget-fps-brb'], 1400, 'A slanted goal plate and a starting / BRB / live mini timer.', 'A tournament-style goal bar with a glint, plus a compact timer that switches between starting soon, be right back and live.', 2110, ['FPS Stream Goal Widget & BRB Timer for OBS', 'Competitive FPS stream goal widget and be-right-back countdown timer. Hosted OBS browser sources.']),
    pack('cyberpunk-countdown-widget', 'Cyberpunk Countdown Widget', ['widget-cyber-countdown'], 900, 'A neon countdown in a chamfered glass plate.', 'Glowing digits, a glitching label and a light sweep across the frame.', 2120, ['Neon OBS Countdown Timer: Cyberpunk Widget', 'Cyberpunk OBS countdown timer widget with neon glow. Hosted browser source for Twitch and Kick.']),
    pack('retro-arcade-countdown-widget', 'Retro Arcade Countdown Widget', ['widget-retro-countdown'], 900, 'A pixel-framed countdown with a blinking INSERT COIN.', 'Press Start 2P timer, pixel frame and a pulsing coin sprite on a CRT plate.', 2130, ['Retro Pixel OBS Countdown Timer Widget', 'Retro arcade OBS countdown timer with pixel frame. Hosted browser source.']),
    pack('editorial-socials-rotator', 'Dark Editorial Socials Rotator', ['widget-editorial-socials'], 900, 'Your socials rotating in an italic serif.', 'A quiet black plate that slides through your handles from the Brand Vault.', 2140, ['Social Media Rotator Widget for OBS: Editorial', 'OBS social rotator widget that cycles your socials from your Brand Vault. Hosted browser source.']),
    pack('vaporwave-ticker-widget', 'Vaporwave Ticker', ['widget-vapor-ticker'], 900, 'A sunset lower-third ticker with a drifting neon grid.', 'Chrome tab, gradient bar and your messages scrolling across the bottom of the stream.', 2150, ['Vaporwave Stream Ticker for OBS: Lower Third', 'Vaporwave scrolling ticker for OBS: announcements across a sunset lower third. Hosted browser source.']),
    pack('minimalist-session-timer', 'Minimalist Session Timer', ['widget-minimal-session'], 900, 'A small badge that counts how long you have been live.', 'An off-white pill with a pulsing dot and an uptime counter.', 2160, ['Stream Uptime / Session Timer Widget for OBS', 'Minimal session timer widget for OBS that shows how long you have been live. Hosted browser source.']),
    pack('japanese-streetwear-clock', 'Japanese Streetwear Clock & Date', ['widget-jp-clock'], 900, 'A poster-style clock and date stamp.', 'Bold time, a red hanko block and a date line, in your chosen time zone.', 2170, ['Stream Clock & Date Widget for OBS: Streetwear', 'OBS clock and date widget in a Japanese streetwear style, with time zone support. Hosted browser source.']),
  ].filter((p) => p.templateIds.every(has));

  const paidWidgets = w.filter((p) => p.priceCents > 0);
  if (paidWidgets.length) {
    const sum = paidWidgets.reduce((n, p) => n + p.priceCents, 0);
    w.push({
      slug: 'all-widgets-bundle',
      name: 'All Widgets Bundle',
      tagline: 'All paid widgets in one purchase.',
      description: 'Countdowns, goal bars, tickers, a socials rotator, a session timer and a clock across eight styles. Mix them with any overlay; each is its own hosted browser source.\n\nNew widget styles added to the shop are included.',
      category: 'widgets',
      kind: 'bundle',
      priceCents: 2900,
      compareAtCents: sum,
      templateIds: [...new Set(paidWidgets.flatMap((p) => p.templateIds))],
      bundleOf: paidWidgets.map((p) => p.slug),
      platforms: WIDGET_PLATFORMS,
      included: [`${paidWidgets.flatMap((p) => p.templateIds).length} animated widgets in ${paidWidgets.length} styles`, 'Countdowns, goal bars, tickers, rotator, session timer, clock', 'Hosted OBS browser sources with live updates', 'Standard license: personal and monetized creator use'],
      tool: 'overlay',
      installGuide: 'obs-widgets',
      sort: 1990,
      featured: false,
      media: mediaFor(byId, paidWidgets.flatMap((p) => p.templateIds), 10).filter((m) => !m.url.includes('--')),
      seoTitle: 'OBS Widget Bundle: Countdown Timers, Stream Goal Bars and Tickers',
      seoDescription: 'Bundle of animated OBS widgets: countdown timers, stream goal widgets, tickers, socials rotator, session timer and clock. Hosted browser sources.',
    });
  }

  return [...out, ...w];
}
