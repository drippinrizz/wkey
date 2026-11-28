/**
 * Sponsorship pitch decks — 1920×1080 slides, one artboard per slide:
 *   cover · about · audience · content pillars · partners · packages · rates · contact
 * The same spacing system renders in every DocTheme; each theme supplies its own surfaces and details.
 */
import { F, SAMPLE, artboard, image, linear, radial, rect, ref, template, text, widget, type Obj } from '../kit';
import { brackets, hazard } from '../deco';
import {
  D, SLIDE, avatar, boardDepth, body, card, colorFields, contactRows, folio, hair, heading, identityFields, kicker, label, lockup, numeral, partnerFields, partnerTile, photo,
  priceField, sourceFields, statField, type DocTheme,
} from './kit';

const { w: W, h: H } = SLIDE;
const M = 120;
const CW = W - M * 2;

export type SlideKey = 'cover' | 'about' | 'audience' | 'pillars' | 'partners' | 'packages' | 'rates' | 'contact';
const SLIDE_LABEL: Record<SlideKey, string> = {
  cover: 'Cover',
  about: 'About',
  audience: 'Audience',
  pillars: 'Content',
  partners: 'Partners',
  packages: 'Packages',
  rates: 'Rates',
  contact: 'Contact',
};

/* ------------------------------------------------------------------ fields */

export function deckFields(th: DocTheme, slides: SlideKey[]): Obj[] {
  return [
    ...identityFields(th),
    F.text('schedule', 'Schedule', 'MON · WED · FRI — 8PM ET', { bind: 'brand.schedule', group: 'brand', maxLength: 200 }),
    ...statField(1, 'Followers'),
    ...statField(2, 'Avg. concurrent viewers', '000'),
    ...statField(3, 'Monthly hours watched', '00K'),
    ...statField(4, 'Avg. watch time', '00 min'),
    ...mixFields(),
    ...sourceFields(),
    ...partnerFields(th, 6),
    priceField('pkg1Price', 'Package 1 price'),
    priceField('pkg2Price', 'Package 2 price'),
    priceField('pkg3Price', 'Package 3 price'),
    ...(slides.includes('rates') ? [1, 2, 3, 4, 5, 6].map((n) => priceField(`rate${n}Price`, `Rate ${n} price`)) : []),
    ...colorFields(th),
  ];
}

/** Audience mix rows: label + share (0–100) driving a bar. Defaults are empty bars, never invented shares. */
export function mixFields(): Obj[] {
  const rows = [
    ['Ages 18–24', 'mix1'],
    ['Ages 25–34', 'mix2'],
    ['Top country', 'mix3'],
    ['Watch on mobile', 'mix4'],
  ];
  return rows.flatMap(([l, k], i) => [
    F.text(k, `Audience row ${i + 1}`, l, { maxLength: 32 }),
    F.number(`${k}Pct`, `Audience row ${i + 1} share (%)`, 0, { min: 0, max: 100, help: 'Your real share from platform analytics, from 0 to 100. The bar fills to match.' }),
  ]);
}

/* ------------------------------------------------------------------ slides */

function frame(th: DocTheme, id: SlideKey, i: number, total: number, layers: (Obj | Obj[] | false)[], role: 'cover' | 'content' | 'closing' = 'content') {
  return artboard(
    id,
    W,
    H,
    [th.backdrop(W, H, role), ...layers, role === 'cover' ? [] : folio(th, W, H, i + 1, total), th.finish?.(W, H) ?? []],
    { label: `${String(i + 1).padStart(2, '0')} ${SLIDE_LABEL[id]}`, platforms: ['pdf'], background: ref('bg'), ...boardDepth(th) },
  );
}

const sectionNo = (i: number) => String(i).padStart(2, '0');

