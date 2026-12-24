import { encodeGif } from './gif.ts';

const LONG_SIDE = 600;

export interface GifRequest {
  frames: ImageBitmap[];
  /** Length of one loop in milliseconds. */
  loop: number;
}
export type GifReply = { gif: Uint8Array<ArrayBuffer> } | { error: string };

addEventListener('message', ({ data: { frames, loop } }: MessageEvent<GifRequest>) => {
  try {
    const scale = LONG_SIDE / Math.max(frames[0].width, frames[0].height);
    const width = Math.round(frames[0].width * scale);
    const height = Math.round(frames[0].height * scale);
    const context = new OffscreenCanvas(width, height).getContext('2d', {
      willReadFrequently: true,
    })!;
    context.imageSmoothingQuality = 'high';
    const pixels = frames.map((frame) => {
      context.drawImage(frame, 0, 0, width, height);
      frame.close();
      return context.getImageData(0, 0, width, height).data;
    });
    postMessage({ gif: encodeGif(pixels, width, height, loop) } satisfies GifReply);
  } catch (error) {
    postMessage({ error: String(error) } satisfies GifReply);
  }
});
