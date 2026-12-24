import { toSvg, type Drawing } from '../engine/drawing.ts';
import { paint } from '../engine/paint.ts';

const PNG_LONG_SIDE = 3200;

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export function saveSvg(drawing: Drawing, name: string) {
  download(new Blob([toSvg(drawing)], { type: 'image/svg+xml' }), `${name}.svg`);
}

export async function savePng(drawing: Drawing, name: string) {
  const canvas = document.createElement('canvas');
  paint(drawing, canvas, PNG_LONG_SIDE / Math.max(drawing.width, drawing.height));
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('This browser could not make the PNG');
  download(blob, `${name}.png`);
}

/** "My photo.JPG" becomes "my-photo". */
export function fileNameFor(original: string): string {
  const name = original.replace(/\.[^.]+$/, '').toLowerCase();
  return name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'picture';
}
