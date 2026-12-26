import type { Picture } from '../engine/picture.ts';
import { t } from './language.ts';

interface Options {
  artwork: HTMLCanvasElement;
  /** Lies exactly on top of the artwork, and holds the original and the divider. */
  overlay: HTMLElement;
  original: HTMLCanvasElement;
  slider: HTMLInputElement;
  button: HTMLButtonElement;
}

/** On narrower artworks the button is only an icon in the top corner, away from the Move button. */
const NARROW = 400;

/** Shows the original picture next to the drawing, with a divider that can be dragged. */
export class Compare {
  private readonly options: Options;
  private picture: Picture | null = null;
  private paper = '';

  constructor(options: Options) {
    this.options = options;
    const { artwork, overlay, slider, button } = options;
    button.addEventListener('click', () => {
      overlay.hidden = !overlay.hidden;
      button.setAttribute('aria-pressed', String(!overlay.hidden));
    });

    // Dragging works anywhere on the picture. The slider itself is for the keyboard.
    const follow = (event: PointerEvent) => {
      const box = overlay.getBoundingClientRect();
      this.divideAt(((event.clientX - box.left) / box.width) * 100);
    };
    overlay.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      overlay.setPointerCapture(event.pointerId);
      follow(event);
    });
    overlay.addEventListener('pointermove', (event) => {
      if (overlay.hasPointerCapture(event.pointerId)) follow(event);
    });
    slider.addEventListener('input', () => this.divideAt(Number(slider.value)));
    this.divideAt(50);

    const resized = new ResizeObserver(() => this.cover());
    resized.observe(artwork);
    resized.observe(artwork.parentElement!);
  }

  close() {
    this.options.overlay.hidden = true;
    this.options.button.setAttribute('aria-pressed', 'false');
  }

  /** Call it together with the drawing of a picture, so both change at the same time. */
  show(picture: Picture, paper: string) {
    if (picture === this.picture && (paper === this.paper || !picture.seeThrough)) return;
    this.picture = picture;
    this.paper = paper;
    const { original } = this.options;
    original.width = picture.width;
    original.height = picture.height;
    const pixels = new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height);
    const context = original.getContext('2d')!;
    context.putImageData(pixels, 0, 0);
    if (!picture.seeThrough) return;
    // A page drawn by hand lies on its own color or image.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = paper;
    if (picture.backdrop) context.drawImage(picture.backdrop, 0, 0, original.width, original.height);
    else context.fillRect(0, 0, original.width, original.height);
  }

  private divideAt(percent: number) {
    const at = Math.min(100, Math.max(0, percent));
    const { overlay, slider } = this.options;
    overlay.style.setProperty('--at', `${at}%`);
    slider.value = String(at);
    this.describe();
  }

  /** Says where the divider is, in the current language. */
  describe() {
    const { slider } = this.options;
    slider.setAttribute('aria-valuetext', t('{part}% of the original', { part: slider.value }));
  }

  private cover() {
    const { artwork, overlay, button } = this.options;
    const box = artwork.getBoundingClientRect();
    const around = artwork.parentElement!.getBoundingClientRect();
    overlay.style.left = `${box.left - around.left}px`;
    overlay.style.top = `${box.top - around.top}px`;
    overlay.style.width = `${box.width}px`;
    overlay.style.height = `${box.height}px`;
    button.classList.toggle('narrow', box.width < NARROW);
  }
}
