/**
 * Single-page and Letter documents: rate cards (social 4:5 + Letter), media kit one-pagers,
 * creator résumés and brand collaboration proposals.
 */
import { F, artboard, ellipse, image, linear, pattern, poly, radial, rect, ref, template, text, widget, type Obj } from '../kit';
import { brackets, chamferPts } from '../deco';
import {
  D, LETTER, avatar, boardDepth, body, card, colorFields, contactRows, folio, hair, heading, identityFields, kicker, label, lockup, numeral, partnerFields, partnerTile, photo,
  priceField, sourceFields, statField, type DocTheme,
} from './kit';
import { mixFields } from './deck';
import { cozyLeaf } from './themes';

/* ================================================================== RATE CARD */

const RATE_ROWS: [string, string][] = [
  ['Live integration', '60–90 second read + overlay logo'],
  ['Dedicated stream', 'Two hours, full sponsor takeover'],
  ['Short-form video', 'One vertical video, 30–60 seconds'],
  ['Long-form video', 'Integrated segment in a YouTube video'],
  ['Social post', 'X or Instagram post with link'],
  ['Usage rights', 'Clips in your paid ads, per month'],
];

function rateFields(th: DocTheme): Obj[] {
  return [
    ...identityFields(th, { photo: false, tagline: 'Live gameplay, honest reviews and a community that shows up.' }),
    ...statField(1, 'Followers'),
    ...statField(2, 'Avg. live viewers', '000'),
    ...statField(3, 'Monthly views', '00K'),
    ...sourceFields(),
    ...RATE_ROWS.flatMap(([item, detail], i) => [
      F.text(`rate${i + 1}Item`, `Rate ${i + 1} deliverable`, item, { maxLength: 40 }),
      F.text(`rate${i + 1}Detail`, `Rate ${i + 1} details`, detail, { maxLength: 60 }),
      priceField(`rate${i + 1}Price`, `Rate ${i + 1} price`),
    ]),
    F.text('rateNote', 'Footnote', 'Prices in USD. Bundles, exclusivity and longer usage quoted on request.', { maxLength: 120 }),
    ...colorFields(th),
  ];
}

