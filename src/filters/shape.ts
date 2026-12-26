import type { Edge } from '../engine/edges.ts';
import { rebuild } from '../engine/fourier.ts';
import { range, toggle } from './filter.ts';
import type { Luck } from './luck.ts';

/** The slider position that leaves the outlines as they are in the picture. */
export const EXACT = 30;

/** From a soft blob, built from a single wave, to the exact shape. */
export const shapeControl = range({
  label: 'Shape',
  min: 1,
  max: EXACT,
  value: EXACT,
  ends: ['Blob', 'Exact'],
});

export const reshape = (edge: Edge, shape: number) =>
  shape >= EXACT ? edge : rebuild(edge, shape);

export const meltControl = toggle({ label: 'Melt and form again', value: false, motion: true });

/** The shape at a moment of the loop. Melting goes down to a blob and back. */
export function shapeAt({ shape, melt }: { shape: number; melt: boolean }, turn: number) {
  if (!melt) return shape;
  const part = (1 + Math.cos(turn * 2 * Math.PI)) / 2;
  // The first waves change the shape the most, so they need more of the time.
  return 1 + (shape - 1) * part ** 3;
}

/** Most surprises keep the exact shape, because blobs are harder to recognize. */
export const surpriseShape = (luck: Luck) => (luck.chance(0.25) ? luck.between(2, 8) : EXACT);
