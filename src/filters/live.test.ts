import { expect, test } from 'vitest';
import { paint } from '../../tests/pictures.ts';
import { LineMemory } from '../engine/live.ts';
import { defaultsOf } from './filter.ts';
import { dots } from './dots.ts';
import { filters } from './index.ts';
import { waves } from './waves.ts';

/** A dark disc with different noise in each frame. */
const disc = (size: number, seed = 0) =>
  paint(size, size, (x, y) => {
    const noise = ((Math.sin((x * 12.9 + y * 78.2 + seed * 37.7) * 43.7) * 43758.5) % 1) * 6;
    const value = (Math.hypot(x - size / 2, y - size / 2) < size / 4 ? 60 : 200) + noise;
    return [value, value, value];
  });

test('Waves and Dots can follow a camera', () => {
  expect(filters.filter((filter) => filter.shrink).map(({ id }) => id)).toEqual(['waves', 'dots']);
});

test('a smaller picture gets the same pattern, only smaller', () => {
  const settings = { ...defaultsOf(dots), style: 'shade' as const };
  const count = (size: number) => {
    const { paths } = dots.draw(disc(size), dots.shrink!(settings, size / 800) as never);
    return paths.reduce((sum, { d }) => sum + d.split('M').length - 1, 0);
  };
  expect(count(320) / count(640)).toBeCloseTo(1, 1);
});

test('the waves of a noisy scene stay in place', () => {
  const settings = waves.shrink!(defaultsOf(waves), 0.6) as ReturnType<typeof defaultsOf<typeof waves.controls>>;
  /** Marks the pixels that a drawing touches. */
  const marks = (d: string) => new Set([...d.matchAll(/(\d+)\.?\d* (\d+)/g)].map(([, x, y]) => `${Number(x) >> 2} ${Number(y) >> 2}`));
  const changed = (memory: LineMemory | undefined) => {
    let total = 0;
    let before: Set<string> | null = null;
    for (let frame = 0; frame < 6; frame++) {
      const { paths } = waves.draw({ ...disc(240, frame), memory }, settings);
      const now = marks(paths.at(-1)!.d);
      if (before) total += [...now].filter((mark) => !before!.has(mark)).length / now.size;
      before = now;
    }
    return total / 5;
  };
  const calm = changed(new LineMemory());
  expect(calm).toBeLessThan(changed(undefined) * 0.7);
});
