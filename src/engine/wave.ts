import type { Edge } from './edges.ts';

export interface Wave {
  /** Distance from one crest to the next. */
  length: number;
  /** How far the wave swings away from the line. It can depend on the position. */
  height: number | ((x: number, y: number, normalX: number, normalY: number) => number);
  /** Where in its cycle the wave starts, in degrees. */
  shift: number;
}

/** Bends a line into a wave and returns its points as x, y, x, y, ... */
export function waveAlong({ points, closed }: Edge, { length, height, shift }: Wave): number[] {
  const last = points.length / 2 - 1;
  if (last < 1) return [];

  const waves = closed ? Math.max(2, Math.round(last / length)) : last / length;
  const steps = Math.ceil(last / Math.min(2, Math.max(0.5, length / 14)));
  const start = (shift * Math.PI) / 180;
  const reach = Math.min(12, Math.max(4, length / 3));
  const calm = Math.min(length, last / 2);
  const wave: number[] = [];

  const at = (position: number, axis: 0 | 1) => {
    const p = closed ? (position + last) % last : Math.min(last, Math.max(0, position));
    const i = Math.min(last - 1, Math.floor(p));
    return points[i * 2 + axis] + (points[i * 2 + 2 + axis] - points[i * 2 + axis]) * (p - i);
  };

  for (let step = 0; step <= steps; step++) {
    const position = (step / steps) * last;
    const x = at(position, 0);
    const y = at(position, 1);
    // Measuring the direction over a few pixels makes the wave shrink at sharp corners,
    // which avoids small knots there.
    const from = closed ? position - reach : Math.max(0, position - reach);
    const to = closed ? position + reach : Math.min(last, position + reach);
    const normalX = (at(from, 1) - at(to, 1)) / (to - from);
    const normalY = (at(to, 0) - at(from, 0)) / (to - from);

    let swing = typeof height === 'number' ? height : height(x, y, normalX, normalY);
    if (!closed) swing *= Math.min(1, position / calm, (last - position) / calm);
    swing *= Math.sin((position / last) * waves * 2 * Math.PI + start);
    wave.push(x + normalX * swing, y + normalY * swing);
  }
  return wave;
}
