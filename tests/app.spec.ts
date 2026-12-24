import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const artwork = (page: Page) => page.getByRole('img', { name: /^Your picture drawn with/ });

/** Changes whenever the drawing on screen changes. */
const look = (page: Page) =>
  artwork(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());

async function open(page: Page) {
  await page.goto('/');
  await expect(artwork(page)).toHaveAttribute('data-ready', 'true');
}

async function expectChange(page: Page, action: () => Promise<unknown>) {
  const before = await look(page);
  await action();
  await expect.poll(() => look(page)).not.toBe(before);
}

/** A tiny picture with a black square, as an uploaded file. */
const upload = {
  name: 'my square.svg',
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="50" y="20" width="60" height="60"/></svg>',
  ),
};

test('opens with a sample already drawn, without errors or outside requests', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:4173') && !/^(blob|data):/.test(url)) problems.push(url);
  });
  await open(page);
  await expect(page).toHaveTitle(/Wackify/);
  await expect(page.getByRole('heading', { name: 'Wackify' })).toBeAttached();
  expect(problems).toEqual([]);
});

test('an uploaded picture is drawn right away', async ({ page }) => {
  await open(page);
  await expectChange(page, () =>
    page.getByLabel('Choose a picture').setInputFiles(upload),
  );
  const shape = await artwork(page).evaluate((c) => {
    const canvas = c as HTMLCanvasElement;
    return canvas.width / canvas.height;
  });
  expect(shape).toBeCloseTo(2, 1);
});

test('a picture can be dropped on the page', async ({ page }) => {
  await open(page);
  await expectChange(page, () =>
    page.evaluate((source) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([source], 'dropped.svg', { type: 'image/svg+xml' }));
      const options = { dataTransfer: transfer, bubbles: true, cancelable: true };
      document.body.dispatchEvent(new DragEvent('dragenter', options));
      document.body.dispatchEvent(new DragEvent('drop', options));
    }, upload.buffer.toString()),
  );
});

test('a picture can be pasted', async ({ page }) => {
  await open(page);
  await expectChange(page, () =>
    page.evaluate((source) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([source], 'pasted.svg', { type: 'image/svg+xml' }));
      document.body.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true }),
      );
    }, upload.buffer.toString()),
  );
});

test('a file that is not a picture explains what to do and keeps the artwork', async ({ page }) => {
  await open(page);
  const before = await look(page);
  await page
    .getByLabel('Choose a picture')
    .setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('Try a JPG, PNG or WebP');
  expect(await look(page)).toBe(before);
});

test('samples can be tried', async ({ page }) => {
  await open(page);
  await expectChange(page, () => page.getByRole('button', { name: /lighthouse/i }).click());
});

test('moving a slider with the keyboard updates the drawing', async ({ page }) => {
  await open(page);
  const slider = page.getByRole('slider', { name: 'Height' });
  await slider.focus();
  await expectChange(page, () => slider.press('ArrowRight'));
});

test('the shift between waves only appears when there are two waves', async ({ page }) => {
  await open(page);
  const shift = page.getByRole('slider', { name: 'Shift between waves' });
  await expect(shift).toBeVisible();
  await expectChange(page, () => page.getByRole('switch', { name: 'Two crossing waves' }).click());
  await expect(shift).toBeHidden();
});

test('dots have their own settings, and waves are remembered', async ({ page }) => {
  await open(page);
  await page.getByRole('slider', { name: 'Height' }).fill('20');
  await expectChange(page, () => page.getByRole('radio', { name: 'Dots' }).check({ force: true }));
  await expect(page.getByRole('slider', { name: 'Space between dots' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Height' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Waves' }).check({ force: true });
  await expect(page.getByRole('slider', { name: 'Height' })).toHaveValue('20');
});

test('a palette colors every effect', async ({ page }) => {
  await open(page);
  await expectChange(page, () => page.getByRole('button', { name: 'Night swim' }).click());
  await expect(page.getByLabel('Paper')).toHaveValue('#1b1446');
  await page.getByRole('radio', { name: 'Dots' }).check({ force: true });
  await expect(page.getByLabel('Paper')).toHaveValue('#1b1446');
});

test('saves the drawing as PNG and as SVG', async ({ page }) => {
  await open(page);
  await expectChange(page, () => page.getByLabel('Choose a picture').setInputFiles(upload));

  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save PNG' }).click(),
  ]);
  expect(png.suggestedFilename()).toBe('my-square-waves.png');
  const pngBytes = await readFile(await png.path());
  expect(pngBytes.subarray(1, 4).toString()).toBe('PNG');
  expect(pngBytes.readUInt32BE(16)).toBeGreaterThanOrEqual(2400);

  const [svg] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save SVG' }).click(),
  ]);
  expect(svg.suggestedFilename()).toBe('my-square-waves.svg');
  expect(await readFile(await svg.path(), 'utf8')).toMatch(/^<svg [\s\S]*<path [\s\S]*<\/svg>$/);
});

test('fits the screen, and the artwork stays in view while changing settings', async ({ page }) => {
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByLabel('Paper').scrollIntoViewIfNeeded();
  await expect(artwork(page)).toBeInViewport({ ratio: 0.6 });
});

test('explains what to do when there is nothing to draw', async ({ page }) => {
  await open(page);
  const blank = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"/>';
  await page
    .getByLabel('Choose a picture')
    .setInputFiles({ name: 'blank.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(blank) });
  await expect(page.getByRole('alert')).toContainText('Nothing to draw');
  await page.getByRole('button', { name: /cat/i }).click();
  await expect(page.getByRole('alert')).toBeEmpty();
});
