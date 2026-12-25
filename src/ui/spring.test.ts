import { expect, test } from 'vitest';
import { Spring } from './spring.ts';

const run = (spring: Spring, target: number, seconds: number, frame = 1 / 60) => {
  const values: number[] = [];
  for (let time = 0; time < seconds; time += frame) values.push(spring.step(target, frame));
  return values;
};

test('reaches its target and comes to rest', () => {
  const spring = new Spring(170, 14);
  run(spring, 1, 3);
  expect(spring.value).toBeCloseTo(1, 2);
  expect(spring.isResting(1)).toBe(true);
  expect(spring.isResting(0)).toBe(false);
});

test('a loose spring wobbles a little past its target, a tight one does not', () => {
  const loose = Math.max(...run(new Spring(170, 14), 1, 3));
  expect(loose).toBeGreaterThan(1.05);
  expect(loose).toBeLessThan(1.3);
  expect(Math.max(...run(new Spring(400, 40), 1, 3))).toBeLessThan(1.01);
});

test('moves the same way at any frame rate, and survives a long pause', () => {
  const at = (frame: number) => run(new Spring(170, 14), 1, 0.2, frame).at(-1)!;
  expect(at(1 / 120)).toBeCloseTo(at(1 / 30), 1);
  const spring = new Spring(170, 14);
  expect(Math.abs(spring.step(1, 30))).toBeLessThan(1.5);
});
