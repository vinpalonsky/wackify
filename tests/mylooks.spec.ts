import { expect, test, type Page } from '@playwright/test';
import { look, open } from './page.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const effect = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const mine = (page: Page) => page.getByRole('group', { name: 'My looks' });
const saved = (page: Page, name: string) => mine(page).getByRole('button', { name, exact: true });

/** Dots with changed settings, saved as "Dots 1". */
async function saveDots(page: Page) {
  await effect(page, 'Dots').check({ force: true });
  await button(page, 'Candy').click();
  await page.locator('#setting-spacing').fill('20');
  await page.waitForTimeout(600);
  await button(page, 'Save this look').click();
  await expect(saved(page, 'Dots 1')).toBeVisible();
  return look(page);
}

test('a saved look is still there on the next visit, and Back undoes it', async ({ page }) => {
  await open(page);
  const cat = await look(page);
  const dots = await saveDots(page);
  await expect(saved(page, 'Dots 1')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect.poll(() => look(page)).toBe(cat);
  await expect(saved(page, 'Dots 1')).toHaveAttribute('aria-pressed', 'false');
  await saved(page, 'Dots 1').click();
  await expect(effect(page, 'Dots')).toBeChecked();
  await expect(page.locator('#setting-spacing')).toHaveValue('20');
  await expect(saved(page, 'Dots 1')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => look(page)).toBe(dots);

  await button(page, 'Back').click();
  await expect(effect(page, 'Waves')).toBeChecked();
  await expect.poll(() => look(page)).toBe(cat);
});

test('the same look is not saved twice', async ({ page }) => {
  await open(page);
  await saveDots(page);
  await expect(button(page, 'Look saved')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Look saved').click({ force: true });
  await page.locator('#setting-spacing').fill('21');
  await button(page, 'Save this look').click();
  await expect(saved(page, 'Dots 2')).toHaveAttribute('aria-pressed', 'true');
  await expect(saved(page, 'Dots 1')).toHaveAttribute('aria-pressed', 'false');
  await expect(mine(page).locator('canvas')).toHaveCount(2);
});

test('looks can be renamed and deleted', async ({ page }) => {
  await open(page);
  await expect(button(page, 'Edit')).toBeHidden();
  await saveDots(page);
  await page.locator('#setting-spacing').fill('21');
  await button(page, 'Save this look').click();

  await button(page, 'Edit').click();
  await page.getByRole('textbox', { name: 'Name of Dots 1' }).fill('  Party  ');
  // An empty name would leave a look that cannot be told apart.
  await page.getByRole('textbox', { name: 'Name of Dots 2' }).fill(' ');
  await button(page, 'Done').click();
  await expect(saved(page, 'Party')).toBeVisible();
  await expect(saved(page, 'Dots 2')).toBeVisible();

  await button(page, 'Edit').click();
  await button(page, 'Delete Dots 2').click();
  await expect(button(page, 'Delete Party')).toBeFocused();
  await page.reload();
  await expect(saved(page, 'Party')).toBeVisible();
  await expect(saved(page, 'Dots 2')).toHaveCount(0);

  await button(page, 'Edit').click();
  await button(page, 'Delete Party').click();
  await expect(button(page, 'Save this look')).toBeFocused();
  await expect(button(page, 'Edit')).toBeHidden();
  await page.reload();
  await expect(mine(page).locator('canvas')).toHaveCount(0);
});

test('a new name is kept when the next click deletes another look', async ({ page }) => {
  await open(page);
  await saveDots(page);
  await page.locator('#setting-spacing').fill('21');
  await button(page, 'Save this look').click();
  await button(page, 'Edit').click();
  await page.getByRole('textbox', { name: 'Name of Dots 1' }).fill('Party');
  await button(page, 'Delete Dots 2').click();
  await expect(button(page, 'Delete Party')).toBeVisible();
  await expect(mine(page).locator('canvas')).toHaveCount(1);
});

test('a look saved in another tab appears here, and neither tab loses its own', async ({ page, context }) => {
  await open(page);
  const other = await context.newPage();
  await open(other);
  await saveDots(page);
  await expect(saved(other, 'Dots 1')).toBeVisible();
  await button(other, 'Save this look').click();
  await expect(saved(page, 'Waves 1')).toBeVisible();
  await expect(mine(page).locator('canvas')).toHaveCount(2);
});

test('explains it when the browser does not allow keeping anything', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('', 'QuotaExceededError');
    };
  });
  await open(page);
  await button(page, 'Save this look').click();
  await expect(page.getByText('The look could not be saved.')).toBeInViewport();
  await expect(mine(page).locator('canvas')).toHaveCount(0);
});

test('something strange in the storage does not break the page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wackify-looks', '[{"name":7},null,{"name":"Old","link":"#effect=gone"}]'));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  await expect(mine(page).locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});
