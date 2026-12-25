import { dots } from './dots.ts';
import type { Filter } from './filter.ts';
import { letters } from './letters.ts';
import { pen } from './pen.ts';
import { spiral } from './spiral.ts';
import { waves } from './waves.ts';

/** Every filter in the app, in the order they appear. Add new ones here. */
export const filters: Filter[] = [waves, dots, letters, spiral, pen];

export function filterById(id: string): Filter {
  const filter = filters.find((candidate) => candidate.id === id);
  if (!filter) throw new Error(`There is no filter called "${id}"`);
  return filter;
}
