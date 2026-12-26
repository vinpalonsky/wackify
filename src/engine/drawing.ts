/** One stroked or filled shape, written as an SVG path. */
export interface DrawingPath {
  d: string;
  stroke?: string;
  width?: number;
  fill?: string;
}

/** What every filter returns. The screen, the PNG and the SVG are all made from it. */
export interface Drawing {
  width: number;
  height: number;
  background: string;
  paths: DrawingPath[];
  /** An image in place of the background color. */
  backdrop?: ImageBitmap;
}

const short = (n: number) => Math.round(n * 10) / 10;

/** Turns x, y, x, y, ... into an SVG path. */
export function linePath(points: ArrayLike<number>, closed: boolean): string {
  if (points.length < 4) return '';
  let d = `M${short(points[0])} ${short(points[1])}`;
  for (let i = 2; i < points.length; i += 2) d += `L${short(points[i])} ${short(points[i + 1])}`;
  return closed ? d + 'Z' : d;
}

/** The backdrop is an image written as a data address, because an SVG is only text. */
export function toSvg({ width, height, background, paths }: Drawing, backdrop?: string): string {
  const shapes = paths.map(({ d, stroke, width: lineWidth, fill }) =>
    stroke
      ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${lineWidth ?? 1}"/>`
      : `<path d="${d}" fill="${fill}"/>`,
  );
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" stroke-linecap="round" stroke-linejoin="round">`,
    backdrop
      ? `<image width="${width}" height="${height}" preserveAspectRatio="none" href="${backdrop}"/>`
      : `<rect width="${width}" height="${height}" fill="${background}"/>`,
    ...shapes,
    '</svg>',
  ].join('\n');
}
