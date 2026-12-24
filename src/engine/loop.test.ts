import { expect, test, vi } from 'vitest';
import { paint, WHITE } from '../../tests/pictures.ts';
import { FRAMES, LoopMaker, type FrameReply } from './loop.ts';
import type { Request } from './renderer.ts';

/** Stands in for a background worker, which does not exist outside a browser. */
class FakeWorker {
  sent: Request[] = [];
  onmessage: ((event: { data: FrameReply }) => void) | null = null;
  postMessage(message: Request) {
    this.sent.push(message);
  }
  /** Answers the newest request with a frame that remembers which one it is. */
  answer() {
    const request = this.sent.at(-1)!;
    if (request.type !== 'frame') throw new Error('No frame was asked for');
    const frame = { index: request.index, close: vi.fn() };
    this.onmessage?.({
      data: { job: request.job, index: request.index, frame: frame as unknown as ImageBitmap },
    });
    return frame;
  }
}

function setup(count = 2) {
  const workers: FakeWorker[] = [];
  const events = { progress: vi.fn(), ready: vi.fn(), error: vi.fn() };
  const maker = new LoopMaker(
    () => {
      workers.push(new FakeWorker());
      return workers.at(-1)!;
    },
    count,
    events,
  );
  maker.setPicture(paint(2, 2, () => WHITE));
  return { workers, maker, ...events };
}

const asked = (worker: FakeWorker) =>
  worker.sent.flatMap((message) => (message.type === 'frame' ? [message.index] : []));

test('starts no workers until something has to move', () => {
  expect(setup().workers).toEqual([]);
});

test('shares the frames between the workers and delivers them in order', () => {
  const { workers, maker, progress, ready } = setup();
  maker.make('waves', {});
  expect(workers.map(asked)).toEqual([[0], [1]]);
  workers[1].answer();
  expect(asked(workers[1])).toEqual([1, 2]);
  expect(progress).toHaveBeenLastCalledWith(1 / FRAMES);
  for (let i = 2; i < FRAMES; i++) workers[1].answer();
  expect(ready).not.toHaveBeenCalled();
  workers[0].answer();
  expect(ready).toHaveBeenCalledTimes(1);
  expect(ready.mock.calls[0][0].map((frame: { index: number }) => frame.index)).toEqual(
    Array.from({ length: FRAMES }, (_, i) => i),
  );
});

test('sends the picture once to each worker, and again when it changes', () => {
  const { workers, maker } = setup(1);
  maker.make('waves', {});
  workers[0].answer();
  maker.setPicture(paint(3, 3, () => WHITE));
  maker.make('waves', {});
  workers[0].answer();
  expect(workers[0].sent.map((message) => message.type)).toEqual([
    'picture', 'frame', 'frame', 'picture', 'frame',
  ]);
});

test('new settings replace the loop in progress and free its frames', () => {
  const { workers, maker, progress } = setup(1);
  maker.make('waves', { height: 1 });
  const done = workers[0].answer();
  maker.make('waves', { height: 2 });
  expect(done.close).toHaveBeenCalled();
  progress.mockClear();
  const late = workers[0].answer();
  expect(late.close).toHaveBeenCalled();
  expect(progress).not.toHaveBeenCalled();
  expect(workers[0].sent.at(-1)).toMatchObject({ index: 0, settings: { height: 2 } });
});

test('after cancelling, no more frames are made', () => {
  const { workers, maker, ready } = setup(1);
  maker.make('waves', {});
  maker.cancel();
  workers[0].answer();
  expect(asked(workers[0])).toEqual([0]);
  expect(ready).not.toHaveBeenCalled();
});

test('a failure is reported once and the next loop still works', () => {
  const { workers, maker, error } = setup(2);
  maker.make('waves', {});
  for (const worker of workers) {
    const request = worker.sent.at(-1) as Request & { type: 'frame' };
    worker.onmessage?.({ data: { job: request.job, error: 'broken' } });
  }
  expect(error).toHaveBeenCalledTimes(1);
  maker.make('waves', {});
  expect(workers.map(asked)).toEqual([[0, 0], [1, 1]]);
});
