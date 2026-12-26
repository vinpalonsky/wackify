import { describe, expect, test } from 'vitest';
import { defaultsOf } from './filter.ts';
import { filterById, filters } from './index.ts';
import { findLink, linkOf, readLink } from './link.ts';
import { styleSettings } from './looks.ts';

const waves = filterById('waves');
const read = (link: string) => readLink(filters, link);

describe.each(filters.map((filter) => [filter.name, filter] as const))('%s', (_, filter) => {
  test('every style comes back the same from its link', () => {
    for (const name of Object.keys(filter.styles!)) {
      const settings = { ...defaultsOf(filter), ...styleSettings(filter, name) };
      expect(read(linkOf(filter, settings))).toEqual({ filter, settings });
    }
  });

  test('its link has every setting, so it stays the same if a starting value changes', () => {
    const link = new URLSearchParams(linkOf(filter, defaultsOf(filter)).slice(1));
    expect([...link.keys()]).toEqual(['effect', ...Object.keys(filter.controls)]);
  });
});

test('a link is readable and short enough for any chat', () => {
  const link = linkOf(waves, defaultsOf(waves));
  expect(link).toMatch(/^#effect=waves&/);
  expect(link).toMatch(/&paper=[\da-f]{6}(&|$)/);
  expect(link.length).toBeLessThan(400);
});

test('the words of the user survive, with accents, spaces and signs', () => {
  const letters = filterById('letters');
  const settings = { ...defaultsOf(letters), text: 'Ñandú & más = 100% #1' };
  expect(read(linkOf(letters, settings))!.settings.text).toBe(settings.text);
});

test('a setting that an old link does not know gets its starting value', () => {
  expect(read('#effect=waves&height=12')!.settings).toEqual({ ...defaultsOf(waves), height: 12 });
});

test('a broken or dishonest link cannot give a setting a value it does not allow', () => {
  const start = defaultsOf(waves);
  const { settings } = read(
    '#effect=waves&detail=999999&height=-5&thickness=abc&frequency=&ink=url(x)&paper=fff&colors=toString&two=maybe&extra=1&__proto__=1',
  )!;
  const { detail, height } = waves.controls;
  expect(settings).toEqual({
    ...start,
    detail: 'max' in detail && detail.max,
    height: 'min' in height && height.min,
  });
  expect(String(read(`#effect=letters&text=${'a'.repeat(5000)}`)!.settings.text)).toHaveLength(30);
});

test('anything else is not a link', () => {
  for (const other of ['', '#', '#settings', '#effect=', '#effect=nope', '#effect=toString', '#%E0%A4%A'])
    expect(read(other)).toBeNull();
});

test('finds the link inside a pasted text', () => {
  const link = '#effect=letters&text=HOLA+GATO&paper=ffffff';
  expect(findLink(`https://vinpalonsky.github.io/wackify/${link}`)).toBe(link);
  expect(findLink(`Look at this!\nhttps://example.com/${link} It is fun`)).toBe(link);
  expect(findLink(link)).toBe(link);
  expect(findLink('https://vinpalonsky.github.io/wackify/')).toBe('');
});
