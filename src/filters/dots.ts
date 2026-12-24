import { colorAt, darknessAt } from '../engine/picture.ts';
import { PathsByColor, colorControls, inks, isDark, mixColors, surpriseColors } from './colors.ts';
import { choice, defineFilter, range } from './filter.ts';

const short = (n: number) => Math.round(n * 10) / 10;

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

  draw(picture, s) {
    const { width, height } = picture;
    const groups = new PathsByColor();
    const darkPaper = isDark(s.paper);
    const biggest = s.spacing * 0.6 * (s.size / 100);
    const turn = (s.angle * Math.PI) / 180;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    // The grid must reach the corners after turning around the center.
    const reach = Math.ceil(Math.hypot(width, height) / 2 / s.spacing) + 1;

    for (let row = -reach; row <= reach; row++) {
      for (let column = -reach; column <= reach; column++) {
        const x = width / 2 + (column * cos - row * sin) * s.spacing;
        const y = height / 2 + (column * sin + row * cos) * s.spacing;
        if (x < -biggest || y < -biggest || x > width + biggest || y > height + biggest) continue;

        const dark = darknessAt(picture, x, y);
        const tone = darkPaper ? 1 - dark : dark;
        if (tone < 0.04) continue;

        const own = s.colors === 'photo' ? colorAt(picture, x, y) : s.ink;
        const sized = s.style === 'size';
        // The square root makes the inked area, not the radius, follow the darkness.
        const radius = sized ? biggest * Math.sqrt(tone) : biggest * 0.75;
        if (radius < 0.3) continue;
        const shade = Math.round(tone * 12) / 12;
        groups.add(sized ? own : mixColors(s.paper, own, shade), shapes[s.shape](x, y, radius));
      }
    }
    return { width, height, background: s.paper, paths: groups.fills() };
  },
});
