import { project } from "./camera.js";

export const SNAP_RADIUS = 28;

/**
 * @param {import('./geometry.js').Point} pointer Screen coordinates.
 * @param {import('./game.js').Move[]} moves
 * @param {import('./camera.js').Camera} camera
 * @param {import('./camera.js').Viewport} viewport
 * @param {string|null} previousId
 * @returns {import('./game.js').Move|null}
 */
export function nearestMove(
  pointer,
  moves,
  camera,
  viewport,
  previousId = null,
) {
  let selected = null;
  let best = SNAP_RADIUS;
  for (const move of moves) {
    const point = project(move, camera, viewport);
    const distance = Math.hypot(point.x - pointer.x, point.y - pointer.y);
    if (distance > SNAP_RADIUS) continue;
    if (
      distance < best - 1e-6 ||
      (Math.abs(distance - best) <= 1e-6 &&
        (move.id === previousId || selected === null))
    ) {
      selected = move;
      best = distance;
    }
  }
  return selected;
}
