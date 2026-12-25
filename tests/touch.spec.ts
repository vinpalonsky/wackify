import { expect, test, type Page } from '@playwright/test';
import { artwork, look, open } from './page.ts';

const layer = (page: Page) => page.locator('#touch');
const toggle = (page: Page) => page.getByRole('switch', { name: 'Move away from me' });

/** The test browser has no graphics card, and the app refuses to be slow, so this insists. */
const allowSlowGraphics = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return original.call(this, type) as never;
    } as never;
  });

/** A place on the outline of the cat's body, on screen. */
async function onTheLine(page: Page) {
  const box = (await artwork(page).boundingBox())!;
  return { x: box.x + box.width * 0.243, y: box.y + box.height * 0.8 };
}

/** The share of pixels around a place on screen that are not white paper. */
async function inkAround(page: Page, { x, y }: { x: number; y: number }) {
  const size = 12;
  const clip = { x: x - size / 2, y: y - size / 2, width: size, height: size };
  const image = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, picture.width, picture.height).data;
    let ink = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 700) ink++;
    return ink / (pixels.length / 4);
  }, image);
}

test('lines move away from the pointer and come back when it leaves', async ({ page }) => {
  await allowSlowGraphics(page);
  await open(page);
  await expect(toggle(page)).toBeChecked();
  const place = await onTheLine(page);
  const original = await look(page);
  expect(await inkAround(page, place)).toBeGreaterThan(0.1);
  await expect(layer(page)).toBeHidden();

  await page.mouse.move(place.x, place.y);
  await expect(layer(page)).toBeVisible();
  await expect.poll(() => inkAround(page, place)).toBe(0);
  // Saved files are made from the artwork itself, which never changes.
  expect(await look(page)).toBe(original);

  await page.mouse.move(1, 1);
  await expect(layer(page)).toBeHidden();
  expect(await inkAround(page, place)).toBeGreaterThan(0.1);
});

test('covers the artwork exactly, also after the picture changes', async ({ page }) => {
  await allowSlowGraphics(page);
  await open(page);
  await page.getByRole('button', { name: /lighthouse/i }).click();
  await expect.poll(() => artwork(page).evaluate((c) => (c as HTMLCanvasElement).height)).toBe(1600);
  await artwork(page).hover({ position: { x: 40, y: 40 } });
  await expect(layer(page)).toBeVisible();
  expect(await layer(page).boundingBox()).toEqual(await artwork(page).boundingBox());
});

test('works while the waves move', async ({ page }) => {
  await allowSlowGraphics(page);
  await open(page);
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible({ timeout: 15_000 });
  const place = await onTheLine(page);
  await page.mouse.move(place.x, place.y);
  await expect.poll(() => inkAround(page, place)).toBe(0);
});

test('a finger pushes the lines on the artwork, and scrolls everywhere else', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Needs a touch screen');
  await allowSlowGraphics(page);
  await open(page);
  const finger = await page.context().newCDPSession(page);
  const drag = async (x: number, y: number, end = true) => {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      const touchPoints = [{ x, y: y - i * 12 }];
      await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints });
    }
    if (end) await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const scrolled = () => page.evaluate(() => scrollY);
  const box = (await artwork(page).boundingBox())!;

  await drag(box.x + box.width / 2, box.y + box.height * 0.7, false);
  await expect(layer(page)).toBeVisible();
  expect(await scrolled()).toBe(0);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(layer(page)).toBeHidden();

  await drag(box.x + box.width / 2, box.y + box.height + 160);
  await expect.poll(scrolled).toBeGreaterThan(30);
});

test('the switch turns it off, and gives scrolling back to the finger', async ({ page }) => {
  await allowSlowGraphics(page);
  await open(page);
  const touch = () => artwork(page).evaluate((canvas) => getComputedStyle(canvas).touchAction);
  expect(await touch()).toBe('pinch-zoom');
  await toggle(page).click();
  expect(await touch()).toBe('auto');
  await artwork(page).hover({ position: { x: 60, y: 60 } });
  await page.waitForTimeout(300);
  await expect(layer(page)).toBeHidden();
});

test('starts off when the system asks for less movement', async ({ page }) => {
  await allowSlowGraphics(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(toggle(page)).not.toBeChecked();
});

test('without fast graphics there is no switch, and the rest works', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return type === 'webgl' ? null : original.call(this, type);
    } as never;
  });
  await open(page);
  await expect(toggle(page)).toBeHidden();
  await artwork(page).hover({ position: { x: 60, y: 60 } });
  await expect(layer(page)).toBeHidden();
  const before = await look(page);
  await page.getByRole('slider', { name: 'Height' }).fill('20');
  await expect.poll(() => look(page)).not.toBe(before);
});
