import { describe, expect, test } from 'vitest';
import { colorControls } from './colors.ts';
import { choice, color, defaultsOf, defineFilter, range, toggle } from './filter.ts';

const filter = defineFilter({
  id: 'demo',
  name: 'Demo',
  controls: {
    size: range({ label: 'Size', min: 1, max: 9, value: 4 }),
    ink: color({ label: 'Ink', value: '#112233' }),
    double: toggle({ label: 'Double', value: true }),
    look: choice({ label: 'Look', value: 'a', options: { a: 'First', b: 'Second' } }),
  },
  draw: (image, settings) => ({
    width: image.width,
    height: image.height,
    background: settings.ink,
    paths: [],
  }),
});

describe('defineFilter', () => {
  test('starting settings come from the controls', () => {
    expect(defaultsOf(filter)).toEqual({ size: 4, ink: '#112233', double: true, look: 'a' });
  });

  test('ranges move in whole steps unless told otherwise', () => {
    expect(filter.controls.size.step).toBe(1);
  });
});

test('a filter can use the shared ink without offering picture colors', () => {
  expect(colorControls.ink.showWhen?.({ ink: '#000000' })).toBe(true);
  expect(colorControls.ink.showWhen?.({ colors: 'photo' })).toBe(false);
});
