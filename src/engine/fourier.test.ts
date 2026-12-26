import { describe, expect, test } from 'vitest';
import type { Edge } from './edges.ts';
import { rebuild } from './fourier.ts';

type Point = [number, number];

/** A line through these corners, with a point every pixel. */
function line(corners: Point[], closed = false): Edge {
  const points: number[] = [];
  const all = closed ? [...corners, corners[0]] : corners;
  for (let i = 1; i < all.length; i++) {
    const [[x0, y0], [x1, y1]] = [all[i - 1], all[i]];
    const length = Math.hypot(x1 - x0, y1 - y0);
    for (let at = 0; at < length; at++)
      points.push(x0 + ((x1 - x0) * at) / length, y0 + ((y1 - y0) * at) / length);
  }
  points.push(...all[all.length - 1]);
  return { points: new Float32Array(points), closed };
}
const pairs = (points: ArrayLike<number>) =>
  Array.from({ length: points.length / 2 }, (_, i): Point => [points[i * 2], points[i * 2 + 1]]);
/** How far the points of one line get from another line. */
const farthest = (from: Point[], to: Point[]) =>
  Math.max(...from.map(([x, y]) => Math.min(...to.map(([a, b]) => Math.hypot(x - a, y - b)))));

const square = line([[20, 20], [120, 20], [120, 120], [20, 120]], true);
const boot = line([[20, 20], [60, 20], [60, 90], [130, 90], [130, 130], [20, 130]], true);
const zigzag = line([[10, 50], [40, 10], [70, 90], [100, 20], [150, 60]]);

/** The formula of functions.py in fourier-series-drawings, as it is written there. */
function original({ points }: Edge, waves: number): Point[] {
  const steps = points.length / 2 - 1;
  const turn = (x: number, y: number, angle: number): Point => [
    x * Math.cos(angle) - y * Math.sin(angle),
    x * Math.sin(angle) + y * Math.cos(angle),
  ];
  const sum = (all: Point[]) => all.reduce(([a, b], [x, y]): Point => [a + x, b + y], [0, 0]);
  const speeds = Array.from({ length: waves * 2 + 1 }, (_, i) => i - waves);
  const arrows = speeds.map((n) =>
    sum(pairs(points).slice(0, steps).map(([x, y], i) =>
      turn(x / steps, y / steps, (-2 * Math.PI * n * i) / steps))));
  return Array.from({ length: steps * 4 }, (_, i) =>
    sum(arrows.map(([x, y], a) => turn(x, y, (2 * Math.PI * speeds[a] * i) / (steps * 4)))));
}

describe('rebuilding an outline from waves', () => {
  test('one wave turns a square into a circle', () => {
    const distances = pairs(rebuild(square, 1).points).map(([x, y]) => Math.hypot(x - 70, y - 70));
    expect(Math.max(...distances) - Math.min(...distances)).toBeLessThan(1);
    expect(distances[0]).toBeGreaterThan(45);
  });

  test.each([1, 3, 8])('with %i waves, gives the same shape as the Fourier project', (waves) => {
    const ours = pairs(rebuild(boot, waves).points);
    const theirs = original(boot, waves);
    expect(farthest(ours, theirs)).toBeLessThan(0.3);
    expect(farthest(theirs, ours)).toBeLessThan(0.6);
  });

  test.each([['closed', boot], ['open', zigzag]])('%s: more waves get closer to the shape', (_, edge) => {
    const error = (waves: number) => farthest(pairs(edge.points), pairs(rebuild(edge, waves).points));
    expect(error(1)).toBeGreaterThan(10);
    expect(error(5)).toBeLessThan(error(1) / 2);
    expect(error(30)).toBeLessThan(2);
  });

  test('more waves than the outline has points give the exact outline', () => {
    const tiny = line([[0, 0], [4, 0], [4, 4]], true);
    expect(rebuild(tiny, 200)).toEqual(tiny);
    expect(rebuild(boot, Infinity)).toEqual(boot);
  });

  test('an open line keeps both ends in place', () => {
    for (const waves of [1, 2.5, 7]) {
      const points = pairs(rebuild(zigzag, waves).points);
      expect(points[0]).toEqual([10, 50]);
      expect(farthest([[150, 60]], points)).toBeLessThan(1);
    }
  });

  test('an outline that almost closes becomes a blob too, not a knot', () => {
    const gap = line([[60, 20], [20, 20], [20, 120], [120, 120], [120, 20], [75, 20]]);
    for (const [x, y] of pairs(rebuild(gap, 1).points))
      expect(Math.hypot(x - 70, y - 70)).toBeGreaterThan(35);
  });

  test('part of a wave gives a shape in between, so melting has no jumps', () => {
    for (const edge of [boot, zigzag])
      for (let waves = 1; waves < 6; waves += 0.1) {
        const [now, next] = [waves, waves + 0.1].map((w) => pairs(rebuild(edge, w).points));
        expect(farthest(now, next)).toBeLessThan(4);
      }
  });

  test('points stay evenly spaced, and remember where they come from', () => {
    for (const edge of [boot, zigzag]) {
      const { points, from } = rebuild(edge, 2);
      const all = pairs(points);
      for (let i = 1; i < all.length; i++)
        expect(Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1])).toBeCloseTo(1, 1);
      expect(from).toHaveLength(points.length);
      expect(farthest(pairs(from!), pairs(edge.points))).toBeLessThan(0.8);
      expect(farthest(pairs(edge.points), pairs(from!))).toBeLessThan(6);
    }
  });
});
