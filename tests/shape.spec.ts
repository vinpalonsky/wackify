import { expect, test, type Page } from '@playwright/test';
import { look, open } from './page.ts';

const shape = (page: Page) => page.getByRole('slider', { name: /^Shape/ });
const melt = (page: Page) => page.getByRole('switch', { name: /^Melt/ });
const moving = (page: Page) =>
  expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });

test('the shape goes from exact to a blob and back', async ({ page }) => {
  await open(page);
  await expect(shape(page)).toHaveAttribute('aria-valuetext', 'Exact');
  const exact = await look(page);
  await shape(page).press('Home');
  await expect(shape(page)).toHaveAttribute('aria-valuetext', 'Blob');
  await expect.poll(() => look(page)).not.toBe(exact);
  await shape(page).press('End');
  await expect.poll(() => look(page)).toBe(exact);
});

test('shapes melt while they move, and stopping brings the still drawing back', async ({ page }) => {
  await open(page);
  const still = await look(page);
  await expect(melt(page)).toBeHidden();
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await moving(page);
  await melt(page).click();
  await expect(melt(page)).toBeChecked();
  await moving(page);
  // A blob cannot melt any further.
  await shape(page).press('Home');
  await expect(melt(page)).toBeHidden();
  await shape(page).press('End');
  await expect(melt(page)).toBeChecked();
  await moving(page);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect.poll(() => look(page)).toBe(still);
});

test('the pen only offers a shape while it draws the outlines', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: 'Pen', exact: true }).check({ force: true });
  await expect(shape(page)).toBeVisible();
  await page.getByRole('switch', { name: 'Draw the outlines' }).click();
  await expect(shape(page)).toBeHidden();
});

test('all the styles of an effect fit in one row', async ({ page }) => {
  await open(page);
  for (const effect of ['Waves', 'Pen']) {
    await page.getByRole('radio', { name: effect, exact: true }).check({ force: true });
    const rows = await page
      .locator('#styles button')
      .evaluateAll((all) => all.map((button) => button.getBoundingClientRect().top));
    expect(new Set(rows).size).toBe(1);
  }
});
