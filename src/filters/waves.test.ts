import { describe, expect, test } from 'vitest';
import { WHITE, inBox, paint, square } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { defaultsOf } from './filter.ts';
import { waves } from './waves.ts';

const settings = defaultsOf(waves);
const strokes = (drawing: Drawing) => drawing.paths.map((path) => path.stroke);
const pointsOf = (d: string) =>
  [...d.matchAll(/([\d.-]+) ([\d.-]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
const onlyLines = { ...settings, fill: false };

describe('waves', () => {
  test('draws every line with two crossing waves in their own colors', () => {
    const drawing = waves.draw(square(), { ...onlyLines, ink: '#0000aa', ink2: '#aa0000' });
    expect(strokes(drawing).sort()).toEqual(['#0000aa', '#aa0000']);
  });

  test('can use a single wave', () => {
    const drawing = waves.draw(square(), { ...onlyLines, double: false, ink: '#0000aa' });
    expect(strokes(drawing)).toEqual(['#0000aa']);
  });

  test('keeps the size of the picture and the chosen background', () => {
    const drawing = waves.draw(square(), { ...settings, paper: '#ffeeaa' });
    expect(drawing).toMatchObject({ width: 100, height: 100, background: '#ffeeaa' });
  });

  test('makes waves taller beside darker areas', () => {
    const twoShapes = paint(400, 200, (x, y) => {
      if (inBox(x, y, 40, 40, 160, 160)) return [0, 0, 0];
      return inBox(x, y, 240, 40, 360, 160) ? [190, 190, 190] : WHITE;
    });
    const one = { ...onlyLines, double: false, height: 8, detail: 80, frequency: 8 };
    const reach = (react: number) => {
      const points = pointsOf(waves.draw(twoShapes, { ...one, react }).paths[0].d);
      const top = (from: number, to: number) =>
        40 - Math.min(...points.filter(([x]) => x > from && x < to).map(([, y]) => y));
      return { dark: top(60, 140), light: top(260, 340) };
    };
    expect(reach(100).dark).toBeGreaterThan(reach(100).light * 1.5);
    expect(Math.abs(reach(0).dark - reach(0).light)).toBeLessThan(1);
  });

  test('fills dark shapes with rows of waves and leaves light areas empty', () => {
    const without = waves.draw(square(), onlyLines);
    const filled = waves.draw(square(), { ...settings, fill: true });
    expect(filled.paths).toHaveLength(without.paths.length + 1);
    for (const [x] of pointsOf(filled.paths[0].d)) {
      expect(x).toBeGreaterThan(24);
      expect(x).toBeLessThan(76);
    }
  });

  test('on dark paper the rows fill the light areas instead', () => {
    const drawing = waves.draw(square(), { ...settings, fill: true, paper: '#000000' });
    const inside = pointsOf(drawing.paths[0].d).filter(([x, y]) => inBox(x, y, 36, 36, 64, 64));
    expect(inside).toEqual([]);
  });

  test('can take the colors of the photo, preferring the side that stands out from the paper', () => {
    const red = paint(100, 100, (x, y) => (inBox(x, y, 30, 30, 70, 70) ? [204, 0, 0] : WHITE));
    const drawing = waves.draw(red, { ...onlyLines, colors: 'photo', paper: '#ffffff' });
    expect(new Set(strokes(drawing))).toEqual(new Set(['#cc0000']));
  });

  test('a plain picture gives an empty drawing', () => {
    expect(waves.draw(paint(50, 50, () => WHITE), settings).paths).toEqual([]);
  });

  describe('moving', () => {
    const still = { ...settings, fill: true, slide: 40, gap: 100 };
    const shape = (direction: 'same' | 'opposite', turn: number) =>
      waves.draw(square(), waves.moment!({ ...still, direction }, turn)).paths.map((path) => pointsOf(path.d).flat());
    const farthest = (a: number[][], b: number[][]) =>
      Math.max(...a.flatMap((points, i) => points.map((n, j) => Math.abs(n - b[i][j]))));

    test.each(['same', 'opposite'] as const)('%s: starts as the still drawing and ends where it started', (direction) => {
      const start = waves.draw(square(), still).paths.map((path) => pointsOf(path.d).flat());
      expect(shape(direction, 0)).toEqual(start);
      expect(farthest(shape(direction, 1), start)).toBeLessThan(0.11);
      expect(farthest(shape(direction, 0.4), start)).toBeGreaterThan(2);
    });

    test('the waves keep their distance in the same direction and cross in opposite ones', () => {
      const crossings = (direction: 'same' | 'opposite') => {
        const { slide, gap } = waves.moment!({ ...still, direction }, 0.25);
        return [slide - 40, slide + gap - 140];
      };
      expect(crossings('same')).toEqual([90, 90]);
      expect(crossings('opposite')).toEqual([90, -90]);
    });
  });
});
