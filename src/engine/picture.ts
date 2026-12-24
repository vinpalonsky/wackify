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

function blurRows(from: Float32Array, to: Float32Array, width: number, height: number) {
  for (let y = 0; y < height; y++) {
    const start = y * width;
    const end = start + width - 1;
    for (let i = start; i <= end; i++) {
      const inside = i > start + 1 && i < end - 1;
      const a = inside ? i - 2 : Math.max(start, i - 2);
      const b = inside ? i - 1 : Math.max(start, i - 1);
      const c = inside ? i + 1 : Math.min(end, i + 1);
      const d = inside ? i + 2 : Math.min(end, i + 2);
      to[i] = (from[a] + 4 * (from[b] + from[c]) + 6 * from[i] + from[d]) / 16;
    }
  }
}

function blurColumns(from: Float32Array, to: Float32Array, width: number, height: number) {
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const a = Math.max(0, y - 2) * width - row;
    const b = Math.max(0, y - 1) * width - row;
    const c = Math.min(height - 1, y + 1) * width - row;
    const d = Math.min(height - 1, y + 2) * width - row;
    for (let i = row; i < row + width; i++)
      to[i] = (from[i + a] + 4 * (from[i + b] + from[i + c]) + 6 * from[i] + from[i + d]) / 16;
  }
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
    if (pass % 2 === 0) blurRows(from, to, width, height);
    else blurColumns(from, to, width, height);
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
