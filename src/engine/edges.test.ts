import { describe, expect, test } from 'vitest';
import { WHITE, inBox, paint, square } from '../../tests/pictures.ts';
import { findEdges } from './edges.ts';

describe('findEdges', () => {
  test('finds the outline of a square as one closed line', () => {
    const edges = findEdges(square(), 50);
    expect(edges).toHaveLength(1);
    expect(edges[0].closed).toBe(true);
  });

  test('the line follows the border of the shape', () => {
    const { points } = findEdges(square(), 50)[0];
    for (let i = 0; i < points.length; i += 2) {
      const fromCenter = Math.max(Math.abs(points[i] - 49.5), Math.abs(points[i + 1] - 49.5));
      expect(Math.abs(fromCenter - 20)).toBeLessThan(4);
    }
  });

  test('an edge that leaves the picture is an open line', () => {
    const half = paint(100, 100, (x) => (x < 50 ? [0, 0, 0] : WHITE));
    const edges = findEdges(half, 50);
    expect(edges).toHaveLength(1);
    expect(edges[0].closed).toBe(false);
  });

  test('finds shapes that differ in color but not in brightness', () => {
    const picture = paint(100, 100, (x, y) =>
      inBox(x, y, 30, 30, 70, 70) ? [200, 60, 60] : [60, 131, 60],
    );
    expect(findEdges(picture, 50)).toHaveLength(1);
  });

  test('a plain picture has no edges, even with slight noise', () => {
    const noisy = paint(100, 100, (x, y) => {
      const v = 128 + ((x * 7 + y * 13) % 5);
      return [v, v, v];
    });
    expect(findEdges(noisy, 100)).toEqual([]);
  });

  test('more detail also finds faint shapes', () => {
    const picture = paint(200, 100, (x, y) => {
      if (inBox(x, y, 20, 20, 80, 80)) return [0, 0, 0];
      return inBox(x, y, 120, 20, 180, 80) ? [222, 222, 222] : WHITE;
    });
    expect(findEdges(picture, 10)).toHaveLength(1);
    expect(findEdges(picture, 95)).toHaveLength(2);
  });

  test('handles pictures that are only a few pixels tall', () => {
    expect(findEdges(paint(100, 2, (x) => (x < 50 ? [0, 0, 0] : WHITE)), 50)).toEqual([]);
  });

  test('looks for the edges only once for the same picture and detail', () => {
    const picture = square();
    expect(findEdges(picture, 50)).toBe(findEdges(picture, 50));
  });
});
