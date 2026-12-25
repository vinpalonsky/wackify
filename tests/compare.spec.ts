import { expect, test, type Page } from '@playwright/test';
import { allowSlowGraphics, artwork, inkAround, look, open } from './page.ts';

const button = (page: Page) => page.getByRole('button', { name: 'Compare with the original' });
const slider = (page: Page) => page.getByRole('slider', { name: 'Original picture' });
const overlay = (page: Page) => page.locator('#compare');

/** A place on screen, as a part of the artwork's width and height. */
async function place(page: Page, across: number, down: number) {
  const box = (await artwork(page).boundingBox())!;
  return { x: box.x + box.width * across, y: box.y + box.height * down };
}
/** Inside the cat's body, which is dark in the original and empty in the drawing. */
const left = (page: Page) => place(page, 0.345, 0.8);
const right = (page: Page) => place(page, 0.585, 0.8);

test('shows the original on the left and the drawing on the right', async ({ page }) => {
  await open(page);
  const drawing = await look(page);
  await expect(slider(page)).toBeHidden();
  expect(await inkAround(page, await left(page))).toBe(0);

  await button(page).click();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await inkAround(page, await left(page))).toBe(1);
  expect(await inkAround(page, await right(page))).toBe(0);
  // Saved files are made from the drawing, which stays the same.
  expect(await look(page)).toBe(drawing);

  await button(page).click();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await inkAround(page, await left(page))).toBe(0);
});

test('the divider follows the mouse and the keyboard', async ({ page }) => {
  await open(page);
  await button(page).click();
  const from = await place(page, 0.5, 0.4);
  const to = await place(page, 0.8, 0.4);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await expect(slider(page)).toHaveValue('80');
  expect(await inkAround(page, await right(page))).toBe(1);
  await page.mouse.move(from.x, from.y);
  await expect(slider(page)).toHaveValue('80');

  await slider(page).press('ArrowLeft');
  await expect(slider(page)).toHaveValue('78');
  // Using the keyboard must not shift the original, and the handle sits in the middle of the line.
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  expect((await box('#original')).y).toBeCloseTo((await box('#compare')).y, 1);
  const [line, handle] = [await box('.divider'), await box('.divider svg')];
  expect(handle.x + handle.width / 2).toBeCloseTo(line.x + line.width / 2, 0);
  await slider(page).press('Home');
  expect(await inkAround(page, await left(page))).toBe(0);
});

test('stays open when the look, the movement or the picture changes', async ({ page }) => {
  await open(page);
  await button(page).click();
  await page.getByRole('radio', { name: 'Dots' }).check({ force: true });
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible({ timeout: 15_000 });
  expect(await inkAround(page, await left(page))).toBe(1);
  await page.getByRole('button', { name: /lighthouse/i }).click();
  await expect.poll(() => artwork(page).evaluate((c) => (c as HTMLCanvasElement).height)).toBeGreaterThan(1000);
  await expect
    .poll(() => page.locator('#original').evaluate((c) => (c as HTMLCanvasElement).height))
    .toBe(800);
  const [over, under] = [(await overlay(page).boundingBox())!, (await artwork(page).boundingBox())!];
  for (const side of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(over[side] - under[side])).toBeLessThan(0.1);
});

test('lines do not move away while comparing', async ({ page }) => {
  await allowSlowGraphics(page);
  await open(page);
  await button(page).click();
  const { x, y } = await right(page);
  await page.mouse.move(x, y);
  await page.waitForTimeout(300);
  await expect(page.locator('#touch')).toBeHidden();
  await button(page).click();
  await page.mouse.move(x, y);
  await expect(page.locator('#touch')).toBeVisible();
});

test('the buttons never overlap, even on a narrow picture', async ({ page }, info) => {
  if (info.project.name === 'computer') await page.setViewportSize({ width: 1000, height: 560 });
  await open(page);
  await page.getByRole('button', { name: /lighthouse/i }).click();
  await expect.poll(() => artwork(page).evaluate((c) => (c as HTMLCanvasElement).height)).toBe(1600);
  const move = page.locator('#move');
  await move.evaluate((node) => (node.querySelector('span')!.textContent = 'Getting ready…'));
  const [one, two] = [(await button(page).boundingBox())!, (await move.boundingBox())!];
  const apart = one.x + one.width < two.x || one.y + one.height < two.y;
  expect(apart).toBe(true);
});

test('a finger drags the divider, and can still scroll the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Needs a touch screen');
  await open(page);
  await button(page).click();
  const finger = await page.context().newCDPSession(page);
  const drag = async (across: number, down: number) => {
    const { x, y } = await place(page, 0.5, 0.5);
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      const touchPoints = [{ x: x + across * i, y: y + down * i }];
      await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints });
    }
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await drag(12, 0);
  expect(Number(await slider(page).inputValue())).toBeGreaterThan(70);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await drag(0, -14);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(30);
});
