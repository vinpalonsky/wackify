import { es } from './es.ts';

export type Language = 'en' | 'es';

const STORED = 'wackify-language';
let current: Language = 'en';

/** The language chosen in an earlier visit, or the first one of the browser that the app knows. */
export function firstLanguage(chosen: string | null, browser: readonly string[]): Language {
  const known = (name: string | null): name is Language => name === 'en' || name === 'es';
  if (known(chosen)) return chosen;
  return browser.map((name) => name.slice(0, 2).toLowerCase()).find(known) ?? 'en';
}

export const setLanguage = (language: Language) => void (current = language);

/** A text in the current language. Texts are written in English, and es.ts has the Spanish. */
export function t(text: string, values: Record<string, string | number> = {}): string {
  const translated = current === 'es' ? (es[text] ?? text) : text;
  return translated.replace(/\{(\w+)\}/g, (gap, name) => String(values[name] ?? gap));
}

// Browsers can forbid storing anything. The switch still works then, until the page closes.
export function rememberedLanguage(): string | null {
  try {
    return localStorage.getItem(STORED);
  } catch {
    return null;
  }
}
export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(STORED, language);
  } catch {
    // Nothing else to do.
  }
}

/** Finds the texts written in the page itself. Returns a way to show them in the current language. */
export function pageTexts(root: HTMLElement): () => void {
  const show: (() => void)[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const [, before, words, after] = node.data.match(/^(\s*)([^]*?)(\s*)$/)!;
    const text = words.replace(/\s+/g, ' ');
    const place = node;
    if (text) show.push(() => (place.data = before + t(text) + after));
  }
  for (const attribute of ['aria-label', 'placeholder'])
    for (const element of root.querySelectorAll(`[${attribute}]`)) {
      const text = element.getAttribute(attribute)!;
      show.push(() => element.setAttribute(attribute, t(text)));
    }
  return () => show.forEach((update) => update());
}