/** Rate card layout for any portrait size (social 1080×1350, Letter 1275×1650). */
function rateBoard(th: DocTheme, id: 'social' | 'letter', w: number, h: number): Obj {
  const u = w / 1080;
  const M = Math.round(72 * u);
  const CW = w - M * 2;
  const headerH = Math.round(h * 0.25);
  const statsY = headerH + Math.round(36 * u);
  const statsH = Math.round(150 * u);
  const tableY = statsY + statsH + Math.round(44 * u);
  const footH = Math.round(120 * u);
  const rowH = Math.floor((h - tableY - footH - Math.round(44 * u)) / RATE_ROWS.length);
  const cyber = th.short === 'cyber';
  const editorial = th.short === 'editorial';

  const header: Obj[] = editorial
    ? [
        hair(th, [M, M, CW, 1]),
        label(th, [M, M + 12 * u, CW / 2, 28 * u], 'Rate card', { size: 16 * u, fill: ref('primary') }),
        label(th, [w / 2, M + 12 * u, CW / 2, 28 * u], '@{{handle}}', { size: 16 * u, align: 'right' }),
        heading(th, [M - 4 * u, M + 60 * u, CW - 200 * u, headerH - M - 80 * u], '{{name}}', { id: 'name', name: 'Name', size: 150 * u, lineHeight: 0.95, maxLines: 2, valign: 'bottom' }),
        avatar([w - M - 170 * u, M + 70 * u, 170 * u, 170 * u], { filters: { grayscale: 1 } }),
        body(th, [M, headerH - 10 * u, CW, 40 * u], '{{tagline}}', { id: 'tagline', name: 'Tagline', size: 26 * u, maxLines: 1, italic: true, font: 'Fraunces' }),
      ]
    : [
        rect([0, 0, w, headerH], { fill: cyber ? linear(0, [0, '#1A0B2E'], [1, '#0A0614']) : ref('primary') }),
        ...(cyber
          ? [pattern([0, 0, w, headerH], 'grid', { color: '#2EF2FF14', spacing: 40 * u, size: 1 }), rect([0, headerH - 3 * u, w, 3 * u], { fill: ref('primary'), shadow: { color: '#FF2E88', blur: 18 } })]
          : [pattern([0, 0, w, headerH], 'dots', { color: '#FFFFFF1F', spacing: 30 * u, size: 1.6 * u }), rect([0, 0, w, headerH], { fill: radial(0.9, 0.1, 0.8, [0, '#FFFFFF2E'], [1, '#FFFFFF00']) })]),
        ...(cyber ? [rect([M - 6 * u, M - 6 * u, 192 * u, 192 * u], { stroke: { color: ref('accent'), width: 3 * u, position: 'center' }, shadow: { color: '#2EF2FF', blur: 14 } })] : [ellipse([M - 8 * u, M - 8 * u, 196 * u, 196 * u], { fill: '#FFFFFF33' })]),
        image([M, M, 180 * u, 180 * u], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: cyber ? 'none' : 'circle' }),
        label(th, [M + 220 * u, M + 6 * u, CW - 220 * u, 30 * u], 'Rate card', { size: 18 * u, fill: cyber ? ref('accent') : '#FFFFFFCC' }),
        heading(th, [M + 216 * u, M + 40 * u, CW - 216 * u, 96 * u], '{{name}}', { id: 'name', name: 'Name', size: (cyber ? 64 : 84) * u, maxLines: 1, valign: 'middle', fill: cyber ? ref('ink') : '#FFFFFF', shadow: cyber ? { color: '#FF2E88AA', blur: 18 } : undefined }),
        body(th, [M + 220 * u, M + 140 * u, CW - 220 * u, 40 * u], '@{{handle}} · {{tagline}}', { id: 'tagline', name: 'Tagline', size: 24 * u, maxLines: 1, fill: cyber ? th.muted : '#FFFFFFD9' }),
      ];

  const stats: Obj[] = [1, 2, 3].flatMap((s, k) => {
    const sw = CW / 3;
    const x = M + k * sw;
    return [
      k > 0 ? rect([x, statsY + 10 * u, 1.5, statsH - 20 * u], { fill: th.hair }) : false,
      numeral(th, [x + (k ? 28 * u : 0), statsY, sw - 40 * u, 96 * u], `{{stat${s}Value}}`, { id: `stat${s}`, name: `Stat ${s}`, size: 80 * u, fill: k === 0 ? th.primaryText : ref('ink'), shadow: cyber && k === 0 ? { color: '#2EF2FF88', blur: 14 } : undefined }),
      label(th, [x + (k ? 28 * u : 0), statsY + 104 * u, sw - 40 * u, 30 * u], `{{stat${s}Label}}`, { size: 15 * u }),
    ].filter(Boolean) as Obj[];
  });

  const rows: Obj[] = Array.from({ length: RATE_ROWS.length }, (_, k) => {
    const y = tableY + k * rowH;
    const zebra = !editorial && k % 2 === 0;
    const tagW = 260 * u;
    return [
      zebra ? rect([M - 20 * u, y, CW + 40 * u, rowH - 6 * u], { fill: cyber ? '#2EF2FF0D' : th.panel, radius: th.radius ? 14 * u : 0 }) : false,
      editorial || cyber ? hair(th, [M, y + rowH - 3 * u, CW, 1]) : false,
      text([M, y + rowH * 0.14, CW - tagW - 20 * u, rowH * 0.42], `{{rate${k + 1}Item}}`, { id: `rate${k + 1}Item`, name: `Rate ${k + 1} deliverable`, font: editorial ? 'Fraunces' : th.body, weight: editorial ? 400 : th.bodyStrong, size: 32 * u, fill: ref('ink'), maxLines: 1, valign: 'middle', transform: cyber ? 'uppercase' : 'none', letterSpacing: cyber ? 0.04 : 0 }),
      text([M, y + rowH * 0.54, CW - tagW - 20 * u, rowH * 0.32], `{{rate${k + 1}Detail}}`, { id: `rate${k + 1}Detail`, name: `Rate ${k + 1} details`, font: th.body, weight: th.bodyWeight, size: 21 * u, fill: th.muted, maxLines: 1, valign: 'middle' }),
      ...(cyber ? [poly([w - M - tagW, y + rowH * 0.18, tagW, rowH * 0.6], chamferPts(tagW, rowH * 0.6, 16 * u, ['tl', 'br']), { fill: '#FF2E881F', stroke: { color: ref('primary'), width: 2 * u, position: 'center' } })] : []),
      numeral(th, [w - M - tagW, y + rowH * 0.12, tagW - (cyber ? 22 * u : 0), rowH * 0.72], `{{rate${k + 1}Price}}`, { id: `rate${k + 1}PriceText`, name: `Rate ${k + 1} price`, size: (cyber ? 38 : 48) * u, align: 'right', valign: 'middle', fill: ref('ink') }),
    ].filter(Boolean) as Obj[];
  }).flat();

  const fy = h - footH;
  const footer: Obj[] = [
    hair(th, [M, fy, CW, editorial ? 1 : 1.5]),
    label(th, [M, fy + 22 * u, CW * 0.6, 26 * u], '{{rateNote}}', { size: 14 * u, transform: 'none', letterSpacing: 0.01, font: th.body, weight: th.bodyWeight }),
    label(th, [M, fy + 58 * u, CW * 0.6, 28 * u], '{{statsSource}} · {{statsDate}}', { size: 13 * u }),
    text([w - M - CW * 0.4, fy + 18 * u, CW * 0.4, 36 * u], '{{email}}', { id: 'email', name: 'Email', font: th.body, weight: th.bodyStrong, size: 24 * u, fill: ref('ink'), align: 'right', maxLines: 1, valign: 'middle' }),
    label(th, [w - M - CW * 0.4, fy + 58 * u, CW * 0.4, 28 * u], '{{website}}', { size: 15 * u, align: 'right', fill: th.primaryText }),
  ];

  return artboard(id, w, h, [th.backdrop(w, h, 'content'), header, stats, rows, footer, cyber ? brackets([M / 2, headerH + M / 3, w - M, h - headerH - M / 1.6], '#2EF2FF55', 40 * u, 3 * u) : [], th.finish?.(w, h) ?? []], {
    label: id === 'social' ? 'Social 4:5 (1080×1350)' : 'US Letter page',
    platforms: id === 'social' ? ['instagram', 'x', 'pdf'] : ['pdf'],
    background: ref('bg'),
    ...boardDepth(th),
  });
}

