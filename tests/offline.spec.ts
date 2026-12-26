import { expect, test, type Page } from '@playwright/test';
import { artwork, look, open } from './page.ts';

// The other tests run without the saved copy, so that each one starts clean.
test.use({ serviceWorkers: 'allow' });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** The copies saved for use without internet. */
const copies = (page: Page) => page.evaluate(async () => (await caches.keys()).sort());
async function waitForCopy(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
}

test('after one visit, everything works without internet', async ({ page, context }) => {
  await open(page);
  const cat = await look(page);
  await waitForCopy(page);
  await context.setOffline(true);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.reload();
  await expect(artwork(page)).toHaveAttribute('data-ready', 'true');
  await expect.poll(() => look(page)).toBe(cat);
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "Shantell Sans Variable"')))).toBe(true);

  await button(page, 'Try the macaw sample').click();
  await expect.poll(() => look(page)).not.toBe(cat);
  await button(page, 'Move').click();
  await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 20_000 }),
    button(page, 'Save GIF').click(),
  ]);
  expect(file.suggestedFilename()).toBe('macaw-waves.gif');
  expect(errors).toEqual([]);
});

test('a shared look also opens without internet', async ({ page, context }) => {
  await open(page);
  await waitForCopy(page);
  await context.setOffline(true);
  const other = await context.newPage();
  await other.goto(`${page.url()}#effect=dots`);
  await expect(other.getByRole('radio', { name: 'Dots', exact: true })).toBeChecked();
});

test('with internet, the newest page wins over the saved copy', async ({ page, context }) => {
  await open(page);
  await waitForCopy(page);
  // As if the saved copy were from an older version.
  await page.evaluate(async () => {
    const [name] = await caches.keys();
    const old = '<!doctype html><title>Old version</title>';
    await (await caches.open(name)).put('./', new Response(old, { headers: { 'Content-Type': 'text/html' } }));
  });
  await page.reload();
  await expect(page).toHaveTitle(/^Wackify/);
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('Old version');
});

test('a new version removes the older copies, and nothing of other sites', async ({ page }) => {
  await page.goto('/favicon.svg');
  await page.evaluate(() => Promise.all(['wackify-old', 'another-project'].map((name) => caches.open(name))));
  await open(page);
  await waitForCopy(page);
  await expect.poll(() => copies(page)).toEqual(['another-project', expect.stringMatching(/^wackify-(?!old)/)]);
});

test('the browser accepts it as an app', async ({ page, context }) => {
  await open(page);
  const devtools = await context.newCDPSession(page);
  const { errors } = await devtools.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  // The tests run in private windows, which never install anything.
  expect(installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
  // iPhones take their icon from the page.
  const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const response = await page.request.get(new URL(icon!, page.url()).href);
  expect(response.headers()['content-type']).toBe('image/png');
});
