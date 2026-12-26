import type { Control, Filter, Settings } from './filter.ts';

/**
 * The part of a link after the #, with an effect and all its settings. Browsers never send that
 * part to the server. Every setting is written, so that old links keep their look when the
 * starting values change.
 */
export function linkOf(filter: Filter, settings: Settings): string {
  const link = new URLSearchParams({ effect: filter.id });
  for (const [key, { kind }] of Object.entries(filter.controls)) {
    const value = String(settings[key]);
    link.set(key, kind === 'color' ? value.slice(1) : value);
  }
  return `#${link}`;
}

/** The part with the look, when a whole address or message was pasted. Empty when there is none. */
export const findLink = (text: string) => text.match(/#effect=\S+/)?.[0] ?? '';

/** Finds the look in a link, or null when there is none. Links can come from anyone. */
export function readLink(filters: Filter[], hash: string) {
  const link = new URLSearchParams(hash.slice(1));
  const filter = filters.find(({ id }) => id === link.get('effect'));
  if (!filter) return null;
  const settings: Settings = Object.fromEntries(
    Object.entries(filter.controls).map(([key, control]) => [
      key,
      read(control, link.get(key)) ?? control.value,
    ]),
  );
  return { filter, settings };
}

/** The value of a setting, if the control allows it. */
function read(control: Control, value: string | null): Settings[string] | undefined {
  if (value === null) return;
  switch (control.kind) {
    case 'range': {
      const number = parseFloat(value);
      return Number.isNaN(number)
        ? undefined
        : Math.min(control.max, Math.max(control.min, number));
    }
    case 'color':
      return /^[\da-f]{6}$/i.test(value) ? `#${value.toLowerCase()}` : undefined;
    case 'toggle':
      return value === 'true' || (value === 'false' ? false : undefined);
    case 'choice':
      return Object.hasOwn(control.options, value) ? value : undefined;
    case 'text':
      return value.slice(0, control.maxLength);
  }
}
