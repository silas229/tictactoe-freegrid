import { LINES, samePoint } from './geometry.js';
import { legalMoves, play } from './game.js';

const WIN = 100000;
const SEARCH_NODES = 1200;

const asPlayer = (game, player) => game.turn === player ? game : { ...game, turn: player };

function winningMoves(game, player) {
  if (game.stones.filter(stone => stone.player === player).length < 2) return [];
  const state = asPlayer(game, player);
  return legalMoves(state).filter((move) => play(state, move.id).outcome?.winner === player);
}

function lineScore(game) {
  let score = 0;
  const threats = { X: [], O: [] };
  for (const grid of game.grids) {
    const owners = grid.points.map(point =>
      game.stones.find(stone => samePoint(stone, point))?.player);
    for (const indices of LINES) {
      const players = indices.map(index => owners[index]);
      const ours = players.filter((player) => player === 'O').length;
      const theirs = players.filter((player) => player === 'X').length;
      if (!ours) score -= [0, 2, 18, WIN][theirs];
      if (!theirs) score += [0, 2, 18, WIN][ours];
      const player = ours === 2 && !theirs ? 'O' : theirs === 2 && !ours ? 'X' : null;
      if (player) {
        const point = grid.points[indices[players.findIndex(owner => !owner)]];
        if (!threats[player].some(existing => samePoint(existing, point))) {
          threats[player].push(point);
        }
      }
    }
  }
  return score + threats.O.length * 650 - threats.X.length * 800;
}

function evaluate(game) {
  if (game.outcome?.winner === 'O') return WIN;
  if (game.outcome?.winner === 'X') return -WIN;
  if (game.outcome?.draw) return 0;
  return lineScore(game);
}

function orderedStates(game, limit = Infinity) {
  return legalMoves(game)
    .map(move => {
      const next = play(game, move.id);
      return { move, game: next, score: evaluate(next) };
    })
    .sort((a, b) => {
      return game.turn === 'O' ? b.score - a.score : a.score - b.score;
    })
    .slice(0, limit);
}

function search(game, depth, alpha, beta, budget) {
  if (depth === 0 || game.outcome || budget.remaining === 0) return evaluate(game);
  budget.remaining--;
  const maximizing = game.turn === 'O';
  let value = maximizing ? -Infinity : Infinity;
  for (const candidate of orderedStates(game, 12)) {
    const score = search(candidate.game, depth - 1, alpha, beta, budget);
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

function pickScored(candidates, { depth, mistakeRate, random }) {
  const budget = { remaining: SEARCH_NODES };
  const scored = candidates.map((candidate) => ({
    ...candidate,
    score: search(candidate.game, depth - 1, -Infinity, Infinity, budget),
  })).sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  const best = scored[0].score;
  const nearBest = scored.filter((candidate) => candidate.score >= best - 25);
  if (mistakeRate && random() < mistakeRate && scored.length > nearBest.length) {
    return scored[nearBest.length + Math.floor(random() * (scored.length - nearBest.length))].move;
  }
  return nearBest[Math.floor(random() * nearBest.length)].move;
}

/**
 * Selects a legal move for O without mutating the supplied game.
 * @param {import('./game.js').Game} game
 * @param {'easy'|'medium'|'hard'} difficulty
 * @param {{random?: () => number}} [options]
 */
export function chooseBotMove(game, difficulty = 'medium', { random = Math.random } = {}) {
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    throw new RangeError('Unknown bot difficulty.');
  }
  if (game.outcome || game.turn !== 'O') return null;
  const candidates = orderedStates(game);
  if (!candidates.length) throw new Error('The bot has no legal move in an active game.');
  const wins = candidates.filter(candidate => candidate.game.outcome?.winner === 'O');
  if (wins.length) return wins[Math.floor(random() * wins.length)].move;

  // A move can remove a threatening grid without occupying its winning point.
  const safe = candidates.filter(candidate => !winningMoves(candidate.game, 'X').length);
  const missEarlyBlock = difficulty === 'easy' && game.stones.length < 4 && random() < 0.3;
  const missedBlocks = missEarlyBlock ? candidates.filter(candidate => !safe.includes(candidate)) : [];
  const choices = missedBlocks.length ? missedBlocks : safe.length ? safe : candidates;
  if (difficulty === 'easy') return choices[Math.floor(random() * choices.length)].move;
  return pickScored(choices, {
    depth: difficulty === 'medium' ? 2 : 3,
    mistakeRate: difficulty === 'medium' ? 0.1 : 0.035,
    random,
  });
}
