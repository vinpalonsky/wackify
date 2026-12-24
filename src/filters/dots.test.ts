import { describe, expect, test } from 'vitest';
import { WHITE, inBox, paint, square } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { dots } from './dots.ts';
import { defaultsOf } from './filter.ts';

const settings = { ...defaultsOf(dots), angle: 0, spacing: 10, ink: '#000000', paper: '#ffffff' };

/** Reads the round dots back from the drawing: where they are, how big and in which color. */
const readDots = (drawing: Drawing) =>
  drawing.paths.flatMap(({ d, fill }) =>
    [...d.matchAll(/M([\d.-]+) ([\d.-]+)a([\d.]+)/g)].map(([, x, y, r]) => ({
      x: Number(x) + Number(r),
      y: Number(y),
      r: Number(r),
      fill,
    })),
  );
const middle = (dot: { x: number; y: number }) => inBox(dot.x, dot.y, 36, 36, 64, 64);

const twoTones = paint(100, 100, (x) => (x < 50 ? [40, 40, 40] : [170, 170, 170]));

describe('dots', () => {
  test('dark areas get dots and white areas stay empty', () => {
    const found = readDots(dots.draw(square(), settings));
    expect(found.filter(middle).length).toBeGreaterThan(4);
    expect(found.filter((dot) => !inBox(dot.x, dot.y, 24, 24, 76, 76))).toEqual([]);
  });

  test('darker areas get bigger dots', () => {
    const found = readDots(dots.draw(twoTones, { ...settings, style: 'size' }));
    const dark = found.find((dot) => dot.x < 40)!;
    const light = found.find((dot) => dot.x > 60)!;
    expect(dark.r).toBeGreaterThan(light.r * 1.3);
  });

  test('or equal dots in a stronger color', () => {
    const found = readDots(dots.draw(twoTones, { ...settings, style: 'shade' }));
    const dark = found.find((dot) => dot.x < 40)!;
    const light = found.find((dot) => dot.x > 60)!;
    expect(dark.r).toBe(light.r);
    expect(parseInt(dark.fill!.slice(1, 3), 16)).toBeLessThan(
      parseInt(light.fill!.slice(1, 3), 16),
    );
  });

  test('on dark paper the light areas get the dots', () => {
    const night = { ...settings, paper: '#000000', ink: '#ffffff' };
    const found = readDots(dots.draw(square(), night));
    expect(found.length).toBeGreaterThan(20);
    expect(found.filter(middle)).toEqual([]);
  });

  test('a tilted grid still covers the corners', () => {
    const black = paint(200, 100, () => [0, 0, 0]);
    const found = readDots(dots.draw(black, { ...settings, angle: 45 }));
    const near = (cx: number, cy: number) =>
      found.some((dot) => Math.hypot(dot.x - cx, dot.y - cy) < 12);
    expect([near(0, 0), near(200, 0), near(0, 100), near(200, 100)]).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  test('can take the colors of the photo', () => {
    const red = paint(60, 60, () => [204, 0, 0]);
    const drawing = dots.draw(red, { ...settings, colors: 'photo' });
    expect(drawing.paths.map((path) => path.fill)).toEqual(['#cc0000']);
  });

  test('a white picture gives no dots', () => {
    expect(dots.draw(paint(50, 50, () => WHITE), settings).paths).toEqual([]);
  });

  describe('moving', () => {
    const grey = paint(200, 100, () => [120, 120, 120]);
    const at = (motion: 'drift' | 'pulse', turn?: number, extra = {}) =>
      readDots(dots.draw(grey, { ...settings, motion, ...extra }, turn))
        .map(({ x, y, r }) => ({ x, y, r }))
        .sort((a, b) => a.y - b.y || a.x - b.x);
    /** The farthest any dot is from the closest dot of the other drawing, sizes included. */
    const gap = (one: ReturnType<typeof at>, two: ReturnType<typeof at>) =>
      Math.max(
        ...one.map((a) =>
          Math.min(...two.map((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.r - b.r))),
        ),
      );

    test.each(['drift', 'pulse'] as const)('%s: the loop ends where it started', (motion) => {
      for (const angle of [0, 30]) {
        expect(gap(at(motion, 0, { angle }), at(motion, 1, { angle }))).toBeLessThan(0.35);
        expect(gap(at(motion, 1, { angle }), at(motion, 0, { angle }))).toBeLessThan(0.35);
        expect(gap(at(motion, 0, { angle }), at(motion, 0.5, { angle }))).toBeGreaterThan(0.5);
      }
    });

    test('drift starts as the still drawing and moves the dots along the grid', () => {
      expect(at('drift', 0)).toEqual(at('drift'));
      const inside = (dot: { x: number }) => dot.x > 20 && dot.x < 180;
      const halfway = at('drift', 0.5).filter(inside);
      const moved = at('drift').map((dot) => ({ ...dot, x: dot.x + 5 }));
      expect(gap(halfway, moved)).toBeLessThan(0.35);
    });

    test('drift keeps the picture in place', () => {
      for (const turn of [0.3, 0.6, 0.9]) {
        const found = readDots(dots.draw(square(), { ...settings, motion: 'drift' }, turn));
        expect(found.filter((dot) => !inBox(dot.x, dot.y, 24, 24, 76, 76))).toEqual([]);
        expect(found.filter(middle).length).toBeGreaterThan(4);
      }
    });

    test('drift never leaves an empty border', () => {
      const black = paint(200, 100, () => [0, 0, 0]);
      for (const angle of [0, 45, 90])
        for (const turn of [0, 0.5, 0.95]) {
          const found = readDots(dots.draw(black, { ...settings, angle }, turn));
          for (const [cx, cy] of [[0, 0], [200, 0], [0, 100], [200, 100], [0, 50], [200, 50]])
            expect(found.some((dot) => Math.hypot(dot.x - cx, dot.y - cy) < 12)).toBe(true);
        }
    });

    test('pulse changes the sizes gently and keeps every dot in place', () => {
      const still = at('pulse');
      const moving = at('pulse', 0.3);
      expect(moving).toHaveLength(still.length);
      const change = moving.map((dot, i) => dot.r / still[i].r);
      expect(Math.max(...moving.map((dot, i) => Math.abs(dot.x - still[i].x)))).toBeLessThan(0.21);
      expect(Math.min(...change)).toBeGreaterThan(0.65);
      expect(Math.max(...change)).toBeLessThan(1.35);
      expect(Math.max(...change) - Math.min(...change)).toBeGreaterThan(0.2);
    });
  });
});
