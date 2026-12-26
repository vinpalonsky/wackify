import { paint } from '../engine/paint.ts';
import type { Picture } from '../engine/picture.ts';
import { defaultsOf, type Filter, type Settings } from '../filters/filter.ts';
import { isStyle, styleSettings } from '../filters/looks.ts';
import { t } from './language.ts';

/** A colored ball: small, but with an edge, light, shade and color for a style to show. */
function ball(): Picture {
  const canvas = new OffscreenCanvas(116, 92);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#86b6ea';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const shade = context.createRadialGradient(40, 28, 0, 58, 46, 60);
  shade.addColorStop(0, '#ff8a3d');
  shade.addColorStop(1, '#8a1c46');
  context.fillStyle = shade;
  context.arc(58, 46, 32, 0, 2 * Math.PI);
  context.fill();
  const { width, height, data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { width, height, data };
}
let sample: Picture | undefined;

/** A small picture of a look, drawn by the filter itself. */
export function preview(filter: Filter, settings: Settings): HTMLCanvasElement {
  sample ??= ball();
  const canvas = document.createElement('canvas');
  paint(filter.draw(sample, settings), canvas, 2);
  return canvas;
}

/** Shows the styles of a filter, each with its preview. Returns a way to mark the one in use. */
export function buildStyles(root: HTMLElement, filter: Filter, choose: (name: string) => void) {
  const buttons = Object.keys(filter.styles ?? {}).map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(preview(filter, { ...defaultsOf(filter), ...styleSettings(filter, name) }), t(name));
    button.addEventListener('click', () => choose(name));
    return { name, button };
  });
  root.replaceChildren(...buttons.map(({ button }) => button));
  root.hidden = !buttons.length;
  return (settings: Settings) => {
    for (const { name, button } of buttons)
      button.setAttribute('aria-pressed', String(isStyle(filter, name, settings)));
  };
}
