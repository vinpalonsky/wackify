import type { Drawing } from './drawing.ts';

/** Paints a drawing on a canvas. Leave out the background to keep it transparent. */
export function paint(
  drawing: Drawing,
  canvas: HTMLCanvasElement | OffscreenCanvas,
  scale: number,
  { background = true } = {},
) {
  canvas.width = Math.round(drawing.width * scale);
  canvas.height = Math.round(drawing.height * scale);
  const context = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D;
  if (background) {
    context.fillStyle = drawing.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (background && drawing.backdrop) {
    context.imageSmoothingQuality = 'high';
    context.drawImage(drawing.backdrop, 0, 0, canvas.width, canvas.height);
  }
  context.scale(scale, scale);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const { d, stroke, width, fill } of drawing.paths) {
    const path = new Path2D(d);
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = width ?? 1;
      context.stroke(path);
    } else if (fill) {
      context.fillStyle = fill;
      context.fill(path);
    }
  }
}
