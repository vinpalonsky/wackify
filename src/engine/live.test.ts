import { describe, expect, test } from 'vitest';
import { paint } from '../../tests/pictures.ts';
import type { Edge } from './edges.ts';
import { FrameMixer, LineMemory } from './live.ts';
import { waveAlong } from './wave.ts';

const gray = (value: number) => paint(8, 8, () => [value, value, value]);
const first = ({ data }: { data: Uint8ClampedArray }) => data[0];

describe('mixing each frame with the ones before', () => {
  /** Neighbors go up and down by a lot, and the other way around in the next frame. */
  const noisy = (frame: number) =>
    paint(20, 20, (x, y) => {
      const value = 100 + ((x + y + frame) % 2 ? 30 : -30);
      return [value, value, value];
    });

  test('noise is mostly ignored, even when it is strong', () => {
    const mixer = new FrameMixer();
    let mixed = mixer.mix(noisy(0));
    for (let frame = 1; frame < 30; frame++) mixed = mixer.mix(noisy(frame));
    for (const value of [mixed.data[0], mixed.data[4], mixed.data[19 * 4]])
      expect(Math.abs(value - 100)).toBeLessThan(6);
  });

  test('big changes, which are movement, show at once', () => {
    const mixer = new FrameMixer();
    mixer.mix(gray(40));
    expect(first(mixer.mix(gray(220)))).toBeGreaterThan(210);
  });

  test('a scene that stands still ends up exact', () => {
    const mixer = new FrameMixer();
    mixer.mix(gray(100));
    let last = 0;
    for (let i = 0; i < 30; i++) last = first(mixer.mix(gray(106)));
    expect(Math.abs(last - 106)).toBeLessThanOrEqual(1);
  });

  test('a frame with another size starts again', () => {
    const mixer = new FrameMixer();
    mixer.mix(gray(100));
    const other = mixer.mix(paint(4, 4, () => [10, 10, 10]));
    expect(first(other)).toBe(10);
  });
});

/** A circle that starts at any of its points, in either direction. */
function circle(start: number, turn = 1, x = 100): Edge {
  const count = 314;
  const points: number[] = [];
  for (let i = 0; i <= count; i++) {
    const angle = start + (turn * i * 2 * Math.PI) / count;
    points.push(x + 50 * Math.cos(angle), 100 + 50 * Math.sin(angle));
  }
  return { points: new Float32Array(points), closed: true };
}
/** How far the wave is from the center of the circle, for each degree around it. */
function profile(edge: Edge, shift: number, x = 100) {
  const wave = waveAlong(edge, { length: 26, height: 8, shift });
  const far = new Array<number>(72).fill(0);
  for (let i = 0; i < wave.length; i += 2) {
    const angle = Math.atan2(wave[i + 1] - 100, wave[i] - x);
    far[Math.floor(((angle / (2 * Math.PI) + 1) % 1) * 72)] = Math.hypot(wave[i] - x, wave[i + 1] - 100);
  }
  return far;
}
const apart = (a: number[], b: number[]) =>
  a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

describe('remembering where the waves were', () => {
  test.each([
    ['starts somewhere else', circle(2), 100],
    ['goes the other way around', circle(1.3, -1), 100],
    ['moved a little', circle(0.7, 1, 102), 102],
  ])('a line that %s keeps its waves in place', (_, next, x) => {
    const memory = new LineMemory();
    memory.start(200, 200);
    const one = memory.follow(circle(0), 26);
    memory.start(200, 200);
    const two = memory.follow(next, 26);
    const before = profile(one.edge, one.shift);
    expect(apart(before, profile(two.edge, two.shift, x))).toBeLessThan(1.6);
    // Without the memory they jump.
    expect(apart(before, profile(next, 0, x))).toBeGreaterThan(3);
  });

  test('a new line starts from zero', () => {
    const memory = new LineMemory();
    memory.start(200, 200);
    expect(memory.follow(circle(0), 26).shift).toBe(0);
    memory.start(300, 200);
    expect(memory.follow(circle(1), 26).shift).toBe(0);
  });
});
