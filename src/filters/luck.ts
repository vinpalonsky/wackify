/** Picks random values. Tests can pass their own source of numbers to repeat the results. */
export class Luck {
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  pick<T>(options: readonly T[]): T {
    return options[Math.floor(this.random() * options.length)];
  }

  between(min: number, max: number, step = 1): number {
    return min + Math.floor(this.random() * (Math.round((max - min) / step) + 1)) * step;
  }

  /** True this part of the time, from 0 to 1. */
  chance(part: number): boolean {
    return this.random() < part;
  }
}
