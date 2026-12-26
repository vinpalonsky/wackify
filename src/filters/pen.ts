import { linePath } from '../engine/drawing.ts';
import { findEdges } from '../engine/edges.ts';
import { colorAt } from '../engine/picture.ts';
import { PathsByColor, colorControls, inkNeeded, inks, isDark, surpriseColors } from './colors.ts';
import { defineFilter, range, toggle } from './filter.ts';
import { meltControl, reshape, shapeAt, shapeControl, surpriseShape } from './shape.ts';

/** Each layer of strokes has its own direction, and only covers areas that need this much ink. */
const LAYERS = [
  { turn: 0, from: 0.14 },
  { turn: 90, from: 0.36 },
  { turn: 35, from: 0.56 },
  { turn: 125, from: 0.74 },
];
/** While it moves, the picture is drawn again this many times per loop, like a cartoon. */
const TAKES = 4;
const STEP = 4;
/** The longest piece of a stroke in one color of the photo. */
const COLOR_PIECE = 28;

/** A number from 0 to 1 that looks random but is always the same for the same inputs. */
function scatter(...inputs: number[]) {
  let hash = 0;
  for (const input of inputs) {
    hash = Math.imul(hash ^ input, 0x5bd1e995) + 0x9e3779b9;
    hash ^= hash >>> 15;
  }
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

export const pen = defineFilter({
  id: 'pen',
  name: 'Pen',
  controls: {
    speed: range({ label: 'Speed', min: 1, max: 10, value: 3, motion: true }),
    melt: {
      ...meltControl,
      label: 'Melt the outlines',
      showWhen: (s) => s.outline === true && Number(s.shape) > 1,
    },
    gap: range({ label: 'Space between strokes', min: 3, max: 16, value: 6 }),
    thickness: range({ label: 'Thickness', min: 0.5, max: 5, step: 0.5, value: 1.5 }),
    angle: range({ label: 'Angle', min: 0, max: 90, step: 5, value: 45, unit: '°' }),
    loose: range({ label: 'Loose hand', min: 0, max: 100, step: 5, value: 50, unit: '%' }),
    outline: toggle({ label: 'Draw the outlines', value: true }),
    shape: { ...shapeControl, label: 'Shape of the outlines', showWhen: (s) => s.outline === true },
    ...colorControls,
    detail: range({
      label: 'Detail of the outlines',
      min: 0,
      max: 100,
      value: 45,
      more: true,
      showWhen: (s) => s.outline === true,
    }),
  },

  styles: {
    Ballpoint: {},
    Etching: { ...inks('Pencil'), gap: 4, thickness: 1, loose: 20 },
    'Color pencils': { colors: 'photo', gap: 5, thickness: 2 },
    Chalk: { ...inks('Night swim'), gap: 8, thickness: 3, loose: 70 },
    Scribble: { ...inks('Lava'), gap: 9, thickness: 2.5, loose: 100, angle: 20 },
  },

  surprise(luck) {
    const gap = luck.between(4, 9);
    return {
      ...surpriseColors(luck),
      gap,
      // Thick strokes that are also close together turn into a solid area.
      thickness: luck.between(1.5, Math.max(1.5, Math.floor(gap) / 2 - 0.5), 0.5),
      angle: luck.between(0, 90, 5),
      loose: luck.between(20, 100, 5),
      outline: luck.chance(0.8),
      shape: surpriseShape(luck),
      detail: luck.between(35, 60),
    };
  },

  draw(picture, s, turn = 0) {
    const { width, height } = picture;
    const take = Math.floor(turn * TAKES) % TAKES;
    const strokes = new PathsByColor();
    const toneAt = inkNeeded(picture, s.paper);
    const photo = s.colors === 'photo';
    const loose = s.loose / 50;
    const reach = Math.hypot(width, height) / 2;
    const rows = Math.ceil(reach / s.gap);

    LAYERS.forEach((layer, index) => {
      const angle = ((s.angle + layer.turn) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      for (let row = -rows; row <= rows; row++) {
        const chance = (...inputs: number[]) => scatter(take, index, row, ...inputs);
        const start = (row + (chance(1) - 0.5) * 0.5 * loose) * s.gap;
        const [bend, wobble] = [chance(2) * 7, chance(3) * 7];
        let run: number[] = [];
        let color = s.ink;
        let stroke = 0;
        let left = 0;
        const finish = () => {
          if (run.length > 2) strokes.add(color, linePath(run, false));
          run = [];
        };

        for (let along = -reach; along < reach; along += STEP) {
          const away =
            start +
            (Math.sin(along / 47 + bend) + 0.4 * Math.sin(along / 19 + wobble)) *
              (0.22 * s.gap * loose);
          const x = width / 2 + along * cos - away * sin;
          const y = height / 2 + along * sin + away * cos;
          if (x < 0 || y < 0 || x > width || y > height) {
            finish();
            continue;
          }
          // The hand lifts the pen now and then.
          if ((left -= STEP) < 0) {
            finish();
            left = 45 + 90 * chance(4, ++stroke);
          }
          // Strokes do not all stop exactly at the edge of an area.
          if (toneAt(x, y) + (chance(5, stroke) - 0.5) * 0.1 < layer.from) {
            finish();
            continue;
          }
          if (photo && run.length * STEP >= COLOR_PIECE * 2) {
            const joint = run.slice(-2);
            finish();
            run = joint;
            color = colorAt(picture, x, y);
          }
          if (photo && !run.length) color = colorAt(picture, x, y);
          run.push(x, y);
        }
        finish();
      }
    });

    const paths = strokes.strokes(s.thickness);
    if (s.outline) {
      const outlines = new PathsByColor();
      const shape = shapeAt(s, turn);
      const ink = !photo ? s.ink : isDark(s.paper) ? '#f3efff' : '#2b2b33';
      findEdges(picture, s.detail).forEach((exact, edge) => {
        const { points, closed } = reshape(exact, shape);
        const [across, down] = [scatter(take, edge, 6) * 7, scatter(take, edge, 7) * 7];
        const shaky = Array.from(points, (value, i) =>
          i % 2
            ? value + 0.7 * loose * Math.cos(i / 22 + down)
            : value + 0.7 * loose * Math.sin(i / 18 + across),
        );
        outlines.add(ink, linePath(shaky, closed));
      });
      paths.push(...outlines.strokes(s.thickness * 1.5));
    }
    return { width, height, background: s.paper, paths };
  },
});
