import { expect, test, type Page } from '@playwright/test';
import { artwork, format, look, open, save, VIDEO } from './page.ts';

const move = (page: Page) => page.getByRole('button', { name: 'Move' });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop' });

async function startMoving(page: Page) {
  await move(page).click();
  await expect(stop(page)).toBeVisible({ timeout: 15_000 });
}

/** True when the picture on screen changes without anyone touching it. */
async function isMoving(page: Page) {
  const before = await look(page);
  await page.waitForTimeout(300);
  return (await look(page)) !== before;
}

test('opens still, moves on request and stops as it was', async ({ page }) => {
  await open(page);
  const still = await look(page);
  expect(await isMoving(page)).toBe(false);
  await expect(page.getByRole('slider', { name: 'Speed' })).toBeHidden();
  await startMoving(page);
  expect(await isMoving(page)).toBe(true);
  await stop(page).click();
  await expect(move(page)).toBeVisible();
  expect(await look(page)).toBe(still);
  expect(await isMoving(page)).toBe(false);
});

test('keeps moving after a setting, the direction or the picture changes', async ({ page }) => {
  await open(page);
  await startMoving(page);
  await page.getByRole('slider', { name: 'Height' }).fill('20');
  await expect.poll(() => isMoving(page)).toBe(true);
  await page.getByRole('radio', { name: 'Opposite ways' }).check({ force: true });
  await expect.poll(() => isMoving(page)).toBe(true);
  await page.getByRole('slider', { name: 'Speed' }).fill('9');
  await page.getByRole('button', { name: /lighthouse/i }).click();
  await expect.poll(() => artwork(page).evaluate((c) => (c as HTMLCanvasElement).height)).toBe(1600);
  await expect(stop(page)).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => isMoving(page)).toBe(true);
});

test('the direction only matters with two waves', async ({ page }) => {
  await open(page);
  await startMoving(page);
  await expect(page.getByRole('radio', { name: 'Same way' })).toBeAttached();
  await page.getByRole('switch', { name: 'Two crossing waves' }).click();
  await expect(page.getByRole('group', { name: 'Direction' })).toBeHidden();
});

test('dots move too, and changing the effect keeps everything moving', async ({ page }) => {
  await open(page);
  await startMoving(page);
  await page.getByRole('radio', { name: 'Dots' }).check({ force: true });
  await expect(stop(page)).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => isMoving(page)).toBe(true);
  await page.getByRole('radio', { name: 'Pulse' }).check({ force: true });
  await expect.poll(() => isMoving(page)).toBe(true);
  await page.getByRole('radio', { name: 'Waves' }).check({ force: true });
  await expect(page.getByRole('radio', { name: 'Same way' })).toBeAttached();
  await expect.poll(() => isMoving(page)).toBe(true);
});

test('surprises and Back keep the movement', async ({ page }) => {
  await open(page);
  await startMoving(page);
  for (const name of ['Surprise me', 'Surprise me', 'Surprise me', 'Back']) {
    await page.getByRole('button', { name }).click();
    await expect(stop(page)).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => isMoving(page)).toBe(true);
  }
});

test('dots stop as they were, and can be saved as a GIF', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: 'Dots' }).check({ force: true });
  await expect(page.getByRole('radio', { name: 'Drift' })).toBeHidden();
  await page.waitForTimeout(400);
  const still = await look(page);
  await startMoving(page);
  const gif = await save(page, 'GIF');
  expect(gif.name).toBe('cat-dots.gif');
  expect(gif.bytes.subarray(0, 6).toString()).toBe('GIF89a');
  await stop(page).click();
  expect(await look(page)).toBe(still);
});

test('one button saves an image or a video, and each remembers its format', async ({ page }) => {
  await open(page);
  const button = page.locator('#save');
  await expect(button).toHaveText('Save image');
  await format(page, 'SVG').check({ force: true });
  await expect(format(page, 'GIF')).toBeHidden();
  await startMoving(page);
  await expect(button).toHaveText('Save video');
  await expect(format(page, 'SVG')).toBeHidden();
  await expect(format(page, VIDEO)).toBeChecked();
  await format(page, 'GIF').check({ force: true });
  await stop(page).click();
  await expect(button).toHaveText('Save image');
  await expect(format(page, 'SVG')).toBeChecked();
  await startMoving(page);
  await expect(format(page, 'GIF')).toBeChecked();
});

test('a browser that cannot record videos still saves a GIF', async ({ page }) => {
  await page.addInitScript(() => delete (window as Partial<typeof globalThis>).MediaRecorder);
  await open(page);
  await startMoving(page);
  await expect(format(page, VIDEO)).toHaveCount(0);
  await expect(format(page, 'GIF')).toBeChecked();
  expect((await save(page, 'GIF')).name).toBe('cat-waves.gif');
});

test('saves a GIF that repeats without a jump', async ({ page }) => {
  await open(page);
  await startMoving(page);
  const gif = await save(page, 'GIF');
  expect(gif.name).toBe('cat-waves.gif');
  // Chrome itself opens the file, so this also proves that it is a valid GIF.
  const facts = await page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const decoder = new ImageDecoder({ data, type: 'image/gif' });
    await Promise.all([decoder.completed, decoder.tracks.ready]);
    const track = decoder.tracks.selectedTrack!;
    const canvas = new OffscreenCanvas(600, 600);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const frames: Uint8ClampedArray[] = [];
    let duration = 0;
    let size: number[] = [];
    for (let frameIndex = 0; frameIndex < track.frameCount; frameIndex++) {
      const { image } = await decoder.decode({ frameIndex });
      duration += image.duration! / 1000;
      size = [image.displayWidth, image.displayHeight];
      context.drawImage(image, 0, 0);
      frames.push(context.getImageData(0, 0, size[0], size[1]).data);
    }
    const changes = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let count = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 40) count++;
      return count;
    };
    return {
      count: track.frameCount,
      repeats: track.repetitionCount,
      duration,
      size,
      step: changes(frames[0], frames[1]),
      restart: changes(frames.at(-1)!, frames[0]),
      paper: [...frames[0].slice(0, 4)],
    };
  }, gif.bytes.toString('base64'));
  expect(facts).toMatchObject({ count: 24, repeats: Infinity, paper: [255, 255, 255, 255] });
  expect(Math.max(...facts.size)).toBe(600);
  expect(facts.duration).toBeCloseTo(1250, -1);
  expect(facts.step).toBeGreaterThan(100);
  expect(facts.restart).toBeLessThan(facts.step * 1.5);
});

test('saves a video of about 3 seconds that plays', async ({ page, context }) => {
  await open(page);
  await startMoving(page);
  const video = await save(page, VIDEO);
  expect(video.name).toMatch(/^cat-waves\.(mp4|webm)$/);
  const viewer = await context.newPage();
  const facts = await viewer.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const player = document.createElement('video');
    player.muted = true;
    player.src = URL.createObjectURL(new Blob([data]));
    await player.play();
    const { videoWidth: width, videoHeight: height } = player;
    await new Promise((done) => player.addEventListener('ended', done));
    return { width, height, seconds: player.currentTime };
  }, video.bytes.toString('base64'));
  expect(Math.max(facts.width, facts.height)).toBe(1000);
  expect([facts.width % 2, facts.height % 2]).toEqual([0, 0]);
  expect(facts.seconds).toBeGreaterThan(2);
  expect(facts.seconds).toBeLessThan(4);
  await expect(page.getByRole('button', { name: 'Save video' })).toBeEnabled();
});
