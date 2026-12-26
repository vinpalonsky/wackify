import type { Settings } from '../filters/filter.ts';
import type { Drawing } from '../engine/drawing.ts';
import { paint } from '../engine/paint.ts';
import type { Picture } from '../engine/picture.ts';

const FONT = '800 128px "Shantell Sans Variable"';

function writeName(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  color: string,
) {
  context.fillStyle = color;
  context.font = FONT;
  context.textAlign = 'center';
  context.fillText('Wackify', 280, 126, 530);
}

/** Draws the logo with solid letters under the pattern, so it stays easy to read. */
export function paintLogo(drawing: Drawing, canvas: HTMLCanvasElement, filter: string) {
  paint(drawing, canvas, 1.5, { background: false });
  const context = canvas.getContext('2d')!;
  if (filter === 'spiral') {
    // Its line also crosses the empty space around the name.
    context.globalCompositeOperation = 'destination-in';
    writeName(context, '#000000');
  }
  context.globalCompositeOperation = 'destination-over';
  writeName(context, '#ffffff');
}

/** The name of the app as a picture, so the app can draw its own logo. */
export async function logoPicture(): Promise<Picture> {
  await document.fonts.load(FONT, 'Wackify');
  const canvas = new OffscreenCanvas(560, 172);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  writeName(context, '#000000');
  const { width, height, data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { width, height, data };
}

const between = (value: unknown, min: number, max: number) =>
  Math.min(max, Math.max(min, Number(value)));

/** The logo follows the current settings, within limits that keep it readable. */
export function logoSettings(filter: string, settings: Settings): Settings {
  const inks = { colors: 'ink', ink: '#2c1147', ink2: '#f2412c', paper: '#ffffff' };
  if (filter === 'dots')
    return {
      ...settings,
      ...inks,
      spacing: between(Number(settings.spacing) * 0.7, 6, 10),
      size: between(settings.size, 80, 115),
      style: 'size',
    };
  // Other words could have spaces, which would leave gaps in the name.
  if (filter === 'letters')
    return { ...settings, ...inks, text: 'WACKIFY', size: 11, thickness: 110 };
  if (filter === 'spiral') return { ...settings, ...inks, gap: 6, thickness: 115 };
  if (filter === 'pen')
    return {
      ...settings,
      ...inks,
      gap: between(settings.gap, 4, 6),
      thickness: between(settings.thickness, 1.5, 2.5),
      outline: true,
      shape: between(settings.shape, 6, 30),
      detail: 60,
    };
  return {
    ...settings,
    ...inks,
    detail: 60,
    shape: between(settings.shape, 6, 30),
    fill: false,
    react: 0,
    frequency: between(Number(settings.frequency) * 0.8, 3, 8),
    height: between(Number(settings.height) * 0.75, 2, 9),
    thickness: between(Number(settings.thickness) * 1.5, 3.5, 6),
  };
}
