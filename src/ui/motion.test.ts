import { expect, test } from 'vitest';
import { loopTime, videoTime } from './motion.ts';

test('a higher speed makes a shorter loop', () => {
  expect(loopTime(10)).toBeLessThan(loopTime(1) / 5);
});

test('a video lasts about 3 seconds and always ends where a loop ends', () => {
  for (let speed = 1; speed <= 10; speed++) {
    const loops = videoTime(speed) / loopTime(speed);
    expect(loops).toBeCloseTo(Math.round(loops), 6);
    expect(videoTime(speed)).toBeGreaterThanOrEqual(2000);
    expect(videoTime(speed)).toBeLessThanOrEqual(5000);
  }
});
