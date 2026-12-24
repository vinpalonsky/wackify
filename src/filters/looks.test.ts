import { describe, expect, test } from 'vitest';
import { difference } from './colors.ts';
import { type Control, type Filter, type Settings } from './filter.ts';
import { filters } from './index.ts';
import { isStyle, styleSettings, surprise } from './looks.ts';
import { Luck } from './luck.ts';

/** Random numbers that are the same in every test run. */
function repeatable(seed: number) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

function problemWith(control: Control | undefined, value: Settings[string]) {
  if (!control) return 'is not a setting';
  if (typeof value !== typeof control.value) return 'has the wrong type';
  if (control.kind === 'range') {
    const steps = (Number(value) - control.min) / control.step;
    if (Number(value) < control.min || Number(value) > control.max) return 'is out of range';
    if (Math.abs(steps - Math.round(steps)) > 1e-6) return 'is between two steps';
  }
  if (control.kind === 'choice' && !(String(value) in control.options)) return 'is not an option';
  if (control.kind === 'color' && !/^#[\da-f]{6}$/.test(String(value))) return 'is not a color';
}
const problems = (filter: Filter, settings: Settings) =>
  Object.entries(settings).flatMap(([key, value]) => {
    const problem = problemWith(filter.controls[key], value);
    return problem ? [`${key}: ${value} ${problem}`] : [];
  });

describe.each(filters.map((filter) => [filter.name, filter] as const))('%s', (_, filter) => {
  const styles = Object.keys(filter.styles ?? {});

  test('every style uses valid settings, and no two styles are the same', () => {
    expect(styles.length).toBeGreaterThanOrEqual(5);
    const all = styles.map((name) => styleSettings(filter, name));
    expect(all.flatMap((settings) => problems(filter, settings))).toEqual([]);
    expect(new Set(all.map((settings) => JSON.stringify(settings))).size).toBe(styles.length);
  });

  test('a style sets everything except the movement', () => {
    const expected = Object.keys(filter.controls).filter((key) => !filter.controls[key].motion);
    for (const name of styles)
      expect(Object.keys(styleSettings(filter, name)).sort()).toEqual(expected.sort());
  });

  test('knows which style is in use until something else changes', () => {
    const settings = styleSettings(filter, styles[1]);
    expect(styles.filter((name) => isStyle(filter, name, settings))).toEqual([styles[1]]);
    expect(isStyle(filter, styles[1], { ...settings, paper: '#123456' })).toBe(false);
  });
});

test('random looks are valid, varied and easy to see', () => {
  const luck = new Luck(repeatable(7));
  const seen = new Set<string>();
  const used = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    const { filter, settings } = surprise(filters, luck);
    expect(problems(filter, settings)).toEqual([]);
    expect(Object.keys(settings).sort()).toEqual(
      Object.keys(filter.controls).filter((key) => !filter.controls[key].motion).sort(),
    );
    if (settings.colors === 'ink')
      expect(difference(String(settings.ink), String(settings.paper))).toBeGreaterThan(150);
    if (filter.id === 'waves') expect(settings.thickness).toBeGreaterThanOrEqual(2);
    seen.add(JSON.stringify(settings));
    used.add(filter.id);
  }
  expect(seen.size).toBeGreaterThan(2500);
  expect([...used].sort()).toEqual(filters.map(({ id }) => id).sort());
});
