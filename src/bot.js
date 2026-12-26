import { LINES } from './geometry.js';
import { legalMoves, play } from './game.js';

const OTHER = { X: 'O', O: 'X' };
const WIN = 100000;

const asPlayer = (game, player) => game.turn === player ? game : { ...game, turn: player };

function winningMoves(game, player) {
  const state = asPlayer(game, player);
  return legalMoves(state).filter((move) => play(state, move.id).outcome?.winner === player);
}

function lineScore(game) {
  let score = 0;
  for (const grid of game.grids) {
    for (const indices of LINES) {
      const players = indices.map((index) =>
        game.stones.find((stone) =>
          stone.x === grid.points[index].x && stone.y === grid.points[index].y)?.player,
      );
      const ours = players.filter((player) => player === 'O').length;
      const theirs = players.filter((player) => player === 'X').length;
      if (!ours) score -= [0, 2, 18, WIN][theirs];
      if (!theirs) score += [0, 2, 18, WIN][ours];
    }
  }
  return score;
}

function evaluate(game) {
  if (game.outcome?.winner === 'O') return WIN;
  if (game.outcome?.winner === 'X') return -WIN;
  if (game.outcome?.draw) return 0;
  return lineScore(game) +
    winningMoves(game, 'O').length * 650 -
    winningMoves(game, 'X').length * 800;
}

function orderedStates(game, limit = Infinity) {
  return legalMoves(game)
    .map((move) => ({ move, game: play(game, move.id) }))
    .sort((a, b) => {
      const aScore = evaluate(a.game);
      const bScore = evaluate(b.game);
      return game.turn === 'O' ? bScore - aScore : aScore - bScore;
    })
    .slice(0, limit);
}

function search(game, depth, alpha, beta) {
  if (depth === 0 || game.outcome) return evaluate(game);
  const maximizing = game.turn === 'O';
  let value = maximizing ? -Infinity : Infinity;
  for (const candidate of orderedStates(game, 12)) {
    const score = search(candidate.game, depth - 1, alpha, beta);
    if (maximizing) {
      value = Math.max(value, score);
      alpha = Math.max(alpha, value);
    } else {
      value = Math.min(value, score);
      beta = Math.min(beta, value);
    }
    if (beta <= alpha) break;
  }
  return value;
}

function pickScored(game, { depth, mistakeRate = 0, random = Math.random }) {
  const candidates = orderedStates(game);
  const scored = candidates.map((candidate) => ({
    ...candidate,
    score: search(candidate.game, depth - 1, -Infinity, Infinity),
  })).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const best = scored[0].score;
  const nearBest = scored.filter((candidate) => candidate.score >= best - 25);
  if (mistakeRate && random() < mistakeRate && scored.length > nearBest.length) {
    return scored[nearBest.length + Math.floor(random() * (scored.length - nearBest.length))].move;
  }
  return nearBest[Math.floor(random() * nearBest.length)].move;
}

function easyMove(game, random) {
  const wins = winningMoves(game, 'O');
  if (wins.length) return wins[Math.floor(random() * wins.length)];
  const blocks = winningMoves(game, 'X');
  if (blocks.length && (game.stones.length >= 4 || random() > 0.3)) {
    return blocks[Math.floor(random() * blocks.length)];
  }
  const moves = legalMoves(game);
  return moves[Math.floor(random() * moves.length)] ?? null;
}

/**
 * Selects a legal move for O without mutating the supplied game.
 * @param {import('./game.js').Game} game
 * @param {'easy'|'medium'|'hard'} difficulty
 * @param {{random?: () => number}} [options]
 */
export function chooseBotMove(game, difficulty = 'medium', { random = Math.random } = {}) {
  if (game.outcome || game.turn !== 'O') return null;
  if (difficulty === 'easy') return easyMove(game, random);
  if (difficulty === 'medium') return pickScored(game, { depth: 2, mistakeRate: 0.1, random });
  return pickScored(game, {
    depth: game.stones.length < 4 ? 3 : 3,
    mistakeRate: 0.035,
    random,
  });
}
