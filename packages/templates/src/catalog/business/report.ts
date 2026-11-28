/**
 * Creator analytics / campaign report — four 1920×1080 slides: cover + headline numbers, results
 * with a bar chart, highlights, and next steps. Every value is a field with a placeholder default;
 * chart bars are goal-bar widgets bound to 0–100 number fields, so they draw exactly what the
 * creator types and nothing until then.
 */
import { F, SAMPLE, artboard, image, innerShadow, rect, ref, template, text, widget, type Obj } from '../kit';
import { D, SLIDE, avatar, boardDepth, body, card, colorFields, contactRows, folio, hair, heading, identityFields, kicker, label, lockup, numeral, statField, type DocTheme } from './kit';

const { w: W, h: H } = SLIDE;
const M = 120;
const CW = W - M * 2;
const BARS = 8;

export function report(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  const th = def.th;
  const fields = [
    ...identityFields(th, { photo: false }),
    F.text('brandName', 'Partner / brand', 'Brand Name', { maxLength: 40 }),
    F.text('campaign', 'Campaign', 'Launch week campaign', { maxLength: 48 }),
    F.text('period', 'Reporting period', 'Month DD – Month DD, YYYY', { maxLength: 48 }),
    F.image('partnerLogo', 'Brand logo', th.partnerLogo),
    ...statField(1, 'Live views', '00K'),
    ...statField(2, 'Peak viewers', '000'),
    ...statField(3, 'Link clicks', '0,000'),
    ...statField(4, 'Hours watched', '0,000'),
    ...statField(5, 'Clip + short views', '00K'),
    ...statField(6, 'Chat messages', '0,000'),
    ...statField(7, 'Code redemptions', '000'),
    F.text('chartTitle', 'Chart title', 'Average viewers per stream', { maxLength: 48 }),
    ...Array.from({ length: BARS }, (_, i) => F.number(`bar${i + 1}`, `Bar ${i + 1} (0–100)`, 0, { min: 0, max: 100, help: 'Bar height as a percentage of your best result, from 0 to 100. Use your real values.' })),
    F.text('statsSource', 'Source line', 'Source: platform analytics + brand link tracking', { maxLength: 80 }),
    ...colorFields(th),
  ];
  const slide = (id: string, n: number, label_: string, layers: (Obj | Obj[] | false)[], role: 'cover' | 'content' = 'content') =>
    artboard(id, W, H, [th.backdrop(W, H, role), ...layers, folio(th, W, H, n, 4, { left: '{{campaign}} · {{period}}' }), th.finish?.(W, H) ?? []], {
      label: `${String(n).padStart(2, '0')} ${label_}`,
      platforms: ['pdf'],
      background: ref('bg'),
      ...boardDepth(th),
    });

  const s1 = slide(
    'summary',
    1,
    'Summary',
    [
      lockup(th, M, 96, 56),
      image([W - M - 300, 96, 300, 56], ref('partnerLogo'), { id: 'partnerLogo', name: 'Brand logo', fit: 'contain', placeholder: 'Brand logo' }),
      kicker(th, M, 250, 'Campaign report · {{brandName}}', { w: 1200 }),
      heading(th, [M - 6, 300, 1300, 260], '{{campaign}}', { id: 'campaign', name: 'Campaign', size: 128, lineHeight: 0.98, maxLines: 2, valign: 'top' }),
      label(th, [M, 580, 1000, 34], '{{period}}', { size: 20, fill: ref('ink') }),
      ...[1, 2, 3].flatMap((s, k) => {
        const x = M + k * (CW / 3);
        return [
          card(th, [x, 680, CW / 3 - 32, 260]),
          label(th, [x + 40, 712, CW / 3 - 112, 30], `{{stat${s}Label}}`, { size: 16 }),
          numeral(th, [x + 36, 750, CW / 3 - 112, 150], `{{stat${s}Value}}`, { id: `stat${s}`, name: `Stat ${s}`, size: 120, fill: k === 0 ? th.primaryText : ref('ink') }),
        ];
      }),
    ],
    'cover',
  );

  const chartX = M;
  const chartY = 380;
  const chartW = 1060;
  const chartH = 480;
  const slot = chartW / BARS;
  const barBox = 96; // unrotated widget height → bar thickness 0.34×
  const track = th.dark ? '#FFFFFF14' : '#1D2A3A0F';
  const s2 = slide('results', 2, 'Results', [
    kicker(th, M, 120, '01 — Results'),
    heading(th, [M - 4, 180, 1400, 120], 'What the campaign delivered', { id: 'resultsTitle', name: 'Results headline', size: 84, maxLines: 1 }),
    label(th, [chartX, 330, chartW, 30], '{{chartTitle}}', { size: 16, fill: ref('ink') }),
    // recessed plot well: a faint inset so the bars read as sitting in a tray
    rect([chartX - 24, chartY - 20, chartW + 48, chartH + 40], { fill: th.dark ? '#FFFFFF08' : '#00000008', radius: th.radius ? 16 : 6, innerShadow: innerShadow(th.dark ? '#00000080' : '#1D2A3A24', { blur: 18, y: 4 }) }),
    ...[0, 0.25, 0.5, 0.75, 1].map((f) => hair(th, [chartX, chartY + chartH * (1 - f), chartW, 1])),
    ...Array.from({ length: BARS }, (_, i) => {
      const cx = chartX + slot * i + slot / 2;
      const cy = chartY + chartH / 2;
      return [
        // goal-bar rotated −90°: fills upward from the baseline in proportion to the field value
        widget([cx - chartH / 2, cy - barBox / 2, chartH, barBox], 'goal-bar', {
          id: `bar${i + 1}Bar`,
          name: `Bar ${i + 1}`,
          font: th.body,
          size: 10,
          fill: '#00000000',
          accent: i === BARS - 1 ? ref('accent') : ref('primary'),
          track,
          rotation: -90,
          config: { label: '', current: ref(`bar${i + 1}`), target: 100, showNumbers: false },
        }),
        text([cx - slot / 2 + 20, chartY + chartH + 14, slot - 4, 30], `S${i + 1}`, { id: `bar${i + 1}Label`, name: `Bar ${i + 1} label`, font: th.label, weight: th.labelWeight, size: 15, fill: th.muted, maxLines: 1, valign: 'middle', align: 'center' }),
      ];
    }).flat(),
    label(th, [chartX, chartY + chartH + 60, chartW, 26], 'Bars draw from the values you enter (0–100). Labels are editable.', { size: 13, transform: 'none', letterSpacing: 0.01 }),
    ...[4, 5, 6, 7].flatMap((s, k) => {
      const x = 1300;
      const y = 330 + k * 150;
      return [
        hair(th, [x, y, W - M - x, 1.5]),
        numeral(th, [x, y + 14, W - M - x, 90], `{{stat${s}Value}}`, { id: `stat${s}`, name: `Stat ${s}`, size: 72, fill: k === 0 ? th.primaryText : ref('ink') }),
        label(th, [x, y + 108, W - M - x, 28], `{{stat${s}Label}}`, { size: 15 }),
      ];
    }),
    label(th, [M, 940, CW, 26], '{{statsSource}}', { size: 14 }),
  ]);

  const clips = [SAMPLE.arena, SAMPLE.city, SAMPLE.lowpoly];
  const s3 = slide('highlights', 3, 'Highlights', [
    kicker(th, M, 120, '02 — Highlights'),
    heading(th, [M - 4, 180, 1400, 120], 'Moments worth sharing', { id: 'highlightsTitle', name: 'Highlights headline', size: 84, maxLines: 1 }),
    ...clips.flatMap((src, k) => {
      const cw = (CW - 64) / 3;
      const x = M + k * (cw + 32);
      return [
        image([x, 340, cw, cw * 0.5625], src, { id: `clip${k + 1}`, name: `Highlight ${k + 1} image`, mask: th.radius ? 'rounded' : 'none', radius: th.radius }),
        label(th, [x, 340 + cw * 0.5625 + 24, cw, 26], `Highlight 0${k + 1}`, { size: 14, fill: th.primaryText }),
        body(th, [x, 340 + cw * 0.5625 + 58, cw, 100], ['The product reveal on stream, with chat reacting live.', 'The vertical recap posted the next morning.', 'The giveaway segment that closed the week.'][k], { id: `clip${k + 1}Text`, name: `Highlight ${k + 1} text`, size: 24, lineHeight: 1.4, maxLines: 3, fill: ref('ink') }),
      ];
    }),
    card(th, [M, 820, CW, 130], { shadow: null }),
    label(th, [M + 40, 840, 400, 26], 'What worked', { size: 14 }),
    body(th, [M + 40, 872, CW - 80, 70], 'Summarise in one or two sentences what landed best with the audience and why. Quote real chat or comment reactions only.', { id: 'worked', name: 'What worked', size: 24, lineHeight: 1.4, maxLines: 2, fill: ref('ink') }),
  ]);

  const s4 = slide('next', 4, 'Next steps', [
    kicker(th, M, 160, '03 — Next'),
    heading(th, [M - 6, 210, 1100, 400], 'Thank you. Here is what I would do next.', { id: 'nextTitle', name: 'Closing headline', size: 112, lineHeight: 1.0, maxLines: 3, valign: 'top' }),
    body(th, [M, 640, 1000, 180], '• Repeat the dedicated stream in the next content season\n• Add a second short-form recap for reach\n• Test a longer code window for redemptions', { id: 'nextList', name: 'Next steps', size: 28, lineHeight: 1.6, maxLines: 5, fill: ref('ink') }),
    card(th, [1300, 210, W - M - 1300, 600]),
    avatar([1300 + (W - M - 1300 - 220) / 2, 260, 220, 220]),
    text([1320, 510, W - M - 1340, 60], '{{name}}', { id: 'contactName', name: 'Name', font: D, weight: th.displayWeight, size: 44, letterSpacing: th.displayTrack, fill: ref('ink'), align: 'center', maxLines: 1, valign: 'middle' }),
    label(th, [1320, 580, W - M - 1340, 30], '@{{handle}}', { size: 18, fill: th.primaryText, align: 'center' }),
    ...contactRows(th, 1350, 650, W - M - 1390, { size: 22, gap: 44 }).slice(0, 4),
  ]);

  return template({ id: def.id, name: def.name, kind: 'report', style: th.key, description: def.description, tags: def.tags, tier: def.tier, fields, artboards: [s1, s2, s3, s4] });
}

void rect;
