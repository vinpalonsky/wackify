import { describe, expect, test } from 'vitest';
import { WHITE, paint, square } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { defaultsOf } from './filter.ts';
import { pen } from './pen.ts';
import { EXACT } from './shape.ts';

const settings = {
  ...defaultsOf(pen),
  outline: false,
  ink: '#000000',
  paper: '#ffffff',
};
const plain = (level: number) => paint(150, 100, () => [level, level, level]);

const strokes = (drawing: Drawing) =>
  drawing.paths.flatMap(({ d }) =>
    d
      .split('M')
      .slice(1)
      .map((part) => part.match(/-?[\d.]+/g)!.map(Number)),
  );
const lengthOf = (n: number[]) => Math.hypot(n[n.length - 2] - n[0], n[n.length - 1] - n[1]);
const ink = (drawing: Drawing) => strokes(drawing).reduce((sum, n) => sum + lengthOf(n), 0);

describe('pen strokes', () => {
  test('cross more often the darker the picture is', () => {
    const [black, dark, middle, light, white] = [0, 90, 140, 200, 255].map((level) =>
      ink(pen.draw(plain(level), settings)),
    );
    expect(white).toBe(0);
    expect(light).toBeGreaterThan(500);
    expect(middle).toBeGreaterThan(light * 1.5);
    expect(dark).toBeGreaterThan(middle * 1.2);
    expect(black).toBeGreaterThan(dark * 1.15);
  });

  test('on dark paper the light areas get the strokes', () => {
    const night = { ...settings, paper: '#000000', ink: '#ffffff' };
    expect(pen.draw(plain(0), night).paths).toEqual([]);
    expect(ink(pen.draw(plain(255), night))).toBeGreaterThan(1000);
  });

  test('a steady hand draws straight lines, and a loose one does not', () => {
    const bend = (loose: number) =>
      Math.max(
        ...strokes(pen.draw(plain(200), { ...settings, loose })).map((n) => {
          const length = lengthOf(n) || 1;
          let most = 0;
          for (let i = 2; i < n.length; i += 2) {
            const cross = (n[n.length - 2] - n[0]) * (n[i + 1] - n[1]) - (n[n.length - 1] - n[1]) * (n[i] - n[0]);
            most = Math.max(most, Math.abs(cross) / length);
          }
          return most;
        }),
      );
    expect(bend(0)).toBeLessThan(0.2);
    expect(bend(100)).toBeGreaterThan(0.6);
  });

  test('the angle turns the first strokes', () => {
    const slope = (angle: number) => {
      const n = strokes(pen.draw(plain(200), { ...settings, loose: 0, angle }))
        .sort((a, b) => lengthOf(b) - lengthOf(a))[0];
      return (Math.atan2(n[n.length - 1] - n[1], n[n.length - 2] - n[0]) * 180) / Math.PI;
    };
    expect(slope(45)).toBeCloseTo(45, 0);
    expect(slope(20)).toBeCloseTo(20, 0);
  });

  test('the outlines can become blobs, while the strokes stay where they were', () => {
    const draw = (shape: number) =>
      pen.draw(square(), { ...settings, outline: true, loose: 0, shape }).paths;
    const corner = (d: string) => {
      const n = d.match(/-?[\d.]+/g)!.map(Number);
      return Math.max(...n.map((x, i) => (i % 2 ? 0 : x + n[i + 1])));
    };
    const [blob, exact] = [draw(1), draw(EXACT)];
    expect(corner(exact.at(-1)!.d)).toBeGreaterThan(corner(blob.at(-1)!.d) + 4);
    expect(blob.slice(0, -1)).toEqual(exact.slice(0, -1));
  });

  test('outlines are drawn on top, with a thicker line', () => {
    const without = pen.draw(square(), settings);
    const outlined = pen.draw(square(), { ...settings, outline: true });
    expect(outlined.paths).toHaveLength(without.paths.length + 1);
    expect(outlined.paths.at(-1)!.width).toBeGreaterThan(settings.thickness);
  });

  test('can take the colors of the photo', () => {
    const red = paint(60, 60, () => [204, 0, 0]);
    const drawing = pen.draw(red, { ...settings, colors: 'photo' });
    expect(drawing.paths.map((path) => path.stroke)).toEqual(['#cc0000']);
  });

  test('is drawn again a few times per loop, and ends as it started', () => {
    const at = (turn?: number) => JSON.stringify(pen.draw(plain(120), settings, turn));
    expect(at(0)).toBe(at());
    expect(at(1)).toBe(at(0));
    expect(at(0.1)).toBe(at(0));
    expect(new Set([0, 0.3, 0.6, 0.9].map(at)).size).toBe(4);
  });

  test('a white picture stays empty', () => {
    const empty = pen.draw(paint(50, 50, () => WHITE), { ...settings, outline: true });
    expect(empty.paths).toEqual([]);
  });
});
