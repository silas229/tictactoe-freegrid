/**
 * @typedef {{x: number, y: number}} Point
 * @typedef {{id: string, points: Point[]}} Grid
 * @typedef {{x: number, y: number, player: 'X'|'O'}} Stone
 * @typedef {{id: string, x: number, y: number}} Move
 * @typedef {{winner: 'X'|'O'|null, draw: boolean, line: Point[]}} Outcome
 * @typedef {{stones: Stone[], grids: Grid[], turn: 'X'|'O',
 *   outcome: Outcome|null, limitRotation?: boolean}} Game
 */

import { hypotheses, samePoint, LINES, EPSILON } from "./geometry.js";

/**
 * @param {{limitRotation?: boolean, startingPlayer?: 'X'|'O'}} [options]
 * @returns {Game}
 */
export function newGame({ limitRotation = false, startingPlayer = "X" } = {}) {
  if (startingPlayer !== "X" && startingPlayer !== "O") {
    throw new RangeError("The starting player must be X or O.");
  }
  return {
    stones: [],
    grids: [],
    turn: startingPlayer,
    outcome: null,
    limitRotation,
  };
}

/** @param {Game} game @returns {'X'|'O'} */
export function nextStartingPlayer(game) {
  if (game.outcome?.winner) {
    return game.outcome.winner === "X" ? "O" : "X";
  }
  const starter = game.stones[0]?.player ?? game.turn;
  return game.outcome?.draw ? (starter === "X" ? "O" : "X") : starter;
}

/** @param {Game} game @returns {Move[]} */
export function legalMoves(game) {
  if (!game || !Array.isArray(game.stones) || !Array.isArray(game.grids)) {
    throw new RangeError("Invalid game state.");
  }
  if (game.outcome) return [];
  if (game.stones.length === 0) return [{ id: "start", x: 0, y: 0 }];
  if (game.stones.length === 1) {
    return Array.from({ length: 8 }, (_, i) => ({
      id: `opening-${i}`,
      x: Math.cos((i * Math.PI) / 4),
      y: Math.sin((i * Math.PI) / 4),
    }));
  }
  if (game.grids.length === 0) {
    throw new Error("Game state has no compatible grid.");
  }

  const points = [];
  for (const grid of game.grids) {
    for (const point of grid.points) {
      if (game.stones.some((s) => samePoint(s, point))) continue;
      if (!points.some((p) => samePoint(p, point))) points.push(point);
    }
  }
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  return points.map((point) => {
    const x = Math.round(point.x / EPSILON) * EPSILON;
    const y = Math.round(point.y / EPSILON) * EPSILON;
    return {
      id: `point-${Math.round(x * 1e8)}-${Math.round(y * 1e8)}`,
      x,
      y,
    };
  });
}

/**
 * @param {Stone[]} stones
 * @param {Grid[]} grids
 * @returns {Outcome|null}
 */
function outcome(stones, grids) {
  for (const grid of grids) {
    for (const indices of LINES) {
      const line = indices.map((i) => grid.points[i]);
      const owners = line.map(
        (point) => stones.find((s) => samePoint(s, point))?.player,
      );
      if (owners[0] && owners.every((owner) => owner === owners[0])) {
        return { winner: owners[0], draw: false, line };
      }
    }
  }
  return stones.length === 9 ? { winner: null, draw: true, line: [] } : null;
}

/**
 * @param {Game} game
 * @param {string} moveId
 * @returns {Game}
 * @throws {RangeError} If the action is invalid or the game has ended.
 * @throws {Error} If internal grid or game invariants fail.
 */
export function play(game, moveId) {
  const move = legalMoves(game).find((m) => m.id === moveId);
  if (!move) throw new RangeError("This action is not allowed.");

  const stones = [...game.stones, { x: move.x, y: move.y, player: game.turn }];
  let grids;
  if (stones.length === 2) {
    grids = hypotheses(stones[0], stones[1], game.limitRotation);
  } else {
    grids = game.grids.filter((grid) =>
      stones.every((stone) =>
        grid.points.some((point) => samePoint(point, stone)),
      ),
    );
  }
  if (stones.length >= 2 && grids.length === 0) {
    throw new Error("Valid move excluded every compatible grid.");
  }

  const next = {
    stones,
    grids,
    turn: game.turn === "X" ? "O" : "X",
    outcome: outcome(stones, grids),
    limitRotation: game.limitRotation,
  };
  if (!next.outcome && !legalMoves(next).length) {
    throw new Error("Non-terminal game state has no legal follow-up.");
  }
  return next;
}