function coverPhoto(th: DocTheme): Obj[] {
  switch (th.short) {
    case 'editorial':
      return [
        photo(th, [880, 0, 1040, H], { fit: 'contain', focusY: 1 }),
        rect([880, 0, 1040, H], { fill: linear(0, [0, ref('bg')], [0.35, '#0B0B0C00']) }),
        rect([880, H - 220, 1040, 220], { fill: linear(90, [0, '#0B0B0C00'], [1, ref('bg')]) }),
      ];
    case 'minimal':
      return [card(th, [1240, 120, 560, 700], { fill: th.panel }), photo(th, [1240, 120, 560, 700], { fit: 'contain', focusY: 1 }), label(th, [1240, 836, 560, 30], 'Fig. 01 — {{name}}', { size: 16 })];
    case 'tactical':
      return [
        rect([1120, 150, 660, 760], { fill: th.panel, stroke: { color: '#E8E4D833', width: 1.5, position: 'center' } }),
        photo(th, [1120, 150, 660, 760], { fit: 'contain', focusY: 1 }),
        brackets([1096, 126, 708, 808], ref('primary'), 56, 5),
        label(th, [1120, 930, 660, 30], 'SUBJECT // @{{handle}}', { size: 16, fill: ref('primary') }),
        ...hazard([1120, 112, 220, 14], ref('accent'), '#1A1D16', 18),
      ];
    case 'cozy':
      return [card(th, [1100, 130, 700, 820], { fill: th.panel }), photo(th, [1124, 154, 652, 772], { mask: 'rounded', radius: 22 })];
    default:
      return [
        card(th, [1100, 120, 700, 840], { fill: '#FFFFFF' }),
        rect([1120, 140, 660, 800], { fill: linear(120, [0, ref('primary')], [1, '#1D2A3A']), radius: 14 }),
        rect([1120, 140, 660, 800], { fill: radial(0.5, 0.35, 0.6, [0, '#FFFFFF59'], [1, '#FFFFFF00']), radius: 14 }),
        photo(th, [1120, 140, 660, 800], { mask: 'rounded', radius: 14, focusY: 0.3 }),
      ];
  }
}

function cover(th: DocTheme, i: number, total: number) {
  return frame(
    th,
    'cover',
    i,
    total,
    [
      coverPhoto(th),
      lockup(th, M, 96, 56),
      kicker(th, M, 180, 'Sponsorship deck', { w: 900 }),
      heading(th, [M - 6, 250, 960, 460], '{{name}}', { id: 'coverName', name: 'Name', size: th.short === 'tactical' ? 230 : 180, lineHeight: th.short === 'tactical' ? 0.9 : 0.98, maxLines: 2, valign: 'bottom' }),
      body(th, [M, 730, 860, 110], '{{tagline}}', { id: 'coverTagline', name: 'Tagline', size: 36, lineHeight: 1.3, fill: th.muted, maxLines: 2, weight: th.bodyWeight }),
      hair(th, [M, 880, 860, th.short === 'minimal' ? 2 : 1]),
      label(th, [M, 900, 430, 40], '{{email}}', { size: 18, fill: ref('ink') }),
      label(th, [M + 430, 900, 430, 40], '{{website}}', { size: 18, fill: ref('ink'), align: 'right' }),
    ],
    'cover',
  );
}

