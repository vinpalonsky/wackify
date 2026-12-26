import type { Picture } from '../engine/picture.ts';
import { closesShape, smoothPath } from '../engine/stroke.ts';
import { t } from './language.ts';

interface Size {
  width: number;
  height: number;
}
/** An image behind the drawing gives the page its own shape. */
const PAGE: Size = { width: 800, height: 600 };
/** The sheet has more pixels than the picture, like the artwork below it. */
const SHARP = 2;

export const COLORS = {
  Black: '#221a3a',
  Red: '#e5304b',
  Orange: '#ff7a1a',
  Yellow: '#ffc629',
  Green: '#1f9d61',
  Blue: '#2438d6',
};
/** Each side of a line gets its own waves, so thinner lines would turn into a tangle. */
export const BRUSHES = { 'Small brush': 14, 'Medium brush': 24, 'Big brush': 44 };

interface Stroke {
  /** x, y, x, y, ... */
  points: number[];
  color: string;
  width: number;
  filled: boolean;
  /** The size of the page it was drawn on. */
  page: Size;
}

interface Options {
  /** Lies exactly on top of the artwork, and shows a line until it is part of it. */
  sheet: HTMLCanvasElement;
  tools: HTMLElement;
  /** Receives the whole drawing each time it changes. */
  change: (picture: Picture) => void;
  /** The user chose another color for the page. */
  paper: (color: string) => void;
  /** Opens an image for the background, or explains why it cannot. */
  load: (file: File) => Promise<ImageBitmap | void>;
  done: () => void;
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function brush(context: Context, { points, color, width, filled, page }: Stroke, on: Size) {
  const path = new Path2D(smoothPath(points));
  // On a page with another shape, the whole drawing stays in the middle.
  const scale = Math.min(on.width / page.width, on.height / page.height);
  context.save();
  context.translate((on.width - page.width * scale) / 2, (on.height - page.height * scale) / 2);
  context.scale(scale, scale);
  context.strokeStyle = context.fillStyle = color;
  context.lineWidth = width;
  context.lineCap = context.lineJoin = 'round';
  if (filled) {
    path.closePath();
    context.fill(path);
  }
  context.stroke(path);
  context.restore();
}

/** A page to draw a picture on, with a brush, a background and a few tools. */
export class Sketch {
  isOpen = false;
  paper = '#ffffff';
  private readonly options: Options;
  /** The lines on the page after each step, for Undo. */
  private readonly steps: Stroke[][] = [[]];
  private line: Stroke | null = null;
  private color = COLORS.Black;
  private width = BRUSHES['Medium brush'];
  private fill = true;
  private page = PAGE;
  private image: ImageBitmap | null = null;
  /** Whether the image gets the effect too, or stays as it is. */
  private mixed = false;
  private undoButton!: HTMLButtonElement;
  private clearButton!: HTMLButtonElement;
  private showBackground!: () => void;

