import { expect, test, type Page } from '@playwright/test';
import { look, open } from './page.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const sheet = (page: Page) => page.locator('#sketch');

async function openSheet(page: Page) {
  await open(page);
  const before = await look(page);
  await button(page, 'Draw your own').click();
  await expect(sheet(page)).toBeVisible();
  await expect.poll(() => look(page)).not.toBe(before);
}

/** Draws with the mouse. Places go from 0 to 1 across and down the sheet. */
async function draw(page: Page, places: [number, number][], { lift = true } = {}) {
  const box = (await sheet(page).boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(places[0]));
  await page.mouse.down();
  for (const place of places.slice(1)) await page.mouse.move(...at(place), { steps: 4 });
  if (lift) await page.mouse.up();
}
const circle = (x = 0.5, y = 0.5, size = 0.25) =>
  Array.from({ length: 13 }, (_, i): [number, number] => {
    const angle = (i / 12) * 2 * Math.PI;
    return [x + size * 0.75 * Math.cos(angle), y + size * Math.sin(angle)];
  });
const drawn = async (page: Page, action: () => Promise<unknown>) => {
  const before = await look(page);
  await action();
  await expect.poll(() => look(page)).not.toBe(before);
};

/** The color of the hand drawing itself, before any effect. */
const paintAt = (page: Page, x: number, y: number) =>
  page.locator('#original').evaluate(
    (canvas: HTMLCanvasElement, [px, py]) => [
      ...canvas
        .getContext('2d')!
        .getImageData(px * canvas.width, py * canvas.height, 1, 1)
        .data.slice(0, 3),
    ],
    [x, y],
  );
/** How many pixels of the sheet above the artwork still show the plain brush. */
const brushLeft = (page: Page) =>
  sheet(page).evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, i) => i % 4 === 3 && value > 0).length;
  });
const WHITE = [255, 255, 255];

test('opens a white page with its own tools, and Done brings the rest back', async ({ page }) => {
  await openSheet(page);
  expect(await paintAt(page, 0.5, 0.5)).toEqual(WHITE);
  await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked();
  // An invitation to draw, which goes away with the first line.
  await expect.poll(() => brushLeft(page)).toBeGreaterThan(1000);
  for (const name of ['Move', 'Compare with the original']) await expect(button(page, name)).toBeHidden();
  await expect(page.getByLabel('Choose a picture')).toBeHidden();
  await expect(page.getByRole('alert')).toBeEmpty();

  await drawn(page, () => draw(page, circle()));
  expect(await brushLeft(page)).toBe(0);
  const drawing = await look(page);
  await button(page, 'Done').click();
  await expect(sheet(page)).toBeHidden();
  await expect(button(page, 'Move')).toBeVisible();
  await expect(button(page, 'Draw your own')).toBeFocused();
  expect(await look(page)).toBe(drawing);
});

test('a line shows the plain brush until it is lifted, and then becomes waves', async ({ page }) => {
  await openSheet(page);
  const empty = await look(page);
  await draw(page, circle(), { lift: false });
  expect(await brushLeft(page)).toBeGreaterThan(1000);
  expect(await look(page)).toBe(empty);
  await page.mouse.up();
  await expect.poll(() => look(page)).not.toBe(empty);
  expect(await brushLeft(page)).toBe(0);
});

test('closed shapes are filled with the brush color, unless that is off', async ({ page }) => {
  await openSheet(page);
  await page.getByRole('radio', { name: 'Red' }).check({ force: true });
  await drawn(page, () => draw(page, circle(0.25)));
  await button(page, 'Fill shapes').click();
  await drawn(page, () => draw(page, circle(0.75)));
  const [red, green, blue] = await paintAt(page, 0.25, 0.5);
  expect(red).toBeGreaterThan(Math.max(green, blue) + 100);
  expect(await paintAt(page, 0.75, 0.5)).toEqual(WHITE);
});

