import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { allowSlowGraphics, look, open } from './page.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const RED = [220, 40, 40];
const BLUE = [40, 60, 220];
const NAVY = [27, 20, 70];
const WHITE = [255, 255, 255];

async function openSheet(page: Page) {
  await open(page);
  const cat = await look(page);
  await button(page, 'Draw your own').click();
  await expect.poll(() => look(page)).not.toBe(cat);
}

/** The color at a place of a canvas, from 0 to 1 across and down. */
const pixel = (page: Page, x: number, y: number, canvas = '#artwork') =>
  page.locator(canvas).evaluate(
    (from: HTMLCanvasElement, [px, py]) => {
      const copy = new OffscreenCanvas(from.width, from.height).getContext('2d')!;
      copy.drawImage(from, 0, 0);
      return [...copy.getImageData(px * from.width, py * from.height, 1, 1).data.slice(0, 3)];
    },
    [x, y],
  );
const near = (color: number[], wanted: number[]) =>
  Math.max(...color.map((value, i) => Math.abs(value - wanted[i]))) < 12;

/** A line across the middle of the page. */
async function draw(page: Page, y = 0.5) {
  const before = await look(page);
  const box = (await page.locator('#sketch').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => look(page)).not.toBe(before);
}

/** A tall image, red on the left and blue on the right. */
async function useImage(page: Page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'rgb(220, 40, 40)';
    context.fillRect(0, 0, 150, 400);
    context.fillStyle = 'rgb(40, 60, 220)';
    context.fillRect(150, 0, 150, 400);
    return canvas.toDataURL().split(',')[1];
  });
  await page
    .getByLabel('Background image')
    .setInputFiles({ name: 'flag.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  await expect.poll(async () => near(await pixel(page, 0.95, 0.03), BLUE)).toBe(true);
}
const saveSvg = async (page: Page) => {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save SVG').click()]);
  return readFile(await file.path(), 'utf8');
};

test('a color goes behind the lines, and stays when the drawing is continued', async ({ page }) => {
  await openSheet(page);
  await draw(page);
  await page.getByLabel('Background color').fill('#1b1446');
  await expect.poll(() => pixel(page, 0.02, 0.02)).toEqual(NAVY);
  // Dots put their ink in the light areas of a picture. An empty page is not one of them.
  await page.getByRole('radio', { name: 'Dots', exact: true }).check({ force: true });
  await page.waitForTimeout(600);
  for (const [x, y] of [[0.1, 0.2], [0.5, 0.25], [0.7, 0.8]])
    expect(await pixel(page, x, y)).toEqual(NAVY);
  await button(page, 'Done').click();
  expect(await pixel(page, 0.02, 0.02, '#original')).toEqual(NAVY);
  const drawing = await look(page);

  await button(page, 'Draw your own').click();
  await page.waitForTimeout(600);
  expect(await look(page)).toBe(drawing);
  await expect(page.getByLabel('Background color')).toHaveValue('#1b1446');
});

test('an image goes behind the lines as it is, and gives the page its shape', async ({ page }) => {
  await openSheet(page);
  await draw(page);
  await useImage(page);
  const size = await page.locator('#artwork').evaluate((c: HTMLCanvasElement) => c.height / c.width);
  expect(size).toBeCloseTo(4 / 3, 1);
  await expect.poll(async () => {
    const [sheet, art] = [await page.locator('#sketch').boundingBox(), await page.locator('#artwork').boundingBox()];
    return Math.abs(sheet!.width - art!.width) + Math.abs(sheet!.height - art!.height);
  }).toBeLessThan(1);
  expect(near(await pixel(page, 0.05, 0.03), RED)).toBe(true);
  // The line drawn before is still there, and a new one lands where it is drawn.
  await draw(page, 0.8);
  await button(page, 'Done').click();
  expect(near(await pixel(page, 0.25, 0.8, '#original'), [34, 26, 58])).toBe(true);
  expect(near(await pixel(page, 0.3, 0.5, '#original'), [34, 26, 58])).toBe(true);

  const svg = await saveSvg(page);
  expect(svg).toContain('href="data:image/jpeg;base64,');
  expect(svg.length).toBeGreaterThan(3000);
});

test('the image stays while the lines move, also in the files', async ({ page }) => {
  await openSheet(page);
  await useImage(page);
  await draw(page);
  await button(page, 'Done').click();
  await button(page, 'Move').click();
  await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });
  await page.waitForTimeout(300);
  expect(near(await pixel(page, 0.05, 0.03), RED)).toBe(true);
  expect(near(await pixel(page, 0.95, 0.03), BLUE)).toBe(true);
});

