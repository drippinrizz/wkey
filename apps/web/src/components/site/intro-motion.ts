import type { AnimationAction, AnimationMixer } from 'three';

export const INTRO_SECONDS = 3.24;

function easeBetween(start: number, end: number, time: number) {
  const u = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// Sample both actions at absolute times so a reverse scroll retraces the performance.
export function sampleToast(mixer: AnimationMixer, reaction: AnimationAction, idle: AnimationAction, time: number) {
  const blend = easeBetween(1.55, 2.35, time);
  const duration = reaction.getClip().duration;
  reaction.time = Math.min(duration - .001, time * duration / 2.42);
  idle.time = (time + .4) % idle.getClip().duration;
  reaction.setEffectiveWeight(1 - blend);
  idle.setEffectiveWeight(blend);
  mixer.update(0);
}

const glance = (time: number) => easeBetween(1.68, 2.58, time) - easeBetween(2.58, INTRO_SECONDS, time);
export function toastEntrance(time: number) {
  const arrive = easeBetween(.08, .86, time);
  const settle = easeBetween(.86, 1.3, time);
  const turn = glance(time);
  return {
    x: -.24 + .27 * arrive - .03 * settle + .08 * turn,
    roll: -.065 + .085 * arrive - .02 * settle - .065 * turn,
    yaw: .34 * turn,
  };
}

export function slimeEntrance(time: number) {
  const land = easeBetween(.05, .78, time);
  const compress = easeBetween(.62, .87, time);
  const rebound = easeBetween(.87, 1.22, time);
  const settle = easeBetween(1.22, 1.52, time);
  return { lift: .32 * (1 - land), squash: .09 * compress - .115 * rebound + .025 * settle };
}
