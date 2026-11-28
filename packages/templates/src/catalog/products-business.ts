/**
 * Storefront products for the sponsorship (business) and OBS widget categories.
 * Hand-written (not derived per style like the stream kits): each document type has its own buyer.
 * Naming follows products.ts: "<style> <what it is>", sentence case. Copy rules: docs/DESIGN.md.
 * Prices are starting hypotheses; admins edit them in the dashboard.
 */
import type { Template } from '../schema';
import { STYLE_MAP } from '../styles';
import { previewPath, type ProductSeed } from './types';

type Media = NonNullable<ProductSeed['media']>;

/** What each widget template is, for names, alt text and "what's included" lines. */
const WIDGET_NOUN: Record<string, string> = {
  'widget-clean-countdown': 'countdown timer',
  'widget-cyber-countdown': 'countdown timer',
  'widget-retro-countdown': 'countdown timer',
  'widget-cozy-goal': 'goal bar',
  'widget-tactical-goal': 'goal bar',
  'widget-fps-goal': 'goal bar',
  'widget-editorial-socials': 'socials rotator',
  'widget-tactical-ticker': 'ticker',
  'widget-vapor-ticker': 'ticker',
  'widget-fps-brb': 'BRB timer',
  'widget-minimal-session': 'session timer',
  'widget-cozy-questions': 'chat questions',
  'widget-jp-clock': 'clock',
};

/** Same for business documents (alt text). */
const DOC_NOUN: Partial<Record<Template['kind'], string>> = {
  'pitch-deck': 'sponsorship deck',
  'rate-card': 'rate card',
  'media-kit': 'media kit',
  resume: 'résumé',
  'content-calendar': 'content calendar',
  report: 'campaign report',
};

function mediaFor(byId: Map<string, Template>, ids: string[], limit = 10): Media {
  const out: Media = [];
  const label = (t: Template) => `${t.name} ${WIDGET_NOUN[t.id] ?? (t.id.startsWith('proposal-') ? 'proposal' : DOC_NOUN[t.kind]) ?? 'template'}`;
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) continue;
    out.push({ url: previewPath(id), alt: `${label(t)}, overview`, kind: 'image' });
  }
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) continue;
    for (const ab of t.artboards) out.push({ url: previewPath(id, ab.id), alt: `${label(t)}, ${ab.label}`, kind: 'image' });
  }
  return out.slice(0, limit);
}

const BUSINESS_PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok'];
const WIDGET_PLATFORMS = ['obs', 'twitch', 'kick', 'youtube'];

const FREE_INCLUDED = 'Free, including on monetized channels';

const px = (w: number, h: number) => `${w} × ${h}`;
const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

interface Def extends Omit<ProductSeed, 'media' | 'platforms' | 'category' | 'style'> {
  platforms?: string[];
}

