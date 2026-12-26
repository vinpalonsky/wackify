import type { Picture } from '../src/engine/picture.ts';

type Rgb = [number, number, number];

/** Makes a small test picture by asking for the color of every pixel. */
export function paint(width: number, height: number, colorAt: (x: number, y: number) => Rgb): Picture {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([...colorAt(x, y), 255], (y * width + x) * 4);
  return { width, height, data };
}

export const WHITE: Rgb = [255, 255, 255];
export const BLACK: Rgb = [0, 0, 0];

export const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;

/** Black square from 30 to 70 on a white 100 x 100 picture. */
export const square = () =>
  paint(100, 100, (x, y) => (inBox(x, y, 30, 30, 70, 70) ? BLACK : WHITE));

/** The same square drawn by hand: around it the page is see-through. */
export function drawnSquare(color: Rgb = BLACK): Picture {
  const picture = paint(100, 100, (x, y) => (inBox(x, y, 30, 30, 70, 70) ? color : BLACK));
  for (let i = 0; i < 10_000; i++)
    if (!inBox(i % 100, Math.floor(i / 100), 30, 30, 70, 70)) picture.data[i * 4 + 3] = 0;
  return { ...picture, seeThrough: true };
}
