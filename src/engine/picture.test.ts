import { expect, test } from 'vitest';
import { BLACK, WHITE, drawnSquare, paint, square } from '../../tests/pictures.ts';
import { NO_COLOR, colorAt, darknessAt } from './picture.ts';

test('darkness goes from 0 in white areas to 1 in black areas', () => {
  const picture = square();
  expect(darknessAt(picture, 5, 5)).toBeCloseTo(0, 2);
  expect(darknessAt(picture, 50, 50)).toBeCloseTo(1, 2);
});

test('positions outside the picture use the nearest pixel', () => {
  const picture = paint(10, 10, (x) => (x < 5 ? BLACK : WHITE));
  expect(darknessAt(picture, -20, 4)).toBeCloseTo(1, 2);
  expect(colorAt(picture, 400, 4)).toBe('#ffffff');
});

test('similar photo colors are grouped so drawings stay small', () => {
  const picture = paint(4, 4, (x) => [200 + (x % 2), 90, 40]);
  expect(colorAt(picture, 0, 0)).toBe(colorAt(picture, 1, 0));
});

test('see-through areas count as white, and take the color of the line beside them', () => {
  const picture = drawnSquare([200, 30, 30]);
  expect(darknessAt(picture, 5, 5)).toBeCloseTo(0, 2);
  expect(colorAt(picture, 50, 50)).toBe('#cc2222');
  expect(colorAt(picture, 24, 50)).toBe('#cc2222');
  expect(colorAt(picture, 5, 5)).toBe(NO_COLOR);
});
