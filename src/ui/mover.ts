import { LoopMaker } from '../engine/loop.ts';
import type { Picture } from '../engine/picture.ts';
import type { Settings } from '../filters/filter.ts';
import { Player } from './motion.ts';

export type Motion = 'still' | 'preparing' | 'moving';

interface Options {
  artwork: HTMLCanvasElement;
  newWorker: () => Worker;
  /** The filter and settings to move. */
  subject: () => { filter: string; settings: Settings };
  progress: (part: number) => void;
  change: (motion: Motion) => void;
  error: () => void;
}

/** While a slider is being dragged, only its last position is worth preparing. */
const PAUSE = 150;

/** Starts and stops the movement, and prepares it again when something changes. */
export class Mover {
  motion: Motion = 'still';
  frames: ImageBitmap[] = [];
  private readonly options: Options;
  private readonly player: Player;
  private readonly loop: LoopMaker;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: Options) {
    this.options = options;
    this.player = new Player(options.artwork);
    // Leaves some of the computer free for the page itself.
    const workers = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 2));
    this.loop = new LoopMaker(options.newWorker, workers, {
      progress: options.progress,
      ready: (frames) => {
        this.frames = frames;
        this.player.play(frames, () => Number(options.subject().settings.speed));
        this.become('moving');
      },
      error: () => {
        this.stop();
        options.error();
      },
    });
  }

  setPicture(picture: Picture) {
    this.loop.setPicture(picture);
    this.refresh();
  }

  start() {
    this.prepare(0);
  }

  /** Prepares the movement again if there is any. */
  refresh() {
    if (this.motion !== 'still') this.prepare(PAUSE);
  }

  stop() {
    this.halt();
    this.become('still');
  }

  private prepare(wait: number) {
    this.halt();
    this.options.progress(0);
    this.become('preparing');
    this.timer = setTimeout(() => {
      const { filter, settings } = this.options.subject();
      this.loop.make(filter, settings);
    }, wait);
  }

  private halt() {
    clearTimeout(this.timer);
    this.loop.cancel();
    this.player.stop();
    for (const frame of this.frames) frame.close();
    this.frames = [];
  }

  private become(motion: Motion) {
    this.motion = motion;
    this.options.change(motion);
  }
}
