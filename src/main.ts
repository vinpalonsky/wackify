import '@fontsource-variable/shantell-sans/bnce.css';
import type { Drawing } from './engine/drawing.ts';
import { paint } from './engine/paint.ts';
import type { Picture } from './engine/picture.ts';
import { Renderer } from './engine/renderer.ts';
import { canMove, defaultsOf, type Filter, type Settings } from './filters/filter.ts';
import { filterById, filters } from './filters/index.ts';
import { findLink, linkOf, readLink } from './filters/link.ts';
import { styleSettings, surprise } from './filters/looks.ts';
import { Luck } from './filters/luck.ts';
import catUrl from './samples/cat.svg?url';
import lighthouseUrl from './samples/lighthouse.jpg?url';
import macawUrl from './samples/macaw.jpg?url';
import { Camera } from './ui/camera.ts';
import { Compare } from './ui/compare.ts';
import {
  firstLanguage,
  pageTexts,
  rememberLanguage,
  rememberedLanguage,
  setLanguage,
  t,
  type Language,
} from './ui/language.ts';
import { loadBackdrop, loadPicture } from './ui/load.ts';
import { logoPicture, logoSettings, paintLogo } from './ui/logo.ts';
import { buildPanel, choiceField } from './ui/panel.ts';
import { Mover, type Motion } from './ui/mover.ts';
import { MyLooks } from './ui/mylooks.ts';
import { Sketch } from './ui/sketch.ts';
import { buildStyles } from './ui/styles.ts';
import { Touch } from './ui/touch.ts';
import { fileNameFor, saveGif, savePng, saveSvg, saveVideo, videoFormat } from './ui/save.ts';

const samples = [
  { name: 'Cat', url: catUrl, label: () => t('Try the cat sample') },
  { name: 'Lighthouse', url: lighthouseUrl, label: () => t('Try the lighthouse sample') },
  { name: 'Macaw', url: macawUrl, label: () => t('Try the macaw sample') },
];
/** Colors carry over from one effect to the next. */
const SHARED = ['colors', 'ink', 'ink2', 'paper'];

const NOTHING = 'Nothing to draw here. Try more detail, other colors or another picture.';

// The page itself is searched before anything is added to it.
const showPageTexts = pageTexts(document.body);

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const artwork = find<HTMLCanvasElement>('artwork');
const logo = find<HTMLCanvasElement>('logo');
const problem = find('problem');
const moveButton = find<HTMLButtonElement>('move');
const saveButton = find<HTMLButtonElement>('save');

const settings: Record<string, Settings> = Object.fromEntries(
  filters.map((filter) => [filter.id, defaultsOf(filter)]),
);
let current = filters[0].id;
let pictureName = 'picture';
let picture: Picture | null = null;
let drawing: Drawing | null = null;
let showPanel: ReturnType<typeof buildPanel>;
let showStyles: ReturnType<typeof buildStyles>;

const newWorker = () =>
  new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });

const renderer = new Renderer(
  newWorker(),
  (result) => {
    // An older picture must not cover what the camera sees.
    if (camera.isOpen) return;
    drawing = { ...result, backdrop: picture?.backdrop };
    paint(drawing, artwork, 2);
    touch.wake();
    if (picture) compare.show(picture, result.background);
    artwork.dataset.ready = 'true';
    showSaving();
    if (sketch.isOpen) sketch.settle();
    if (!result.paths.length && !sketch.isOpen) tell(NOTHING);
    else if (told.text === NOTHING) tell('');
  },
  () => tell('This drawing did not work out. Change a setting to try again.'),
);
const logoRenderer = new Renderer(
  newWorker(),
  (result) => paintLogo(result, logo, current),
  () => {},
);

const labels = (): Record<Motion, string> => ({
  still: t('Move'),
  preparing: t('Getting ready…'),
  moving: t('Stop'),
});
const mover = new Mover({
  artwork,
  newWorker,
  subject: () => ({ filter: current, settings: settings[current] }),
  progress: (part) => moveButton.style.setProperty('--ready', `${part * 100}%`),
  change: showMotion,
  error: () => tell('This drawing could not move. Change a setting to try again.'),
});