export function buildBusinessProducts(templates: Template[]): ProductSeed[] {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const has = (id: string) => byId.has(id);
  const styleOf = (id: string) => byId.get(id)?.style;
  const styleName = (id: string) => STYLE_MAP[byId.get(id)!.style].name;
  const desc = (id: string) => byId.get(id)?.description ?? '';
  const mid = (name: string) => (/^([A-Z]{2}|Japanese\b)/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

  const business = (d: Def): ProductSeed => ({ ...d, category: 'business', style: styleOf(d.templateIds[0]), platforms: d.platforms ?? BUSINESS_PLATFORMS, media: mediaFor(byId, d.templateIds) });
  const widgets = (d: Def): ProductSeed => ({ ...d, category: 'widgets', style: d.templateIds.length === 1 ? styleOf(d.templateIds[0]) : undefined, platforms: d.platforms ?? WIDGET_PLATFORMS, media: mediaFor(byId, d.templateIds) });

  const deckIncluded = (slides: number) => [
    `${slides} slides at ${px(1920, 1080)}: cover, about, audience, content, partners, packages${slides > 7 ? ', rate card' : ''} and contact`,
    'One PDF with every slide, or a PNG or JPG per slide',
    'Audience numbers, prices and partner logos are placeholders you replace with your own',
    'Audience bars fill to the percentages you enter',
    'Name, handle, colors, logo, avatar and socials from your brand vault',
  ];
  const deck = (id: string, slug: string, price: number, look: string, sort: number, featured = false): ProductSeed => {
    const slides = byId.get(id)!.artboards.length;
    return business({
      slug,
      name: `${styleName(id)} sponsorship deck`,
      tagline: `${NUMBER_WORDS[slides] ?? slides} ${px(1920, 1080)} slides with ${look}, exported as one PDF.`,
      description: [
        desc(id),
        'Audience numbers, prices and partner logos start as placeholders (00K, $0,000) until you enter your own. A source line under the audience figures tells brands where the numbers come from.',
        'Edit the deck in your browser, then export one PDF to attach to your pitch email.',
      ].join('\n\n'),
      kind: 'template',
      priceCents: price,
      templateIds: [id],
      included: deckIncluded(slides),
      tool: 'business',
      sort,
      featured,
      seoTitle: `${styleName(id)} sponsorship deck template for streamers`,
      seoDescription: `Twitch sponsorship deck template in the ${mid(styleName(id))} style, with slides for audience, content, partners, packages and rates. Export a PDF.`,
    });
  };

  const rateIncluded = [`4:5 social card (${px(1080, 1350)}) and a US Letter page`, 'Six deliverables with your prices, plus three headline numbers', 'Export as PDF, PNG or JPG', 'Prices and stats show placeholders until you add yours', 'Name, avatar, colors and contact from your brand vault'];
  const kitIncluded = ['One US Letter page', 'Four headline numbers and four audience bars', 'Three packages with starting prices', 'Four partner logo slots', 'Export as PDF, PNG or JPG', 'Uses your brand vault'];
  const out: ProductSeed[] = [
    deck('deck-clean-partner', 'clean-professional-sponsorship-deck', 2400, 'rounded cards and a cobalt accent', 1000, true),
    deck('deck-editorial-feature', 'dark-editorial-sponsorship-deck', 2900, 'serif headlines and hairline tables', 1010),
    deck('deck-minimal-plain', 'minimalist-sponsorship-deck', 2400, 'one typeface and a single acid-green dot', 1020),
    deck('deck-tactical-brief', 'tactical-sponsorship-deck', 2400, 'stencil headings and hazard tape', 1030),
    business({
      slug: 'free-clean-rate-card',
      name: 'Clean professional rate card',
      tagline: 'A rate card for socials and email, in two sizes.',
      description: [desc('ratecard-clean-simple'), 'Prices and stats start as placeholders, so nothing goes out that you didn’t write.'].join('\n\n'),
      kind: 'template',
      priceCents: 0,
      templateIds: ['ratecard-clean-simple'],
      included: [...rateIncluded, FREE_INCLUDED],
      tool: 'business',
      sort: 1100,
      seoTitle: 'Free streamer rate card template (PDF and social)',
      seoDescription: 'Free sponsorship rate card template for streamers: deliverables, prices and headline stats in a 4:5 social card and a printable PDF.',
    }),
    business({
      slug: 'dark-editorial-rate-card',
      name: 'Dark editorial rate card',
      tagline: 'A rate card laid out like a magazine price list.',
      description: [desc('ratecard-editorial-tariff'), 'Post the 4:5 card or send it in DMs, and attach the Letter page to emails. Every price and number is a placeholder until you enter your own.'].join('\n\n'),
      kind: 'template',
      priceCents: 1200,
      templateIds: ['ratecard-editorial-tariff'],
      included: rateIncluded,
      tool: 'business',
      sort: 1110,
      seoTitle: 'Dark editorial sponsorship rate card template',
      seoDescription: 'Streamer rate card template with a serif masthead and a hairline price table. A 4:5 social card and a printable US Letter PDF.',
    }),
    business({
      slug: 'cyberpunk-rate-card',
      name: 'Cyberpunk rate card',
      tagline: 'A neon rate card in a 4:5 social size and US Letter.',
      description: [desc('ratecard-cyber-neon'), 'Every price and number is a placeholder until you enter your own.'].join('\n\n'),
      kind: 'template',
      priceCents: 1200,
      templateIds: ['ratecard-cyber-neon'],
      included: rateIncluded,
      tool: 'business',
      sort: 1120,
      seoTitle: 'Cyberpunk sponsorship rate card template for streamers',
      seoDescription: 'Neon rate card template for streamers with cut-corner price tags. A 4:5 social card and a printable PDF, edited online.',
    }),
    business({
      slug: 'clean-media-kit-template',
      name: 'Clean professional media kit',
      tagline: 'A one-page media kit to attach as a PDF.',
      description: [desc('mediakit-clean-onepager'), 'Use it when you want a designed PDF rather than the page the media kit builder makes. Every figure is a placeholder, with a source line under it, until you fill it in.'].join('\n\n'),
      kind: 'template',
      priceCents: 1900,
      templateIds: ['mediakit-clean-onepager'],
      included: kitIncluded,
      tool: 'business',
      sort: 1200,
      seoTitle: 'One-page streamer media kit template (PDF)',
      seoDescription: 'One-page streamer media kit template with stats, audience, packages, partners and contact. Edit online and export a PDF for sponsors.',
    }),
    business({
      slug: 'cozy-media-kit-template',
      name: 'Cozy media kit',
      tagline: 'A one-page media kit in warm paper tones.',
      description: [desc('mediakit-cozy-onepager'), 'Every figure is a placeholder, with a source line under it, until you fill it in.'].join('\n\n'),
      kind: 'template',
      priceCents: 1900,
      templateIds: ['mediakit-cozy-onepager'],
      included: kitIncluded,
      tool: 'business',
      sort: 1210,
      seoTitle: 'Cozy streamer media kit template (PDF)',
      seoDescription: 'Cozy streamer media kit template with stats, audience mix, packages and partners on one page. Edit online and export a PDF.',
    }),
    business({
      slug: 'creator-resume-template',
      name: 'Minimalist creator résumé',
      tagline: 'A one-page résumé for agencies, studios and brand teams.',
      description: [desc('resume-minimal-cv'), 'Use it to apply for hosting, editing or in-house roles, or to join an agency roster.'].join('\n\n'),
      kind: 'template',
      priceCents: 900,
      templateIds: ['resume-minimal-cv'],
      included: ['One US Letter page', 'Experience, skills, tools and channel sections', 'Export as PDF, PNG or JPG', 'Name, avatar and socials from your brand vault'],
      tool: 'business',
      sort: 1300,
      seoTitle: 'Creator resume template for streamers and YouTubers',
      seoDescription: 'Resume template for streamers, hosts and editors: profile, experience, skills and channel stats on one page. Edit online and export a PDF.',
    }),
    business({
      slug: 'free-content-calendar-template',
      name: 'Clean professional content calendar',
      tagline: 'A month planner and a weekly schedule story.',
      description: [desc('calendar-clean-planner'), 'Move the chips around to plan the month, then post the weekly story so viewers know when you’re live.'].join('\n\n'),
      kind: 'template',
      priceCents: 0,
      templateIds: ['calendar-clean-planner'],
      included: ['16:9 month planner with chips you can move', '9:16 weekly schedule story', 'Color key for streams, videos, shorts and sponsor slots', 'Export as PDF, PNG or JPG', FREE_INCLUDED],
      tool: 'business',
      sort: 1400,
      seoTitle: 'Free content calendar template for streamers',
      seoDescription: 'Free content calendar for streamers and YouTubers: a month planner for streams, videos, shorts and sponsors, plus a weekly schedule story.',
    }),
    business({
      slug: 'cozy-content-calendar-template',
      name: 'Cozy content calendar',
      tagline: 'A month planner and weekly schedule story in paper tones.',
      description: [desc('calendar-cozy-planner'), 'Keep the month planner for yourself and post the weekly story to Instagram or TikTok.'].join('\n\n'),
      kind: 'template',
      priceCents: 700,
      templateIds: ['calendar-cozy-planner'],
      included: ['16:9 month planner with chips you can move', '9:16 weekly schedule story', 'Export as PDF, PNG or JPG', 'Uses your brand vault'],
      tool: 'business',
      sort: 1410,
      seoTitle: 'Cozy content calendar and weekly stream schedule',
      seoDescription: 'Cozy content calendar template with a month planner and a 9:16 weekly stream schedule for Instagram and TikTok stories.',
    }),
    business({
      slug: 'brand-collaboration-proposal',
      name: 'Clean professional brand proposal',
      tagline: 'Three US Letter pages to send after the first call with a brand.',
      description: [desc('proposal-clean-collab'), 'The letter and terms are written in plain language you can keep or rewrite. Prices are placeholders until you enter yours.'].join('\n\n'),
      kind: 'template',
      priceCents: 1500,
      templateIds: ['proposal-clean-collab'],
      included: ['Three US Letter pages', 'Campaign idea, deliverables by phase and a timeline', 'Three priced options and a recommended total', 'Terms and signature lines', 'Exports as one multi-page PDF'],
      tool: 'business',
      sort: 1500,
      seoTitle: 'Brand collaboration proposal template for streamers',
      seoDescription: 'Proposal template for streamers pitching a brand: campaign idea, deliverables, timeline, three pricing options and terms. Export a PDF.',
    }),
    business({
      slug: 'campaign-analytics-report',
      name: 'Clean professional campaign report',
      tagline: 'Four slides that report campaign results to a brand.',
      description: [desc('report-clean-recap'), 'Every value starts as a placeholder until you enter your results.'].join('\n\n'),
      kind: 'template',
      priceCents: 1200,
      templateIds: ['report-clean-recap'],
      included: [`Four ${px(1920, 1080)} slides`, 'Seven KPI fields with editable labels', 'Bar chart drawn from your numbers (0 to 100)', 'Highlights and next-steps slides', 'Exports as one multi-page PDF'],
      tool: 'business',
      sort: 1600,
      seoTitle: 'Sponsorship campaign report template for creators',
      seoDescription: 'Campaign report template for streamers: KPIs, a bar chart, highlights and next steps for brand partners. Edit online and export a PDF.',
    }),
  ].filter((p) => p.templateIds.every(has));

  // Sponsorship kit: deck + rate card + proposal + media kit, all clean professional
  const starterParts = ['clean-professional-sponsorship-deck', 'free-clean-rate-card', 'brand-collaboration-proposal', 'clean-media-kit-template'];
  const parts = starterParts.map((s) => out.find((p) => p.slug === s)).filter((p): p is ProductSeed => !!p);
  if (parts.length === starterParts.length) {
    const sum = parts.reduce((n, p) => n + p.priceCents, 0);
    out.push({
      slug: 'sponsorship-starter-bundle',
      name: 'Clean professional sponsorship kit',
      tagline: 'Four matching sponsorship documents in one style.',
      description:
        'The four documents you send a brand, in the clean professional style: the eight-slide pitch deck, the rate card, a one-page media kit and the three-page proposal for after the first call.\n\nSet your name, colors and contact once in your brand vault and all four use them. Every stat and price is a placeholder until you add yours.',
      category: 'business',
      kind: 'bundle',
      style: 'clean-professional',
      priceCents: 3900,
      compareAtCents: sum,
      templateIds: [...new Set(parts.flatMap((p) => p.templateIds))],
      bundleOf: parts.map((p) => p.slug),
      platforms: BUSINESS_PLATFORMS,
      included: ['Sponsorship deck (8 slides)', 'Rate card (4:5 social and US Letter)', 'One-page media kit', 'Three-page collaboration proposal', 'Multi-page PDF export', 'Uses your brand vault on all four'],
      tool: 'business',
      sort: 990,
      featured: true,
      media: mediaFor(byId, parts.flatMap((p) => p.templateIds), 10),
      seoTitle: 'Sponsorship deck, rate card and media kit templates',
      seoDescription: 'Sponsorship kit for streamers: a pitch deck, rate card, one-page media kit and brand proposal in one style. Edit online and export PDFs.',
    });
  }

  /* ------------------------------------------------------------------ widgets */

  const widgetName = (id: string) => `${styleName(id)} ${WIDGET_NOUN[id] ?? 'widget'}`;
  const widgetIncluded = (ids: string[]) => [
    ...ids.map((id) => {
      const t = byId.get(id)!;
      const ab = t.artboards[0];
      const noun = WIDGET_NOUN[id] ?? 'widget';
      // a pack names each widget; a single widget is already named by the product
      return `${ids.length > 1 ? `${t.name} ${noun}` : noun.charAt(0).toUpperCase() + noun.slice(1)}, ${px(ab.width, ab.height)} browser source`;
    }),
    ids.length > 1 ? 'One hosted URL per widget to add as an OBS browser source' : 'One hosted URL to add as an OBS browser source',
    'Changes you save show on stream',
    'Transparent background with a looping animation',
  ];
  const freeWidget = (id: string, slug: string, tagline: string, seoTitle: string, seoDescription: string, sort: number): ProductSeed => {
    const ab = byId.get(id)!.artboards[0];
    return widgets({
      slug,
      name: widgetName(id),
      tagline,
      description: [desc(id), `Open it in the editor, click Get OBS URL and add it to OBS as a browser source at ${px(ab.width, ab.height)}.`].join('\n\n'),
      kind: 'widget',
      priceCents: 0,
      templateIds: [id],
      included: [...widgetIncluded([id]), FREE_INCLUDED],
      tool: 'overlay',
      installGuide: 'obs-widgets',
      sort,
      seoTitle,
      seoDescription,
    });
  };
  const pack = (slug: string, name: string, ids: string[], price: number, tagline: string, sort: number, seo: [string, string]): ProductSeed =>
    widgets({
      slug,
      name,
      tagline,
      description: [
        ...(ids.length > 1 ? ids.map((id) => `**${byId.get(id)?.name} ${WIDGET_NOUN[id]}**: ${desc(id)}`) : [desc(ids[0])]),
        `${ids.length > 1 ? 'Each widget is' : 'It’s'} a hosted browser source. Open it in the editor, set your labels, times or goal, click Get OBS URL and add it to OBS at the size shown. Change it later from any device and the widget on stream picks up the change.`,
      ].join('\n\n'),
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
    freeWidget(
      'widget-clean-countdown',
      'free-obs-countdown-timer',
      'A countdown timer for OBS on a white rounded card.',
      'Free OBS countdown timer widget',
      'Free countdown timer for OBS that counts to a start time or for a set number of minutes. Hosted browser source for Twitch, Kick and YouTube.',
      2000,
    ),
    freeWidget(
      'widget-cozy-goal',
      'free-stream-goal-widget',
      'A follower or sub goal bar for OBS on a cream pill.',
      'Free stream goal bar widget for OBS',
      'Free follower or sub goal bar for OBS that you update while you stream. Hosted browser source for Twitch, Kick and YouTube.',
      2010,
    ),
    pack('tactical-widget-pack', 'Tactical goal bar and ticker', ['widget-tactical-goal', 'widget-tactical-ticker'], 1400, 'A HUD goal tracker and a full-width ticker with a clock.', 2100, [
      'Tactical OBS widgets: stream goal bar and ticker',
      'Tactical stream goal bar and lower-third ticker with a clock for OBS. Hosted browser sources, one URL each.',
    ]),
    pack('competitive-fps-widget-pack', 'Competitive FPS goal bar and BRB timer', ['widget-fps-goal', 'widget-fps-brb'], 1400, 'A slanted goal bar and a starting soon, BRB and live timer.', 2110, [
      'FPS stream goal widget and BRB timer for OBS',
      'Competitive FPS stream goal bar and a starting soon, be right back and live timer. Hosted OBS browser sources.',
    ]),
    pack('cyberpunk-countdown-widget', 'Cyberpunk countdown timer', ['widget-cyber-countdown'], 900, 'A neon countdown in a glass plate.', 2120, [
      'Neon OBS countdown timer widget',
      'Cyberpunk countdown timer for OBS with glowing digits and a glitching label. Hosted browser source for Twitch, Kick and YouTube.',
    ]),
    pack('retro-arcade-countdown-widget', 'Retro arcade countdown timer', ['widget-retro-countdown'], 900, 'A pixel-framed countdown on a CRT plate.', 2130, [
      'Retro pixel OBS countdown timer widget',
      'Retro arcade countdown timer for OBS in a pixel frame, with Press Start 2P digits. Hosted browser source.',
    ]),
    pack('editorial-socials-rotator', 'Dark editorial socials rotator', ['widget-editorial-socials'], 900, 'Your socials, cycling in an italic serif.', 2140, [
      'Social media rotator widget for OBS',
      'OBS widget that cycles through your socials in an italic serif, using the handles in your brand vault. Hosted browser source.',
    ]),
    pack('vaporwave-ticker-widget', 'Vaporwave ticker', ['widget-vapor-ticker'], 900, 'A lower-third ticker on a sunset gradient.', 2150, [
      'Vaporwave scrolling ticker for OBS',
      'Lower-third ticker for OBS that scrolls your announcements across a sunset gradient. Hosted browser source.',
    ]),
    pack('minimalist-session-timer', 'Minimalist session timer', ['widget-minimal-session'], 900, 'A small badge that counts how long you’ve been live.', 2160, [
      'Stream uptime timer widget for OBS',
      'Session timer for OBS that shows how long you’ve been live, in a small off-white badge. Hosted browser source.',
    ]),
    pack('cozy-chat-questions-widget', 'Cozy chat questions', ['widget-cozy-questions'], 900, 'A lined-paper note that asks your chat AI-written questions.', 2165, [
      'Chat questions widget for OBS',
      'OBS widget that asks your chat a new question every few seconds, written by AI on your topic while you stream. Hosted browser source.',
    ]),
    pack('japanese-streetwear-clock', 'Japanese streetwear clock', ['widget-jp-clock'], 900, 'A clock and date stamp in a poster style.', 2170, [
      'Stream clock and date widget for OBS',
      'OBS clock and date widget in a Japanese streetwear style. Set a time zone so viewers see your local time. Hosted browser source.',
    ]),
  ].filter((p) => p.templateIds.every(has));

  const paidWidgets = w.filter((p) => p.priceCents > 0);
  if (paidWidgets.length) {
    const sum = paidWidgets.reduce((n, p) => n + p.priceCents, 0);
    const ids = paidWidgets.flatMap((p) => p.templateIds);
    const styles = new Set(ids.map((id) => styleOf(id))).size;
    w.push({
      slug: 'all-widgets-bundle',
      name: 'All widgets',
      tagline: `All ${ids.length} paid widgets in one purchase.`,
      description: `Countdown timers, goal bars, tickers, a socials rotator, a session timer and a clock, in ${styles} styles. Use them with any overlay. Each one is its own hosted browser source.`,
      category: 'widgets',
      kind: 'bundle',
      priceCents: 2900,
      compareAtCents: sum,
      templateIds: [...new Set(ids)],
      bundleOf: paidWidgets.map((p) => p.slug),
      platforms: WIDGET_PLATFORMS,
      included: [`${ids.length} animated widgets in ${styles} styles`, 'Countdown timers, goal bars, tickers, a socials rotator, a session timer and a clock', 'Hosted OBS browser sources', 'Standard license: your own channels, monetized included'],
      tool: 'overlay',
      installGuide: 'obs-widgets',
      sort: 1990,
      featured: false,
      media: mediaFor(byId, ids, 10).filter((m) => !m.url.includes('--')),
      seoTitle: 'OBS widget bundle: countdowns, goal bars and tickers',
      seoDescription: 'Every paid OBS widget: countdown timers, stream goal bars, tickers, a socials rotator, a session timer and a clock. Hosted browser sources.',
    });
  }

  return [...out, ...w];
}
