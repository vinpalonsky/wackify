import { describe, expect, test } from 'vitest';
import { WHITE, paint } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { defaultsOf } from './filter.ts';
import { spiral } from './spiral.ts';

const settings = { ...defaultsOf(spiral), gap: 10, ink: '#000000', paper: '#ffffff' };
const plain = (level: number) => paint(120, 80, () => [level, level, level]);
const numbers = (drawing: Drawing) =>
  drawing.paths.flatMap(({ d }) => d.match(/-?[\d.]+/g)!.map(Number));

/** How much paper the line covers. */
function inked(drawing: Drawing) {
  const n = numbers(drawing);
  let area = 0;
  for (let i = 0; i < n.length; i += 2) {
    const j = (i + 2) % n.length;
    area += n[i] * n[j + 1] - n[j] * n[i + 1];
  }
  return Math.abs(area / 2);
}

describe('spiral', () => {
  test('is a single line, also on white paper', () => {
    for (const level of [0, 128, 255]) {
      const { paths } = spiral.draw(plain(level), settings);
      expect(paths).toHaveLength(1);
      expect(paths[0].d.match(/M/g)).toHaveLength(1);
    }
  });

  test('reaches from the center to every corner', () => {
    const n = numbers(spiral.draw(plain(0), settings));
    for (const [cx, cy] of [[60, 40], [0, 0], [120, 0], [0, 80], [120, 80]]) {
      let closest = Infinity;
      for (let i = 0; i < n.length; i += 2)
        closest = Math.min(closest, Math.hypot(n[i] - cx, n[i + 1] - cy));
      expect(closest).toBeLessThan(10);
    }
  });

  test('gets thicker where the picture is darker, or lighter on dark paper', () => {
    const [dark, middle, light] = [0, 128, 255].map((v) => inked(spiral.draw(plain(v), settings)));
    expect(dark).toBeGreaterThan(middle * 1.4);
    expect(middle).toBeGreaterThan(light * 2);
    const night = { ...settings, paper: '#000000', ink: '#ffffff' };
    expect(inked(spiral.draw(plain(255), night))).toBeGreaterThan(
      inked(spiral.draw(plain(0), night)) * 4,
    );
  });

  test('neighboring turns never touch at the normal thickness', () => {
    // Half the space between turns on each side would close the gap.
    expect(inked(spiral.draw(plain(0), settings))).toBeLessThan(
      inked(spiral.draw(plain(0), { ...settings, thickness: 110 })),
    );
    expect(spiral.controls.thickness.value).toBe(100);
  });

  test('can take the colors of the photo', () => {
    const red = paint(60, 60, () => [204, 0, 0]);
    const drawing = spiral.draw(red, { ...settings, colors: 'photo' });
    expect(new Set(drawing.paths.map((path) => path.fill))).toEqual(new Set(['#cc0000']));
  });

  test('turns once per loop, so it ends where it started', () => {
    const at = (turn?: number) => numbers(spiral.draw(plain(100), settings, turn));
    expect(at(0)).toEqual(at());
    const [start, end, half] = [at(0), at(1), at(0.5)];
    expect(end).toHaveLength(start.length);
    expect(Math.max(...end.map((n, i) => Math.abs(n - start[i])))).toBeLessThan(0.11);
    expect(Math.max(...half.slice(0, 200).map((n, i) => Math.abs(n - start[i])))).toBeGreaterThan(5);
  });

  test('a white photo still shows a thin line', () => {
    expect(inked(spiral.draw(paint(50, 50, () => WHITE), settings))).toBeGreaterThan(0);
  });
});
