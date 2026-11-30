export const stations = [
  {
    channel: 'CH 03',
    title: 'Make your buddy',
    at: 0.43,
    copy: 'Pick a body, colors and an accessory. Give your buddy a name, a personality and a few quirks of its own.',
  },
  {
    channel: 'CH 04',
    title: 'Paste the OBS link',
    at: 0.68,
    copy: 'Paste your buddy’s link into an OBS browser source. It can read Twitch chat from the overlay without a separate login or download.',
  },
  {
    channel: 'AUX 2',
    title: 'Go live',
    at: 0.93,
    copy: 'Your buddy wanders around your stream, stays clear of the HUD and answers chat. It remembers the last exchange so the bit can keep going.',
  },
] as const;

export function ease(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
export function tuning(progress: number) {
  return ease(0.53, 0.6, progress) + ease(0.77, 0.84, progress);
}
export const throughGlass = 0.33;

// Artwork and native controls use the same fitted coordinate system.
export function dashboardLayout(w: number, h: number) {
  const portrait = w / h < 1.08;
  const scale = Math.min(Math.max(w, 1) / (portrait ? 400 : 1000), Math.max(h, 1) / (portrait ? 722 : 570));
  // Spend the extra height of a tall handset between the picture, channels and
  // copy. On a wide tablet keep a readable column in the middle of the glass.
  const width = portrait ? Math.min(Math.max(w, 1) / scale, 496) : 1000;
  const height = portrait ? Math.min(Math.max(h, 1) / scale, 900) : 570;
  const extra = portrait ? height - 722 : 0;
  const gutter = Math.round(width * 0.075);
  const menu = portrait
    ? { x: gutter, y: 290 + extra * 0.45, w: width - 2 * gutter, h: 56, pitch: 70 + extra * 0.09 }
    : { x: 509, y: 151, w: 440, h: 59, pitch: 67 };
  return {
    portrait,
    scale,
    x: (w - width * scale) / 2,
    y: (h - height * scale) / 2,
    width,
    height,
    menu,
    performer: portrait
      ? { x: width / 2, y: 104 + extra * 0.22, h: 142 + extra * 0.3 }
      : { x: 226, y: 271, h: 344 },
    fieldEdge: portrait ? 218 + extra * 0.4 : 475,
    detailY: portrait ? menu.y + (stations.length - 1) * menu.pitch + menu.h + 44 + extra * 0.08 : 392,
    linkY: portrait ? height - 60 : 502,
  };
}
export type DashboardLayout = ReturnType<typeof dashboardLayout>;
