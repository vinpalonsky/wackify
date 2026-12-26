import type { Edge } from '../engine/edges.ts';
import { rebuild } from '../engine/fourier.ts';
import { range } from './filter.ts';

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
