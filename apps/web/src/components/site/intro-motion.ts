function easeBetween(start: number, end: number, time: number) {
  const u = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// These cues also drive the transparent fallback footage. Each starts at rest
// in the preload pose and ends at rest on the character's mark.
export function toastEntrance(time: number) {
  const arrive = easeBetween(.08, .86, time);
  const settle = easeBetween(.86, 1.3, time);
  return { x: -.24 + .27 * arrive - .03 * settle, roll: -.065 + .085 * arrive - .02 * settle };
}

export function slimeEntrance(time: number) {
  const land = easeBetween(.05, .78, time);
  const compress = easeBetween(.62, .87, time);
  const rebound = easeBetween(.87, 1.22, time);
  const settle = easeBetween(1.22, 1.52, time);
  return { lift: .32 * (1 - land), squash: .09 * compress - .115 * rebound + .025 * settle };
}
