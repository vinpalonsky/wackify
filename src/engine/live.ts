import type { Edge } from './edges.ts';
import type { Picture } from './picture.ts';

/** Frames are compared in blocks of this many pixels. Noise averages out in a block, and movement does not. */
const BLOCK = 8;
/** Blocks that change less than this stand still, from 0 to 255. */
const STILL = 3;
/** How much more a block has to change to show completely. */
const RANGE = 10;
/** How much of a new frame shows where nothing moves. */
const CAREFUL = 0.15;

/**
 * Mixes every frame of a camera with the ones before. That removes the noise, which would make
 * the drawing flicker. Where something moves, the new frame shows at once.
 */
export class FrameMixer {
  private kept = new Float32Array(0);

  mix(frame: Picture): Picture {
    const { data, width } = frame;
    if (this.kept.length !== data.length) {
      this.kept = Float32Array.from(data);
      return frame;
    }
    const { kept } = this;
    const parts = this.partsToShow(frame);
    const columns = Math.ceil(width / BLOCK);
    const mixed = new Uint8ClampedArray(data.length);
    for (let y = 0, i = 0; y < frame.height; y++) {
      const row = Math.floor(y / BLOCK) * columns;
      for (let x = 0; x < width; x++) {
        const part = parts[row + Math.floor(x / BLOCK)];
        for (const end = i + 4; i < end; i++) mixed[i] = kept[i] += (data[i] - kept[i]) * part;
      }
    }
    return { ...frame, data: mixed };
  }

  /** For each block, how much of the new frame to show, from CAREFUL to 1. */
  private partsToShow({ data, width, height }: Picture): Float32Array {
    const { kept } = this;
    const columns = Math.ceil(width / BLOCK);
    const rows = Math.ceil(height / BLOCK);
    const change = new Float32Array(columns * rows);
    const count = new Float32Array(columns * rows);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        const block = Math.floor(y / BLOCK) * columns + Math.floor(x / BLOCK);
        change[block] +=
          0.299 * (data[i] - kept[i]) +
          0.587 * (data[i + 1] - kept[i + 1]) +
          0.114 * (data[i + 2] - kept[i + 2]);
        count[block]++;
      }
    }
    const own = change.map((sum, block) =>
      Math.min(1, CAREFUL + Math.max(0, Math.abs(sum / count[block]) - STILL) / RANGE),
    );
    // Blocks beside a moving one follow it, because the movement will reach them next.
    return own.map((part, block) => {
      const [x, y] = [block % columns, Math.floor(block / columns)];
      for (let row = Math.max(0, y - 1); row <= Math.min(rows - 1, y + 1); row++)
        for (let column = Math.max(0, x - 1); column <= Math.min(columns - 1, x + 1); column++)
          part = Math.max(part, own[row * columns + column]);
      return part;
    });
  }
}

/** How far a line can move between two frames and still be the same line, in pixels. */
const REACH = 4;
/** The places around a pixel, nearest first. */
const AROUND = Array.from({ length: (REACH * 2 + 1) ** 2 }, (_, i) => ({
  x: (i % (REACH * 2 + 1)) - REACH,
  y: Math.floor(i / (REACH * 2 + 1)) - REACH,
})).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

/**
 * Remembers where the waves were in the frame before. The edge finder starts each line at its
 * strongest pixel, and with a camera that is another one in every frame, so the waves would jump.
 */
export class LineMemory {
  private width = 0;
  private height = 0;
  /** For each pixel on a line: how far the wave was in its cycle, and where the line was going. */
  private phase = new Float32Array(0);
  private heading = new Float32Array(0);
  private newPhase = new Float32Array(0);
  private newHeading = new Float32Array(0);

  /** Call it before the lines of each frame. */
  start(width: number, height: number) {
    if (width !== this.width || height !== this.height) {
      [this.width, this.height] = [width, height];
      const size = width * height;
      this.newPhase = new Float32Array(size).fill(NaN);
      this.phase = new Float32Array(size);
      this.heading = new Float32Array(size);
      this.newHeading = new Float32Array(size);
    }
    [this.phase, this.newPhase] = [this.newPhase, this.phase];
    [this.heading, this.newHeading] = [this.newHeading, this.heading];
    this.newPhase.fill(NaN);
  }

  /** Turns a line in its earlier direction, and finds the shift that keeps its waves in place. */
  follow(edge: Edge, length: number): { edge: Edge; shift: number } {
    const last = edge.points.length / 2 - 1;
    const waves = edge.closed ? Math.max(2, Math.round(last / length)) : last / length;
    const cycle = (i: number) => (i / last) * waves * 2 * Math.PI;

    const matches: { i: number; before: number }[] = [];
    let sameWay = 0;
    for (let i = 0; i <= last; i += 3) {
      const before = this.findBefore(edge.points[i * 2], edge.points[i * 2 + 1]);
      if (before < 0) continue;
      matches.push({ i, before });
      sameWay += Math.cos(headingAt(edge.points, i) - this.heading[before]);
    }
    const turned = sameWay < 0;
    let [x, y] = [0, 0];
    for (const { i, before } of matches) {
      const difference = this.phase[before] - cycle(turned ? last - i : i);
      x += Math.cos(difference);
      y += Math.sin(difference);
    }
    const shift = matches.length ? Math.atan2(y, x) : 0;
    const line = turned ? { ...edge, points: backwards(edge.points) } : edge;

    for (let i = 0; i <= last; i++) {
      const pixel = this.pixelAt(line.points[i * 2], line.points[i * 2 + 1]);
      if (pixel < 0) continue;
      this.newPhase[pixel] = cycle(i) + shift;
      this.newHeading[pixel] = headingAt(line.points, i);
    }
    return { edge: line, shift: (shift * 180) / Math.PI };
  }

  private pixelAt(x: number, y: number) {
    const [column, row] = [Math.round(x), Math.round(y)];
    const inside = column >= 0 && row >= 0 && column < this.width && row < this.height;
    return inside ? row * this.width + column : -1;
  }

  /** The nearest pixel that was on a line in the frame before, or -1. */
  private findBefore(x: number, y: number) {
    for (const step of AROUND) {
      const pixel = this.pixelAt(x + step.x, y + step.y);
      if (pixel >= 0 && !Number.isNaN(this.phase[pixel])) return pixel;
    }
    return -1;
  }
}

/** The direction of a line, measured over a few points because single ones are shaky. */
function headingAt(points: Float32Array, i: number) {
  const from = Math.max(0, i - 4) * 2;
  const to = Math.min(points.length / 2 - 1, i + 4) * 2;
  return Math.atan2(points[to + 1] - points[from + 1], points[to] - points[from]);
}

function backwards(points: Float32Array): Float32Array {
  const turned = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 2) {
    turned[i] = points[points.length - 2 - i];
    turned[i + 1] = points[points.length - 1 - i];
  }
  return turned;
}
