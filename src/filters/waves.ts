import { linePath } from '../engine/drawing.ts';
import { findEdges, type Edge } from '../engine/edges.ts';
import { NO_COLOR, colorAt, darknessAt, type Picture } from '../engine/picture.ts';
import { waveAlong } from '../engine/wave.ts';
import { PathsByColor, colorControls, difference, inkNeeded, inks, surpriseColors } from './colors.ts';
import { choice, color, defineFilter, range, toggle } from './filter.ts';
import { meltControl, reshape, shapeAt, shapeControl, surpriseShape } from './shape.ts';

/** With a camera, lines join and split all the time, so their waves cannot depend on their size. */
const LIVE_SIZE = 0.6;
/** Distance from an edge at which to look at the areas on both sides of it. */
const SIDE = 6;

export const waves = defineFilter({
  id: 'waves',
  name: 'Waves',
  controls: {
    speed: range({ label: 'Speed', min: 1, max: 10, value: 4, motion: true }),
    melt: { ...meltControl, showWhen: (s) => Number(s.shape) > 1 },
    direction: choice({
      label: 'Direction',
      value: 'same',
      options: { same: 'Same way', opposite: 'Opposite ways' },
      motion: true,
      showWhen: (s) => s.double === true,
    }),
    detail: range({ label: 'Detail', min: 0, max: 100, value: 35 }),
    shape: shapeControl,
    frequency: range({ label: 'Frequency', min: 1, max: 16, step: 0.5, value: 5 }),
    height: range({ label: 'Height', min: 0, max: 30, value: 8 }),
    thickness: range({ label: 'Thickness', min: 0.5, max: 10, step: 0.5, value: 2.5 }),
    double: toggle({ label: 'Two crossing waves', value: true }),
    gap: range({
      label: 'Shift between waves',
      min: 0,
      max: 360,
      step: 5,
      value: 180,
      unit: '°',
      showWhen: (s) => s.double === true,
    }),
    fill: toggle({ label: 'Fill shapes with waves', value: false }),
    colors: colorControls.colors,
    ink: colorControls.ink,
    ink2: color({
      label: 'Second ink',
      value: '#ff4a3d',
      showWhen: (s) => s.colors === 'ink' && s.double === true,
    }),
    paper: colorControls.paper,
    slide: range({
      label: 'Slide along the line',
      min: 0,
      max: 360,
      step: 5,
      value: 0,
      unit: '°',
      more: true,
    }),
    react: range({
      label: 'Taller beside dark areas',
      min: 0,
      max: 100,
      value: 70,
      unit: '%',
      more: true,
    }),
    rows: range({
      label: 'Space between fill rows',
      min: 6,
      max: 40,
      value: 14,
      more: true,
      showWhen: (s) => s.fill === true,
    }),
  },

  styles: {
    'Two pens': {},
    'Neon braid': { ...inks('Night swim'), frequency: 4, height: 11, thickness: 4 },
    Woven: { colors: 'photo', fill: true, detail: 40, thickness: 3, rows: 11 },
    Sketch: { ...inks('Pencil'), detail: 65, frequency: 9, height: 3, thickness: 1.5 },
    Ripples: {
      ...inks('Lava'),
      double: false,
      fill: true,
      detail: 30,
      frequency: 6,
      thickness: 4,
      rows: 12,
    },
    Jelly: { ...inks('Bubblegum'), shape: 3, frequency: 4, height: 10, thickness: 4 },
  },

  surprise(luck) {
    const frequency = luck.between(3, 10, 0.5);
    return {
      ...surpriseColors(luck),
      detail: luck.between(20, 60),
      shape: surpriseShape(luck),
      frequency,
      // Short waves that are also tall turn into a solid band.
      height: luck.between(4, Math.round(6 + 40 / frequency)),
      thickness: luck.between(2, 5, 0.5),
      double: luck.chance(0.75),
      gap: luck.pick([90, 120, 180, 180]),
      fill: luck.chance(0.4),
      rows: luck.between(9, 18),
      react: luck.between(40, 100),
    };
  },

  shrink: (s, scale) => ({
    ...s,
    frequency: s.frequency / scale,
    height: s.height * scale,
    thickness: s.thickness * scale,
    rows: s.rows * scale,
  }),

  draw(picture, s, turn = 0) {
    const travel = turn * 360;
    const slide = s.slide + travel;
    const secondSlide = s.slide + s.gap + (s.direction === 'opposite' ? -travel : travel);
    const length = 100 / s.frequency;
    const shape = shapeAt(s, turn);
    const lines = new PathsByColor();
    const crossing = new PathsByColor();
    const react = s.react / 100;

    const { memory } = picture;
    memory?.start(picture.width, picture.height);
    for (const found of findEdges(picture, s.detail)) {
      const calm = length * Math.sqrt(LIVE_SIZE);
      const { edge: exact, shift: before } = memory?.follow(found, calm) ?? { edge: found, shift: 0 };
      const edge = reshape(exact, shape);
      // A simpler outline is shorter, so its waves shrink too and their number stays the same.
      const shrink = (edge.points.length - 2) / (exact.points.length - 2);
      // Small shapes, such as eyes, get smaller waves so they stay recognizable.
      const small = memory ? LIVE_SIZE : Math.min(1, Math.max(0.25, exact.points.length / 2 / 400));
      const wave = {
        length: length * Math.sqrt(small) * shrink,
        height: (x: number, y: number, nx: number, ny: number) => {
          const dark = Math.max(
            darknessAt(picture, x + nx * SIDE, y + ny * SIDE),
            darknessAt(picture, x - nx * SIDE, y - ny * SIDE),
          );
          return s.height * small * (1 - react + react * (0.25 + 1.1 * dark));
        },
      };
      const drawWave = (to: PathsByColor, ink: string, shift: number) => {
        const points = waveAlong(edge, { ...wave, shift: shift + before });
        if (s.colors === 'ink') to.add(ink, linePath(points, edge.closed));
        else addInPhotoColors(to, points, edge, picture, s.paper);
      };
      drawWave(lines, s.ink, slide);
      if (s.double) drawWave(crossing, s.ink2, secondSlide);
    }

    return {
      width: picture.width,
      height: picture.height,
      background: s.paper,
      paths: [
        ...(s.fill ? fillRows(picture, { ...s, slide }, length) : []),
        ...crossing.strokes(s.thickness),
        ...lines.strokes(s.thickness),
      ],
    };
  },
});

