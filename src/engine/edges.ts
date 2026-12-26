import { blur, onWhite, type Picture } from './picture.ts';

/** A smooth line along the border of a shape, with a point about every pixel. */
export interface Edge {
  /** x, y, x, y, ... */
  points: Float32Array;
  closed: boolean;
  /** Where each point was before the line changed its shape. Left out when it did not change. */
  from?: Float32Array;
}

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

const lastSearch = new WeakMap<Picture, { detail: number; edges: Edge[] }>();

/** Finds the borders of the shapes in a picture. Detail goes from 0 (few) to 100 (many). */
export function findEdges(picture: Picture, detail: number): Edge[] {
  const previous = lastSearch.get(picture);
  if (previous?.detail === detail) return previous.edges;

  const amount = detail / 100;
  const passes = Math.round(mix(8, 1, amount));
  const minContrast = 120 * (12 / 120) ** amount;
  const minLength = Math.max(picture.width, picture.height) * mix(0.12, 0.02, amount);

  const strength = findRidges(picture, passes);
  const edges = joinPixels(strength, picture.width, minContrast)
    .filter((line) => line.length >= minLength)
    .map((line) => smooth(line, picture.width));

  lastSearch.set(picture, { detail, edges });
  return edges;
}

/** For each pixel on the crest of an edge, how much the color changes there (0 to 255). */
function findRidges({ width, height, data, memory }: Picture, passes: number): Float32Array {
  const size = width * height;
  const slopeX = new Float32Array(size);
  const slopeY = new Float32Array(size);
  const change = new Float32Array(size);
  // Blurring flattens edges, so scale the slope back to the original color difference.
  const scale = (Math.sqrt(2 * Math.PI) * Math.sqrt(passes + 0.6)) / 8;

  // Each color has its own edges. A camera leaves no time for that, so it uses the brightness.
  for (let c = 0; c < (memory ? 1 : 3); c++) {
    const raw = new Float32Array(size);
    for (let i = 0; i < size; i++)
      raw[i] = memory
        ? 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
        : onWhite(data, i, c);
    const v = blur(raw, width, height, passes);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const up = i - width;
        const down = i + width;
        const dx = v[up + 1] + 2 * v[i + 1] + v[down + 1] - v[up - 1] - 2 * v[i - 1] - v[down - 1];
        const dy = v[down - 1] + 2 * v[down] + v[down + 1] - v[up - 1] - 2 * v[up] - v[up + 1];
        const total = Math.sqrt(dx * dx + dy * dy) * scale;
        if (total > change[i]) {
          change[i] = total;
          slopeX[i] = dx;
          slopeY[i] = dy;
        }
      }
    }
  }

  const ridges = new Float32Array(size);
  for (let i = width; i < size - width; i++) {
    if (change[i] === 0) continue;
    const ax = Math.abs(slopeX[i]);
    const ay = Math.abs(slopeY[i]);
    let across = slopeX[i] * slopeY[i] > 0 ? width + 1 : width - 1;
    if (ax > 2.414 * ay) across = 1;
    else if (ay > 2.414 * ax) across = width;
    if (change[i] >= change[i - across] && change[i] > change[i + across]) ridges[i] = change[i];
  }
  return ridges;
}

/** Follows the crests from pixel to pixel, starting with the strongest ones. */
function joinPixels(ridges: Float32Array, width: number, minContrast: number): number[][] {
  const weakest = minContrast * 0.4;
  const free = Uint8Array.from(ridges, (value) => (value >= weakest ? 1 : 0));
  const starts: number[] = [];
  ridges.forEach((value, i) => value >= minContrast && starts.push(i));
  starts.sort((a, b) => ridges[b] - ridges[a]);

  // Steps to look at, nearest first, so small gaps are jumped only when needed.
  const steps: { dx: number; dy: number; length: number }[] = [];
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++)
      if (dx || dy) steps.push({ dx, dy, length: Math.hypot(dx, dy) });
  steps.sort((a, b) => a.length - b.length);

  const follow = (start: number, dirX: number, dirY: number): number[] => {
    const line: number[] = [];
    let at = start;
    for (;;) {
      let best = -1;
      let bestScore = -0.3; // Allows square corners but not turning back.
      let bestStep = steps[0];
      for (const step of steps) {
        if (best >= 0 && step.length > 1.5) break;
        const x = (at % width) + step.dx;
        const next = at + step.dy * width + step.dx;
        if (x < 0 || x >= width || !free[next]) continue;
        const straight = (step.dx * dirX + step.dy * dirY) / step.length;
        const score = dirX || dirY ? straight : 1;
        if (step.length > 1.5 && score < 0.7) continue;
        if (score > bestScore) [best, bestScore, bestStep] = [next, score, step];
      }
      if (best < 0) return line;
      free[best] = 0;
      line.push(best);
      at = best;
      dirX = dirX * 0.6 + (bestStep.dx / bestStep.length) * 0.4;
      dirY = dirY * 0.6 + (bestStep.dy / bestStep.length) * 0.4;
      const size = Math.hypot(dirX, dirY) || 1;
      dirX /= size;
      dirY /= size;
    }
  };

  const lines: number[][] = [];
  for (const start of starts) {
    if (!free[start]) continue;
    free[start] = 0;
    const ahead = follow(start, 0, 0);
    const second = ahead[Math.min(3, ahead.length - 1)] ?? start;
    const dx = (start % width) - (second % width);
    const dy = Math.floor(start / width) - Math.floor(second / width);
    const size = Math.hypot(dx, dy) || 1;
    const behind = follow(start, dx / size, dy / size);
    const line = [...behind.reverse(), start, ...ahead];
    // Clear leftovers beside the line so the same border is not drawn twice.
    for (const i of line) for (const step of steps) if (step.length < 1.5) free[i + step.dy * width + step.dx] = 0;
    lines.push(line);
  }
  return lines;
}

/** Removes the pixel staircase and spaces the points evenly. */
function smooth(line: number[], width: number): Edge {
  let points = line.map((i) => [i % width, Math.floor(i / width)]);
  const first = points[0];
  const last = points[points.length - 1];
  const closed = points.length > 12 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 6;
  const count = points.length;

  for (let pass = 0; pass < 6; pass++) {
    points = points.map((point, i) => {
      if (!closed && (i === 0 || i === count - 1)) return point;
      const before = points[(i + count - 1) % count];
      const after = points[(i + 1) % count];
      return [(before[0] + 2 * point[0] + after[0]) / 4, (before[1] + 2 * point[1] + after[1]) / 4];
    });
  }
  if (closed) points.push(points[0]);

  const even: number[] = [points[0][0], points[0][1]];
  let left = 1;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const length = Math.hypot(x1 - x0, y1 - y0);
    let at = left;
    for (; at <= length; at++) even.push(mix(x0, x1, at / length), mix(y0, y1, at / length));
    left = at - length;
  }
  return { points: new Float32Array(even), closed };
}
