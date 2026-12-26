import { expect, test } from 'vitest';
import { nextName, parseLooks } from './mylooks.ts';

test('reads the saved looks, and leaves out what is not a look', () => {
  const looks = [{ name: 'Party', link: '#effect=dots' }];
  expect(parseLooks(JSON.stringify(looks))).toEqual(looks);
  expect(parseLooks(null)).toEqual([]);
  expect(parseLooks('{broken')).toEqual([]);
  expect(parseLooks('{"name":"no list"}')).toEqual([]);
  expect(parseLooks(JSON.stringify([null, 3, { name: 'no link' }, ...looks]))).toEqual(looks);
});

test('a new look gets the first free number', () => {
  const named = (...names: string[]) => names.map((name) => ({ name, link: '' }));
  expect(nextName([], 'Dots')).toBe('Dots 1');
  expect(nextName(named('Dots 1', 'Waves 2'), 'Dots')).toBe('Dots 2');
  expect(nextName(named('Dots 2', 'Party'), 'Dots')).toBe('Dots 1');
});
