import { describe, expect, test } from 'vitest';
import type { Edge } from './edges.ts';
import { waveAlong } from './wave.ts';

const straight: Edge = {
  points: Float32Array.from({ length: 402 }, (_, i) => (i % 2 ? 50 : i / 2)),
  closed: false,
};
const circle: Edge = {
  points: Float32Array.from({ length: 2 * 315 }, (_, i) => {
    const angle = (Math.floor(i / 2) / 314) * 2 * Math.PI;
    return 100 + 50 * (i % 2 ? Math.sin(angle) : Math.cos(angle));
  }),
  closed: true,
};
const heights = (points: number[]) => points.filter((_, i) => i % 2 === 1).map((y) => y - 50);

describe('waveAlong', () => {
  test('swings as far from the line as the height says', () => {
    const swing = heights(waveAlong(straight, { length: 20, height: 6, shift: 0 }));
    expect(Math.max(...swing)).toBeCloseTo(6, 0);
    expect(Math.min(...swing)).toBeCloseTo(-6, 0);
  });

  test('two waves shifted by 180 degrees mirror each other', () => {
    const one = heights(waveAlong(straight, { length: 20, height: 6, shift: 0 }));
    const two = heights(waveAlong(straight, { length: 20, height: 6, shift: 180 }));
    expect(one.some((y) => Math.abs(y) > 3)).toBe(true);
    one.forEach((y, i) => expect(y + two[i]).toBeCloseTo(0, 3));
  });

  test('a full turn of shift changes nothing', () => {
    const start = waveAlong(circle, { length: 20, height: 6, shift: 0 });
    const turned = waveAlong(circle, { length: 20, height: 6, shift: 360 });
    start.forEach((n, i) => expect(turned[i]).toBeCloseTo(n, 3));
  });

  test('on a closed line the last wave meets the first', () => {
    const points = waveAlong(circle, { length: 17, height: 6, shift: 90 });
    expect(points.at(-2)).toBeCloseTo(points[0], 1);
    expect(points.at(-1)).toBeCloseTo(points[1], 1);
  });

  test('open lines start and end calmly on the line', () => {
    const swing = heights(waveAlong(straight, { length: 20, height: 6, shift: 90 }));
    expect(swing[0]).toBeCloseTo(0, 1);
    expect(swing.at(-1)).toBeCloseTo(0, 1);
  });

  test('the height can change along the line', () => {
    const swing = heights(
      waveAlong(straight, { length: 20, height: (x) => (x < 100 ? 2 : 8), shift: 0 }),
    );
    const half = swing.length / 2;
    expect(Math.max(...swing.slice(0, half - 20))).toBeLessThan(3);
    expect(Math.max(...swing.slice(half + 20))).toBeGreaterThan(7);
  });

  test('asks for the height where the line was before it changed its shape', () => {
    const asked: number[][] = [];
    const moved = { ...straight, from: straight.points.map((value, i) => (i % 2 ? 80 : value)) };
    waveAlong(moved, { length: 20, height: (...at) => (asked.push(at), 6), shift: 0 });
    for (const [, y, normalX, normalY] of asked) {
      expect(y).toBeCloseTo(80);
      expect(Math.hypot(normalX, normalY)).toBeCloseTo(1);
    }
  });
});
