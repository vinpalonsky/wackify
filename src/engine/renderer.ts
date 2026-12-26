import type { Settings } from '../filters/filter.ts';
import type { Drawing } from './drawing.ts';
import type { Picture } from './picture.ts';

export type Request =
  | { type: 'picture'; picture: Picture }
  | { type: 'draw'; job: number; filter: string; settings: Settings }
  | { type: 'live'; job: number; frame: Picture; filter: string; settings: Settings }
  | { type: 'frame'; job: number; index: number; filter: string; settings: Settings };
export type Reply = { job: number; drawing: Drawing } | { job: number; error: string };

interface WorkerLike {
  postMessage(message: Request): void;
  onmessage: ((event: MessageEvent<Reply>) => void) | null;
}

/**
 * Sends work to the background worker, one drawing at a time. While it is busy only the
 * newest settings are kept, so dragging a slider never builds up a queue.
 */
export class Renderer {
  private readonly worker: WorkerLike;
  private job = 0;
  private busy = false;
  private waiting: { filter: string; settings: Settings } | null = null;
  private oldestUseful = 0;

  constructor(
    worker: { postMessage(message: Request): void; onmessage: unknown },
    onDrawing: (drawing: Drawing) => void,
    onError: (message: string) => void,
  ) {
    this.worker = worker as WorkerLike;
    this.worker.onmessage = ({ data }) => {
      this.busy = false;
      if (data.job >= this.oldestUseful) {
        if ('drawing' in data) onDrawing(data.drawing);
        else onError(data.error);
      }
      if (this.waiting) {
        const { filter, settings } = this.waiting;
        this.waiting = null;
        this.draw(filter, settings);
      }
    };
  }

  setPicture(picture: Picture) {
    this.oldestUseful = this.job + 1;
    this.worker.postMessage({ type: 'picture', picture });
  }

  draw(filter: string, settings: Settings) {
    if (this.busy) {
      this.waiting = { filter, settings: { ...settings } };
      return;
    }
    this.busy = true;
    this.worker.postMessage({ type: 'draw', job: ++this.job, filter, settings: { ...settings } });
  }
}
