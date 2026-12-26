import '@fontsource-variable/shantell-sans/bnce.css';
import type { Drawing } from './engine/drawing.ts';
import { paint } from './engine/paint.ts';
import type { Picture } from './engine/picture.ts';
import { Renderer } from './engine/renderer.ts';
import { canMove, defaultsOf, type Filter, type Settings } from './filters/filter.ts';
import { filterById, filters } from './filters/index.ts';
import { styleSettings, surprise } from './filters/looks.ts';
import { Luck } from './filters/luck.ts';
import catUrl from './samples/cat.svg?url';
import lighthouseUrl from './samples/lighthouse.jpg?url';
import macawUrl from './samples/macaw.jpg?url';
import { Compare } from './ui/compare.ts';
import { loadPicture } from './ui/load.ts';
import { logoPicture, logoSettings, paintLogo } from './ui/logo.ts';
import { buildPanel, choiceField } from './ui/panel.ts';
import { Mover, type Motion } from './ui/mover.ts';
import { Sketch } from './ui/sketch.ts';
import { buildStyles } from './ui/styles.ts';
import { Touch } from './ui/touch.ts';
import { fileNameFor, saveGif, savePng, saveSvg, saveVideo, videoFormat } from './ui/save.ts';

const samples = [
  { name: 'Cat', url: catUrl },
  { name: 'Lighthouse', url: lighthouseUrl },
  { name: 'Macaw', url: macawUrl },
];
/** Colors carry over from one effect to the next. */
const SHARED = ['colors', 'ink', 'ink2', 'paper'];

const NOTHING = 'Nothing to draw here. Try more detail, other colors or another picture.';

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const artwork = find<HTMLCanvasElement>('artwork');
const logo = find<HTMLCanvasElement>('logo');
const problem = find('problem');
const moveButton = find<HTMLButtonElement>('move');
const stillButtons = [find<HTMLButtonElement>('save-png'), find<HTMLButtonElement>('save-svg')];
const motionButtons = [find<HTMLButtonElement>('save-video'), find<HTMLButtonElement>('save-gif')];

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
    drawing = result;
    paint(result, artwork, 2);
    touch.wake();
    if (picture) compare.show(picture);
    artwork.dataset.ready = 'true';
    for (const button of stillButtons) button.disabled = false;
    if (sketch.isOpen) sketch.settle();
    if (!result.paths.length && !sketch.isOpen) tell(NOTHING);
    else if (problem.textContent === NOTHING) tell('');
  },
  () => tell('This drawing did not work out. Change a setting to try again.'),
);
const logoRenderer = new Renderer(
  newWorker(),
  (result) => paintLogo(result, logo, current),
  () => {},
);

const LABELS: Record<Motion, string> = {
  still: 'Move',
  preparing: 'Getting ready…',
  moving: 'Stop',
};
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
}

function showMotion(motion: Motion) {
  moveButton.dataset.motion = motion;
  moveButton.querySelector('span')!.textContent = LABELS[motion];
  if (motion !== 'preparing') moveButton.style.setProperty('--ready', '0%');
  for (const button of stillButtons) button.hidden = motion !== 'still';
  for (const button of motionButtons) {
    button.hidden = motion === 'still';
    button.disabled = motion !== 'moving';
  }
  if (!videoFormat()) motionButtons[0].hidden = true;
  showSettings();
  touch.wake();
}

function tell(message: string) {
  problem.textContent = message;
}

function redraw() {
  renderer.draw(current, settings[current]);
  logoRenderer.draw(current, logoSettings(current, settings[current]));
}

function change(changes: Settings) {
  for (const [key, value] of Object.entries(changes)) {
    for (const [id, values] of Object.entries(settings))
      if (key in values && (id === current || SHARED.includes(key))) values[key] = value;
  }
  showSettings();
  // The speed changes how the frames are played, not the frames.
  if (Object.keys(changes).join() === 'speed') return;
  redraw();
  mover.refresh();
}

