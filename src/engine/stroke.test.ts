import { describe, expect, test } from 'vitest';
import { closesShape, smoothPath } from './stroke.ts';

/** Part of a circle, drawn by hand. A turn of 1 is the whole circle. */
const arc = (turn: number, radius = 100) =>
  Array.from({ length: 60 }, (_, i) => {
    const angle = (i / 59) * turn * 2 * Math.PI;
    return [200 + radius * Math.cos(angle), 200 + radius * Math.sin(angle)];
  }).flat();

describe('which lines are shapes to fill', () => {
  test('a line that ends near its start is one, even if it does not touch it', () => {
    expect(closesShape(arc(1))).toBe(true);
    expect(closesShape(arc(0.93))).toBe(true);
    expect(closesShape(arc(1.05))).toBe(true);
  });

  test('open lines are not', () => {
    expect(closesShape(arc(0.5))).toBe(false);
    expect(closesShape(arc(0.75))).toBe(false);
    expect(closesShape([10, 10, 60, 20, 110, 10, 160, 20])).toBe(false);
  });

  test('a long scribble is not, however long it gets', () => {
    const scribble = Array.from({ length: 80 }, (_, i) => [100 + i * 3, i % 2 ? 100 : 300]).flat();
    expect(closesShape(scribble)).toBe(false);
  });

  test('a dot or a tiny mark is not', () => {
    expect(closesShape([50, 50])).toBe(false);
    expect(closesShape([50, 50, 52, 51, 50, 51])).toBe(false);
  });
});

describe('the line of the brush', () => {
  const numbers = (d: string) => d.match(/-?[\d.]+/g)!.map(Number);

  test('starts and ends exactly where the pointer did', () => {
    const line = numbers(smoothPath([10, 20, 40, 80, 90, 30, 120, 60]));
    expect(line.slice(0, 2)).toEqual([10, 20]);
    expect(line.slice(-2)).toEqual([120, 60]);
  });

  test('rounds the corners between points', () => {
    expect(smoothPath([0, 0, 50, 0, 50, 50])).toContain('Q50 0');
  });

  test('a tap makes a line with a little length, so the round brush leaves a dot', () => {
    const [x0, y0, x1, y1] = numbers(smoothPath([30, 40]));
    expect([x0, y0]).toEqual([30, 40]);
    expect(Math.hypot(x1 - x0, y1 - y0)).toBeGreaterThan(0);
    expect(Math.hypot(x1 - x0, y1 - y0)).toBeLessThan(0.1);
  });
});