export function rateCard(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  return template({
    id: def.id,
    name: def.name,
    kind: 'rate-card',
    style: def.th.key,
    description: def.description,
    tags: def.tags,
    tier: def.tier,
    fields: rateFields(def.th),
    artboards: [rateBoard(def.th, 'social', 1080, 1350), rateBoard(def.th, 'letter', LETTER.w, LETTER.h)],
  });
}

/* ================================================================== MEDIA KIT ONE-PAGER (Letter) */

export function mediaKitOnePager(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  const th = def.th;
  const { w, h } = LETTER;
  const M = 84;
  const CW = w - M * 2;
  const cozy = th.short === 'cozy';
  const heroH = 560;
  const fields = [
    ...identityFields(th),
    F.longtext('about', 'About', 'I stream cozy and story games four nights a week, with a chat that feels like a living room. Partners get a host who actually uses the product on stream, in my own words.', { maxLength: 360 }),
    ...statField(1, 'Followers'),
    ...statField(2, 'Avg. live viewers', '000'),
    ...statField(3, 'Monthly views', '00K'),
    ...statField(4, 'Engagement rate', '0.0%'),
    ...mixFields(),
    ...sourceFields(),
    ...partnerFields(th, 4),
    F.text('pkg1Name', 'Package 1', 'Live integration', { maxLength: 32 }),
    priceField('pkg1Price', 'Package 1 price'),
    F.text('pkg2Name', 'Package 2', 'Dedicated stream', { maxLength: 32 }),
    priceField('pkg2Price', 'Package 2 price'),
    F.text('pkg3Name', 'Package 3', 'Monthly campaign', { maxLength: 32 }),
    priceField('pkg3Price', 'Package 3 price'),
    ...colorFields(th),
  ];
  const hero: (Obj | Obj[])[] = cozy
    ? [
        card(th, [M, M, CW, heroH - M], { fill: th.panel }),
        photo(th, [M + 24, M + 24, 560, heroH - M - 48], { mask: 'rounded', radius: 22 }),
        cozyLeaf(M + 520, M - 10, 90, 30, ref('accent')),
        cozyLeaf(M + 470, M + 10, 70, -20, '#A9BF8E'),
        rect([M + 610, M + 40, 150, 38], { fill: '#F4B6A6BF', rotation: -4 }),
        label(th, [M + 624, M + 42, 130, 34], 'Media kit', { size: 18, fill: ref('ink') }),
        heading(th, [M + 620, M + 100, CW - 660, 220], '{{name}}', { id: 'name', name: 'Name', size: 96, lineHeight: 0.95, maxLines: 2, valign: 'bottom' }),
        label(th, [M + 624, M + 330, CW - 660, 30], '@{{handle}}', { size: 20, fill: th.primaryText }),
        body(th, [M + 624, M + 370, CW - 664, 140], '{{tagline}}', { id: 'tagline', name: 'Tagline', size: 26, lineHeight: 1.35, maxLines: 3, fill: ref('ink') }),
      ]
    : [
        rect([0, 0, w, heroH], { fill: linear(120, [0, ref('primary')], [1, '#1D2A3A']) }),
        rect([0, 0, w, heroH], { fill: radial(0.75, 0.4, 0.6, [0, '#FFFFFF40'], [1, '#FFFFFF00']) }),
        pattern([0, 0, w, heroH], 'dots', { color: '#FFFFFF1A', spacing: 28, size: 1.5 }),
        photo(th, [w - 540, 40, 480, heroH - 40], { fit: 'contain', focusY: 1 }),
        lockup(th, M, M, 52, { fill: '#FFFFFF', w: 600 }),
        label(th, [M, 220, 600, 30], 'Media kit', { size: 18, fill: '#FFFFFFB3' }),
        heading(th, [M - 4, 250, 700, 200], '{{name}}', { id: 'name', name: 'Name', size: 110, lineHeight: 0.95, maxLines: 2, valign: 'top', fill: '#FFFFFF' }),
        body(th, [M, 470, 640, 90], '{{tagline}}', { id: 'tagline', name: 'Tagline', size: 26, lineHeight: 1.35, maxLines: 2, fill: '#FFFFFFD9' }),
      ];
  const y1 = heroH + 44;
  const statW = CW / 4;
  const leftW = 560;
  const rx = M + leftW + 60;
  const rw = w - M - rx;
  const y2 = y1 + 196;
  const board = artboard(
    'letter',
    w,
    h,
    [
      th.backdrop(w, h, 'content'),
      hero.flat() as Obj[],
      // stats
      ...[1, 2, 3, 4].flatMap((s, k) => [
        numeral(th, [M + k * statW, y1, statW - 24, 90], `{{stat${s}Value}}`, { id: `stat${s}`, name: `Stat ${s}`, size: 76, fill: k === 0 ? th.primaryText : ref('ink') }),
        label(th, [M + k * statW, y1 + 98, statW - 24, 26], `{{stat${s}Label}}`, { size: 14 }),
      ]),
      label(th, [M, y1 + 140, CW, 24], '{{statsSource}} · {{statsDate}}', { size: 12 }),
      hair(th, [M, y2 - 24, CW, 1.5]),
      // about + audience (left)
      kicker(th, M, y2, 'About', { size: 16, w: leftW }),
      body(th, [M, y2 + 40, leftW, 200], '{{about}}', { id: 'about', name: 'About', size: 23, lineHeight: 1.5, maxLines: 7, fill: ref('ink') }),
      kicker(th, M, y2 + 260, 'Audience', { size: 16, w: leftW }),
      ...[1, 2, 3, 4].flatMap((r, k) => {
        const y = y2 + 306 + k * 72;
        const track = th.dark ? '#FFFFFF1A' : '#0000000F';
        return [
          widget([M, y, leftW, 54], 'goal-bar', { id: `mix${r}Bar`, name: `Audience row ${r}`, font: th.body, weight: th.bodyStrong, size: 21, fill: ref('ink'), accent: ref('primary'), track, align: 'left', config: { label: `{{mix${r}}} · {{mix${r}Pct}}%`, current: ref(`mix${r}Pct`), target: 100, showNumbers: false } }),
        ];
      }),
      // packages + partners (right)
      card(th, [rx, y2 - 6, rw, 380], { shadow: cozy ? undefined : null }),
      kicker(th, rx + 32, y2 + 22, 'Packages · prices from', { size: 16, w: rw - 64 }),
      ...[1, 2, 3].flatMap((p, k) => {
        const y = y2 + 66 + k * 100;
        return [
          text([rx + 32, y, rw - 64, 40], `{{pkg${p}Name}}`, { id: `pkg${p}Name`, name: `Package ${p}`, font: th.body, weight: th.bodyStrong, size: 26, fill: th.panelInk, maxLines: 1, valign: 'middle' }),
          numeral(th, [rx + 30, y + 40, rw - 64, 50], `{{pkg${p}Price}}`, { id: `pkg${p}PriceText`, name: `Package ${p} price`, size: 40, fill: th.primaryText, valign: 'middle' }),
        ];
      }),
      kicker(th, rx, y2 + 404, 'Worked with', { size: 16, w: rw }),
      ...[0, 1, 2, 3].flatMap((k) => partnerTile(th, [rx + (k % 2) * ((rw - 16) / 2 + 16), y2 + 448 + Math.floor(k / 2) * 100, (rw - 16) / 2, 86], k + 1, { fill: th.panel })),
      // contact footer
      rect([0, h - 150, w, 150], { fill: cozy ? '#EFDCC6' : '#1D2A3A' }),
      ...contactRows(th, M, h - 128, 760, { size: 22, gap: 36, fill: cozy ? ref('ink') : '#FFFFFF', iconFill: cozy ? th.primaryText : ref('primary') }),
      avatar([w - M - 96, h - 123, 96, 96]),
      label(th, [w - M - 520, h - 92, 400, 30], '@{{handle}}', { size: 18, align: 'right', fill: cozy ? ref('ink') : '#FFFFFF' }),
      th.finish?.(w, h) ?? [],
    ],
    { label: 'US Letter page', platforms: ['pdf'], background: ref('bg'), ...boardDepth(th) },
  );
  return template({ id: def.id, name: def.name, kind: 'media-kit', style: th.key, description: def.description, tags: def.tags, tier: def.tier, fields, artboards: [board] });
}