function about(th: DocTheme, i: number, total: number, n: number) {
  const facts: [string, string][] = [
    ['Based in', 'City, Country'],
    ['Streaming since', 'Year you started'],
    ['Languages', 'English'],
    ['Live', '{{schedule}}'],
    ['Platforms', 'Twitch · YouTube · TikTok'],
  ];
  const fx = 1160;
  const fw = W - M - fx;
  const rowH = 118;
  return frame(th, 'about', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — About`),
    heading(th, [M - 4, 180, 940, 260], 'Long-form gameplay, five nights a week.', { id: 'aboutTitle', name: 'About headline', size: 84, lineHeight: 1.02, maxLines: 3 }),
    body(th, [M, 480, 900, 360], 'I stream story-driven and competitive games to a chat that talks back. Viewers come for the gameplay and stay for the conversation, so a sponsor segment lands as part of the show instead of an interruption.', { id: 'aboutBody', name: 'About text', size: 30, lineHeight: 1.45, maxLines: 8 }),
    card(th, [fx, 180, fw, rowH * facts.length + 60]),
    avatar([fx + fw - 140, 210, 100, 100], th.short === 'editorial' ? { filters: { grayscale: 1 } } : {}),
    ...facts.flatMap(([k, v], r): Obj[] => [
      label(th, [fx + 40, 220 + r * rowH, fw - 200, 30], k, { size: 16 }),
      text([fx + 40, 252 + r * rowH, fw - 80, 50], v, { id: `fact${r + 1}`, name: k, font: th.body, weight: th.bodyStrong, size: 32, fill: th.panelInk, maxLines: 1, valign: 'middle' }),
      ...(r < facts.length - 1 ? [hair(th, [fx + 40, 220 + (r + 1) * rowH - 14, fw - 80, 1])] : []),
    ]),
  ]);
}

function audience(th: DocTheme, i: number, total: number, n: number) {
  const colW = CW / 4;
  const stats = [1, 2, 3, 4];
  const barColor = ref('primary');
  const track = th.dark ? '#FFFFFF1A' : '#0000000F';
  return frame(th, 'audience', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — Audience`),
    heading(th, [M - 4, 180, 1200, 120], 'Who watches', { id: 'audienceTitle', name: 'Audience headline', size: 84, maxLines: 1 }),
    ...stats.flatMap((s, k) => {
      const x = M + k * colW;
      return [
        hair(th, [x, 350, colW - 40, th.short === 'minimal' ? 2 : 1]),
        numeral(th, [x - 4, 370, colW - 40, 150], `{{stat${s}Value}}`, { id: `stat${s}`, name: `Stat ${s}`, size: 128, fill: k === 0 ? th.primaryText : ref('ink') }),
        text([x, 530, colW - 50, 44], `{{stat${s}Label}}`, { id: `stat${s}Label`, name: `Stat ${s} label`, font: th.body, weight: th.bodyStrong, size: 26, fill: th.muted, maxLines: 2, valign: 'top' }),
      ];
    }),
    label(th, [M, 650, 800, 30], 'Audience mix', { size: 16, fill: ref('ink') }),
    ...[1, 2, 3, 4].flatMap((r, k) => {
      const x = M + (k % 2) * (CW / 2 + 20);
      const y = 700 + Math.floor(k / 2) * 110;
      const w = CW / 2 - 60;
      return [
        widget([x, y, w, 64], 'goal-bar', { id: `mix${r}Bar`, name: `Audience row ${r}`, font: th.body, weight: th.bodyStrong, size: 26, fill: ref('ink'), accent: barColor, track, align: 'left', config: { label: `{{mix${r}}}`, current: ref(`mix${r}Pct`), target: 100, showNumbers: false } }),
        text([x + w - 160, y, 160, 40], `{{mix${r}Pct}}%`, { id: `mix${r}Value`, name: `Audience row ${r} value`, font: th.label, weight: th.labelWeight, size: 22, fill: th.muted, align: 'right', maxLines: 1, valign: 'middle', locked: true }),
      ];
    }),
    label(th, [M, 940, CW, 30], '{{statsSource}} · {{statsDate}}', { size: 14 }),
  ]);
}

function pillars(th: DocTheme, i: number, total: number, n: number) {
  const items = [
    { img: SAMPLE.arena, title: 'Ranked grind', body: 'Long competitive sessions with live commentary and post-match breakdowns.' },
    { img: SAMPLE.lowpoly, title: 'First playthroughs', body: 'New releases played blind, start to credits, with chat steering the choices.' },
    { img: SAMPLE.city, title: 'Community nights', body: 'Viewer games, giveaways and Q&A. The most engaged stream of the week.' },
  ];
  const gap = 40;
  const cw = (CW - gap * 2) / 3;
  return frame(th, 'pillars', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — Content`),
    heading(th, [M - 4, 180, 1400, 120], 'What the channel makes', { id: 'pillarsTitle', name: 'Content headline', size: 84, maxLines: 1 }),
    ...items.flatMap((it, k) => {
      const x = M + k * (cw + gap);
      return [
        card(th, [x, 350, cw, 320], { shadow: null }),
        image([x, 350, cw, 320], it.img, { id: `pillar${k + 1}Img`, name: `Pillar ${k + 1} image`, mask: th.radius ? 'rounded' : 'none', radius: th.radius, ...(th.photoFilters ? { filters: th.photoFilters } : {}) }),
        numeral(th, [x, 700, 140, 60], `0${k + 1}`, { size: 44, fill: th.primaryText, valign: 'middle' }),
        text([x, 770, cw, 56], it.title, { id: `pillar${k + 1}Title`, name: `Pillar ${k + 1} title`, font: D, weight: th.displayWeight, size: 44, letterSpacing: th.displayTrack, transform: th.displayCase, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        body(th, [x, 840, cw, 110], it.body, { id: `pillar${k + 1}Body`, name: `Pillar ${k + 1} text`, size: 24, lineHeight: 1.4, maxLines: 3 }),
      ];
    }),
  ]);
}

function partners(th: DocTheme, i: number, total: number, n: number) {
  const gap = 32;
  const tw = (CW - gap * 2) / 3;
  const th2 = 190;
  return frame(th, 'partners', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — Partners`),
    heading(th, [M - 4, 180, 1400, 120], 'Brands I’ve worked with', { id: 'partnersTitle', name: 'Partners headline', size: 84, maxLines: 1 }),
    ...[0, 1, 2, 3, 4, 5].flatMap((k) => partnerTile(th, [M + (k % 3) * (tw + gap), 350 + Math.floor(k / 3) * (th2 + gap), tw, th2], k + 1)),
    label(th, [M, 820, 600, 30], 'Campaign highlight', { size: 16, fill: th.primaryText }),
    body(th, [M, 860, CW, 100], 'Describe one campaign in two lines: what you made, where it ran and what the brand asked for. Link the VOD or clip in your email.', { id: 'campaign', name: 'Campaign highlight', size: 28, lineHeight: 1.4, fill: ref('ink'), maxLines: 2 }),
  ]);
}

