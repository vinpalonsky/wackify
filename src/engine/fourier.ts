import type { Edge } from './edges.ts';

/** Lines whose ends are closer than this part of their length are treated as closed shapes. */
const ALMOST_CLOSED = 0.15;

/**
 * Rebuilds an outline from only a few waves: one gives a soft blob, and more bring back the exact
 * shape. This is the Fourier series that moves the arrows in fourier-series-drawings, where a
 * pair of arrows turning in opposite directions makes one wave.
 *
 * That series needs closed shapes. For the rest, the straight line between both ends is taken
 * away first and put back at the end. What is left starts and ends at zero, so it can be rebuilt
 * too, and open lines keep their ends in place.
 *
 * Waves can have decimals: the last one is then added only in part.
 */
export function rebuild(edge: Edge, waves: number): Edge {
  const { points, closed } = edge;
  const last = points.length / 2 - 1;
  // More waves than this would add nothing, because the outline has too few points.
  if (last < 3 || waves >= Math.floor((last - 1) / 2)) return edge;

  const gapX = points[last * 2] - points[0];
  const gapY = points[last * 2 + 1] - points[1];
  const round = closed || Math.hypot(gapX, gapY) < last * ALMOST_CLOSED;
  const straight = (i: number, axis: number) =>
    points[axis] + ((axis ? gapY : gapX) * i) / last;

  const rest = points.map((value, i) => value - straight(i >> 1, i & 1));
  const shape = new Float64Array(points.length);
  if (round) {
    // The center of the shape.
    const center = [0, 0];
    for (let i = 0; i < last * 2; i++) center[i & 1] += rest[i] / last;
    for (let i = 0; i < shape.length; i++) shape[i] = center[i & 1];
  }
  for (let wave = 1; wave < waves + 1; wave++) {
    const amount = Math.min(1, waves - wave + 1);
    // Open lines use half waves, which are zero at both ends.
    const step = ((round ? 2 : 1) * Math.PI * wave) / last;
    addWave(shape, rest, last, step, amount, round);
  }
  for (let i = 0; i < shape.length; i++) shape[i] += straight(i >> 1, i & 1);
  return spaceEvenly(shape, edge);
}

/** Measures how much of one wave a line contains, and adds that much to the shape. */
function addWave(
  shape: Float64Array,
  line: Float32Array,
  last: number,
  step: number,
  amount: number,
  round: boolean,
) {
  let [cosX, cosY, sinX, sinY] = [0, 0, 0, 0];
  for (let i = 0; i < last; i++) {
    const sin = Math.sin(step * i);
    sinX += line[i * 2] * sin;
    sinY += line[i * 2 + 1] * sin;
    if (!round) continue;
    const cos = Math.cos(step * i);
    cosX += line[i * 2] * cos;
    cosY += line[i * 2 + 1] * cos;
  }
  const scale = (2 / last) * amount;
  for (let i = 0; i <= last; i++) {
    const sin = Math.sin(step * i) * scale;
    const cos = round ? Math.cos(step * i) * scale : 0;
    shape[i * 2] += sinX * sin + cosX * cos;
    shape[i * 2 + 1] += sinY * sin + cosY * cos;
  }
}

/** Puts a point about every pixel again, and notes where each one was in the original outline. */
function spaceEvenly(shape: Float64Array, { points: original, closed }: Edge): Edge {
  const points = [shape[0], shape[1]];
  const from = [original[0], original[1]];
  const mix = (line: ArrayLike<number>, i: number, part: number) =>
    line[i - 2] + (line[i] - line[i - 2]) * part;
  let left = 1;
  for (let i = 2; i < shape.length; i += 2) {
    const length = Math.hypot(shape[i] - shape[i - 2], shape[i + 1] - shape[i - 1]);
    let at = left;
    for (; at <= length; at++) {
      points.push(mix(shape, i, at / length), mix(shape, i + 1, at / length));
      from.push(mix(original, i, at / length), mix(original, i + 1, at / length));
    }
    left = at - length;
  }
  return { points: new Float32Array(points), closed, from: new Float32Array(from) };
}