/* ================================================================== RÉSUMÉ (Letter) */

export function resume(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  const th = def.th;
  const { w, h } = LETTER;
  const M = 96;
  const sideW = 330;
  const mx = M + sideW + 72;
  const mw = w - M - mx;
  const fields = [
    ...identityFields(th, { photo: false, tagline: 'Streamer, host and video editor' }),
    F.text('role', 'Title', 'Streamer · Host · Editor', { maxLength: 48 }),
    F.longtext('profile', 'Profile', 'Full-time streamer and on-camera host. I plan, produce and edit my own shows, run a moderated community and deliver sponsor segments that sound like me, on time.', { maxLength: 360 }),
    F.longtext('skills', 'Skills', 'Live hosting\nSponsor integrations\nVideo editing\nCommunity management\nStream production\nThumbnail design', { maxLength: 300 }),
    F.longtext('tools', 'Tools', 'OBS Studio\nPremiere Pro / DaVinci\nPhotoshop\nStreamlabs · StreamElements', { maxLength: 240 }),
    ...statField(1, 'Followers'),
    ...statField(2, 'Avg. live viewers', '000'),
    ...sourceFields(),
    ...colorFields(th),
  ];
  const jobs: [string, string, string, string][] = [
    ['Streamer & host', '@{{handle}} · Twitch / YouTube', 'Year – present', 'Plan and host live shows several nights a week. Produce clips and vertical edits from every stream. Deliver sponsor reads and track their results.'],
    ['Video editor', 'Freelance', 'Year – Year', 'Edit long-form videos and shorts for other creators: pacing, captions, thumbnails and upload packaging.'],
    ['Event host', 'Community tournaments', 'Year – Year', 'Host and cast community events, manage brackets and talk to sponsors on air.'],
  ];
  const board = artboard(
    'letter',
    w,
    h,
    [
      rect([0, 0, M + sideW + 36, h], { fill: th.panel }),
      // side column
      image([M, M, 200, 200], ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', filters: { grayscale: 0.2 } }),
      ellipse([M + 170, M + 160, 36, 36], { fill: ref('primary'), stroke: { color: ref('ink'), width: 2, position: 'center' } }),
      label(th, [M, M + 250, sideW, 26], 'Contact', { size: 15, fill: ref('ink') }),
      hair(th, [M, M + 284, sideW, 1.5], { fill: ref('ink') }),
      text([M, M + 300, sideW, 34], '{{email}}', { id: 'email', name: 'Email', font: th.body, weight: th.bodyStrong, size: 20, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      text([M, M + 338, sideW, 34], '{{website}}', { id: 'web', name: 'Website', font: th.body, weight: th.bodyWeight, size: 20, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      text([M, M + 380, sideW, 140], '{{socials}}', { id: 'socials', name: 'Socials', font: th.body, weight: th.bodyWeight, size: 18, lineHeight: 1.5, fill: th.muted, maxLines: 5, valign: 'top' }),
      label(th, [M, M + 560, sideW, 26], 'Skills', { size: 15, fill: ref('ink') }),
      hair(th, [M, M + 594, sideW, 1.5], { fill: ref('ink') }),
      body(th, [M, M + 612, sideW, 260], '{{skills}}', { id: 'skills', name: 'Skills', size: 21, lineHeight: 1.6, fill: ref('ink'), maxLines: 8 }),
      label(th, [M, M + 900, sideW, 26], 'Tools', { size: 15, fill: ref('ink') }),
      hair(th, [M, M + 934, sideW, 1.5], { fill: ref('ink') }),
      body(th, [M, M + 952, sideW, 200], '{{tools}}', { id: 'tools', name: 'Tools', size: 21, lineHeight: 1.6, fill: ref('ink'), maxLines: 6 }),
      label(th, [M, h - M - 180, sideW, 26], 'Channel', { size: 15, fill: ref('ink') }),
      hair(th, [M, h - M - 146, sideW, 1.5], { fill: ref('ink') }),
      numeral(th, [M, h - M - 134, sideW / 2, 60], '{{stat1Value}}', { id: 'stat1', name: 'Stat 1', size: 48 }),
      label(th, [M, h - M - 68, sideW / 2, 24], '{{stat1Label}}', { size: 12 }),
      numeral(th, [M + sideW / 2, h - M - 134, sideW / 2, 60], '{{stat2Value}}', { id: 'stat2', name: 'Stat 2', size: 48 }),
      label(th, [M + sideW / 2, h - M - 68, sideW / 2, 24], '{{stat2Label}}', { size: 12 }),
      label(th, [M, h - M - 30, sideW, 40], '{{statsSource}} · {{statsDate}}', { size: 11, maxLines: 2, lineHeight: 1.3 }),
      // main column
      heading(th, [mx - 4, M - 10, mw, 210], '{{name}}', { id: 'name', name: 'Name', size: 104, lineHeight: 0.95, maxLines: 2, valign: 'bottom' }),
      text([mx, M + 210, mw, 40], '{{role}}', { id: 'role', name: 'Title', font: th.body, weight: th.bodyStrong, size: 28, fill: th.muted, maxLines: 1, valign: 'middle' }),
      kicker(th, mx, M + 300, 'Profile', { size: 16, w: mw, fill: ref('ink') }),
      body(th, [mx, M + 344, mw, 170], '{{profile}}', { id: 'profile', name: 'Profile', size: 24, lineHeight: 1.5, maxLines: 5, fill: ref('ink') }),
      kicker(th, mx, M + 550, 'Experience', { size: 16, w: mw, fill: ref('ink') }),
      ...jobs.flatMap(([role, org, dates, desc], k) => {
        const y = M + 600 + k * 220;
        return [
          hair(th, [mx, y, mw, 1]),
          text([mx, y + 18, mw - 220, 40], role, { id: `job${k + 1}Role`, name: `Role ${k + 1}`, font: th.body, weight: 700, size: 28, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([mx + mw - 220, y + 18, 220, 40], dates, { id: `job${k + 1}Dates`, name: `Dates ${k + 1}`, font: th.label, weight: th.labelWeight, size: 18, fill: th.muted, align: 'right', maxLines: 1, valign: 'middle' }),
          text([mx, y + 58, mw, 32], org, { id: `job${k + 1}Org`, name: `Where ${k + 1}`, font: th.body, weight: th.bodyWeight, size: 21, fill: th.muted, maxLines: 1, valign: 'middle' }),
          body(th, [mx, y + 100, mw, 100], desc, { id: `job${k + 1}Desc`, name: `Description ${k + 1}`, size: 21, lineHeight: 1.5, maxLines: 3, fill: ref('ink') }),
        ];
      }),
      kicker(th, mx, h - M - 190, 'Selected partners', { size: 16, w: mw, fill: ref('ink') }),
      body(th, [mx, h - M - 146, mw, 120], 'List brands you have delivered work for, with one line on what you made. Only include real partnerships.', { id: 'partners', name: 'Selected partners', size: 21, lineHeight: 1.5, maxLines: 4, fill: th.muted }),
    ],
    { label: 'US Letter page', platforms: ['pdf'], background: ref('bg'), ...boardDepth(th) },
  );
  return template({ id: def.id, name: def.name, kind: 'resume', style: th.key, description: def.description, tags: def.tags, tier: def.tier, fields, artboards: [board] });
}

/* ================================================================== COLLABORATION PROPOSAL (Letter, 3 pages) */

export function proposal(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  const th = def.th;
  const { w, h } = LETTER;
  const M = 96;
  const CW = w - M * 2;
  const fields = [
    ...identityFields(th, { photo: false }),
    F.text('brandName', 'Brand name', 'Brand Name', { maxLength: 40 }),
    F.text('contactName', 'Brand contact', 'Contact name, role', { maxLength: 60 }),
    F.text('date', 'Date', 'Month DD, YYYY', { maxLength: 30 }),
    F.text('campaign', 'Campaign title', 'Launch week on stream', { maxLength: 48 }),
    F.image('partnerLogo', 'Brand logo', th.partnerLogo),
    priceField('price1', 'Option A price'),
    priceField('price2', 'Option B price'),
    priceField('price3', 'Option C price'),
    priceField('priceTotal', 'Recommended total'),
    ...colorFields(th),
  ];
  const page = (id: string, n: number, layers: (Obj | Obj[] | false)[]) =>
    artboard(id, w, h, [th.backdrop(w, h, n === 1 ? 'cover' : 'content'), ...layers, folio(th, w, h, n, 3, { margin: M, y: h - 72, left: 'Proposal for {{brandName}} · {{date}}' }), th.finish?.(w, h) ?? []], {
      label: `Page ${n}`,
      platforms: ['pdf'],
      background: ref('bg'),
      ...boardDepth(th),
    });

  const p1 = page('p1', 1, [
    lockup(th, M, M, 52),
    label(th, [w / 2, M + 11, CW / 2, 30], '{{date}}', { size: 16, align: 'right' }),
    kicker(th, M, 300, 'Collaboration proposal', { size: 20 }),
    heading(th, [M - 4, 350, CW, 260], '{{campaign}}', { id: 'campaign', name: 'Campaign title', size: 108, lineHeight: 0.98, maxLines: 2, valign: 'top' }),
    card(th, [M, 650, CW, 170], { fill: '#FFFFFF' }),
    label(th, [M + 40, 682, 300, 26], 'Prepared for', { size: 14 }),
    text([M + 40, 712, 600, 50], '{{brandName}}', { id: 'brandNameText', name: 'Brand name', font: D, weight: th.displayWeight, size: 40, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
    text([M + 40, 762, 600, 34], '{{contactName}}', { id: 'contactNameText', name: 'Brand contact', font: th.body, weight: th.bodyWeight, size: 22, fill: th.muted, maxLines: 1, valign: 'middle' }),
    image([w - M - 340, 690, 300, 90], ref('partnerLogo'), { id: 'partnerLogo', name: 'Brand logo', fit: 'contain', placeholder: 'Brand logo' }),
    body(th, [M, 880, CW, 360], 'Hi, thanks for the conversation. Below is a short plan for how we could introduce your product to my audience: what we would make, when it would go live and what it costs. Everything here is a starting point; tell me what matters most and I will adjust it.', { id: 'intro', name: 'Intro letter', size: 28, lineHeight: 1.55, maxLines: 8, fill: ref('ink') }),
    avatar([M, 1300, 120, 120]),
    text([M + 150, 1310, 600, 50], '{{name}}', { id: 'signName', name: 'Name', font: D, weight: th.displayWeight, size: 36, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
    label(th, [M + 152, 1366, 600, 30], '@{{handle}} · {{email}}', { size: 16 }),
  ]);

  const phases: [string, string, string][] = [
    ['Before', 'Warm-up', '• Teaser post on X and Instagram\n• Stream schedule announcement\n• Discord channel for the campaign'],
    ['Live', 'On stream', '• Dedicated stream with the product\n• Overlay, panel and chat link\n• Live read twice per stream'],
    ['After', 'Afterlife', '• Highlight clip + vertical recap\n• Pinned link for one week\n• Campaign report with your numbers'],
  ];
  const colW = (CW - 48) / 3;
  const p2 = page('p2', 2, [
    kicker(th, M, M, '01 — The idea', { size: 18 }),
    heading(th, [M - 4, M + 50, CW, 200], 'One week, three moments, one clear message.', { id: 'ideaTitle', name: 'Idea headline', size: 64, lineHeight: 1.04, maxLines: 3 }),
    body(th, [M, M + 270, CW, 200], 'Describe the concept in plain words: what the audience will see, why it fits the channel and what you want them to do next: visit, download or use a code. Keep it to one paragraph.', { id: 'ideaBody', name: 'Idea text', size: 26, lineHeight: 1.55, maxLines: 5 }),
    kicker(th, M, 640, '02 — Deliverables', { size: 18 }),
    ...phases.flatMap(([k, title, list], i) => {
      const x = M + i * (colW + 24);
      return [
        card(th, [x, 700, colW, 460], i === 1 ? { fill: ref('primary'), stroke: null } : {}),
        label(th, [x + 32, 730, colW - 64, 26], `Phase 0${i + 1} · ${k}`, { size: 14, fill: i === 1 ? th.onPrimary : th.muted }),
        text([x + 32, 766, colW - 64, 56], title, { id: `phase${i + 1}Title`, name: `Phase ${i + 1} title`, font: D, weight: th.displayWeight, size: 40, fill: i === 1 ? th.onPrimary : ref('ink'), maxLines: 1, valign: 'middle', letterSpacing: th.displayTrack }),
        body(th, [x + 32, 850, colW - 64, 280], list, { id: `phase${i + 1}List`, name: `Phase ${i + 1} deliverables`, size: 22, lineHeight: 1.6, maxLines: 7, fill: i === 1 ? th.onPrimary : ref('ink') }),
      ];
    }),
    kicker(th, M, 1210, '03 — Timeline', { size: 18 }),
    ...['Week 1', 'Week 2', 'Week 3', 'Week 4'].flatMap((wk, i) => {
      const x = M + i * (CW / 4);
      const steps = ['Brief + assets', 'Teasers live', 'Stream week', 'Report'];
      return [
        rect([x, 1270, CW / 4 - 12, 8], { fill: i === 2 ? ref('primary') : th.hair, radius: 4 }),
        label(th, [x, 1294, CW / 4 - 12, 26], wk, { size: 14 }),
        text([x, 1326, CW / 4 - 12, 40], steps[i], { id: `step${i + 1}`, name: `${wk} step`, font: th.body, weight: th.bodyStrong, size: 22, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
      ];
    }),
  ]);

  const options: [string, string][] = [
    ['Option A: Integration', 'One live read per stream across two streams, overlay logo, chat link.'],
    ['Option B: Dedicated stream', 'A full sponsored stream plus a highlight clip and a vertical recap.'],
    ['Option C: Campaign week', 'Everything in the plan on page two, including the campaign report.'],
  ];
  const p3 = page('p3', 3, [
    kicker(th, M, M, '04 — Investment', { size: 18 }),
    heading(th, [M - 4, M + 50, CW, 120], 'Options and pricing', { id: 'priceTitle', name: 'Pricing headline', size: 64, maxLines: 1 }),
    ...options.flatMap(([title, desc], i) => {
      const y = 330 + i * 150;
      return [
        hair(th, [M, y, CW, 1.5]),
        text([M, y + 24, CW - 320, 44], title, { id: `option${i + 1}Title`, name: `Option ${i + 1}`, font: th.body, weight: 700, size: 28, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
        body(th, [M, y + 72, CW - 320, 70], desc, { id: `option${i + 1}Desc`, name: `Option ${i + 1} details`, size: 21, lineHeight: 1.45, maxLines: 2 }),
        numeral(th, [w - M - 300, y + 20, 300, 80], `{{price${i + 1}}}`, { id: `price${i + 1}Text`, name: `Option ${i + 1} price`, size: 54, align: 'right', valign: 'middle' }),
      ];
    }),
    card(th, [M, 800, CW, 150], { fill: ref('primary'), stroke: null }),
    label(th, [M + 40, 830, 500, 26], 'Recommended', { size: 15, fill: th.onPrimary }),
    text([M + 40, 864, 640, 56], 'Option C: Campaign week', { id: 'recommended', name: 'Recommended option', font: D, weight: th.displayWeight, size: 40, fill: th.onPrimary, maxLines: 1, valign: 'middle' }),
    numeral(th, [w - M - 400, 820, 360, 110], '{{priceTotal}}', { id: 'priceTotalText', name: 'Recommended price', size: 76, fill: th.onPrimary, align: 'right', valign: 'middle' }),
    kicker(th, M, 1010, '05 — Terms', { size: 18 }),
    body(th, [M, 1056, CW / 2 - 30, 260], '• Half on signing, half on delivery\n• Usage: organic, 30 days\n• Paid usage quoted separately\n• One round of script feedback', { id: 'terms', name: 'Terms', size: 22, lineHeight: 1.6, maxLines: 7, fill: ref('ink') }),
    body(th, [M + CW / 2 + 30, 1056, CW / 2 - 30, 260], 'Next step: reply with the option you prefer and the launch date. I will send a contract and a content brief within two working days.', { id: 'nextStep', name: 'Next step', size: 22, lineHeight: 1.55, maxLines: 6, fill: ref('ink') }),
    hair(th, [M, 1400, CW / 2 - 40, 1.5], { fill: ref('ink') }),
    hair(th, [M + CW / 2 + 40, 1400, CW / 2 - 40, 1.5], { fill: ref('ink') }),
    label(th, [M, 1414, CW / 2 - 40, 26], '{{brandName}}, signature and date', { size: 14 }),
    label(th, [M + CW / 2 + 40, 1414, CW / 2 - 40, 26], '{{name}}, signature and date', { size: 14 }),
  ]);

  return template({ id: def.id, name: def.name, kind: 'pitch-deck', style: th.key, description: def.description, tags: def.tags, tier: def.tier, fields, artboards: [p1, p2, p3] });
}

