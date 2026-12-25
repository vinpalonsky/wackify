import { expect, test, type Page } from '@playwright/test';
import { artwork, look, open } from './page.ts';

const effect = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const words = (page: Page) => page.getByRole('textbox', { name: 'Your words' });

for (const name of ['Letters', 'Spiral', 'Pen'])
  test(`${name}: draws, moves and saves like the other effects`, async ({ page }) => {
    await open(page);
    const waves = await look(page);
    await effect(page, name).check({ force: true });
    await expect.poll(() => look(page)).not.toBe(waves);
    await expect(artwork(page)).toHaveAccessibleName(new RegExp(name));
    await page.waitForTimeout(400);
    const still = await look(page);

    const [svg] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save SVG' }).click(),
    ]);
    expect(svg.suggestedFilename()).toBe(`cat-${name.toLowerCase()}.svg`);

    await page.getByRole('button', { name: 'Move', exact: true }).click();
    const stop = page.getByRole('button', { name: 'Stop' });
    await expect(stop).toBeVisible({ timeout: 20_000 });
    const before = await look(page);
    await expect.poll(() => look(page)).not.toBe(before);
    await stop.click();
    expect(await look(page)).toBe(still);
  });

test('the picture can be written with your own words', async ({ page }) => {
  await open(page);
  await effect(page, 'Letters').check({ force: true });
  await expect(words(page)).toHaveValue('WACKIFY');
  await page.waitForTimeout(400);
  const before = await look(page);
  await words(page).fill('');
  await words(page).pressSequentially('Hola gato');
  await expect(words(page)).toHaveValue('Hola gato');
  await expect.poll(() => look(page)).not.toBe(before);

  // Typing in the middle keeps the cursor there.
  await words(page).press('Home');
  await words(page).pressSequentially('Mi ');
  await expect(words(page)).toHaveValue('Mi Hola gato');

  await page.getByRole('button', { name: 'Love note' }).click();
  await expect(words(page)).toHaveValue('Mi Hola gato');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(words(page)).toHaveValue('WACKIFY');
});

test('every effect button is easy to read and press', async ({ page }) => {
  await open(page);
  const labels = page.getByRole('group', { name: 'Effect', exact: true }).locator('label');
  await expect(labels).toHaveText(['Waves', 'Dots', 'Letters', 'Spiral', 'Pen']);
  for (const label of await labels.all()) {
    const { width, height } = (await label.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    expect(await label.locator('span').evaluate((s) => s.scrollWidth <= s.clientWidth)).toBe(true);
  }
  // Two tidy rows: three buttons and then two.
  const rows = await labels.evaluateAll((all) => all.map((l) => l.getBoundingClientRect().top));
  expect(new Set(rows).size).toBe(2);
  expect(rows[2]).toBe(rows[0]);
});
