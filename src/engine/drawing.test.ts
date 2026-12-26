import { expect, test } from 'vitest';
import { linePath, toSvg } from './drawing.ts';

test('a line becomes a path with short numbers', () => {
  expect(linePath([0, 0, 10.1234, 5.55], false)).toBe('M0 0L10.1 5.6');
});

test('a closed line ends where it starts', () => {
  expect(linePath([0, 0, 10, 0, 10, 10], true)).toBe('M0 0L10 0L10 10Z');
});

test('a line needs at least two points', () => {
  expect(linePath([3, 3], false)).toBe('');
});

test('the SVG can have an image behind the lines, in place of the paper', () => {
  const svg = toSvg(
    { width: 40, height: 30, background: '#ffffff', paths: [{ d: 'M0 0L9 9', stroke: '#ff0000' }] },
    'data:image/jpeg;base64,AAAA',
  );
  expect(svg).toContain('<image width="40" height="30" preserveAspectRatio="none" href="data:image/jpeg;base64,AAAA"/>');
  expect(svg.indexOf('<image')).toBeLessThan(svg.indexOf('<path'));
});

test('the SVG keeps the size, background, strokes and fills of the drawing', () => {
  const svg = toSvg({
    width: 40,
    height: 30,
    background: '#ffffff',
    paths: [
      { d: 'M0 0L9 9', stroke: '#ff0000', width: 2 },
      { d: 'M1 1H4V4Z', fill: '#0000ff' },
    ],
  });
  expect(svg).toContain('viewBox="0 0 40 30"');
  expect(svg).toContain('<rect width="40" height="30" fill="#ffffff"/>');
  expect(svg).toContain('<path d="M0 0L9 9" fill="none" stroke="#ff0000" stroke-width="2"/>');
  expect(svg).toContain('<path d="M1 1H4V4Z" fill="#0000ff"/>');
});
