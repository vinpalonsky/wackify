import type { Picture } from '../engine/picture.ts';

/** Every picture is resized to this, so the same settings look alike on all of them. */
const LONG_SIDE = 800;

async function openImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function loadPicture(source: File | string): Promise<Picture> {
  if (typeof source === 'string') return toPicture(await openImage(source));
  const url = URL.createObjectURL(source);
  try {
    return toPicture(await openImage(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toPicture(image: HTMLImageElement): Picture {
  // Some SVG files do not say how big they are.
  const naturalWidth = image.naturalWidth || LONG_SIDE;
  const naturalHeight = image.naturalHeight || LONG_SIDE;
  const scale = LONG_SIDE / Math.max(naturalWidth, naturalHeight);
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  // Transparent areas count as white paper.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}
