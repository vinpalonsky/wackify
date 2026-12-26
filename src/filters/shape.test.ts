import { describe, expect, test } from 'vitest';
import { square } from '../../tests/pictures.ts';
import { defaultsOf, type Filter, type Settings } from './filter.ts';
import { pen } from './pen.ts';
import { EXACT, shapeAt } from './shape.ts';
import { waves } from './waves.ts';

describe('melting', () => {
  test('goes from the chosen shape to a blob and back', () => {
    for (const shape of [EXACT, 12, 2]) {
      expect(shapeAt({ shape, melt: true }, 0)).toBe(shape);
      expect(shapeAt({ shape, melt: true }, 0.5)).toBeCloseTo(1);
      expect(shapeAt({ shape, melt: true }, 1)).toBe(shape);
      expect(shapeAt({ shape, melt: true }, 0.2)).toBeCloseTo(shapeAt({ shape, melt: true }, 0.8));
    }
  });

  test('does nothing when it is off', () => {
    expect([0, 0.3, 0.5].map((turn) => shapeAt({ shape: 12, melt: false }, turn))).toEqual([12, 12, 12]);
  });

  // The outlines are the last path. Without height or a loose hand, only melting moves them.
  test.each([
    ['waves', waves, { height: 0, double: false }],
    ['pen', pen, { loose: 0 }],
  ] as [string, Filter, Settings][])('%s: the outlines melt while the drawing moves', (_, filter, still) => {
    const outline = (melt: boolean, turn?: number) =>
      filter.draw(square(), { ...defaultsOf(filter), ...still, melt }, turn).paths.at(-1)!.d;
    expect(outline(true)).toBe(outline(false));
    expect(outline(true, 1)).toBe(outline(true, 0));
    expect(outline(false, 0.5)).toBe(outline(false, 0));
    const corner = (d: string) => {
      const n = d.match(/-?[\d.]+/g)!.map(Number);
      return Math.max(...n.map((x, i) => (i % 2 ? 0 : x + n[i + 1])));
    };
    expect(corner(outline(true, 0.5))).toBeLessThan(corner(outline(true, 0)) - 4);
  });
});
