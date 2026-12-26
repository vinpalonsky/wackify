import { linePath } from '../engine/drawing.ts';
import { colorAt, darknessAt, type Picture } from '../engine/picture.ts';
import { alphabet } from './alphabet.ts';
import { PathsByColor, colorControls, inks, inkNeeded, isDark, surpriseColors } from './colors.ts';
import { defineFilter, range, text } from './filter.ts';

const NAME = 'WACKIFY';
/** Each row starts this many letters later, so equal letters do not form columns. */
const STAGGER = 3;
/** Letters come in this many thicknesses, which keeps drawings light. */
const LEVELS = 12;

/** Only what the alphabet can draw: capitals without accents, numbers and a few signs. */
export function cleanWords(words: string): string {
  const letters = words
    .toUpperCase()
    .normalize('NFD')
    .replace(/N\u0303/g, 'Ñ');
  const known = [...letters].filter((letter) => letter in alphabet || letter === ' ').join('');
  const clean = known.trim().replace(/ +/g, ' ');
  if (!clean) return NAME;
  return clean.includes(' ') ? `${clean} ` : clean;
}

/** Uses the whole range from thin to thick, because small differences are hard to see in text. */
function contrastOf(picture: Picture) {
  const samples: number[] = [];
  for (let y = 4; y < picture.height; y += 9)
    for (let x = 4; x < picture.width; x += 9) samples.push(darknessAt(picture, x, y));
  samples.sort((a, b) => a - b);
  // Plain pictures have no range to use, so black must stay black and white stay white.
  const lightest = Math.min(0.3, samples[Math.floor(samples.length * 0.04)] ?? 0);
  const darkest = Math.max(0.6, samples[Math.floor(samples.length * 0.96)] ?? 1);
  return (dark: number) =>
    Math.min(1, Math.max(0, (dark - lightest) / (darkest - lightest)));
}

export const letters = defineFilter({
  id: 'letters',
  name: 'Letters',
  controls: {
    speed: range({ label: 'Speed', min: 1, max: 10, value: 3, motion: true }),
    text: text({ label: 'Your words', value: NAME, maxLength: 30 }),
    size: range({ label: 'Letter size', min: 7, max: 40, value: 12 }),
    thickness: range({ label: 'Thickness', min: 40, max: 140, step: 5, value: 100, unit: '%' }),
    ...colorControls,
  },

  styles: {
    'Blue ink': {},
    'Fine print': { ...inks('Pencil'), size: 8 },
    'Color text': { colors: 'photo', size: 10, thickness: 120 },
    'Neon sign': { colors: 'photo', paper: '#1b1446', size: 12, thickness: 110 },
    'Love note': { ...inks('Bubblegum'), size: 14 },
  },

  surprise: (luck) => ({
    ...surpriseColors(luck),
    size: luck.between(8, 16),
    thickness: luck.between(90, 125, 5),
  }),

  draw(picture, s, turn = 0) {
    const { width, height } = picture;
    const words = [...cleanWords(s.text)];
    const contrast = contrastOf(picture);
    const darkPaper = isDark(s.paper);
    const drawnTone = picture.seeThrough && inkNeeded(picture, s.paper);
    const levels = new Map<number, PathsByColor>();
    const across = s.size * 0.82;
    const down = s.size * 1.12;
    const letterWidth = s.size * 0.6;
    const letterHeight = s.size * 0.86;
    // Thick lines stick out of their letter.
    const edge = s.size * 0.2;

    for (let row = -1; row * down <= height + edge; row++) {
      for (let column = 0; (column - STAGGER) * across <= width + edge; column++) {
        const at = (column + STAGGER * (row + 1)) % words.length;
        const lines = alphabet[words[at]];
        if (!lines) continue;
        // One row down and some letters back is the same text again, whatever the words are.
        const x = (column - STAGGER * turn) * across;
        const y = (row + turn) * down;
        if (x < -letterWidth - edge || x > width + edge) continue;
        if (y < -letterHeight - edge || y > height + edge) continue;

        const [middleX, middleY] = [x + letterWidth / 2, y + letterHeight / 2];
        const dark = contrast(darknessAt(picture, middleX, middleY));
        const photoTone = darkPaper ? 1 - dark : dark;
        const tone = drawnTone ? drawnTone(middleX, middleY) : photoTone;
        if (tone < 0.05) continue;
        const level = Math.max(1, Math.round(tone ** 1.3 * LEVELS));
        const color = s.colors === 'photo' ? colorAt(picture, middleX, middleY) : s.ink;
        const group = levels.get(level) ?? new PathsByColor();
        levels.set(level, group);
        for (const line of lines)
          group.add(
            color,
            linePath(
              line.flatMap(([lx, ly]) => [x + lx * letterWidth, y + ly * letterHeight]),
              false,
            ),
          );
      }
    }

    const paths = [...levels].flatMap(([level, group]) =>
      group.strokes(s.size * (0.03 + (0.33 * level) / LEVELS) * (s.thickness / 100)),
    );
    return { width, height, background: s.paper, paths };
  },
});
