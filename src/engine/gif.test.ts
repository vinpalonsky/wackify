import { expect, test } from 'vitest';
import { delays, encodeGif } from './gif.ts';

const SIZE = 40;
/** A white frame with a red bar at the given position. */
const bar = (at: number) => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4).fill(255);
  for (let y = 0; y < SIZE; y++)
    for (let x = at; x < at + 4; x++) data.set([200, 0, 0, 255], (y * SIZE + x) * 4);
  return data;
};
const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

test('makes a GIF of the right size that repeats forever', () => {
  const gif = encodeGif([bar(0), bar(10)], SIZE, SIZE, 1000);
  expect(text(gif.subarray(0, 6))).toBe('GIF89a');
  expect([gif[6], gif[8]]).toEqual([SIZE, SIZE]);
  expect(text(gif)).toContain('NETSCAPE2.0\x03\x01\x00\x00');
  expect(gif.at(-1)).toBe(0x3b);
});

test('pixels that do not change cost almost nothing', () => {
  const one = encodeGif([bar(0)], SIZE, SIZE, 1000).length;
  const same = encodeGif([bar(0), bar(0), bar(0)], SIZE, SIZE, 1000).length;
  expect(same - one).toBeLessThan(200);
});

test('the pauses are whole hundredths of a second and add up to the loop', () => {
  const pauses = delays(24, 1000);
  expect(pauses.every((pause) => pause % 10 === 0 && pause >= 40)).toBe(true);
  expect(pauses.reduce((a, b) => a + b)).toBe(1000);
  // Browsers slow down anything faster than 20 ms.
  expect(Math.min(...delays(24, 300))).toBe(20);
});
