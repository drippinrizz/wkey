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
  const width = portrait ? 400 : 1000,
    height = portrait ? 658 : 570;
  const scale = Math.min(w / width, h / height);
  const x = (w - width * scale) / 2,
    y = (h - height * scale) / 2;
  const rail = portrait
    ? { x: 70, y: 300, w: 306, h: 45, pitch: 51 }
    : { x: 530, y: 148, w: 408, h: 50, pitch: 66 };
  return {
    portrait,
    scale,
    x,
    y,
    width,
    height,
    rail,
    orb: portrait ? { x: 194, y: 151, r: 124 } : { x: 260, y: 283, r: 207 },
    detailY: portrait ? 478 : 376,
    linkY: portrait ? 604 : 498,
  };
}
export type DashboardLayout = ReturnType<typeof dashboardLayout>;
