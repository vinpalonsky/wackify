import { colorAt } from '../engine/picture.ts';
import { PathsByColor, colorControls, inkNeeded, inks, mixColors, surpriseColors } from './colors.ts';
import { choice, defineFilter, range } from './filter.ts';

const short = (n: number) => Math.round(n * 10) / 10;

/** The ripple of "Pulse": how much the dots grow and shrink, and the distance between crests. */
const PULSE = 0.28;
const RIPPLE = 260;

const shapes = {
  circle: (x: number, y: number, r: number) =>
    `M${short(x - r)} ${short(y)}a${short(r)} ${short(r)} 0 1 0 ${short(r * 2)} 0a${short(r)} ${short(r)} 0 1 0 ${short(-r * 2)} 0Z`,
  square: (x: number, y: number, r: number) =>
    `M${short(x - r)} ${short(y - r)}h${short(r * 2)}v${short(r * 2)}h${short(-r * 2)}Z`,
  diamond: (x: number, y: number, r: number) => {
    const reach = r * 1.25;
    return `M${short(x)} ${short(y - reach)}l${short(reach)} ${short(reach)}l${short(-reach)} ${short(reach)}l${short(-reach)} ${short(-reach)}Z`;
  },
};

export const dots = defineFilter({
  id: 'dots',
  name: 'Dots',
  controls: {
    speed: range({ label: 'Speed', min: 1, max: 10, value: 3, motion: true }),
    motion: choice({
      label: 'Movement',
      value: 'drift',
      options: { drift: 'Drift', pulse: 'Pulse' },
      motion: true,
    }),
    style: choice({
      label: 'Darker areas get',
      value: 'size',
      options: { size: 'Bigger dots', shade: 'Stronger dots' },
    }),
    spacing: range({ label: 'Space between dots', min: 5, max: 40, value: 11 }),
    size: range({ label: 'Dot size', min: 20, max: 140, value: 100, unit: '%' }),
    angle: range({ label: 'Angle of the grid', min: 0, max: 90, step: 5, value: 30, unit: '°' }),
    shape: choice({
      label: 'Shape',
      value: 'circle',
      options: { circle: 'Circles', square: 'Squares', diamond: 'Diamonds' },
    }),
    ...colorControls,
  },

  styles: {
    'News print': { ...inks('Pencil'), spacing: 8, angle: 45 },
    'Pop art': { colors: 'photo', spacing: 14, size: 115, angle: 15 },
    Glow: { colors: 'photo', paper: '#1b1446', spacing: 10, size: 105 },
    Mosaic: { colors: 'photo', style: 'shade', shape: 'square', spacing: 16, size: 105, angle: 0 },
    Candy: { ...inks('Bubblegum'), shape: 'diamond', spacing: 13, angle: 0 },
  },

  surprise(luck) {
    const shape = luck.pick(['circle', 'square', 'diamond'] as const);
    return {
      ...surpriseColors(luck),
      shape,
      // Only squares cover enough paper to look strong when every dot has the same size.
      style: shape === 'square' ? luck.pick(['size', 'shade'] as const) : 'size',
      spacing: luck.between(7, 18),
      size: luck.between(90, 125),
      angle: luck.between(0, 90, 5),
    };
  },

  shrink: (s, scale) => ({ ...s, spacing: s.spacing * scale }),

  draw(picture, s, turn) {
    const { width, height } = picture;
    const groups = new PathsByColor();
    const toneAt = inkNeeded(picture, s.paper);
    const biggest = s.spacing * 0.6 * (s.size / 100);
    const angle = (s.angle * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Moving the grid by one whole space makes it look the same again.
    const drift = s.motion === 'drift' ? (turn ?? 0) : 0;
    const pulse = s.motion === 'pulse' ? turn : undefined;
    // The grid must reach the corners after turning around the center and drifting.
    const reach = Math.ceil(Math.hypot(width, height) / 2 / s.spacing) + 2;
    // Diamonds and pulsing dots stick out farther than a circle.
    const margin = biggest * 1.6;

    for (let row = -reach; row <= reach; row++) {
      for (let column = -reach; column <= reach; column++) {
        const x = width / 2 + ((column + drift) * cos - row * sin) * s.spacing;
        const y = height / 2 + ((column + drift) * sin + row * cos) * s.spacing;
        if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue;

        const tone = toneAt(x, y);
        if (tone < 0.04) continue;

        const own = s.colors === 'photo' ? colorAt(picture, x, y) : s.ink;
        const sized = s.style === 'size';
        // The square root makes the inked area, not the radius, follow the darkness.
        let radius = sized ? biggest * Math.sqrt(tone) : biggest * 0.75;
        if (pulse !== undefined) {
          const away = Math.hypot(x - width / 2, y - height / 2) / RIPPLE;
          radius *= 1 + PULSE * Math.sin(2 * Math.PI * (away - pulse));
        }
        if (radius < 0.3) continue;
        const shade = Math.round(tone * 12) / 12;
        groups.add(sized ? own : mixColors(s.paper, own, shade), shapes[s.shape](x, y, radius));
      }
    }
    return { width, height, background: s.paper, paths: groups.fills() };
  },
});