const touch = new Touch({
  artwork,
  layer: find<HTMLCanvasElement>('touch'),
  paper: () => String(settings[current].paper),
  backdrop: () => picture?.backdrop,
  isMoving: () => mover.motion === 'moving',
});
const compare = new Compare({
  artwork,
  overlay: find('compare'),
  original: find<HTMLCanvasElement>('original'),
  slider: find<HTMLInputElement>('divider'),
  button: find<HTMLButtonElement>('compare-button'),
});
const away = find<HTMLInputElement>('away');
away.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;
away.closest('label')!.hidden = !touch.works;
away.addEventListener('change', () => (touch.on = away.checked && !sketch.isOpen));
touch.on = away.checked;

function showSettings() {
  showPanel(settings[current], mover.motion !== 'still');
  showStyles(settings[current]);
  myLooks.mark();
  if (sketch.isOpen) sketch.showPaper(String(settings[current].paper));
}

function showMotion(motion: Motion) {
  moveButton.dataset.motion = motion;
  moveButton.querySelector('span')!.textContent = labels()[motion];
  if (motion !== 'preparing') moveButton.style.setProperty('--ready', '0%');
  showSaving();
  showSettings();
  touch.wake();
}

/** The message on screen, to show it again in the other language. */
let told: { text: string; values?: Record<string, string> } = { text: '' };
function tell(text: string, values?: Record<string, string>) {
  told = { text, values };
  problem.textContent = t(text, values);
}

function redraw() {
  if (!camera.isOpen) renderer.draw(current, settings[current]);
  logoRenderer.draw(current, logoSettings(current, settings[current]));
}

function keep(changes: Settings) {
  for (const [key, value] of Object.entries(changes)) {
    for (const [id, values] of Object.entries(settings))
      if (key in values && (id === current || SHARED.includes(key))) values[key] = value;
  }
}

function change(changes: Settings) {
  keep(changes);
  showSettings();
  // The speed changes how the frames are played, not the frames.
  if (Object.keys(changes).join() === 'speed') return;
  redraw();
  mover.refresh();
}

function useFilter(id: string) {
  current = id;
  const filter = filterById(id);
  artwork.setAttribute('aria-label', t('Your picture drawn with the {name} effect', { name: t(filter.name) }));
  showPanel = buildPanel(find('settings'), filter, change);
  showStyles = buildStyles(find('styles'), filter, (name) =>
    useLook(filter, styleSettings(filter, name)),
  );
  moveButton.hidden = !canMove(filter);
  if (canMove(filter)) showMotion(mover.motion);
  else mover.stop();
}

/** The looks before each style, surprise or reset, for the Back button. */
const earlier: { effect: string; settings: typeof settings }[] = [];
const backButton = find<HTMLButtonElement>('back');
/** With the camera on, Back stops at the look it started with. */
let oldestLook = 0;
const showBack = () =>
  backButton.setAttribute('aria-disabled', String(earlier.length <= oldestLook));

function useLook(filter: Filter, look: Settings) {
  earlier.push({ effect: current, settings: structuredClone(settings) });
  showBack();
  if (filter.id !== current) switchTo(filter.id);
  change(look);
}

const myLooks = new MyLooks({
  filters,
  current: () => ({ filter: filterById(current), settings: settings[current] }),
  use: useLook,
  allows: (filter) => !camera.isOpen || isLive(filter),
});

function goBack() {
  if (earlier.length <= oldestLook) return;
  const before = earlier.pop()!;
  showBack();
  Object.assign(settings, before.settings);
  if (before.effect !== current) switchTo(before.effect);
  change({});
}

let newest = 0;
function showPicture(shown: Picture, name: string) {
  newest++;
  tell('');
  picture = shown;
  pictureName = fileNameFor(name);
  renderer.setPicture(picture);
  renderer.draw(current, settings[current]);
  mover.setPicture(picture);
}

async function usePicture(source: File | string, name: string) {
  stopDrawing();
  stopFilming();
  const turn = ++newest;
  tell('');
  try {
    const loaded = await loadPicture(source);
    if (turn !== newest) return;
    showPicture(loaded, name);
  } catch {
    if (turn === newest) tellUnreadable(name);
  }
}
const tellUnreadable = (name: string) =>
  tell('“{name}” could not be opened as a picture. Try a JPG, PNG or WebP.', { name });