function packages(th: DocTheme, i: number, total: number, n: number) {
  const items = [
    { name: 'Integration', list: '• 60–90 second live read\n• Logo on overlay for the segment\n• Link in chat and stream panel' },
    { name: 'Dedicated stream', list: '• Full sponsored stream\n• Overlay and screen takeover\n• Clip + short-form recap\n• Pinned link for one week' },
    { name: 'Campaign', list: '• Three streams over a month\n• Two short-form videos\n• Giveaway or code activation\n• End-of-campaign report' },
  ];
  const gap = 32;
  const cw = (CW - gap * 2) / 3;
  return frame(th, 'packages', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — Packages`),
    heading(th, [M - 4, 180, 1400, 120], 'Ways to work together', { id: 'packagesTitle', name: 'Packages headline', size: 84, maxLines: 1 }),
    ...items.flatMap((it, k) => {
      const x = M + k * (cw + gap);
      const hot = k === 1;
      const ink = hot ? th.onPrimary : ref('ink');
      const muted = hot ? th.onPrimary : th.muted;
      return [
        card(th, [x, 340, cw, 610], hot ? { fill: ref('primary'), stroke: null } : {}),
        label(th, [x + 44, 380, cw - 88, 30], hot ? 'Most booked' : `Package 0${k + 1}`, { size: 16, fill: muted }),
        text([x + 44, 420, cw - 88, 70], it.name, { id: `pkg${k + 1}Name`, name: `Package ${k + 1} name`, font: D, weight: th.displayWeight, size: 52, letterSpacing: th.displayTrack, transform: th.displayCase, fill: ink, maxLines: 1, valign: 'middle' }),
        label(th, [x + 44, 510, 200, 30], 'From', { size: 16, fill: muted }),
        numeral(th, [x + 40, 540, cw - 80, 100], `{{pkg${k + 1}Price}}`, { id: `pkg${k + 1}PriceText`, name: `Package ${k + 1} price`, size: 84, fill: ink }),
        rect([x + 44, 664, cw - 88, 1.5], { fill: hot ? '#FFFFFF59' : th.hair }),
        body(th, [x + 44, 690, cw - 88, 230], it.list, { id: `pkg${k + 1}List`, name: `Package ${k + 1} deliverables`, size: 26, lineHeight: 1.55, fill: hot ? th.onPrimary : th.panelInk, maxLines: 6 }),
      ];
    }),
  ]);
}

function rates(th: DocTheme, i: number, total: number, n: number) {
  const rows: [string, string][] = [
    ['Live integration', '60–90 second read, logo on overlay'],
    ['Dedicated stream', 'Two hours, full sponsor takeover'],
    ['Short-form video', 'One vertical video, 30–60 seconds'],
    ['Social post', 'Post on X or Instagram with link'],
    ['Discord announcement', 'Pinned message + community ping'],
    ['Usage rights', 'Clips in your paid ads, per month'],
  ];
  const y0 = 370;
  const rh = 88;
  const cols = [M, 820, 1500];
  return frame(th, 'rates', i, total, [
    kicker(th, M, 120, `${sectionNo(n)} — Rates`),
    heading(th, [M - 4, 180, 1400, 120], 'Rate card', { id: 'ratesTitle', name: 'Rates headline', size: 84, maxLines: 1 }),
    label(th, [cols[0], 320, 600, 30], 'Deliverable', { size: 16 }),
    label(th, [cols[1], 320, 600, 30], 'Details', { size: 16 }),
    label(th, [cols[2], 320, W - M - cols[2], 30], 'Rate', { size: 16, align: 'right' }),
    hair(th, [M, 356, CW, th.short === 'minimal' ? 2 : 1.5], { fill: th.short === 'minimal' ? ref('ink') : th.hair }),
    ...rows.flatMap(([item, detail], k) => {
      const y = y0 + k * rh;
      return [
        text([cols[0], y, 660, rh - 8], item, { id: `rate${k + 1}Item`, name: `Rate ${k + 1} deliverable`, font: th.body, weight: th.bodyStrong, size: 32, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        text([cols[1], y, 660, rh - 8], detail, { id: `rate${k + 1}Detail`, name: `Rate ${k + 1} details`, font: th.body, weight: th.bodyWeight, size: 26, fill: th.muted, maxLines: 1, valign: 'middle' }),
        numeral(th, [cols[2], y, W - M - cols[2], rh - 8], `{{rate${k + 1}Price}}`, { id: `rate${k + 1}PriceText`, name: `Rate ${k + 1} price`, size: 44, align: 'right', valign: 'middle' }),
        hair(th, [M, y + rh - 2, CW, 1]),
      ];
    }),
    label(th, [M, 930, CW, 30], 'Rates in USD. Bundles, exclusivity and longer usage quoted on request.', { size: 17, transform: 'none', letterSpacing: 0.01, font: th.body, weight: th.bodyWeight, id: 'ratesNote', name: 'Rates note' }),
  ]);
}

function contact(th: DocTheme, i: number, total: number) {
  return frame(
    th,
    'contact',
    i,
    total,
    [
      th.short === 'tactical' ? hazard([0, H - 18, W, 18], ref('primary'), '#1A1D16', 26) : [],
      kicker(th, M, 160, 'Contact'),
      heading(th, [M - 6, 200, 1160, 420], 'Let’s make something together.', { id: 'contactTitle', name: 'Closing headline', size: 124, lineHeight: 0.98, maxLines: 3, valign: 'bottom' }),
      body(th, [M, 640, 960, 100], 'Tell me about the product and the timeline. I reply within two working days.', { id: 'contactBody', name: 'Closing text', size: 32, lineHeight: 1.4, maxLines: 2 }),
      contactRows(th, M, 780, 1000, { size: 32, gap: 62 }),
      card(th, [1360, 220, 440, 560], th.short === 'editorial' || th.short === 'minimal' ? { shadow: null } : {}),
      avatar([1440, 280, 280, 280], th.short === 'editorial' ? { filters: { grayscale: 1 } } : {}),
      text([1380, 590, 400, 60], '{{name}}', { id: 'contactName', name: 'Name', font: D, weight: th.displayWeight, size: 44, transform: th.displayCase, letterSpacing: th.displayTrack, fill: th.panelInk, align: 'center', maxLines: 1, valign: 'middle' }),
      label(th, [1380, 660, 400, 30], '@{{handle}}', { size: 18, fill: th.primaryText, align: 'center' }),
      label(th, [1380, 700, 400, 30], '{{schedule}}', { size: 14, align: 'center' }),
    ],
    'closing',
  );
}

/* ------------------------------------------------------------------ template */

export interface DeckDef {
  th: DocTheme;
  id: string;
  name: string;
  description: string;
  tags: string[];
  slides?: SlideKey[];
  tier?: 'free' | 'premium';
}

const ALL: SlideKey[] = ['cover', 'about', 'audience', 'pillars', 'partners', 'packages', 'rates', 'contact'];

export function deck(def: DeckDef) {
  const slides = def.slides ?? ALL;
  const total = slides.length;
  let section = 0;
  const boards = slides.map((s, i) => {
    if (s !== 'cover' && s !== 'contact') section++;
    switch (s) {
      case 'cover':
        return cover(def.th, i, total);
      case 'about':
        return about(def.th, i, total, section);
      case 'audience':
        return audience(def.th, i, total, section);
      case 'pillars':
        return pillars(def.th, i, total, section);
      case 'partners':
        return partners(def.th, i, total, section);
      case 'packages':
        return packages(def.th, i, total, section);
      case 'rates':
        return rates(def.th, i, total, section);
      case 'contact':
        return contact(def.th, i, total);
    }
  });
  return template({
    id: def.id,
    name: def.name,
    kind: 'pitch-deck',
    style: def.th.key,
    description: def.description,
    tags: def.tags,
    tier: def.tier,
    fields: deckFields(def.th, slides),
    artboards: boards,
  });
}

