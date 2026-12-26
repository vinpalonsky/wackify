import { expect, test, type Page } from '@playwright/test';
import { look, open, save } from './page.ts';

// Chrome has a pretend camera for tests: a green picture with a clock that moves.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream=device-count=2',
    ],
  },
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const effect = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

/** Keeps the streams of the camera, to see whether it is still on. */
const watchCamera = (page: Page) =>
  page.addInitScript(() => {
    const opened: MediaStream[] = [];
    Object.assign(window, { opened });
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = await original(wanted);
      opened.push(stream);
      return stream;
    };
  });
const tracks = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { opened: MediaStream[] }).opened.flatMap((stream) =>
      stream.getTracks().map((track) => `${track.kind} ${track.readyState}`),
    ),
  );

async function openCamera(page: Page) {
  await watchCamera(page);
  await open(page);
  const cat = await look(page);
  await button(page, 'Camera').click();
  await expect(button(page, 'Take the picture')).toBeVisible();
  await expect.poll(() => look(page), { timeout: 15_000 }).not.toBe(cat);
  return cat;
}
/** The drawing changes by itself. */
async function expectLive(page: Page) {
  const before = await look(page);
  await expect.poll(() => look(page)).not.toBe(before);
}

test('the picture of the camera is drawn live, with its own tools', async ({ page }) => {
  await openCamera(page);
  expect(await tracks(page)).toEqual(['video live']);
  await expectLive(page);
  for (const name of ['Move', 'Compare with the original', 'Draw your own', 'Save image'])
    await expect(button(page, name)).toBeHidden();
  await expect(page.getByLabel('Choose a picture')).toBeHidden();
  await expect(page.getByLabel('Move away from me')).toBeHidden();
  await expect(button(page, 'Take the picture')).toBeFocused();

  // Only the effects that are fast enough.
  for (const name of ['Letters', 'Spiral', 'Pen']) await expect(effect(page, name)).toBeDisabled();
  await effect(page, 'Dots').check({ force: true });
  await expectLive(page);
  // Settings change what comes next.
  await page.getByLabel('Paper').fill('#1b1446');
  await expect
    .poll(() =>
      page.locator('#artwork').evaluate((canvas: HTMLCanvasElement) => {
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        let navy = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] === 27 && data[i + 2] === 70) navy++;
        return navy > 1000;
      }),
    )
    .toBe(true);
});

test('Take the picture keeps it as a normal picture, and turns the camera off', async ({ page }) => {
  await openCamera(page);
  await button(page, 'Take the picture').click();
  await expect(button(page, 'Save image')).toBeVisible();
  await expect(button(page, 'Camera')).toBeFocused();
  expect(await tracks(page)).toEqual(['video ended']);
  await page.waitForTimeout(800);
  const taken = await look(page);
  await page.waitForTimeout(400);
  expect(await look(page)).toBe(taken);

  expect((await save(page, 'SVG')).name).toBe('my-photo-waves.svg');
  // It is as sharp as any other picture, and every effect works again.
  const size = await page.locator('#original').evaluate((c: HTMLCanvasElement) => Math.max(c.width, c.height));
  expect(size).toBe(800);
  await effect(page, 'Pen').check({ force: true });
  await expect.poll(() => look(page)).not.toBe(taken);
});

test('Cancel brings back the picture, the effect and its colors', async ({ page }) => {
  await watchCamera(page);
  await open(page);
  await effect(page, 'Pen').check({ force: true });
  await page.waitForTimeout(800);
  const pen = await look(page);
  await button(page, 'Camera').click();
  await expect(effect(page, 'Waves')).toBeChecked();
  await expect.poll(() => look(page)).not.toBe(pen);
  await button(page, 'Cancel').click();
  await expect(effect(page, 'Pen')).toBeChecked();
  await expect(effect(page, 'Letters')).toBeEnabled();
  await expect.poll(() => look(page)).toBe(pen);
  expect(await tracks(page)).toEqual(['video ended']);
});

test('surprises and going back stay with the live effects', async ({ page }) => {
  await open(page);
  await effect(page, 'Pen').check({ force: true });
  await button(page, 'Camera').click();
  await expect(button(page, 'Take the picture')).toBeVisible();
  await expect(button(page, 'Back')).toBeDisabled();
  for (let i = 0; i < 6; i++) {
    await button(page, 'Surprise me').click();
    await expect(effect(page, 'Waves').or(effect(page, 'Dots')).and(page.locator(':checked'))).toHaveCount(1);
  }
  for (let i = 0; i < 6; i++) await button(page, 'Back').click();
  await expect(button(page, 'Back')).toBeDisabled();
  await expect(effect(page, 'Waves')).toBeChecked();
});

test('another camera can be chosen', async ({ page }) => {
  await openCamera(page);
  await button(page, 'Other camera').click();
  await expect.poll(() => tracks(page)).toEqual(['video ended', 'video live']);
  const names = await page.evaluate(() =>
    (window as unknown as { opened: MediaStream[] }).opened.map(
      (stream) => stream.getVideoTracks()[0].getSettings().deviceId,
    ),
  );
  expect(names[1]).not.toBe(names[0]);
  await expectLive(page);
});