/** Drawing a picture by hand, on a white page in place of the artwork. */
const sketch = new Sketch({
  sheet: find<HTMLCanvasElement>('sketch'),
  tools: find('tools'),
  change: (page) => {
    drawnPage = page;
    showPicture(page, 'My drawing');
  },
  paper: (paper) => change({ paper }),
  load: (file) => loadBackdrop(file).catch(() => tellUnreadable(file.name)),
  done: finishDrawing,
});
const drawButton = find<HTMLButtonElement>('draw');
let drawnPage: Picture | null = null;
/** What to go back to if the page stays empty. */
let beforeDrawing: { picture: Picture | null; name: string } = { picture: null, name: '' };
let looksBefore = 0;

drawButton.addEventListener('click', () => {
  mover.stop();
  compare.close();
  touch.on = false;
  // With the user's own inks, a red brush could come out blue.
  useLook(filterById(current), { colors: 'photo', paper: sketch.paper });
  looksBefore = earlier.length;
  if (picture !== drawnPage) beforeDrawing = { picture, name: pictureName };
  document.body.classList.add('drawing');
  sketch.open();
});

function stopDrawing() {
  if (!sketch.isOpen) return;
  sketch.close();
  document.body.classList.remove('drawing');
  touch.on = away.checked;
}

function finishDrawing() {
  stopDrawing();
  drawButton.focus();
  // Nobody wants to keep an empty page.
  if (!sketch.isBlank || !beforeDrawing.picture) return;
  if (earlier.length === looksBefore) goBack();
  showPicture(beforeDrawing.picture, beforeDrawing.name);
}

/** Drawing what the camera sees, until the user takes a picture. */
const camera = new Camera({
  newWorker,
  subject: () => ({ filter: current, settings: settings[current] }),
  show: (result) => paint(result, artwork, LIVE_LONG_SIDE / Math.max(result.width, result.height)),
  lost: () => {
    leaveCamera();
    tell('The camera stopped.');
  },
});
const LIVE_LONG_SIDE = 1200;
const cameraButton = find<HTMLButtonElement>('camera');
const cameraTools = find('camera-tools');
const takeButton = find<HTMLButtonElement>('take');
const otherButton = find<HTMLButtonElement>('other-camera');
const isLive = (filter: Filter) => Boolean(filter.shrink);
cameraButton.hidden = !Camera.works;

/** Only some effects are fast enough for a camera. */
function limitEffects() {
  for (const input of find('effects').querySelectorAll('input'))
    input.disabled = camera.isOpen && !isLive(filterById(input.value));
  myLooks.mark();
}

function tellCameraProblem(error: unknown) {
  const { name } = error as DOMException;
  if (name === 'NotAllowedError')
    tell('The camera is blocked. Allow it for this page in your browser, and try again.');
  else if (name === 'NotFoundError' || name === 'OverconstrainedError') tell('No camera was found.');
  else tell('The camera could not start. Another program may be using it.');
}

cameraButton.addEventListener('click', async () => {
  const turn = ++newest;
  tell('');
  try {
    if (!(await camera.open(() => turn === newest))) return;
  } catch (error) {
    if (turn === newest) tellCameraProblem(error);
    return;
  }
  mover.stop();
  compare.close();
  touch.on = false;
  // Also when the effect stays, so that Cancel can undo every change made meanwhile.
  const filter = filterById(current);
  useLook(isLive(filter) ? filter : filters.find(isLive)!, {});
  oldestLook = earlier.length;
  showBack();
  document.body.classList.add('filming');
  cameraTools.hidden = false;
  limitEffects();
  takeButton.focus();
  otherButton.hidden = !(await camera.hasOthers());
});

otherButton.addEventListener('click', async () => {
  const turn = ++newest;
  try {
    await camera.openOther(() => turn === newest);
  } catch (error) {
    if (turn !== newest) return;
    leaveCamera();
    tellCameraProblem(error);
  }
});

function stopFilming() {
  if (!camera.isOpen) return;
  newest++;
  camera.close();
  document.body.classList.remove('filming');
  cameraTools.hidden = true;
  touch.on = away.checked;
  oldestLook = 0;
  showBack();
  limitEffects();
}

