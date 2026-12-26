import { toSvg, type Drawing } from '../engine/drawing.ts';
import type { GifReply, GifRequest } from '../engine/gif.worker.ts';
import { paint } from '../engine/paint.ts';
import { Player, loopTime, videoTime } from './motion.ts';

const PNG_LONG_SIDE = 3200;

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Writes an image as text, to put it inside an SVG. */
async function asText(image: ImageBitmap): Promise<string> {
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function saveSvg(drawing: Drawing, name: string) {
  const backdrop = drawing.backdrop && (await asText(drawing.backdrop));
  download(new Blob([toSvg(drawing, backdrop)], { type: 'image/svg+xml' }), `${name}.svg`);
}

export async function savePng(drawing: Drawing, name: string) {
  const canvas = document.createElement('canvas');
  paint(drawing, canvas, PNG_LONG_SIDE / Math.max(drawing.width, drawing.height));
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('This browser could not make the PNG.');
  download(blob, `${name}.png`);
}

/** The first format this browser can record, or undefined if it cannot record at all. */
export const videoFormat = () =>
  'MediaRecorder' in globalThis
    ? [
        'video/mp4;codecs=avc1.640028',
        'video/mp4;codecs=avc1.42E01F',
        'video/webm;codecs=vp9',
        'video/webm',
      ].find((format) => MediaRecorder.isTypeSupported(format))
    : undefined;

/** Browsers can only record at normal speed, so this takes as long as the video lasts. */
export async function saveVideo(frames: ImageBitmap[], speed: number, name: string) {
  const format = videoFormat();
  if (!format) throw new Error('This browser cannot record videos.');
  // Works on copies, because the originals go away when a setting changes.
  const copies = await Promise.all(frames.map((frame) => createImageBitmap(frame)));
  const canvas = document.createElement('canvas');
  canvas.width = copies[0].width;
  canvas.height = copies[0].height;
  canvas.getContext('2d')!.drawImage(copies[0], 0, 0);

  const recorder = new MediaRecorder(canvas.captureStream(), {
    mimeType: format,
    videoBitsPerSecond: 8_000_000,
  });
  const player = new Player(canvas);
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => parts.push(data);
  const finish = () => recorder.state === 'recording' && recorder.stop();
  // Browsers freeze the drawing in a hidden page, which would ruin the video.
  let hidden = document.hidden;
  const leave = () => {
    hidden = true;
    finish();
  };
  document.addEventListener('visibilitychange', leave);
  try {
    await new Promise<void>((done, fail) => {
      recorder.onstop = () => done();
      recorder.onerror = () => fail(new Error('The video could not be recorded.'));
      recorder.start();
      player.play(copies, () => speed);
      setTimeout(finish, videoTime(speed));
    });
  } finally {
    document.removeEventListener('visibilitychange', leave);
    player.stop();
    for (const copy of copies) copy.close();
  }
  if (hidden) throw new Error('Keep this page in view while the video is recorded, and try again.');
  const type = format.split(';')[0];
  download(new Blob(parts, { type }), `${name}.${type.split('/')[1]}`);
}

export async function saveGif(frames: ImageBitmap[], speed: number, name: string) {
  const worker = new Worker(new URL('../engine/gif.worker.ts', import.meta.url), {
    type: 'module',
  });
  try {
    const reply = await new Promise<GifReply>((done, fail) => {
      worker.onmessage = ({ data }) => done(data);
      worker.onerror = () => fail(new Error('The GIF could not be made.'));
      worker.postMessage({ frames, loop: loopTime(speed) } satisfies GifRequest);
    });
    if ('error' in reply) throw new Error('The GIF could not be made.');
    download(new Blob([reply.gif], { type: 'image/gif' }), `${name}.gif`);
  } finally {
    worker.terminate();
  }
}

/** "My photo.JPG" becomes "my-photo". */
export function fileNameFor(original: string): string {
  const name = original.replace(/\.[^.]+$/, '').toLowerCase();
  return name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'picture';
}
