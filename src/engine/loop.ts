import type { Settings } from '../filters/filter.ts';
import type { Picture } from './picture.ts';
import type { Request } from './renderer.ts';

/** How many frames one loop of the animation has. */
export const FRAMES = 24;

export type FrameReply =
  | { job: number; index: number; frame: ImageBitmap }
  | { job: number; error: string };

interface FrameWorker {
  postMessage(message: Request): void;
  onmessage: ((event: MessageEvent<FrameReply>) => void) | null;
}
interface Member {
  worker: FrameWorker;
  busy: boolean;
  picture?: Picture;
}
interface Events {
  /** How much of the loop is ready, from 0 to 1. */
  progress(part: number): void;
  ready(frames: ImageBitmap[]): void;
  error(message: string): void;
}

/**
 * Prepares every frame of a loop before it plays, because busy pictures take too long to draw
 * while moving. Several background workers share the frames, and each asks for one at a time,
 * so new settings never wait for old frames.
 */
export class LoopMaker {
  private readonly members: Member[] = [];
  private readonly newWorker: () => { postMessage(message: Request): void; onmessage: unknown };
  private readonly count: number;
  private readonly events: Events;
  private picture: Picture | null = null;
  private job = 0;
  private wanted: { filter: string; settings: Settings } | null = null;
  private next = 0;
  private done = 0;
  private frames: ImageBitmap[] = [];

  constructor(newWorker: LoopMaker['newWorker'], count: number, events: Events) {
    this.newWorker = newWorker;
    this.count = count;
    this.events = events;
  }

  setPicture(picture: Picture) {
    this.cancel();
    this.picture = picture;
  }

  make(filter: string, settings: Settings) {
    this.cancel();
    this.wanted = { filter, settings: { ...settings } };
    while (this.members.length < this.count) this.members.push(this.hire());
    for (const member of this.members) this.feed(member);
  }

  cancel() {
    this.job++;
    this.wanted = null;
    this.next = this.done = 0;
    // Pictures this large should not wait for the browser to clean them up.
    for (const frame of this.frames) frame?.close();
    this.frames = [];
  }

  private hire(): Member {
    const member: Member = { worker: this.newWorker() as FrameWorker, busy: false };
    member.worker.onmessage = ({ data }) => {
      member.busy = false;
      this.receive(data);
      this.feed(member);
    };
    return member;
  }

  private receive(data: FrameReply) {
    if (data.job !== this.job) {
      if ('frame' in data) data.frame.close();
    } else if ('error' in data) {
      this.cancel();
      this.events.error(data.error);
    } else {
      this.frames[data.index] = data.frame;
      this.events.progress(++this.done / FRAMES);
      if (this.done < FRAMES) return;
      const { frames } = this;
      this.frames = [];
      this.events.ready(frames);
    }
  }

  private feed(member: Member) {
    if (member.busy || !this.wanted || !this.picture || this.next >= FRAMES) return;
    if (member.picture !== this.picture) {
      member.picture = this.picture;
      member.worker.postMessage({ type: 'picture', picture: this.picture });
    }
    member.busy = true;
    member.worker.postMessage({
      type: 'frame',
      job: this.job,
      index: this.next++,
      ...this.wanted,
    });
  }
}
