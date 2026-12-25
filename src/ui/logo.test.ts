import { expect, test } from 'vitest';
import { defaultsOf } from '../filters/filter.ts';
import { letters } from '../filters/letters.ts';
import { logoSettings } from './logo.ts';

test('the logo is always written with the name of the app', () => {
  const settings = { ...defaultsOf(letters), text: 'Hola Ñandú', ink: '#ff0000' };
  expect(logoSettings('letters', settings)).toMatchObject({ text: 'WACKIFY', ink: '#2c1147' });
});
