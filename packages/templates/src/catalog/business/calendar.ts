/**
 * Content calendars: a 1920×1080 month planner (weeks × days with movable content chips) and a
 * 1080×1920 weekly schedule story for Instagram / TikTok / X.
 */
import { F, artboard, innerShadow, rect, ref, template, text, vec, type Obj } from '../kit';
import { D, avatar, boardDepth, body, colorFields, heading, identityFields, kicker, label, type DocTheme } from './kit';
import { cozyLeaf } from './themes';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Content types and their chip colors per theme. */
function types(th: DocTheme): { key: string; label: string; fill: unknown; ink: string }[] {
  const cozy = th.short === 'cozy';
  return [
    { key: 'stream', label: 'Stream', fill: ref('primary'), ink: '#FFFFFF' },
    { key: 'video', label: 'Video', fill: ref('accent'), ink: '#FFFFFF' },
    { key: 'short', label: 'Short', fill: cozy ? '#F4B6A6' : '#22A06B', ink: cozy ? '#5B3A29' : '#FFFFFF' },
    { key: 'sponsor', label: 'Sponsor', fill: ref('ink'), ink: cozy ? '#FFF8EE' : '#FFFFFF' },
  ];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function gridPath(x0: number, y0: number, cols: number, rows: number, cw: number, rh: number, t: number): string {
  let d = '';
  for (let c = 0; c <= cols; c++) d += `M${r2(c * cw)} 0h${t}v${r2(rows * rh)}h${-t}Z`;
  for (let r = 0; r <= rows; r++) d += `M0 ${r2(r * rh)}h${r2(cols * cw + t)}v${t}h${r2(-(cols * cw + t))}Z`;
  void x0;
  void y0;
  return d;
}

function month(th: DocTheme): Obj {
  const W = 1920;
  const H = 1080;
  const M = 80;
  const gx = M + 110;
  const gy = 300;
  const cw = (W - M - gx) / 7;
  const rh = (H - 70 - gy) / 5;
  const T = types(th);
  const cozy = th.short === 'cozy';
  // [week, day, type index, text]
  const chips: [number, number, number, string][] = [
    [0, 0, 0, '8PM · Ranked night'],
    [0, 2, 2, 'Clip of the week'],
    [0, 4, 0, '8PM · Community games'],
    [1, 1, 1, 'Video: tier list'],
    [1, 3, 3, 'Sponsor integration'],
    [1, 5, 0, '2PM · Long stream'],
    [2, 0, 0, '8PM · Ranked night'],
    [2, 2, 2, 'Shorts batch'],
    [2, 6, 1, 'Video: retrospective'],
    [3, 1, 0, '8PM · Collab stream'],
    [3, 4, 3, 'Giveaway + code'],
    [4, 2, 2, 'Month recap short'],
  ];
  return artboard(
    'month',
    W,
    H,
    [
      th.backdrop(W, H, 'content'),
      cozy ? [cozyLeaf(W - 150, 30, 110, 25), cozyLeaf(W - 220, 60, 80, -35, '#A9BF8E')] : [],
      kicker(th, M, 70, 'Content calendar · @{{handle}}', { size: 18, w: 900 }),
      heading(th, [M - 4, 110, 1000, 130], '{{month}}', { id: 'month', name: 'Month', size: 110, maxLines: 1, valign: 'middle' }),
      // legend
      ...T.flatMap((t, i) => {
        const x = W - M - (T.length - i) * 170 + 20;
        return [rect([x, 160, 22, 22], { fill: t.fill, radius: 6 }), label(th, [x + 32, 154, 130, 34], t.label, { size: 16, fill: ref('ink') })];
      }),
      // day header
      ...DAYS.map((d, i) => label(th, [gx + i * cw + 16, gy - 44, cw - 32, 32], d, { size: 16, fill: i >= 5 ? th.primaryText : th.muted })),
      rect([gx, gy, cw * 7, rh * 5], { fill: cozy ? '#FFF8EEB3' : th.dark ? '#FFFFFF08' : '#F7F8FA', radius: th.radius ? 16 : 0, innerShadow: innerShadow(th.dark ? '#00000066' : '#1D2A3A1F', { blur: 16, y: 3 }) }),
      rect([gx + cw * 5, gy, cw * 2, rh * 5], { fill: th.dark ? '#FFFFFF08' : '#0000000A' }),
      vec([gx, gy, cw * 7 + 1.5, rh * 5 + 1.5], gridPath(gx, gy, 7, 5, cw, rh, 1.5), [0, 0, cw * 7 + 1.5, rh * 5 + 1.5], { fill: th.hair }),
      ...[0, 1, 2, 3, 4].map((r) => text([M, gy + r * rh + 14, gx - M - 16, 40], `Week ${r + 1}`, { id: `week${r + 1}`, name: `Week ${r + 1} label`, font: th.label, weight: th.labelWeight, size: 18, letterSpacing: th.labelTrack * 0.6, transform: 'uppercase', fill: th.muted, maxLines: 2, valign: 'top' })),
      ...chips.map(([wk, d, ti, s], i) =>
        text([gx + d * cw + 12, gy + wk * rh + 18 + (i % 2) * 0, cw - 24, 44], s, {
          id: `chip${i + 1}`,
          name: `Plan item ${i + 1}`,
          font: th.body,
          weight: th.bodyStrong,
          size: 22,
          fill: T[ti].ink,
          maxLines: 2,
          lineHeight: 1.15,
          valign: 'top',
          background: { fill: T[ti].fill, paddingX: 10, paddingY: 7, radius: th.radius ? 8 : 2 },
        }),
      ),
      label(th, [M, H - 52, 900, 28], '{{name}} · {{website}}', { size: 15 }),
      th.finish?.(W, H) ?? [],
    ],
    { label: 'Month planner 16:9', platforms: ['pdf', 'x', 'discord'], background: ref('bg'), ...boardDepth(th) },
  );
}

function week(th: DocTheme): Obj {
  const W = 1080;
  const H = 1920;
  const M = 80;
  const T = types(th);
  const cozy = th.short === 'cozy';
  const y0 = 560;
  const rh = 158;
  const dayType = [0, 2, 0, 1, 0, 3, 2];
  return artboard(
    'week',
    W,
    H,
    [
      th.backdrop(W, H, 'cover'),
      cozy ? [cozyLeaf(W - 200, 60, 150, 20), cozyLeaf(W - 270, 120, 100, -30, '#A9BF8E')] : [rect([0, 0, W, 470], { fill: ref('primary') })],
      avatar([M, 130, 150, 150], { stroke: { color: cozy ? '#FFF8EE' : '#FFFFFF', width: 6, position: 'outside' } }),
      label(th, [M + 180, 150, W - M * 2 - 180, 32], '@{{handle}}', { size: 22, fill: cozy ? th.primaryText : '#FFFFFFCC' }),
      text([M + 180, 186, W - M * 2 - 180, 80], '{{name}}', { id: 'name', name: 'Name', font: D, weight: th.displayWeight, size: 56, letterSpacing: th.displayTrack, fill: cozy ? ref('ink') : '#FFFFFF', maxLines: 1, valign: 'middle' }),
      heading(th, [M - 4, 310, W - M * 2, 120], 'This week', { id: 'weekTitle', name: 'Title', size: 112, maxLines: 1, valign: 'middle', fill: cozy ? ref('ink') : '#FFFFFF' }),
      label(th, [M, 430, W - M * 2, 32], '{{weekOf}}', { size: 20, fill: cozy ? th.muted : '#FFFFFFB3' }),
      ...DAYS.flatMap((d, i) => {
        const y = y0 + i * rh;
        const t = T[dayType[i]];
        return [
          rect([M, y, W - M * 2, rh - 20], { fill: cozy ? '#FFF8EE' : th.dark ? th.panel : '#FFFFFF', radius: th.radius ? 22 : 0, ...(th.dark ? {} : { shadow: { color: cozy ? '#5B3A291A' : '#1D2A3A14', blur: 20, y: 6 } }) }),
          rect([M, y, 14, rh - 20], { fill: t.fill, radius: th.radius ? 7 : 0 }),
          text([M + 44, y, 150, rh - 20], d, { font: D, weight: th.displayWeight, size: 52, letterSpacing: th.displayTrack, transform: 'uppercase', fill: ref('ink'), maxLines: 1, valign: 'middle', locked: true }),
          text([M + 210, y + 22, W - M * 2 - 250, 56], `{{day${i + 1}}}`, { id: `day${i + 1}`, name: `${d} plan`, font: th.body, weight: th.bodyStrong, size: 36, fill: ref('ink'), maxLines: 1, valign: 'middle' }),
          text([M + 210, y + 82, W - M * 2 - 250, 40], `{{day${i + 1}Time}}`, { id: `day${i + 1}Time`, name: `${d} time`, font: th.label, weight: th.labelWeight, size: 22, letterSpacing: th.labelTrack * 0.5, transform: 'uppercase', fill: th.muted, maxLines: 1, valign: 'middle' }),
        ];
      }),
      body(th, [M, H - 200, W - M * 2, 70], '{{socials}}', { id: 'socials', name: 'Socials', size: 24, lineHeight: 1.4, maxLines: 2, fill: th.muted, align: 'center' }),
      th.finish?.(W, H) ?? [],
    ],
    { label: 'Weekly story 9:16', platforms: ['instagram', 'tiktok', 'x'], background: ref('bg'), ...boardDepth(th) },
  );
}

export function calendar(def: { th: DocTheme; id: string; name: string; description: string; tags: string[]; tier?: 'free' | 'premium' }) {
  const th = def.th;
  const plan = [
    ['Ranked night', '8PM ET · Twitch'],
    ['Clip of the week', 'Short · TikTok + Reels'],
    ['Community games', '8PM ET · Twitch'],
    ['New video: tier list', '5PM ET · YouTube'],
    ['Long stream', '2PM ET · Twitch'],
    ['Sponsored stream', '6PM ET · Twitch'],
    ['Rest day', 'Shorts only'],
  ];
  const fields = [
    ...identityFields(th, { photo: false }),
    F.text('month', 'Month', 'Month YYYY', { maxLength: 24 }),
    F.text('weekOf', 'Week of', 'Week of Month DD', { maxLength: 40 }),
    ...plan.flatMap(([title, time], i) => [F.text(`day${i + 1}`, `${DAYS[i]} plan`, title, { maxLength: 40 }), F.text(`day${i + 1}Time`, `${DAYS[i]} time and platform`, time, { maxLength: 40 })]),
    ...colorFields(th),
  ];
  return template({ id: def.id, name: def.name, kind: 'content-calendar', style: th.key, description: def.description, tags: def.tags, tier: def.tier, fields, artboards: [month(th), week(th)] });
}

