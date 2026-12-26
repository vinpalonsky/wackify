import { expect, type Page } from '@playwright/test';

export const artwork = (page: Page) => page.getByRole('img', { name: /^Your picture drawn with/ });

/** Changes whenever the drawing on screen changes. */
export const look = (page: Page) =>
  artwork(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());

/** In another language the artwork has another name. */
export async function open(page: Page, name?: string) {
  await page.goto('/');
  await expect(name ? page.getByRole('img', { name }) : artwork(page)).toHaveAttribute('data-ready', 'true');
}

/** The test browser has no graphics card, and the app refuses to be slow, so this insists. */
export const allowSlowGraphics = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return original.call(this, type) as never;
    } as never;
  });

/** The share of pixels around a place on screen that are not white paper. */
export async function inkAround(page: Page, { x, y }: { x: number; y: number }) {
  const size = 12;
  const clip = { x: x - size / 2, y: y - size / 2, width: size, height: size };
  const image = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, picture.width, picture.height).data;
    let ink = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 700) ink++;
    return ink / (pixels.length / 4);
  }, image);
}
