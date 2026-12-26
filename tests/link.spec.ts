import { expect, test, type Page } from '@playwright/test';
import { artwork, look, open } from './page.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const effect = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const share = (page: Page) => button(page, 'Share this look');

/** Keeps what the page hands over to the phone's share menu or to the clipboard. */
async function watchSharing(page: Page, outcome?: string) {
  await page.addInitScript((error) => {
    const shared: string[] = [];
    const keep = async (link: string) => {
      if (error) throw new DOMException('', error);
      shared.push(link);
    };
    Object.assign(window, { shared });
    Object.assign(navigator, { share: ({ url }: ShareData) => keep(url!) });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: keep } });
  }, outcome);
}
const sharedLinks = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: string[] }).shared);

async function makeLook(page: Page) {
  await effect(page, 'Dots').check({ force: true });
  await button(page, 'Candy').click();
  await page.locator('#setting-spacing').fill('20');
  await page.waitForTimeout(800);
  return look(page);
}

test('a shared link opens the same look', async ({ page, context, isMobile }) => {
  await watchSharing(page);
  await open(page);
  const made = await makeLook(page);
  await share(page).click();
  // Phones have their own menu to share, which already says what happened.
  await expect(page.locator('#shared')).toHaveText(
    isMobile ? '' : 'Link copied. It has this look, but not your picture.',
  );
  const [link] = await sharedLinks(page);
  expect(link.length).toBeLessThan(400);

  const other = await context.newPage();
  await other.goto(link);
  await expect(artwork(other)).toHaveAttribute('data-ready', 'true');
  await expect(effect(other, 'Dots')).toBeChecked();
  await expect(other.locator('#setting-spacing')).toHaveValue('20');
  await expect.poll(() => look(other)).toBe(made);
  // The colors carry over, as always.
  const paper = await other.getByLabel('Paper').inputValue();
  await effect(other, 'Pen').check({ force: true });
  await expect(other.getByLabel('Paper')).toHaveValue(paper);
});

test('a link opened in the same tab is a look like any other, and Back undoes it', async ({ page }) => {
  await open(page);
  const cat = await look(page);
  await page.evaluate(() => (location.hash = '#effect=spiral&paper=112233'));
  await expect(effect(page, 'Spiral')).toBeChecked();
  await expect(page.getByLabel('Paper')).toHaveValue('#112233');
  await button(page, 'Back').click();
  await expect(effect(page, 'Waves')).toBeChecked();
  await expect.poll(() => look(page)).toBe(cat);
});

test('a link that makes no sense opens the normal page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#effect=nothing&detail=abc');
  await expect(artwork(page)).toHaveAttribute('data-ready', 'true');
  await expect(effect(page, 'Waves')).toBeChecked();
  expect(errors).toEqual([]);
});

test('closing the share menu is not a problem', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only phones have the menu.');
  await watchSharing(page, 'AbortError');
  await open(page);
  await share(page).click();
  await page.waitForTimeout(300);
  await expect(page.getByRole('alert')).toHaveText('');
});

test('without permission to copy, the link goes to the address bar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use their menu.');
  await watchSharing(page, 'NotAllowedError');
  await open(page);
  await share(page).click();
  await expect(page.getByRole('alert')).toHaveText(
    'The link could not be copied, so it is now in the address bar. Copy it from there.',
  );
  expect(new URL(page.url()).hash).toMatch(/^#effect=waves&/);
});

test('the button is easy to touch and stays inside the panel', async ({ page }) => {
  await open(page);
  const box = (await share(page).boundingBox())!;
  const panel = (await page.locator('.panel').boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width - 4);
});

test('a link can be pasted inside the app, because phones open links in the browser', async ({ page }) => {
  await open(page);
  const cat = await look(page);
  const field = page.getByRole('textbox', { name: 'Link to a look' });
  await expect(field).toBeHidden();
  await page.getByText('Open a link', { exact: true }).click();

  await field.fill('https://vinpalonsky.github.io/wackify/');
  // Beside the field, because on a phone the top of the page is out of sight.
  const problem = page.getByText('This is not a link to a look.');
  await expect(problem).toBeInViewport();
  expect(await look(page)).toBe(cat);

  await field.fill('For you: https://vinpalonsky.github.io/wackify/#effect=dots&spacing=20&paper=112233 bye');
  await expect(effect(page, 'Dots')).toBeChecked();
  await expect(page.locator('#setting-spacing')).toHaveValue('20');
  await expect(page.getByLabel('Paper')).toHaveValue('#112233');
  await expect(problem).toBeHidden();
  await expect(field).toBeHidden();
  await button(page, 'Save this look').click();
  await expect(button(page, 'Dots 1')).toHaveAttribute('aria-pressed', 'true');

  await button(page, 'Back').click();
  await expect(effect(page, 'Waves')).toBeChecked();
  await expect.poll(() => look(page)).toBe(cat);
});