/** Goes back to the picture and the look from before the camera. */
function leaveCamera() {
  // Looks that were tried meanwhile go away too.
  earlier.length = oldestLook;
  stopFilming();
  goBack();
  cameraButton.focus();
}
find('leave-camera').addEventListener('click', leaveCamera);

takeButton.addEventListener('click', () => {
  const photo = camera.take();
  if (!photo) return;
  stopFilming();
  showPicture(photo, 'My photo');
  cameraButton.focus();
});

const useFile = (file: File | undefined) => file && usePicture(file, file.name);

// Pictures: the button, samples, dropping and pasting.
find<HTMLInputElement>('file').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  useFile(input.files?.[0]);
  input.value = '';
});

const sampleButtons = samples.map(({ name, url }) => {
  const button = document.createElement('button');
  button.type = 'button';
  const image = new Image(64, 64);
  image.src = url;
  image.alt = '';
  button.append(image);
  button.addEventListener('click', () => usePicture(url, name));
  find('samples').append(button);
  return button;
});

const drop = find('drop');
const carriesFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
addEventListener('dragenter', (event) => {
  if (carriesFile(event)) drop.hidden = false;
});
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) drop.hidden = true;
});
addEventListener('drop', (event) => {
  event.preventDefault();
  drop.hidden = true;
  useFile(event.dataTransfer?.files[0]);
});
addEventListener('paste', (event) => useFile(event.clipboardData?.files[0]));

moveButton.addEventListener('click', () => {
  if (mover.motion === 'still') return mover.start();
  mover.stop();
  if (drawing) paint(drawing, artwork, 2);
});

// Effects and saving.
let effects: ReturnType<typeof choiceField>;
function showEffects() {
  effects = choiceField(
    'effect',
    t('Effect'),
    Object.fromEntries(filters.map(({ id, name }) => [id, name])),
    ({ effect }) => {
      useFilter(String(effect));
      redraw();
      mover.refresh();
    },
  );
  effects.show(current);
  find('effects').replaceChildren(effects.root);
  limitEffects();
}
function switchTo(id: string) {
  useFilter(id);
  effects.show(id);
}

const luck = new Luck();
find('surprise').addEventListener('click', () => {
  const { filter, settings: look } = surprise(camera.isOpen ? filters.filter(isLive) : filters, luck);
  useLook(filter, look);
});
find('reset').addEventListener('click', () => {
  const filter = filterById(current);
  useLook(filter, defaultsOf(filter));
});
backButton.addEventListener('click', goBack);

const outputName = () => `${pictureName}-${current}`;
const speed = () => Number(settings[current].speed);
interface Format {
  name: string;
  /** What the button says meanwhile. */
  busy: () => string;
  save: () => unknown;
}
const imageFormats: Record<string, Format> = {
  png: { name: 'PNG', busy: () => t('Saving…'), save: () => savePng(drawing!, outputName()) },
  svg: { name: 'SVG', busy: () => t('Saving…'), save: () => saveSvg(drawing!, outputName()) },
};
const recorded = videoFormat();
const videoFormats: Record<string, Format> = {
  ...(recorded && {
    video: {
      name: recorded.includes('mp4') ? 'MP4' : 'WebM',
      busy: () => t('Recording…'),
      save: () => saveVideo(mover.frames, speed(), outputName()),
    },
  }),
  gif: {
    name: 'GIF',
    busy: () => t('Making it…'),
    save: () => saveGif(mover.frames, speed(), outputName()),
  },
};
/** A still drawing and a moving one have their own formats, and each remembers the last one used. */
const saveAs = {
  image: { formats: imageFormats, chosen: 'png' },
  video: { formats: videoFormats, chosen: Object.keys(videoFormats)[0] },
};
let selectors: { kind: string; root: HTMLElement }[] = [];
let saving: Format | null = null;

function showFormats() {
  selectors = Object.entries(saveAs).map(([kind, group]) => {
    const names = Object.entries(group.formats).map(([id, { name }]) => [id, name]);
    const field = choiceField(`${kind}-format`, t('File format'), Object.fromEntries(names), (change) => {
      group.chosen = String(Object.values(change)[0]);
    });
    field.show(group.chosen);
    return { kind, root: field.root };
  });
  find('formats').replaceChildren(...selectors.map(({ root }) => root));
}

