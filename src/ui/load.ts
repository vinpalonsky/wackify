import type { Picture } from '../engine/picture.ts';

/** Every picture is resized to this, so the same settings look alike on all of them. */
const LONG_SIDE = 800;

async function openImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function openSource(source: File | string): Promise<HTMLImageElement> {
  if (typeof source === 'string') return openImage(source);
  const url = URL.createObjectURL(source);
  try {
    return await openImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadPicture(source: File | string): Promise<Picture> {
  const canvas = resize(await openSource(source), 1);
  const { width, height } = canvas;
  return { width, height, data: canvas.getContext('2d')!.getImageData(0, 0, width, height).data };
}

/** An image to put behind a drawing. It has twice the pixels of a picture, to look sharp. */
export async function loadBackdrop(source: File): Promise<ImageBitmap> {
  return resize(await openSource(source), 2).transferToImageBitmap();
}

function resize(image: HTMLImageElement, sharp: number): OffscreenCanvas {
  // Some SVG files do not say how big they are.
  const naturalWidth = image.naturalWidth || LONG_SIDE;
  const naturalHeight = image.naturalHeight || LONG_SIDE;
  const scale = LONG_SIDE / Math.max(naturalWidth, naturalHeight);
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = new OffscreenCanvas(width * sharp, height * sharp);
  const context = canvas.getContext('2d', { willReadFrequently: sharp === 1 })!;
  // Transparent areas count as white paper.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