/** Rows of small waves that swing higher where the picture needs more ink. */
function fillRows(
  picture: Picture,
  s: { rows: number; ink: string; paper: string; colors: string; thickness: number; slide: number },
  length: number,
) {
  const rows = new PathsByColor();
  const toneAt = inkNeeded(picture, s.paper);
  const wavelength = Math.max(6, length * 0.6);
  const start = (s.slide * Math.PI) / 180;

  for (let y = s.rows / 2; y < picture.height; y += s.rows) {
    let run: number[] = [];
    let runColor = '';
    const finish = () => {
      const d = linePath(run, false);
      if (d) rows.add(runColor, d);
      run = [];
    };
    for (let x = 0; x < picture.width; x += Math.min(2, wavelength / 8)) {
      const ink = toneAt(x, y);
      if (ink < 0.12) {
        finish();
        continue;
      }
      const swing = ink * s.rows * 0.48 * Math.sin((x / wavelength) * 2 * Math.PI + start);
      const color = s.colors === 'ink' ? s.ink : colorAt(picture, x, y);
      if (color !== runColor) {
        const joint = run.slice(-2);
        finish();
        run = joint;
        runColor = color;
      }
      run.push(x, y + swing);
    }
    finish();
  }
  return rows.strokes(Math.max(0.5, s.thickness * 0.5));
}

/** Splits a wave into pieces that take the photo color found beside the original line. */
function addInPhotoColors(
  to: PathsByColor,
  wave: number[],
  { points, from: line = points }: Edge,
  picture: Picture,
  paper: string,
) {
  const PIECE = 8;
  const count = wave.length / 2;
  const lineCount = line.length / 2;
  for (let i = 0; i < count - 1; i += PIECE) {
    const at = Math.round((Math.min(i + PIECE / 2, count - 1) / (count - 1)) * (lineCount - 1));
    const before = Math.max(0, at - 3) * 2;
    const after = Math.min(lineCount - 1, at + 3) * 2;
    const dx = line[after] - line[before];
    const dy = line[after + 1] - line[before + 1];
    const size = Math.hypot(dx, dy) || 1;
    const nx = (-dy / size) * SIDE;
    const ny = (dx / size) * SIDE;
    const [x, y] = [line[at * 2], line[at * 2 + 1]];
    const sides = [colorAt(picture, x + nx, y + ny), colorAt(picture, x - nx, y - ny)].filter(
      (color) => color !== NO_COLOR,
    );
    // The side closest to the paper color would be hard to see.
    sides.sort((a, b) => difference(b, paper) - difference(a, paper));
    to.add(sides[0] ?? NO_COLOR, linePath(wave.slice(i * 2, (i + PIECE + 1) * 2), false));
  }
}