function useFilter(id: string) {
  current = id;
  const filter = filterById(id);
  artwork.setAttribute('aria-label', `Your picture drawn with the ${filter.name} effect`);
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

function useLook(filter: Filter, look: Settings) {
  earlier.push({ effect: current, settings: structuredClone(settings) });
  backButton.setAttribute('aria-disabled', 'false');
  if (filter.id !== current) switchTo(filter.id);
  change(look);
}

function goBack() {
  const before = earlier.pop();
  if (!before) return;
  backButton.setAttribute('aria-disabled', String(!earlier.length));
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
  const turn = ++newest;
  tell('');
  try {
    const loaded = await loadPicture(source);
    if (turn !== newest) return;
    showPicture(loaded, name);
  } catch {
    if (turn === newest)
      tell(`“${name}” could not be opened as a picture. Try a JPG, PNG or WebP.`);
  }
}

/** Drawing a picture by hand, on a white page in place of the artwork. */
const sketch = new Sketch({
  sheet: find<HTMLCanvasElement>('sketch'),
  tools: find('tools'),
  change: (page) => {
    drawnPage = page;
    showPicture(page, 'My drawing');
  },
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
  useLook(filterById(current), { colors: 'photo', paper: '#ffffff' });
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
  if (!sketch.isEmpty || !beforeDrawing.picture) return;
  if (earlier.length === looksBefore) goBack();
  showPicture(beforeDrawing.picture, beforeDrawing.name);
}

const useFile = (file: File | undefined) => file && usePicture(file, file.name);

// Pictures: the button, samples, dropping and pasting.
find<HTMLInputElement>('file').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  useFile(input.files?.[0]);
  input.value = '';
});

for (const { name, url } of samples) {
  const button = document.createElement('button');
  button.type = 'button';
  const image = new Image(64, 64);
  image.src = url;
  image.alt = '';
  button.append(image);
  button.setAttribute('aria-label', `Try the ${name.toLowerCase()} sample`);
  button.addEventListener('click', () => usePicture(url, name));
  find('samples').append(button);
}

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
const effects = choiceField(
  'effect',
  'Effect',
  Object.fromEntries(filters.map(({ id, name }) => [id, name])),
  ({ effect }) => {
    useFilter(String(effect));
    redraw();
    mover.refresh();
  },
);
function switchTo(id: string) {
  useFilter(id);
  effects.show(id);
}
effects.show(current);
find('effects').append(effects.root);

const luck = new Luck();
find('surprise').addEventListener('click', () => {
  const { filter, settings: look } = surprise(filters, luck);
  useLook(filter, look);
});
find('reset').addEventListener('click', () => {
  const filter = filterById(current);
  useLook(filter, defaultsOf(filter));
});
backButton.addEventListener('click', goBack);

const outputName = () => `${pictureName}-${current}`;
/** Runs one way of saving at a time, and shows on its button that it is busy. */
let saving = false;
function saveWith(button: HTMLButtonElement, busyLabel: string, save: () => unknown) {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    if (saving) return;
    saving = true;
    button.textContent = busyLabel;
    tell('');
    try {
      await save();
    } catch (error) {
      tell(`${(error as Error).message}.`);
    }
    button.textContent = label;
    saving = false;
  });
}
const speed = () => Number(settings[current].speed);
saveWith(stillButtons[0], 'Saving…', () => drawing && savePng(drawing, outputName()));
saveWith(stillButtons[1], 'Saving…', () => drawing && saveSvg(drawing, outputName()));
saveWith(motionButtons[0], 'Recording…', () => saveVideo(mover.frames, speed(), outputName()));
saveWith(motionButtons[1], 'Making it…', () => saveGif(mover.frames, speed(), outputName()));
for (const button of stillButtons) button.disabled = true;

useFilter(current);
usePicture(samples[0].url, samples[0].name);
logoPicture().then((picture) => {
  logoRenderer.setPicture(picture);
  logoRenderer.draw(current, logoSettings(current, settings[current]));
});
