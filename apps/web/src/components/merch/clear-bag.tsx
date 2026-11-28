'use client';
import { useEffect } from 'react';
import { bag } from '@/lib/merch-bag';

/** Empties the merch bag after a completed checkout. */
export function ClearBag() {
  useEffect(() => bag.clear(), []);
  return null;
}