function showSaving() {
  const still = mover.motion === 'still';
  for (const { kind, root } of selectors) root.hidden = (kind === 'image') !== still;
  saveButton.textContent = saving?.busy() ?? (still ? t('Save image') : t('Save video'));
  saveButton.disabled = still ? !drawing : mover.motion !== 'moving';
}

saveButton.addEventListener('click', async () => {
  if (saving) return;
  const { formats, chosen } = mover.motion === 'still' ? saveAs.image : saveAs.video;
  saving = formats[chosen];
  showSaving();
  tell('');
  try {
    await saving.save();
  } catch (error) {
    tell((error as Error).message);
  }
  saving = null;
  showSaving();
});

/** Sharing a look: a link with the effect and its settings, but never the picture. */
const shareButton = find<HTMLButtonElement>('share');
const shared = find('shared');
let sharedTimer = 0;
shareButton.addEventListener('click', async () => {
  const url = new URL(linkOf(filterById(current), settings[current]), location.href).href;
  tell('');
  try {
    // Phones have a menu to send things to other apps. Everywhere else, copying is simpler.
    if (navigator.share && matchMedia('(pointer: coarse)').matches)
      return await navigator.share({ title: 'Wackify', url });
    await navigator.clipboard.writeText(url);
  } catch (error) {
    if ((error as DOMException).name === 'AbortError') return;
    history.replaceState(null, '', url);
    return tell('The link could not be copied, so it is now in the address bar. Copy it from there.');
  }
  shared.textContent = t('Link copied. It has this look, but not your picture.');
  clearTimeout(sharedTimer);
  sharedTimer = window.setTimeout(() => (shared.textContent = ''), 5000);
});

function openLink(link: string): boolean {
  const look = readLink(filters, link);
  if (!look) return false;
  if (camera.isOpen) leaveCamera();
  useLook(look.filter, look.settings);
  return true;
}
addEventListener('hashchange', () => openLink(location.hash));

// Phones open links in the browser, so in the installed app they are pasted.
const linkField = find<HTMLInputElement>('link');
linkField.addEventListener('input', () => {
  const opened = openLink(findLink(linkField.value));
  find('link-problem').hidden = opened || !linkField.value.trim();
  if (!opened) return;
  linkField.value = '';
  const box = find<HTMLDetailsElement>('open-link');
  box.open = false;
  box.querySelector('summary')!.focus();
});

/** The button names the other language, in that language. */
const OTHER = {
  en: { language: 'es', short: 'ES', label: 'Ver en español' },
  es: { language: 'en', short: 'EN', label: 'View in English' },
} as const;
const languageButton = find<HTMLButtonElement>('language');
let language: Language = firstLanguage(rememberedLanguage(), navigator.languages);

function showLanguage() {
  setLanguage(language);
  document.documentElement.lang = language;
  document.title = t('Wackify: turn pictures into waves, dots and letters');
  const other = OTHER[language];
  languageButton.textContent = other.short;
  languageButton.lang = other.language;
  languageButton.title = other.label;
  languageButton.setAttribute('aria-label', other.label);

  showPageTexts();
  showFormats();
  shareButton.title = shareButton.getAttribute('aria-label')!;
  sampleButtons.forEach((button, i) => button.setAttribute('aria-label', samples[i].label()));
  showEffects();
  useFilter(current);
  myLooks.build();
  sketch.showTools();
  compare.describe();
  tell(told.text, told.values);
}
languageButton.addEventListener('click', () => {
  language = OTHER[language].language;
  rememberLanguage(language);
  showLanguage();
});

const firstLook = readLink(filters, location.hash);
if (firstLook) {
  current = firstLook.filter.id;
  keep(firstLook.settings);
}
showLanguage();
usePicture(samples[0].url, samples[0].name);
logoPicture().then((picture) => {
  logoRenderer.setPicture(picture);
  logoRenderer.draw(current, logoSettings(current, settings[current]));
});

// A copy for use without internet. The app works the same if the browser does not allow it.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  addEventListener('load', () => navigator.serviceWorker.register('./offline.js').catch(() => {}));
