import { expect, type Page } from '@playwright/test';

export const artwork = (page: Page) => page.getByRole('img', { name: /^Your picture drawn with/ });

/** Changes whenever the drawing on screen changes. */
export const look = (page: Page) =>
  artwork(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());

export async function open(page: Page) {
  await page.goto('/');
  await expect(artwork(page)).toHaveAttribute('data-ready', 'true');
}
