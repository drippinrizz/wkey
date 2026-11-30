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
    height = portrait ? 688 : 570;
  const scale = Math.min(w / width, h / height),
    x = (w - width * scale) / 2,
    y = (h - height * scale) / 2;
  const dial = portrait ? { x: 22, y: 603, w: 356, h: 56 } : { x: 54, y: 478, w: 892, h: 60 };
  return {
    portrait,
    scale,
    x,
    y,
    width,
    height,
    dial,
    display: portrait ? { x: 201, y: 165, r: 152 } : { x: 730, y: 246, r: 225 },
    textX: portrait ? 25 : 54,
    titleY: portrait ? 313 : 152,
    detailY: portrait ? 417 : 282,
    copyWidth: portrait ? 350 : 373,
    linkY: portrait ? 536 : 396,
  };
}
export type DashboardLayout = ReturnType<typeof dashboardLayout>;