test('bigger brushes draw wider lines', async ({ page }) => {
  await openSheet(page);
  const width = async (size: string, y: number) => {
    await page.getByRole('radio', { name: size }).check({ force: true });
    await drawn(page, () => draw(page, [[0.2, y], [0.5, y], [0.8, y]]));
    let wide = 0;
    for (let step = -0.06; step < 0.06; step += 0.005)
      if ((await paintAt(page, 0.5, y + step))[0] < 128) wide++;
    return wide;
  };
  const small = await width('Small brush', 0.2);
  const medium = await width('Medium brush', 0.5);
  const big = await width('Big brush', 0.8);
  expect(small).toBeGreaterThan(1);
  expect(medium).toBeGreaterThan(small);
  expect(big).toBeGreaterThan(medium);
});

test('undo takes back one line at a time, and also a cleared page', async ({ page }) => {
  await openSheet(page);
  await expect(button(page, 'Undo')).toBeDisabled();
  await drawn(page, () => draw(page, circle(0.25)));
  const one = await look(page);
  await drawn(page, () => draw(page, circle(0.75)));
  const two = await look(page);
  await button(page, 'Undo').click();
  await expect.poll(() => look(page)).toBe(one);
  await drawn(page, () => draw(page, circle(0.75)));
  await button(page, 'Clear').click();
  await expect.poll(() => paintAt(page, 0.25, 0.5)).toEqual(WHITE);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => look(page)).toBe(two);
});

test('the drawing is a normal picture, and can be continued later', async ({ page }) => {
  await openSheet(page);
  await drawn(page, () => draw(page, circle(0.25)));
  await drawn(page, () => page.getByRole('radio', { name: 'Dots' }).check({ force: true }));
  await button(page, 'Done').click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Save SVG').click(),
  ]);
  expect(file.suggestedFilename()).toBe('my-drawing-dots.svg');

  await drawn(page, () => page.getByRole('button', { name: /macaw/i }).click());
  await drawn(page, () => button(page, 'Draw your own').click());
  await drawn(page, () => draw(page, circle(0.75)));
  expect(await paintAt(page, 0.25, 0.5)).not.toEqual(WHITE);
  expect(await paintAt(page, 0.75, 0.5)).not.toEqual(WHITE);
});

test('leaving an empty page brings back the picture and its colors', async ({ page }) => {
  await open(page);
  const cat = await look(page);
  await drawn(page, () => button(page, 'Draw your own').click());
  await expect(page.getByRole('radio', { name: 'Picture colors' })).toBeChecked();
  await button(page, 'Done').click();
  await expect.poll(() => look(page)).toBe(cat);
  await expect(page.getByRole('radio', { name: 'My inks' })).toBeChecked();
});

test('clearing a drawing that was already in use brings back the picture before it', async ({ page }) => {
  await open(page);
  const cat = await look(page);
  await drawn(page, () => button(page, 'Draw your own').click());
  await drawn(page, () => draw(page, circle()));
  await button(page, 'Done').click();
  await button(page, 'Draw your own').click();
  await drawn(page, () => button(page, 'Clear').click());
  await button(page, 'Done').click();
  await drawn(page, () => button(page, 'Reset').click());
  await expect.poll(() => look(page)).toBe(cat);
});

test('starting to draw stops the movement', async ({ page }) => {
  await open(page);
  await button(page, 'Move').click();
  await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });
  await button(page, 'Draw your own').click();
  await expect.poll(() => paintAt(page, 0.5, 0.5)).toEqual(WHITE);
  await drawn(page, () => draw(page, circle()));
  await expect(button(page, 'Save SVG')).toBeVisible();
});

test('the tools fit, are easy to press, and a finger draws without scrolling', async ({ page }) => {
  await openSheet(page);
  await expect(sheet(page)).toHaveCSS('touch-action', 'none');
  const tools = page.getByRole('group', { name: 'Drawing tools' });
  const room = (await tools.boundingBox())!;
  const items = tools.locator('button, label');
  expect(await items.filter({ visible: true }).count()).toBe(15);
  for (const item of await items.filter({ visible: true }).all()) {
    const box = (await item.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
    expect(box.x).toBeGreaterThanOrEqual(room.x);
    expect(box.x + box.width).toBeLessThanOrEqual(room.x + room.width);
  }
  // On a computer they take two rows: the brush, and the background.
  if (page.viewportSize()!.width > 1000) expect(room.height).toBeLessThan(130);
  // The sheet lies exactly on the artwork.
  const [paper, art] = [await sheet(page).boundingBox(), await page.locator('#artwork').boundingBox()];
  expect(paper).toEqual(art);
});
