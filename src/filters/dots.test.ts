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
});
