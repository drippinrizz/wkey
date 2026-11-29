import { describe, expect, it } from 'vitest';
import { bodiesToMount } from '@/components/buddy/model-rig';

describe('buddy swaps never flash the poster', () => {
  it('keeps the body on screen mounted until the new one has rendered, and preloads the next', () => {
    // steady state: slime on screen, paper bag warming up hidden
    expect(bodiesToMount('slime', 'slime', 'bag')).toEqual(['slime', 'bag']);
    // swap called: bag is current; slime stays mounted (and shown) until bag has rendered; clip preloads
    expect(bodiesToMount('bag', 'slime', 'clip')).toEqual(['slime', 'bag', 'clip']);
    // bag rendered: slime can go
    expect(bodiesToMount('bag', 'bag', 'clip')).toEqual(['bag', 'clip']);
  });

  it('mounts just the one body when nothing is next, and nothing before a body is chosen', () => {
    expect(bodiesToMount('slime', undefined, undefined)).toEqual(['slime']);
    expect(bodiesToMount('slime', 'slime', 'slime')).toEqual(['slime']);
    expect(bodiesToMount(undefined, undefined, undefined)).toEqual([]);
  });
});