test('a switch gives the image the effect too', async ({ page }) => {
  await openSheet(page);
  await expect(button(page, 'Effect on the image')).toBeHidden();
  await useImage(page);
  await draw(page);
  const effect = button(page, 'Effect on the image');
  await expect(effect).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByLabel('Background color')).toBeHidden();
  await effect.click();
  await expect(effect).toHaveAttribute('aria-pressed', 'true');
  // The image is now part of the picture, so only its outline is left on the paper.
  await expect.poll(() => pixel(page, 0.05, 0.03)).toEqual(WHITE);
  await expect(page.getByLabel('Background color')).toBeAttached();
  expect(near(await pixel(page, 0.05, 0.03, '#original'), RED)).toBe(true);
  await button(page, 'Done').click();
  expect(await saveSvg(page)).not.toContain('<image');
});

test('the image can be removed, and the lines stay', async ({ page }) => {
  await openSheet(page);
  await draw(page);
  const drawing = await look(page);
  await useImage(page);
  await button(page, 'Remove image').click();
  await expect.poll(() => look(page)).toBe(drawing);
  await expect(button(page, 'Remove image')).toBeHidden();
  await expect(page.getByLabel('Background image')).toBeFocused();
});

test('Done keeps an image without lines, and a file that is not an image is explained', async ({ page }) => {
  await openSheet(page);
  await page
    .getByLabel('Background image')
    .setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('“notes.txt” could not be opened');
  await useImage(page);
  await expect(page.getByRole('alert')).toBeEmpty();
  await button(page, 'Done').click();
  await page.waitForTimeout(500);
  expect(near(await pixel(page, 0.95, 0.03), BLUE)).toBe(true);
});

test('the pointer moves the lines, but not the image', async ({ page, isMobile }) => {
  test.skip(isMobile, 'uses a mouse');
  await allowSlowGraphics(page);
  await openSheet(page);
  await useImage(page);
  await draw(page, 0.8);
  await button(page, 'Done').click();
  const box = (await page.locator('#artwork').boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height * 0.3 };
  const clip = { x: middle.x - 60, y: middle.y - 60, width: 120, height: 120 };
  await page.mouse.move(2, 2);
  await expect(page.locator('#touch')).toBeHidden();
  const still = await page.screenshot({ clip });
  // Beside the border between both colors, which would bend if the image moved.
  await page.mouse.move(middle.x + 12, middle.y, { steps: 3 });
  await expect(page.locator('#touch')).toBeVisible();
  await page.waitForTimeout(700);
  const pushed = await page.screenshot({ clip });
  const different = await page.evaluate(
    async (images) => {
      const [a, b] = await Promise.all(
        images.map(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const context = new OffscreenCanvas(120, 120).getContext('2d')!;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, 120, 120).data;
        }),
      );
      let count = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 60) count++;
      return count;
    },
    [still, pushed].map((image) => image.toString('base64')),
  );
  expect(different).toBeLessThan(150);
});

test('the background tools fit, also with an image', async ({ page }) => {
  await openSheet(page);
  await useImage(page);
  const tools = page.getByRole('group', { name: 'Drawing tools' });
  const room = (await tools.boundingBox())!;
  for (const item of await tools.locator('button, label').filter({ visible: true }).all()) {
    const box = (await item.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
    expect(box.x).toBeGreaterThanOrEqual(room.x);
    expect(box.x + box.width).toBeLessThanOrEqual(room.x + room.width);
  }
});
