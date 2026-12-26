import { palettes, type Palette } from '../filters/colors.ts';
import type { Control, Filter, Settings } from '../filters/filter.ts';
import { t } from './language.ts';

type OnChange = (changes: Settings) => void;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

/** One setting on screen: its element, and a way to show the current value. */
interface Field {
  root: HTMLElement;
  show(value: Settings[string]): void;
}

function rangeField(key: string, control: Control & { kind: 'range' }, change: OnChange): Field {
  const id = `setting-${key}`;
  const output = element('output');
  output.htmlFor.add(id);
  const input = element('input', { type: 'range', id });
  input.min = String(control.min);
  input.max = String(control.max);
  input.step = String(control.step);
  const show = (value: Settings[string]) => {
    const [lowest, highest] = control.ends ?? [];
    const text =
      (value === control.min && lowest && t(lowest)) ||
      (value === control.max && highest && t(highest)) ||
      `${value}${control.unit ?? ''}`;
    input.value = String(value);
    input.setAttribute('aria-valuetext', text);
    output.textContent = text;
    const filled = (Number(value) - control.min) / (control.max - control.min);
    input.style.setProperty('--filled', `${filled * 100}%`);
  };
  input.addEventListener('input', () => {
    show(Number(input.value));
    change({ [key]: Number(input.value) });
  });
  const label = element('label', { htmlFor: id }, t(control.label));
  return { root: element('div', { className: 'range' }, label, output, input), show };
}

function toggleField(key: string, control: Control, change: OnChange): Field {
  const input = element('input', { type: 'checkbox' });
  input.setAttribute('role', 'switch');
  input.addEventListener('change', () => change({ [key]: input.checked }));
  return {
    root: element('label', { className: 'toggle' }, t(control.label), input),
    show: (value) => (input.checked = value === true),
  };
}

function colorField(key: string, control: Control, change: OnChange): Field {
  const input = element('input', { type: 'color' });
  input.addEventListener('input', () => change({ [key]: input.value }));
  return {
    root: element('label', { className: 'color' }, input, t(control.label)),
    show: (value) => (input.value = String(value)),
  };
}

function textField(
  key: string,
  { label, maxLength, value: example }: Control & { kind: 'text' },
  change: OnChange,
): Field {
  const input = element('input', { type: 'text', maxLength, placeholder: example });
  input.autocomplete = 'off';
  input.addEventListener('input', () => change({ [key]: input.value }));
  return {
    root: element('label', { className: 'text' }, t(label), input),
    show: (value) => {
      // Writing the same text again would move the cursor to the end.
      if (input.value !== value) input.value = String(value);
    },
  };
}

/** A row of options where exactly one is picked. */
export function choiceField(
  key: string,
  label: string,
  options: Record<string, string>,
  change: OnChange,
): Field {
  const inputs = Object.entries(options).map(([value, text]) => {
    const input = element('input', { type: 'radio', name: `choice-${key}`, value });
    input.addEventListener('change', () => change({ [key]: value }));
    return { input, item: element('label', {}, input, element('span', {}, t(text))) };
  });
  return {
    root: element(
      'fieldset',
      { className: 'choice' },
      element('legend', {}, label),
      ...inputs.map(({ item }) => item),
    ),
    show: (value) => inputs.forEach(({ input }) => (input.checked = input.value === value)),
  };
}

function fieldFor(key: string, control: Control, change: OnChange): Field {
  switch (control.kind) {
    case 'range':
      return rangeField(key, control, change);
    case 'toggle':
      return toggleField(key, control, change);
    case 'color':
      return colorField(key, control, change);
    case 'text':
      return textField(key, control, change);
    case 'choice':
      return choiceField(key, t(control.label), control.options, change);
  }
}

function paletteButton({ name, ink, ink2, paper }: Palette, change: OnChange) {
  const button = element('button', { type: 'button', className: 'palette', title: t(name) });
  button.setAttribute('aria-label', t(name));
  const wave = (start: number, turn: number) =>
    `M-4 ${20 + start}q6 ${turn} 12 0t12 0 12 0 12 0`;
  button.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke-width="4"><path fill="${paper}" d="M0 0h40v40H0z"/><path stroke="${ink2}" d="${wave(0, 18)}"/><path stroke="${ink}" d="${wave(0, -18)}"/></svg>`;
  button.addEventListener('click', () => change({ colors: 'ink', ink, ink2, paper }));
  return button;
}

/** Builds the controls of a filter. Returns a function that shows new values in them. */
export function buildPanel(root: HTMLElement, filter: Filter, change: OnChange) {
  const motion = element('div', { className: 'group motion' });
  const main = element('div', { className: 'group' });
  const colors = element('fieldset', { className: 'group colors' }, element('legend', {}, t('Colors')));
  colors.append(
    element('div', { className: 'palettes' }, ...palettes.map((p) => paletteButton(p, change))),
  );
  const swatches = element('div', { className: 'swatches' });
  const more = element('div', { className: 'group' });

  const fields = Object.entries(filter.controls).map(([key, control]) => {
    const field = fieldFor(key, control, change);
    if (control.motion) motion.append(field.root);
    else if (control.more) more.append(field.root);
    else if (control.kind === 'color') swatches.append(field.root);
    else if (key === 'colors') colors.append(field.root);
    else main.append(field.root);
    return { key, control, field };
  });
  colors.append(swatches);

  root.replaceChildren(motion, main, colors);
  if (more.childElementCount)
    root.append(element('details', {}, element('summary', {}, t('More options')), more));

  return (settings: Settings, moving: boolean) => {
    motion.hidden = !moving;
    for (const { key, control, field } of fields) {
      field.show(settings[key]);
      field.root.hidden = control.showWhen?.(settings) === false;
    }
  };
}
