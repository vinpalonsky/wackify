import { defaultsOf, type Filter, type Settings } from './filter.ts';
import type { Luck } from './luck.ts';

/**
 * A complete look replaces every setting except the movement and the user's own words.
 * Colors that the filter does not use, such as a second ink, are left out.
 */
const complete = (filter: Filter, changes: Partial<Settings>) =>
  Object.fromEntries(
    Object.entries({ ...defaultsOf(filter), ...changes }).filter(
      ([key]) =>
        key in filter.controls &&
        !filter.controls[key].motion &&
        filter.controls[key].kind !== 'text',
    ),
  ) as Settings;

export const styleSettings = (filter: Filter, name: string): Settings =>
  complete(filter, filter.styles?.[name] ?? {});

export function isStyle(filter: Filter, name: string, settings: Settings): boolean {
  return Object.entries(styleSettings(filter, name)).every(
    ([key, value]) => settings[key] === value,
  );
}

/** A random look from one of the filters that know how to make one. */
export function surprise(filters: Filter[], luck: Luck) {
  const filter = luck.pick(filters.filter((candidate) => candidate.surprise));
  return { filter, settings: complete(filter, filter.surprise!(luck)) };
}
