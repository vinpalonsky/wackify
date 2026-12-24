import { expect, test } from 'vitest';
import { paint, WHITE } from '../../tests/pictures.ts';
import type { Drawing } from './drawing.ts';
import { Renderer, type Reply, type Request } from './renderer.ts';

/** Stands in for the background worker, which does not exist outside a browser. */
class FakeWorker {
  sent: Request[] = [];
  onmessage: ((event: { data: Reply }) => void) | null = null;
  postMessage(message: Request) {
    this.sent.push(message);
  }
  jobs() {
    return this.sent.filter((message) => message.type === 'draw');
  }
  answer(index: number) {
    const drawing: Drawing = { width: index, height: 1, background: '#fff', paths: [] };
    this.onmessage?.({ data: { job: this.jobs()[index].job, drawing } });
  }
}

function setup() {
  const worker = new FakeWorker();
  const drawn: number[] = [];
  const renderer = new Renderer(worker, (drawing) => drawn.push(drawing.width), () => {});
  renderer.setPicture(paint(2, 2, () => WHITE));
  return { worker, drawn, renderer };
}

test('while one drawing is being made, only the newest settings wait their turn', () => {
  const { worker, renderer } = setup();
  for (const height of [1, 2, 3]) renderer.draw('waves', { height });
  expect(worker.jobs().map((job) => job.settings)).toEqual([{ height: 1 }]);
  worker.answer(0);
  expect(worker.jobs().map((job) => job.settings)).toEqual([{ height: 1 }, { height: 3 }]);
});

test('a drawing of the previous picture is not shown', () => {
  const { worker, drawn, renderer } = setup();
  renderer.draw('waves', {});
  renderer.setPicture(paint(3, 3, () => WHITE));
  renderer.draw('waves', {});
  worker.answer(0);
  expect(drawn).toEqual([]);
  worker.answer(1);
  expect(drawn).toEqual([1]);
});

test('after a failure the next drawing still works', () => {
  const { worker, drawn, renderer } = setup();
  renderer.draw('waves', {});
  worker.onmessage?.({ data: { job: worker.jobs()[0].job, error: 'broken' } });
  renderer.draw('waves', {});
  worker.answer(1);
  expect(drawn).toEqual([1]);
});
