/** Ends closer than this part of the size of a line count as touching. */
const ALMOST_CLOSED = 0.25;
const TINY = 20;

/** Whether a line drawn by hand goes around a shape. Points are x, y, x, y, ... */
export function closesShape(points: number[]): boolean {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i]);
    right = Math.max(right, points[i]);
    top = Math.min(top, points[i + 1]);
    bottom = Math.max(bottom, points[i + 1]);
  }
  const size = Math.hypot(right - left, bottom - top);
  const [endX, endY] = points.slice(-2);
  return size > TINY && Math.hypot(endX - points[0], endY - points[1]) < size * ALMOST_CLOSED;
}

/** A smooth SVG path through the places where the pointer was. */
export function smoothPath(points: number[]): string {
  const [x, y] = points;
  if (points.length < 4) return `M${x} ${y}L${x + 0.01} ${y}`;
  let d = `M${x} ${y}`;
  for (let i = 2; i < points.length - 2; i += 2) {
    const middleX = (points[i] + points[i + 2]) / 2;
    const middleY = (points[i + 1] + points[i + 3]) / 2;
    d += `Q${points[i]} ${points[i + 1]} ${middleX} ${middleY}`;
  }
  const [endX, endY] = points.slice(-2);
  return `${d}L${endX} ${endY}`;
}
