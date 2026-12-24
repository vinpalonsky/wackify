import { expect, test, type Page } from '@playwright/test';
import { look, open } from './page.ts';

const style = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Styles' }).getByRole('button', { name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slider = (page: Page, name: string) => page.getByRole('slider', { name });
const effect = (page: Page, name: string) => page.getByRole('radio', { name });

test('a style sets everything at once, and Back returns to the look before it', async ({ page }) => {
  await open(page);
  await expect(style(page, 'Two pens')).toHaveAttribute('aria-pressed', 'true');
  await slider(page, 'Height').fill('21');
  await expect(style(page, 'Two pens')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.getByLabel('Paper').inputValue()).toBe('#ffffff');
  const mine = await look(page);

  await style(page, 'Neon braid').click();
  await expect(style(page, 'Neon braid')).toHaveAttribute('aria-pressed', 'true');
  await expect(slider(page, 'Height')).toHaveValue('11');
  await expect(page.getByLabel('Paper')).toHaveValue('#1b1446');
  await expect.poll(() => look(page)).not.toBe(mine);

  await button(page, 'Back').click();
  await expect(slider(page, 'Height')).toHaveValue('21');
  await expect(page.getByLabel('Paper')).toHaveValue('#ffffff');
  await expect.poll(() => look(page)).toBe(mine);
});

test('each effect has its own styles', async ({ page }) => {
  await open(page);
  await effect(page, 'Dots').check({ force: true });
  await expect(style(page, 'Woven')).toHaveCount(0);
  await style(page, 'Mosaic').click();
  await expect(effect(page, 'Squares')).toBeChecked();
});

test('Surprise me changes the look every time, and Back goes through all of them', async ({ page }) => {
  await open(page);
  const looks = [await look(page)];
  for (let i = 0; i < 4; i++) {
    await button(page, 'Surprise me').click();
    await expect.poll(() => look(page)).not.toBe(looks.at(-1));
    // Waits until the drawing has settled before remembering it.
    await page.waitForTimeout(400);
    looks.push(await look(page));
  }
  for (const before of looks.slice(0, -1).reverse()) {
    await button(page, 'Back').click();
    await expect.poll(() => look(page)).toBe(before);
  }
  await expect(button(page, 'Back')).toHaveAttribute('aria-disabled', 'true');
  await expect(effect(page, 'Waves')).toBeChecked();
});

test('Reset returns to the starting settings and keeps the picture', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /macaw/i }).click();
  await page.waitForTimeout(800);
  const start = await look(page);
  await slider(page, 'Height').fill('25');
  await button(page, 'Night swim').click();
  await expect.poll(() => look(page)).not.toBe(start);
  await button(page, 'Reset').click();
  await expect(slider(page, 'Height')).toHaveValue('8');
  await expect.poll(() => look(page)).toBe(start);
  await button(page, 'Back').click();
  await expect(slider(page, 'Height')).toHaveValue('25');
});

test('a style keeps the waves moving at the same speed', async ({ page }) => {
  await open(page);
  await button(page, 'Move').click();
  await expect(button(page, 'Stop')).toBeVisible();
  await slider(page, 'Speed').fill('9');
  await style(page, 'Sketch').click();
  await expect(slider(page, 'Frequency')).toHaveValue('9');
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(slider(page, 'Speed')).toHaveValue('9');
});
