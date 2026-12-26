import type { Edge } from './edges.ts';

export interface Wave {
  /** Distance from one crest to the next. */
  length: number;
  /** How far the wave swings away from the line. It can depend on the place in the picture. */
  height: number | ((x: number, y: number, normalX: number, normalY: number) => number);
  /** Where in its cycle the wave starts, in degrees. */
  shift: number;
}

/** Bends a line into a wave and returns its points as x, y, x, y, ... */
export function waveAlong({ points, closed, from }: Edge, { length, height, shift }: Wave): number[] {
  const last = points.length / 2 - 1;
  if (last < 1) return [];

  const waves = closed ? Math.max(2, Math.round(last / length)) : last / length;
  const steps = Math.ceil(last / Math.min(2, Math.max(0.5, length / 14)));
  const phase = (shift * Math.PI) / 180;
  const reach = Math.min(12, Math.max(4, length / 3));
  const calm = Math.min(length, last / 2);
  const wave: number[] = [];

  const at = (position: number, axis: 0 | 1, line = points) => {
    const p = closed ? (position + last) % last : Math.min(last, Math.max(0, position));
    const i = Math.min(last - 1, Math.floor(p));
    return line[i * 2 + axis] + (line[i * 2 + 2 + axis] - line[i * 2 + axis]) * (p - i);
  };

  for (let step = 0; step <= steps; step++) {
    const position = (step / steps) * last;
    const x = at(position, 0);
    const y = at(position, 1);
    // Measuring the direction over a few pixels makes the wave shrink at sharp corners,
    // which avoids small knots there.
    const start = closed ? position - reach : Math.max(0, position - reach);
    const end = closed ? position + reach : Math.min(last, position + reach);
    const normalX = (at(start, 1) - at(end, 1)) / (end - start);
    const normalY = (at(end, 0) - at(start, 0)) / (end - start);

    let swing = 0;
    if (typeof height === 'number') swing = height;
    else if (!from) swing = height(x, y, normalX, normalY);
    else {
      const nx = at(start, 1, from) - at(end, 1, from);
      const ny = at(end, 0, from) - at(start, 0, from);
      const size = Math.max(end - start, Math.hypot(nx, ny));
      swing = height(at(position, 0, from), at(position, 1, from), nx / size, ny / size);
    }
    if (!closed) swing *= Math.min(1, position / calm, (last - position) / calm);
    swing *= Math.sin((position / last) * waves * 2 * Math.PI + phase);
    wave.push(x + normalX * swing, y + normalY * swing);
  }
  return wave;
}
