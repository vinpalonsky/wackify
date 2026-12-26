import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { palettes } from '../filters/colors.ts';
import { filters } from '../filters/index.ts';
import { es } from './es.ts';
import { firstLanguage, setLanguage, t } from './language.ts';
import { BRUSHES, COLORS } from './sketch.ts';

/** Every text of the app, wherever it is written. */
function allTexts(): Set<string> {
  const texts = new Set<string>(palettes.map(({ name }) => name));
  for (const { name, controls, styles } of filters) {
    [name, ...Object.keys(styles ?? {})].forEach((text) => texts.add(text));
    for (const control of Object.values(controls)) {
      texts.add(control.label);
      if (control.kind === 'choice') Object.values(control.options).forEach((o) => texts.add(o));
      if (control.kind === 'range') control.ends?.forEach((end) => texts.add(end));
    }
  }
  for (const name of [...Object.keys(COLORS), ...Object.keys(BRUSHES)]) texts.add(name);
  const page = readFileSync('index.html', 'utf8');
  texts.add(page.match(/<title>(.+)<\/title>/)![1]);
  const body = page.slice(page.indexOf('<body>'));
  for (const [, label] of body.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g)) texts.add(label);
  for (const [, text] of body.matchAll(/>([^<>]*[a-z][^<>]*)</gi)) texts.add(text.trim().replace(/\s+/g, ' '));
  // In the code, texts are marked: t('...'), tell('...') and new Error('...').
  for (const file of ['src/main.ts', ...readdirSync('src/ui').map((name) => `src/ui/${name}`)]) {
    if (file.endsWith('.test.ts')) continue;
    const code = readFileSync(file, 'utf8');
    for (const [, text] of code.matchAll(/(?:\b(?:t|tell|Error)\(|NOTHING =)\s*'([^']+)'/g)) texts.add(text);
  }
  texts.delete('Wackify');
  return texts;
}

describe('the texts', () => {
  test('every one has a Spanish version', () => {
    const texts = allTexts();
    expect(texts.size).toBeGreaterThan(140);
    expect([...texts].filter((text) => !(text in es))).toEqual([]);
  });

  test('no Spanish text is left over', () => {
    const texts = allTexts();
    expect(Object.keys(es).filter((text) => !texts.has(text))).toEqual([]);
  });

  test('both versions have the same gaps to fill in', () => {
    const gaps = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [english, spanish] of Object.entries(es)) expect(gaps(spanish)).toEqual(gaps(english));
  });
});

test('starts in the language chosen before, or else in the one of the browser', () => {
  expect(firstLanguage(null, ['es-AR', 'en'])).toBe('es');
  expect(firstLanguage(null, ['en-US', 'es'])).toBe('en');
  expect(firstLanguage(null, ['fr-FR', 'es-ES'])).toBe('es');
  expect(firstLanguage(null, ['fr-FR'])).toBe('en');
  expect(firstLanguage('en', ['es-MX'])).toBe('en');
  expect(firstLanguage('es', ['en-US'])).toBe('es');
  expect(firstLanguage('something else', ['es'])).toBe('es');
});

test('translates, and fills in the gaps', () => {
  setLanguage('es');
  expect(t('Waves')).toBe('Ondas');
  expect(t('{part}% of the original', { part: 40 })).toBe('40% del original');
  setLanguage('en');
  expect(t('Waves')).toBe('Waves');
  expect(t('{part}% of the original', { part: 40 })).toBe('40% of the original');
});
