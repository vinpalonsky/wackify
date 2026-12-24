/** Pixels of an image: red, green, blue and alpha for each one, row by row. */
export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function pixelIndex({ width, height }: Picture, x: number, y: number): number {
  return clamp(Math.round(y), 0, height - 1) * width + clamp(Math.round(x), 0, width - 1);
}

/** Softens a grid of values. Each pass blurs by about one pixel. */
export function blur(
  values: Float32Array<ArrayBuffer>,
  width: number,
  height: number,
  passes: number,
): Float32Array<ArrayBuffer> {
  let from = values;
  let to = new Float32Array(values.length);
  for (let pass = 0; pass < passes * 2; pass++) {
    const horizontal = pass % 2 === 0;
    const step = horizontal ? 1 : width;
    const last = horizontal ? width - 1 : height - 1;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i++) {
        const at = horizontal ? x : y;
        const a = i - Math.min(2, at) * step;
        const b = i - Math.min(1, at) * step;
        const c = i + Math.min(1, last - at) * step;
        const d = i + Math.min(2, last - at) * step;
        to[i] = (from[a] + 4 * from[b] + 6 * from[i] + 4 * from[c] + from[d]) / 16;
      }
    }
    [from, to] = [to, from === values ? new Float32Array(values.length) : from];
  }
  return from;
}

const darknessOf = new WeakMap<Picture, Float32Array>();

/** How dark the picture is at a point: 0 is white and 1 is black. */
export function darknessAt(picture: Picture, x: number, y: number): number {
  let darkness = darknessOf.get(picture);
  if (!darkness) {
    const { width, height, data } = picture;
    const raw = new Float32Array(width * height);
    for (let i = 0; i < raw.length; i++) {
      const light = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      raw[i] = 1 - light / 255;
    }
    darkness = blur(raw, width, height, 2);
    darknessOf.set(picture, darkness);
  }
  return darkness[pixelIndex(picture, x, y)];
}

/** Photo color at a point, rounded to 16 levels per channel so equal colors share one path. */
export function colorAt(picture: Picture, x: number, y: number): string {
  const i = pixelIndex(picture, x, y) * 4;
  let hex = '#';
  for (let c = 0; c < 3; c++) hex += Math.round(picture.data[i + c] / 17).toString(16).repeat(2);
  return hex;
}
