/**
 * @typedef {{x: number, y: number}} Point
 * @typedef {{id: string, points: Point[]}} Grid
 */

export const EPSILON = 1e-8;

/** @type {Point[]} */
export const REFERENCE = Array.from({ length: 9 }, (_, index) => ({
  x: index % 3,
  y: Math.floor(index / 3),
}));

/** @type {number[][]} */
export const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const samePoint = (a, b) =>
  !!a &&
  !!b &&
  Number.isFinite(a.x) &&
  Number.isFinite(a.y) &&
  Number.isFinite(b.x) &&
  Number.isFinite(b.y) &&
  Math.hypot(a.x - b.x, a.y - b.y) <= EPSILON;

const pointKey = (p) =>
  `${Math.round(p.x / EPSILON)},${Math.round(p.y / EPSILON)}`;

const sameGrid = (a, b) =>
  a.points.every((point) => b.points.some((p) => samePoint(point, p)));

/**
 * Enumerate every square 3x3 grid compatible with two distinct world points.
 * @param {Point} first
 * @param {Point} second
 * @param {boolean} [limitRotation] Restrict grid axes to 45-degree steps.
 * @returns {Grid[]}
 */
export function hypotheses(first, second, limitRotation = false) {
  if (
    !first ||
    !second ||
    ![first.x, first.y, second.x, second.y].every(Number.isFinite) ||
    samePoint(first, second)
  ) {
    throw new RangeError("Two distinct finite reference points are required.");
  }

  const result = [];
  for (const a of REFERENCE) {
    for (const b of REFERENCE) {
      if (a === b) continue;
      const gx = b.x - a.x;
      const gy = b.y - a.y;
      const wx = second.x - first.x;
      const wy = second.y - first.y;
      const denominator = gx * gx + gy * gy;
      const real = (wx * gx + wy * gy) / denominator;
      const imaginary = (wy * gx - wx * gy) / denominator;
      if (limitRotation) {
        const step = Math.PI / 4;
        const angle = Math.atan2(imaginary, real);
        if (Math.abs(angle - Math.round(angle / step) * step) > EPSILON)
          continue;
      }
      const points = REFERENCE.map((p) => ({
        x: first.x + real * (p.x - a.x) - imaginary * (p.y - a.y),
        y: first.y + imaginary * (p.x - a.x) + real * (p.y - a.y),
      }));
      const grid = { id: points.map(pointKey).sort().join(";"), points };
      if (!result.some((existing) => sameGrid(existing, grid)))
        result.push(grid);
    }
  }
  return result.sort((a, b) => a.id.localeCompare(b.id));
}