test('a slow device gets smaller frames', async ({ page }) => {
  await page.addInitScript(() => {
    const sizes: number[] = [];
    Object.assign(window, { sizes });
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message, transfer) {
      if (message.type !== 'live') return original.call(this, message, transfer as never);
      sizes.push(Math.max(message.frame.width, message.frame.height));
      setTimeout(() => original.call(this, message, transfer as never), 90);
    } as typeof original;
  });
  await openCamera(page);
  const last = () => page.evaluate(() => (window as unknown as { sizes: number[] }).sizes.at(-1));
  expect(await last()).toBe(480);
  await expect.poll(last, { timeout: 10_000 }).toBe(320);
  await expectLive(page);
});

test('choosing another picture turns the camera off', async ({ page }) => {
  await openCamera(page);
  await page.locator('#file').setInputFiles('src/samples/macaw.jpg');
  await expect(button(page, 'Take the picture')).toBeHidden();
  expect(await tracks(page)).toEqual(['video ended']);
  await expect(button(page, 'Move')).toBeVisible();
});

test('opening a shared look turns the camera off', async ({ page }) => {
  await openCamera(page);
  await page.evaluate(() => (location.hash = '#effect=pen'));
  await expect(effect(page, 'Pen')).toBeChecked();
  await expect(button(page, 'Take the picture')).toBeHidden();
  expect(await tracks(page)).toEqual(['video ended']);
});

test('nothing is drawn while the page is out of sight', async ({ page }) => {
  await openCamera(page);
  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => Object.defineProperty(document, 'hidden', { value, configurable: true }), hidden);
  await setHidden(true);
  await page.waitForTimeout(500);
  const last = await look(page);
  await page.waitForTimeout(700);
  expect(await look(page)).toBe(last);
  await setHidden(false);
  await expectLive(page);
});

test('a camera that stops by itself is explained', async ({ page }) => {
  const cat = await openCamera(page);
  await page.evaluate(() => {
    const [stream] = (window as unknown as { opened: MediaStream[] }).opened;
    stream.getVideoTracks()[0].dispatchEvent(new Event('ended'));
  });
  await expect(page.getByRole('alert')).toHaveText('The camera stopped.');
  await expect.poll(() => look(page)).toBe(cat);
});

for (const [error, message] of [
  ['NotAllowedError', 'The camera is blocked. Allow it for this page in your browser, and try again.'],
  ['NotFoundError', 'No camera was found.'],
  ['NotReadableError', 'The camera could not start. Another program may be using it.'],
])
  test(`explains a camera that cannot open: ${error}`, async ({ page }) => {
    await page.addInitScript((name) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', name));
    }, error);
    await open(page);
    const cat = await look(page);
    await button(page, 'Camera').click();
    await expect(page.getByRole('alert')).toHaveText(message);
    await expect(button(page, 'Take the picture')).toBeHidden();
    expect(await look(page)).toBe(cat);
  });

test('the camera waits for permission without changing the page', async ({ page }) => {
  await watchCamera(page);
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      await new Promise((allow) => Object.assign(window, { allow }));
      return original(wanted);
    };
  });
  await open(page);
  await button(page, 'Camera').click();
  await page.getByRole('button', { name: /macaw/i }).click();
  await page.evaluate(() => (window as unknown as { allow: () => void }).allow());
  // The user went on with something else, so the camera must not take over.
  await expect.poll(() => tracks(page)).toEqual(['video ended']);
  await expect(button(page, 'Take the picture')).toBeHidden();
});

test.describe('in Spanish', () => {
  test.use({ locale: 'es-AR' });
  test('the camera tools fit, also on a narrow phone', async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 360, height: 740 });
    await open(page, 'Tu imagen dibujada con');
    await button(page, 'Cámara').click();
    const tools = page.getByRole('group', { name: 'Herramientas de la cámara' });
    await expect(tools).toBeVisible();
    const room = (await tools.boundingBox())!;
    for (const item of await tools.getByRole('button').all()) {
      const box = (await item.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width).toBeLessThanOrEqual(room.x + room.width - 4);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test('with the camera on, only the saved looks that are fast enough can be used', async ({ page }) => {
  await open(page);
  await effect(page, 'Dots').check({ force: true });
  await button(page, 'Save this look').click();
  await effect(page, 'Pen').check({ force: true });
  await button(page, 'Save this look').click();
  await button(page, 'Camera').click();
  await expect(button(page, 'Take the picture')).toBeVisible();
  await expect(button(page, 'Pen 1')).toBeDisabled();
  await button(page, 'Dots 1').click();
  await expect(effect(page, 'Dots')).toBeChecked();
  await button(page, 'Cancel').click();
  await expect(button(page, 'Pen 1')).toBeEnabled();
});
