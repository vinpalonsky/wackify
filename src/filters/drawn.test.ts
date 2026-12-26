import { describe, expect, test } from 'vitest';
import { drawnSquare, square } from '../../tests/pictures.ts';
import { findEdges } from '../engine/edges.ts';
import { defaultsOf } from './filter.ts';
import { filters } from './index.ts';

/** The smallest and biggest number in the lines. Only for drawings without curves. */
function spread(paths: { d: string }[]) {
  const places = paths.flatMap(({ d }) => [...d.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)]);
  const all = places.flatMap(([, x, y]) => [Number(x), Number(y)]);
  return [Math.min(...all), Math.max(...all)];
}

test('a hand drawing has the same edges on any background', () => {
  expect(findEdges(drawnSquare(), 50)).toEqual(findEdges(square(), 50));
});

describe.each(filters.map((filter) => [filter.id, filter] as const))('%s', (_, filter) => {
  for (const paper of ['#ffffff', '#1b1446', '#2e8b57'])
    test(`only draws where the hand drew, on ${paper}`, () => {
      for (const color of [
        [255, 198, 41],
        [36, 56, 214],
        [34, 26, 58],
      ] as [number, number, number][]) {
        const settings = { ...defaultsOf(filter), colors: 'photo', paper, fill: true };
        const { paths } = filter.draw(drawnSquare(color), settings as never);
        expect(paths.length).toBeGreaterThan(0);
        const [least, most] = spread(paths);
        expect(least).toBeGreaterThan(12);
        expect(most).toBeLessThan(88);
      }
    });
});
