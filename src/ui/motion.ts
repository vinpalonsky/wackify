/** How long one loop lasts, in milliseconds, for a speed from 1 to 10. */
export const loopTime = (speed: number) => 5000 / speed;

/** About 3 seconds, rounded to whole loops so the video can repeat without a jump. */
export function videoTime(speed: number) {
  const loop = loopTime(speed);
  return Math.max(1, Math.round(3000 / loop)) * loop;
}

/** Replays prepared frames on a canvas until it is stopped. */
export class Player {
  private readonly canvas: HTMLCanvasElement;
  private request = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  /** The speed is asked for all the time, so it can change without starting over. */
  play(frames: ImageBitmap[], speed: () => number) {
    this.stop();
    const context = this.canvas.getContext('2d')!;
    let turn = 0;
    let before = performance.now();
    let shown = -1;
    const step = (now: number) => {
      turn = (turn + Math.max(0, now - before) / loopTime(speed())) % 1;
      before = now;
      const index = Math.floor(turn * frames.length);
      if (index !== shown) {
        context.resetTransform();
        context.drawImage(frames[index], 0, 0, this.canvas.width, this.canvas.height);
      }
      shown = index;
      this.request = requestAnimationFrame(step);
    };
    this.request = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.request);
  }
}
