import { linePath } from '../engine/drawing.ts';
import { colorAt } from '../engine/picture.ts';
import { PathsByColor, colorControls, inkNeeded, inks, surpriseColors } from './colors.ts';
import { defineFilter, range } from './filter.ts';

/** Distance between the points of the line, and between looks at the photo color. */
const STEP = 2.5;
const COLOR_STEP = 7;

export const spiral = defineFilter({
  id: 'spiral',
  name: 'Spiral',
  controls: {
    speed: range({ label: 'Speed', min: 1, max: 10, value: 3, motion: true }),
    gap: range({ label: 'Space between turns', min: 5, max: 30, value: 9 }),
    thickness: range({ label: 'Thickness', min: 40, max: 130, step: 5, value: 100, unit: '%' }),
    ...colorControls,
  },

  styles: {
    'One line': {},
    Vinyl: { ...inks('Pencil'), gap: 6 },
    'Color swirl': { colors: 'photo', gap: 7, thickness: 110 },
    Hypnosis: { ...inks('Night swim'), gap: 14, thickness: 110 },
    Lollipop: { ...inks('Bubblegum'), gap: 11, thickness: 115 },
  },

  surprise: (luck) => ({
    ...surpriseColors(luck),
    gap: luck.between(6, 14),
    thickness: luck.between(90, 120, 5),
  }),

  draw(picture, s, turn = 0) {
    const { width, height } = picture;
    const lines = new PathsByColor();
    const toneAt = inkNeeded(picture, s.paper);
    const reach = Math.hypot(width, height) / 2 + s.gap;
    const growth = s.gap / (2 * Math.PI);

    // Both sides of the line. Together they are the outline of a shape to fill.
    let outer: number[] = [];
    let inner: number[] = [];
    let color = s.ink;
    let untilColor = 0;
    const finish = () => {
      const back: number[] = [];
      for (let i = inner.length - 2; i >= 0; i -= 2) back.push(inner[i], inner[i + 1]);
      if (outer.length > 2) lines.add(color, linePath([...outer, ...back], true));
      // The next piece starts where this one ends.
      outer = outer.slice(-2);
      inner = inner.slice(-2);
    };

    // It continues outside the picture, where nobody sees it, to stay a single line.
    for (let angle = 0.6; angle * growth < reach; ) {
      const radius = angle * growth;
      // A whole turn moves every part one space inwards, so it looks the same again.
      const cos = Math.cos(angle + turn * 2 * Math.PI);
      const sin = Math.sin(angle + turn * 2 * Math.PI);
      const x = width / 2 + radius * cos;
      const y = height / 2 + radius * sin;
      angle += STEP / Math.max(radius, STEP);

      if (s.colors === 'photo' && (untilColor -= STEP) <= 0) {
        const own = colorAt(picture, x, y);
        if (own !== color) finish();
        color = own;
        untilColor = COLOR_STEP;
      }
      const half = s.gap * (0.04 + 0.42 * toneAt(x, y)) * (s.thickness / 100);
      outer.push(x + cos * half, y + sin * half);
      inner.push(x - cos * half, y - sin * half);
    }
    finish();
    return { width, height, background: s.paper, paths: lines.fills() };
  },
});
