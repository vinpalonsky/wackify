import { describe, expect, test } from 'vitest';
import { WHITE, inBox, paint, square } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { defaultsOf } from './filter.ts';
import { EXACT } from './shape.ts';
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

  describe('the shape of the outlines', () => {
    const thin = { ...onlyLines, double: false, height: 0 };
    const outline = (shape: number, more = {}) =>
      pointsOf(waves.draw(square(), { ...thin, ...more, shape }).paths[0].d);
    const corner = (points: number[][]) => Math.max(...points.map(([x, y]) => x + y));

    test('starts exact, and gets rounder with fewer waves', () => {
      expect(settings.shape).toBe(EXACT);
      expect(corner(outline(EXACT))).toBeGreaterThan(corner(outline(1)) + 4);
      expect(corner(outline(4))).toBeGreaterThan(corner(outline(1)) + 2);
    });

    test('has the same number of waves in every shape, so melting has no jumps', () => {
      const away = ([x, y]: number[]) => Math.hypot(x - 50, y - 50);
      const crests = (shape: number) => {
        const flat = outline(shape, { frequency: 10 });
        const wavy = outline(shape, { frequency: 10, height: 6 });
        expect(wavy).toHaveLength(flat.length);
        const swing = wavy.map((point, i) => away(point) - away(flat[i]));
        return swing.filter((value, i) => value > 0.05 && swing[i - 1] <= 0.05).length;
      };
      expect(crests(EXACT)).toBeGreaterThan(10);
      expect([1, 2, 3, 5, 9].map(crests)).toEqual(Array(5).fill(crests(EXACT)));
    });

    test('a changed line keeps the colors of the photo', () => {
      // Two colors meet in the middle: a blob of this long shape leaves its ends uncovered.
      const flag = paint(200, 60, (x, y) =>
        inBox(x, y, 20, 20, 180, 40) ? (x < 100 ? [204, 0, 0] : [0, 0, 204]) : WHITE);
      const colors = waves
        .draw(flag, { ...onlyLines, colors: 'photo', shape: 1, detail: 80 })
        .paths.map((path) => path.stroke);
      expect(colors).toContain('#cc0000');
      expect(colors).toContain('#0000cc');
      expect(colors).not.toContain('#ffffff');
    });
  });

  describe('moving', () => {
    const still = { ...settings, fill: true, slide: 40, gap: 100 };
    const shape = (changes: Partial<typeof still>, turn?: number) =>
      waves.draw(square(), { ...still, ...changes }, turn).paths.map((path) => pointsOf(path.d).flat());
    const farthest = (a: number[][], b: number[][]) =>
      Math.max(...a.flatMap((points, i) => points.map((n, j) => Math.abs(n - b[i][j]))));

    test.each(['same', 'opposite'] as const)('%s: starts as the still drawing and ends where it started', (direction) => {
      const start = shape({});
      expect(shape({ direction }, 0)).toEqual(start);
      expect(farthest(shape({ direction }, 1), start)).toBeLessThan(0.11);
      expect(farthest(shape({ direction }, 0.4), start)).toBeGreaterThan(2);
    });

    test('a quarter of the loop later, the second wave went the same way or backwards', () => {
      expect(shape({ direction: 'same' }, 0.25)).toEqual(shape({ slide: 130, gap: 100 }));
      expect(shape({ direction: 'opposite' }, 0.25)).toEqual(shape({ slide: 130, gap: -80 }));
    });
  });
});
