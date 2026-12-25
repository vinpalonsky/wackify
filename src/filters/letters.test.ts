import { describe, expect, test } from 'vitest';
import { WHITE, inBox, paint, square } from '../../tests/pictures.ts';
import type { Drawing } from '../engine/drawing.ts';
import { alphabet } from './alphabet.ts';
import { defaultsOf } from './filter.ts';
import { cleanWords, letters } from './letters.ts';
import { styleSettings } from './looks.ts';

const settings = { ...defaultsOf(letters), size: 10, ink: '#000000', paper: '#ffffff' };
/** Dark, medium and white, so the darkest and lightest parts are not the only ones. */
const twoTones = paint(300, 100, (x) => (x < 100 ? [30, 30, 30] : x < 200 ? [130, 130, 130] : WHITE));

const lines = (drawing: Drawing) =>
  drawing.paths.flatMap(({ d, width, stroke }) =>
    d
      .split('M')
      .slice(1)
      .map((part) => {
        const [x, y] = part.split(/[ L]/).map(Number);
        return { x, y, width: width!, stroke, part };
      }),
  );

describe('the words', () => {
  test('become capital letters without accents, and keep the Ñ', () => {
    expect(cleanWords('canción ñandú')).toBe('CANCION ÑANDU ');
    expect(cleanWords('Ça va? 100% 😀')).toBe('CA VA? 100 ');
  });

  test('a single word repeats without a space, and several keep one between them', () => {
    expect(cleanWords('  hola ')).toBe('HOLA');
    expect(cleanWords('hola   mundo')).toBe('HOLA MUNDO ');
  });

  test('without any letter it uses the name of the app', () => {
    expect(cleanWords('')).toBe('WACKIFY');
    expect(cleanWords(' 😀 ')).toBe('WACKIFY');
  });

  test('every letter and number can be drawn, and all look different', () => {
    const all = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789';
    const shapes = [...all].map((letter) => JSON.stringify(alphabet[letter]));
    expect(shapes).not.toContain(undefined);
    expect(new Set(shapes).size).toBe(all.length);
    for (const strokes of Object.values(alphabet))
      for (const [x, y] of strokes.flat()) expect(Math.min(x, y) >= 0 && Math.max(x, y) <= 1).toBe(true);
  });
});

describe('letters', () => {
  test('dark areas get letters and white areas stay empty', () => {
    const found = lines(letters.draw(square(), settings));
    expect(found.length).toBeGreaterThan(20);
    expect(found.filter(({ x, y }) => !inBox(x, y, 15, 15, 85, 85))).toEqual([]);
  });

  test('darker areas get thicker letters', () => {
    const found = lines(letters.draw(twoTones, settings));
    const thickest = Math.max(...found.filter(({ x }) => x > 110 && x < 185).map(({ width }) => width));
    const thinnest = Math.min(...found.filter(({ x }) => x < 85).map(({ width }) => width));
    expect(thickest).toBeGreaterThan(0);
    expect(thinnest).toBeGreaterThan(thickest * 1.5);
  });

  test('other words give another drawing', () => {
    const draw = (text: string) => JSON.stringify(letters.draw(twoTones, { ...settings, text }));
    expect(draw('hola')).not.toBe(draw('adios'));
    expect(draw('hola')).toBe(draw('HOLA'));
  });

  test('can take the colors of the photo', () => {
    const red = paint(60, 60, () => [204, 0, 0]);
    const found = lines(letters.draw(red, { ...settings, colors: 'photo' }));
    expect(new Set(found.map(({ stroke }) => stroke))).toEqual(new Set(['#cc0000']));
  });

  test.each(['I', 'hola', 'a much longer sentence'])('"%s" flows without a jump', (text) => {
    const at = (turn?: number) =>
      lines(letters.draw(twoTones, { ...settings, text }, turn))
        .map(({ part, width }) => `${part} ${width}`)
        .sort();
    expect(at(0)).toEqual(at());
    expect(at(1)).toEqual(at(0));
    expect(at(0.5)).not.toEqual(at(0));
  });

  test('a style changes the look but keeps the words', () => {
    for (const name of Object.keys(letters.styles!))
      expect(styleSettings(letters, name)).not.toHaveProperty('text');
  });

  test('a white picture gives no letters', () => {
    expect(letters.draw(paint(50, 50, () => WHITE), settings).paths).toEqual([]);
  });
});
