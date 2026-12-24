import { GIFEncoder, applyPalette, quantize } from 'gifenc';

const COLORS = 127;
/** Browsers slow down a GIF that asks for anything faster. */
const SHORTEST = 20;

/** Splits a loop into pauses. GIF only knows hundredths of a second. */
export function delays(count: number, loop: number): number[] {
  const until = (frame: number) => Math.round((frame * loop) / count / 10) * 10;
  return Array.from({ length: count }, (_, i) => Math.max(SHORTEST, until(i + 1) - until(i)));
}

/** Makes a GIF that repeats forever. Frames are RGBA pixels, and the loop is in milliseconds. */
export function encodeGif(
  frames: Uint8ClampedArray[],
  width: number,
  height: number,
  loop: number,
): Uint8Array<ArrayBuffer> {
  // One palette for the whole loop, taken from three of its frames, avoids flickering colors.
  const size = width * height * 4;
  const sampled = new Uint8ClampedArray(size * 3);
  for (let i = 0; i < 3; i++)
    sampled.set(frames[Math.floor((i * frames.length) / 3)], size * i);
  const palette = quantize(sampled, COLORS, { format: 'rgb565' });
  const unchanged = palette.length;

  const gif = GIFEncoder();
  const pauses = delays(frames.length, loop);
  let shown: Uint8Array | null = null;
  frames.forEach((frame, i) => {
    const pixels = applyPalette(frame, palette, 'rgb565');
    // Pixels that stay the same are left transparent, which makes the file much smaller.
    const written = pixels.map((color, at) => (shown?.[at] === color ? unchanged : color));
    gif.writeFrame(written, width, height, {
      palette: i === 0 ? [...palette, [0, 0, 0]] : undefined,
      delay: pauses[i],
      transparent: i > 0,
      transparentIndex: unchanged,
      dispose: 1,
    });
    shown = pixels;
  });
  gif.finish();
  return gif.bytes();
}