  constructor(options: Options) {
    this.options = options;
    const { sheet } = options;
    this.shapeSheet();

    sheet.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      sheet.setPointerCapture(event.pointerId);
      const { color, width, page } = this;
      this.line = { points: [], color, width, filled: false, page };
      this.follow(event);
    });
    sheet.addEventListener('pointermove', (event) => {
      if (this.line && event.isPrimary) this.follow(event);
    });
    sheet.addEventListener('pointerup', (event) => event.isPrimary && this.lift());
    sheet.addEventListener('pointercancel', (event) => {
      if (!event.isPrimary) return;
      this.line = null;
      this.settle();
    });
    addEventListener('keydown', (event) => {
      const typing = event.target instanceof HTMLInputElement && event.target.type === 'text';
      if (!this.isOpen || typing || event.shiftKey || event.key.toLowerCase() !== 'z') return;
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      this.undo();
    });
  }

  get isEmpty() {
    return !this.lines.length;
  }

  /** Without lines and without an image there is nothing to keep. */
  get isBlank() {
    return this.isEmpty && !this.image;
  }

  showPaper(color: string) {
    this.paper = color;
    this.showBackground();
  }

  open() {
    this.isOpen = true;
    this.options.sheet.hidden = this.options.tools.hidden = false;
    this.options.tools.querySelector('input')!.focus();
    this.update();
  }

  close() {
    this.isOpen = false;
    this.line = null;
    this.settle();
    this.options.sheet.hidden = this.options.tools.hidden = true;
  }

  /** Call it when the artwork shows the drawing. Only a line in progress stays on the sheet. */
  settle() {
    const context = this.options.sheet.getContext('2d')!;
    context.resetTransform();
    context.clearRect(0, 0, this.page.width * SHARP, this.page.height * SHARP);
    context.scale(SHARP, SHARP);
    if (this.line) brush(context, this.line, this.page);
    else if (this.isOpen && this.isBlank) {
      context.font = '700 44px "Shantell Sans Variable"';
      context.textAlign = 'center';
      context.fillStyle = '#8d819c';
      context.fillText(t('Draw something here'), this.page.width / 2, this.page.height / 2);
    }
  }

  private shapeSheet() {
    this.options.sheet.width = this.page.width * SHARP;
    this.options.sheet.height = this.page.height * SHARP;
  }

  private setImage(image: ImageBitmap | null) {
    this.image = image;
    if (!image) this.mixed = false;
    this.page = image ? { width: image.width / 2, height: image.height / 2 } : PAGE;
    this.shapeSheet();
    this.showBackground();
    this.update();
  }

  private get lines() {
    return this.steps[this.steps.length - 1];
  }

  private follow(event: PointerEvent) {
    const { sheet } = this.options;
    const { points } = this.line!;
    const box = sheet.getBoundingClientRect();
    // Browsers join several movements into one event. The ones in between make rounder lines.
    const places = event.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of places.length ? places : [event]) {
      const x = Math.round(((clientX - box.left) / box.width) * this.page.width * 10) / 10;
      const y = Math.round(((clientY - box.top) / box.height) * this.page.height * 10) / 10;
      const [lastX, lastY] = points.slice(-2);
      if (points.length && Math.hypot(x - lastX, y - lastY) < 2) continue;
      points.push(x, y);
    }
    // The first line also takes the invitation to draw away.
    if (this.isEmpty) this.settle();
    else brush(sheet.getContext('2d')!, this.line!, this.page);
  }

  private lift() {
    const { line } = this;
    if (!line) return;
    this.line = null;
    line.filled = this.fill && closesShape(line.points);
    brush(this.options.sheet.getContext('2d')!, line, this.page);
    this.steps.push([...this.lines, line]);
    this.update();
  }

  private undo() {
    if (this.steps.length < 2) return;
    this.steps.pop();
    this.update();
  }

  private clear() {
    if (this.isEmpty) return;
    this.steps.push([]);
    this.update();
  }

  private showSteps() {
    this.undoButton.setAttribute('aria-disabled', String(this.steps.length < 2));
    this.clearButton.setAttribute('aria-disabled', String(this.isEmpty));
  }

  private update() {
    this.showSteps();
    const { image, mixed, page } = this;
    const { width, height } = page;
    const context = new OffscreenCanvas(width, height).getContext('2d', {
      willReadFrequently: true,
    })!;
    if (image && mixed) context.drawImage(image, 0, 0, width, height);
    for (const line of this.lines) brush(context, line, page);
    const { data } = context.getImageData(0, 0, width, height);
    this.options.change(
      image && mixed
        ? { width, height, data }
        : { width, height, data, seeThrough: true, backdrop: image ?? undefined },
    );
  }

  /** The color of the page, or an image that stays as it is or gets the effect too. */
  private buildBackground(action: (label: string, use: () => void) => HTMLButtonElement) {
    const group = document.createElement('div');
    group.className = 'backdrop';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', t('Background'));
    const title = document.createElement('span');
    title.textContent = t('Background');

    const input = (type: string, name: string, ...content: string[]) => {
      const label = document.createElement('label');
      const field = document.createElement('input');
      field.type = type;
      field.setAttribute('aria-label', name);
      label.append(field, ...content);
      return { label, field };
    };
    const color = input('color', t('Background color'), t('Color'));
    color.field.addEventListener('input', () => this.options.paper(color.field.value));
    const file = input('file', t('Background image'), t('Image'));
    file.label.className = 'button';
    file.field.accept = 'image/*';
    file.field.addEventListener('change', async () => {
      const chosen = file.field.files?.[0];
      file.field.value = '';
      const image = chosen && (await this.options.load(chosen));
      // The page may be closed by the time a big image is open.
      if (image && this.isOpen) this.setImage(image);
    });
    const mix = action(t('Effect on the image'), () => {
      this.mixed = !this.mixed;
      this.showBackground();
      this.update();
    });
    const remove = action(t('Remove image'), () => {
      this.setImage(null);
      file.field.focus();
    });

    this.showBackground = () => {
      color.field.value = this.paper;
      // The color cannot be seen behind an image that stays as it is.
      color.label.hidden = Boolean(this.image) && !this.mixed;
      mix.hidden = remove.hidden = !this.image;
      mix.setAttribute('aria-pressed', String(this.mixed));
    };
    this.showBackground();
    group.append(title, color.label, file.label, mix, remove);
    return group;
  }

  /** Builds the tools in the current language. The drawing and the chosen tools stay. */
  showTools() {
    const pick = <T>(name: string, className: string, all: Record<string, T>, start: T, use: (value: T) => void) => {
      const group = document.createElement('div');
      group.className = className;
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', name);
      for (const [label, value] of Object.entries(all)) {
        const item = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = `sketch-${className}`;
        input.checked = value === start;
        input.setAttribute('aria-label', t(label));
        input.addEventListener('change', () => use(value));
        const mark = document.createElement('span');
        if (typeof value === 'string') mark.style.background = value;
        else mark.style.width = `${6 + Number(value) * 0.4}px`;
        item.title = t(label);
        item.append(input, mark);
        group.append(item);
      }
      return group;
    };
    const action = (label: string, use: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', use);
      return button;
    };

    const fill = action(t('Fill shapes'), () => {
      this.fill = !this.fill;
      fill.setAttribute('aria-pressed', String(this.fill));
    });
    fill.setAttribute('aria-pressed', String(this.fill));
    this.undoButton = action(t('Undo'), () => this.undo());
    this.clearButton = action(t('Clear'), () => this.clear());
    const done = action(t('Done'), () => this.options.done());
    done.className = 'done';
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(fill, this.undoButton, this.clearButton, done);
    this.options.tools.replaceChildren(
      pick(t('Color'), 'inks', COLORS, this.color, (color) => (this.color = color)),
      pick(t('Brush'), 'brushes', BRUSHES, this.width, (width) => (this.width = width)),
      actions,
      this.buildBackground(action),
    );
    this.showSteps();
    if (!this.line && this.isEmpty) this.settle();
  }
}
