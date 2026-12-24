import type { Settings } from '../filters/filter.ts';
import { filterById } from '../filters/index.ts';
import { FRAMES, type FrameReply } from './loop.ts';
import { paint } from './paint.ts';
import type { Picture } from './picture.ts';
import type { Reply, Request } from './renderer.ts';

const FRAME_LONG_SIDE = 1000;

let picture: Picture;

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  if (data.type === 'picture') {
    picture = data.picture;
    return;
  }
  const { job } = data;
  try {
    if (data.type === 'draw') {
      const drawing = filterById(data.filter).draw(picture, data.settings as never);
      postMessage({ job, drawing } satisfies Reply);
    } else {
      const frame = makeFrame(data.filter, data.settings, data.index / FRAMES);
      postMessage({ job, index: data.index, frame } satisfies FrameReply, { transfer: [frame] });
    }
  } catch (error) {
    postMessage({ job, error: String(error) } satisfies Reply & FrameReply);
  }
});

/** Paints one moment of the loop. Videos need an even number of pixels on both sides. */
function makeFrame(id: string, settings: Settings, turn: number): ImageBitmap {
  const filter = filterById(id);
  const moment = filter.moment?.(settings as never, turn) ?? settings;
  const drawing = filter.draw(picture, moment as never);
  const scale = FRAME_LONG_SIDE / Math.max(drawing.width, drawing.height);
  const even = (length: number) => (Math.round((length * scale) / 2) * 2) / scale;
  const canvas = new OffscreenCanvas(1, 1);
  paint({ ...drawing, width: even(drawing.width), height: even(drawing.height) }, canvas, scale);
  return canvas.transferToImageBitmap();
}
