import type { Drawing } from '../engine/drawing.ts';
import type { Picture } from '../engine/picture.ts';
import type { Luck } from './luck.ts';

interface Shared {
  label: string;
  /** Hides the control while another setting makes it pointless. */
  showWhen?: (settings: Settings) => boolean;
  /** Places the control under "More options". */
  more?: boolean;
  /** Changes only the movement, so the control appears while the drawing moves. */
  motion?: boolean;
}

export interface RangeControl extends Shared {
  kind: 'range';
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Words to show in place of the lowest and the highest number. */
  ends?: [string, string];
}
export interface ColorControl extends Shared {
  kind: 'color';
  value: string;
}
export interface ToggleControl extends Shared {
  kind: 'toggle';
  value: boolean;
}
export interface ChoiceControl<K extends string = string> extends Shared {
  kind: 'choice';
  value: K;
  options: Record<K, string>;
}

/** Words of the user's own. Styles and surprises leave them alone. */
export interface TextControl extends Shared {
  kind: 'text';
  value: string;
  maxLength: number;
}

export type Control = RangeControl | ColorControl | ToggleControl | ChoiceControl | TextControl;
export type Settings = Record<string, number | string | boolean>;
type Controls = Record<string, Control>;
type SettingsOf<C extends Controls> = { [K in keyof C]: C[K]['value'] };

export interface Filter<C extends Controls = Controls> {
  id: string;
  name: string;
  controls: C;
  /**
   * Draws the picture. While it moves, "turn" is the moment of the loop, from 0 to 1, and both
   * ends must look the same. Only filters with a "speed" control move.
   */
  draw(picture: Picture, settings: SettingsOf<C>, turn?: number): Drawing;
  /** Ready-made looks by name. Settings that are left out get their starting value. */
  styles?: Record<string, Partial<SettingsOf<C>>>;
  /**
   * Settings that give the same pattern on a smaller picture. Only filters that are fast enough
   * for a camera have it, because its frames are smaller than other pictures.
   */
  shrink?(settings: SettingsOf<C>, scale: number): SettingsOf<C>;
  /** Random settings for "Surprise me", within limits that always look good. */
  surprise?(luck: Luck): Partial<SettingsOf<C>>;
}

export const range = (
  options: Omit<RangeControl, 'kind' | 'step'> & { step?: number },
): RangeControl => ({ kind: 'range', step: 1, ...options });

export const color = (options: Omit<ColorControl, 'kind'>): ColorControl => ({
  kind: 'color',
  ...options,
});

export const toggle = (options: Omit<ToggleControl, 'kind'>): ToggleControl => ({
  kind: 'toggle',
  ...options,
});

export const choice = <K extends string>(
  options: Omit<ChoiceControl<K>, 'kind' | 'value'> & { value: NoInfer<K> },
): ChoiceControl<K> => ({ kind: 'choice', ...options });

export const text = (options: Omit<TextControl, 'kind'>): TextControl => ({
  kind: 'text',
  ...options,
});

/** Describes a filter. TypeScript works out the settings from the controls. */
export const defineFilter = <C extends Controls>(filter: Filter<C>): Filter<C> => filter;

export const canMove = (filter: Filter) => 'speed' in filter.controls;

export function defaultsOf<C extends Controls>(filter: Filter<C>): SettingsOf<C> {
  return Object.fromEntries(
    Object.entries(filter.controls).map(([key, control]) => [key, control.value]),
  ) as SettingsOf<C>;
}
