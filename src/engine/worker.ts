import type { Settings } from '../filters/filter.ts';
import { filterById } from '../filters/index.ts';
import { FrameMixer, LineMemory } from './live.ts';
import { FRAMES, type FrameReply } from './loop.ts';
import { paint } from './paint.ts';
import type { Picture } from './picture.ts';
import type { Reply, Request } from './renderer.ts';

const FRAME_LONG_SIDE = 1000;
/** The settings are meant for pictures of this size. */
const PICTURE_LONG_SIDE = 800;

let picture: Picture;
const mixer = new FrameMixer();
const memory = new LineMemory();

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
    } else if (data.type === 'live') {
      const drawing = drawLive(data.frame, data.filter, data.settings);
      postMessage({ job, drawing } satisfies Reply);
    } else {
      const frame = makeFrame(data.filter, data.settings, data.index / FRAMES);
      postMessage({ job, index: data.index, frame } satisfies FrameReply, { transfer: [frame] });
    }
  } catch (error) {
    postMessage({ job, error: String(error) } satisfies Reply & FrameReply);
  }
});

/** Draws a frame of a camera, which is smaller to save time. */
function drawLive(frame: Picture, id: string, settings: Settings) {
  const filter = filterById(id);
  const scale = Math.max(frame.width, frame.height) / PICTURE_LONG_SIDE;
  const shrunk = filter.shrink?.(settings as never, scale) ?? settings;
  return filter.draw({ ...mixer.mix(frame), memory }, shrunk as never);
}

/** Paints one moment of the loop. Videos need an even number of pixels on both sides. */
function makeFrame(id: string, settings: Settings, turn: number): ImageBitmap {
  const filter = filterById(id);
  const drawing = { ...filter.draw(picture, settings as never, turn), backdrop: picture.backdrop };
  const scale = FRAME_LONG_SIDE / Math.max(drawing.width, drawing.height);
  const even = (length: number) => (Math.round((length * scale) / 2) * 2) / scale;
  const canvas = new OffscreenCanvas(1, 1);
  paint({ ...drawing, width: even(drawing.width), height: even(drawing.height) }, canvas, scale);
  return canvas.transferToImageBitmap();
}
