import { expect, test, type Page } from '@playwright/test';
import { look } from './page.ts';

const picture = (page: Page) => page.locator('#artwork');
async function visit(page: Page) {
  await page.goto('/');
  await expect(picture(page)).toHaveAttribute('data-ready', 'true');
}
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const pick = (page: Page, name: string) =>
  page.getByRole('radio', { name, exact: true }).check({ force: true });

test('in an English browser, the switch changes everything and is remembered', async ({ page }) => {
  await visit(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await pick(page, 'Dots');
  const slider = page.locator('#setting-spacing');
  await slider.fill('20');
  await page.waitForTimeout(500);
  const before = await look(page);

  await press(page, 'Ver en español');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page).toHaveTitle('Wackify: convierte imágenes en ondas, puntos y letras');
  await expect(page.getByRole('button', { name: 'Guardar imagen' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Puntos', exact: true })).toBeChecked();
  await expect(page.getByRole('slider', { name: 'Espacio entre puntos' })).toHaveValue('20');
  await expect(picture(page)).toHaveAccessibleName('Tu imagen dibujada con el efecto Puntos');
  expect(await picture(page).evaluate((c: HTMLCanvasElement) => c.toDataURL())).toBe(before);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Guardar imagen' })).toBeVisible();
  await press(page, 'View in English');
  await expect(page.getByRole('button', { name: 'Save image' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Save image' })).toBeVisible();
});

test('the drawing page and messages change too, and the drawing stays', async ({ page }) => {
  await visit(page);
  await press(page, 'Draw your own');
  await pick(page, 'Red');
  await press(page, 'Fill shapes');
  const box = (await page.locator('#sketch').boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 120, { steps: 5 });
  await page.mouse.up();
  await press(page, 'Ver en español');
  await expect(page.getByRole('radio', { name: 'Rojo' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Rellenar', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
  await press(page, 'Listo');

  await page
    .locator('#file')
    .setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') });
  await expect(page.getByRole('alert')).toHaveText(
    '“notas.txt” no se pudo abrir como imagen. Prueba con un JPG, PNG o WebP.',
  );
  await press(page, 'View in English');
  await expect(page.getByRole('alert')).toContainText('could not be opened as a picture');
});

test('changing the language does not stop the movement', async ({ page }) => {
  await visit(page);
  await press(page, 'Move');
  await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });
  await press(page, 'Ver en español');
  await expect(page.locator('#move')).toHaveText('Parar');
  await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving');
  await expect(page.getByRole('button', { name: 'Guardar video' })).toBeEnabled();
});

test.describe('in a Spanish browser', () => {
  test.use({ locale: 'es-AR' });

  test('starts in Spanish', async ({ page }) => {
    await visit(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('button', { name: 'Sorpréndeme' })).toBeVisible();
    await expect(page.locator('#link')).toHaveAttribute('placeholder', 'Pégalo aquí');
  });

  /** Words that stick out of their button, or buttons that stick out of their panel. */
  const tooWide = (page: Page) =>
    page.evaluate(() => {
      const wrong: string[] = [];
      for (const item of document.querySelectorAll<HTMLElement>(
        'button, .choose, .choice span, .toggle, .range label, .color, .backdrop label',
      )) {
        const box = item.getBoundingClientRect();
        if (!box.width || item.closest('.unseen')) continue;
        const words = document.createRange();
        words.selectNodeContents(item);
        const room = item.closest('.tools, .panel, header, .stage, .intake')!.getBoundingClientRect();
        const text = words.getBoundingClientRect();
        if (text.right > box.right + 1 || text.left < box.left - 1 || box.right > room.right - 4)
          wrong.push(item.textContent!.trim());
      }
      if (document.documentElement.scrollWidth > innerWidth) wrong.push('the page');
      return wrong;
    });

  for (const narrow of [false, true])
    test(`every word fits${narrow ? ' on a narrow phone' : ''}`, async ({ page }) => {
      if (narrow) await page.setViewportSize({ width: 360, height: 740 });
      await visit(page);
      expect((await page.locator('header').boundingBox())!.height).toBeLessThan(narrow ? 80 : 100);
      for (const effect of ['Puntos', 'Letras', 'Espiral', 'Trazos', 'Ondas']) {
        await pick(page, effect);
        await page.locator('details').evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
        expect(await tooWide(page), effect).toEqual([]);
        // The style in use is written in bold, which is wider.
        for (const style of await page.locator('#styles button').all()) {
          await style.click();
          expect(await tooWide(page), effect).toEqual([]);
        }
      }
      expect(await tooWide(page), 'before saving a look').toEqual([]);
      await press(page, 'Guardar estilo');
      expect(await tooWide(page), 'a saved look').toEqual([]);
      // The row with the most words: a saved look that has just been changed.
      await page.locator('.palette').nth(3).click();
      const edge = async (id: string) => {
        const box = (await page.locator(id).boundingBox())!;
        return box.x + box.width;
      };
      expect(await edge('#save-look')).toBeLessThanOrEqual((await edge('#share')) + 1);
      await press(page, 'Editar');
      expect(await tooWide(page), 'editing the saved looks').toEqual([]);
      await press(page, 'Mover');
      await expect(page.locator('#move')).toHaveAttribute('data-motion', 'moving', { timeout: 20_000 });
      expect(await tooWide(page)).toEqual([]);
      await press(page, 'Dibujar la tuya');
      expect(await tooWide(page)).toEqual([]);
    });
});
