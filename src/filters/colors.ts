import type { DrawingPath } from '../engine/drawing.ts';
import { NO_COLOR, coverAt, darknessAt, type Picture } from '../engine/picture.ts';
import { choice, color } from './filter.ts';
import type { Luck } from './luck.ts';

/** Color settings shared by every filter, so a palette can fill them all at once. */
export const colorControls = {
  colors: choice({
    label: 'Where colors come from',
    value: 'ink',
    options: { ink: 'My inks', photo: 'Picture colors' },
  }),
  ink: color({ label: 'Ink', value: '#2438d6', showWhen: (s) => s.colors !== 'photo' }),
  paper: color({ label: 'Paper', value: '#ffffff' }),
};

export interface Palette {
  name: string;
  ink: string;
  ink2: string;
  paper: string;
}

export const palettes: Palette[] = [
  { name: 'Two pens', ink: '#2438d6', ink2: '#ff4a3d', paper: '#ffffff' },
  { name: 'Night swim', ink: '#5ee0d0', ink2: '#ff8fc0', paper: '#1b1446' },
  { name: 'Limeade', ink: '#0f6b4f', ink2: '#f08a00', paper: '#e4f56b' },
  { name: 'Bubblegum', ink: '#c2185b', ink2: '#5b2be0', paper: '#ffd3e4' },
  { name: 'Pencil', ink: '#33333a', ink2: '#8a8a96', paper: '#ffffff' },
  { name: 'Lava', ink: '#ffb52e', ink2: '#ff5a36', paper: '#4a0d1f' },
];

const inksOf = ({ ink, ink2, paper }: Palette) => ({ colors: 'ink' as const, ink, ink2, paper });

/** The colors of a palette, for a ready-made style. */
export function inks(name: string) {
  const palette = palettes.find((candidate) => candidate.name === name);
  if (!palette) throw new Error(`There is no palette called "${name}"`);
  return inksOf(palette);
}

/** Random colors that stand out from their paper. */
export const surpriseColors = (luck: Luck) =>
  luck.chance(0.3)
    ? { colors: 'photo' as const, paper: luck.pick(['#ffffff', '#ffffff', '#1b1446']) }
    : inksOf(luck.pick(palettes));

const channels = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export function isDark(hex: string): boolean {
  const [r, g, b] = channels(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
}

/** How much ink a point needs, from 0 to 1. On dark paper the light areas get the ink. */
export function inkNeeded(picture: Picture, paper: string) {
  const darkPaper = isDark(paper);
  return (x: number, y: number) => {
    const dark = darknessAt(picture, x, y);
    if (!picture.seeThrough) return darkPaper ? 1 - dark : dark;
    // Every line drawn by hand should be seen, also a yellow one on white.
    const cover = coverAt(picture, x, y);
    return 0.35 * cover + 0.65 * (darkPaper ? Math.max(0, cover - dark) : dark);
  };
}

/** How different two colors are, from 0 to about 440. */
export function difference(one: string, two: string): number {
  const a = channels(one);
  const b = channels(two);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Collects many small paths into one path per color, which keeps drawings light. */
export class PathsByColor {
  private readonly parts = new Map<string, string[]>();

  add(color: string, d: string) {
    if (color === NO_COLOR) return;
    const parts = this.parts.get(color);
    if (parts) parts.push(d);
    else this.parts.set(color, [d]);
  }

  strokes(width: number): DrawingPath[] {
    return [...this.parts].map(([stroke, parts]) => ({ d: parts.join(''), stroke, width }));
  }

  fills(): DrawingPath[] {
    return [...this.parts].map(([fill, parts]) => ({ d: parts.join(''), fill }));
  }
}

/** A color between two others. An amount of 0 gives the first and 1 the second. */
export function mixColors(from: string, to: string, amount: number): string {
  const a = channels(from);
  const b = channels(to);
  const mixed = a.map((value, i) => Math.round(value + (b[i] - value) * amount));
  return '#' + mixed.map((value) => value.toString(16).padStart(2, '0')).join('');
}
