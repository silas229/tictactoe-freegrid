/**
 * @typedef {import('./geometry.js').Point} Point
 * @typedef {{center: Point, scale: number, angle: number}} Camera
 * @typedef {{width: number, height: number}} Viewport
 */

const MAX_SCALE = 180;
const PADDING = 48;

const rotate = (point, angle) => ({
  x: point.x * Math.cos(angle) - point.y * Math.sin(angle),
  y: point.x * Math.sin(angle) + point.y * Math.cos(angle),
});

/** @param {Point} point @param {Camera} camera @param {Viewport} viewport */
export function project(point, camera, viewport) {
  const rotated = rotate(
    {
      x: point.x - camera.center.x,
      y: point.y - camera.center.y,
    },
    camera.angle,
  );
  return {
    x: viewport.width / 2 + rotated.x * camera.scale,
    y: viewport.height / 2 + rotated.y * camera.scale,
  };
}

/** @param {Point} point @param {Camera} camera @param {Viewport} viewport */
export function unproject(point, camera, viewport) {
  const rotated = rotate(
    {
      x: (point.x - viewport.width / 2) / camera.scale,
      y: (point.y - viewport.height / 2) / camera.scale,
    },
    -camera.angle,
  );
  return {
    x: rotated.x + camera.center.x,
    y: rotated.y + camera.center.y,
  };
}

/** @param {Point[]} points @param {Viewport} viewport @returns {Camera} */
export function fitCamera(points, viewport, angle = 0) {
  const rotated = (points.length ? points : [{ x: 0, y: 0 }]).map((point) =>
    rotate(point, angle),
  );
  const xs = rotated.map((point) => point.x);
  const ys = rotated.map((point) => point.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const center = rotate(
    {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
    },
    -angle,
  );
  const scale = Math.min(
    MAX_SCALE,
    Math.max(1, viewport.width - PADDING * 2) / Math.max(1, maxX - minX),
    Math.max(1, viewport.height - PADDING * 2) / Math.max(1, maxY - minY),
  );
  return { center, scale, angle };
}

/** @param {import('./geometry.js').Grid} grid */
export function alignmentAngle(grid, currentAngle) {
  const [first, second] = grid.points;
  const base = -Math.atan2(second.y - first.y, second.x - first.x);
  const quarterTurn = Math.PI / 2;
  return base + Math.round((currentAngle - base) / quarterTurn) * quarterTurn;
}
