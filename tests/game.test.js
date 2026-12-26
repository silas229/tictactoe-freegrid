import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, legalMoves, play } from '../src/game.js';
import { samePoint, LINES, hypotheses } from '../src/geometry.js';

const at = (game, point) => {
  const move = legalMoves(game).find(m => samePoint(m, point));
  assert.ok(move, `No legal move at ${JSON.stringify(point)}`);
  return play(game, move.id);
};
const opening = () => at(at(newGame(), { x: 0, y: 0 }), { x: 1, y: 0 });

test('opening suggestions and midpoint positions remain legal', () => {
  assert.equal(legalMoves(newGame()).length, 1);
  const first = at(newGame(), { x: 0, y: 0 });
  assert.equal(legalMoves(first).length, 8);
  const second = at(first, { x: 1, y: 0 });
  assert.ok(legalMoves(second).some(m => samePoint(m, { x: 0.5, y: 0 })));
});

test('suggestions are exactly the union of free grid points', () => {
  const game = opening();
  const moves = legalMoves(game);
  for (const grid of game.grids) {
    for (const point of grid.points) {
      if (game.stones.some(s => samePoint(s, point))) continue;
      assert.ok(moves.some(m => samePoint(m, point)));
    }
  }
  for (const move of moves) {
    assert.ok(game.grids.some(g => g.points.some(p => samePoint(p, move))));
  }
  const next = play(game, moves[0].id);
  assert.deepEqual(next.stones.slice(0, 2), game.stones);
  assert.ok(next.grids.every(g => game.grids.includes(g)));
  assert.throws(() => play(game, 'not-present'), RangeError);
});

test('all eight win lines work for both players', () => {
  for (const player of ['X', 'O']) {
    for (const line of LINES) {
      const grid = hypotheses({ x: 0, y: 0 }, { x: 1, y: 0 })[0];
      const [a, b, c] = line;
      const stones = [a, b].map(i => ({ ...grid.points[i], player }));
      const game = { stones, grids: [grid], turn: player, outcome: null };
      const won = at(game, grid.points[c]);
      assert.equal(won.outcome.winner, player);
      assert.equal(won.outcome.draw, false);
      assert.equal(won.outcome.line.length, 3);
      assert.equal(legalMoves(won).length, 0);
      assert.throws(() => play(won, 'continue'), RangeError);
    }
  }
});

test('a full board without a winning line is a draw', () => {
  const grid = hypotheses({ x: 0, y: 0 }, { x: 1, y: 0 })[0];
  const owners = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
  const game = {
    stones: grid.points.slice(0, 8).map((p, i) => ({ ...p, player: owners[i] })),
    grids: [grid], turn: 'X', outcome: null,
  };
  const finished = at(game, grid.points[8]);
  assert.equal(finished.outcome.draw, true);
  assert.equal(finished.outcome.winner, null);
});

test('a third stone leaves only hypotheses containing all stones', () => {
  let game = at(newGame(), { x: 0, y: 0 });
  game = at(game, { x: 1, y: 0 });
  const third = legalMoves(game)[0];
  game = play(game, third.id);
  for (const grid of game.grids) {
    for (const stone of game.stones) {
      assert.ok(grid.points.some(p => samePoint(p, stone)));
    }
  }
  assert.ok(game.grids.length > 0);
});

test('two stones do not win and earlier states remain immutable', () => {
  const first = at(newGame(), { x: 0, y: 0 });
  const firstSnapshot = JSON.stringify(first);
  const second = at(first, { x: 1, y: 0 });
  assert.equal(first.outcome, null);
  assert.equal(second.outcome, null);
  assert.equal(JSON.stringify(first), firstSnapshot);
  assert.throws(() => play(first, 'start'), RangeError);
});

test('insertion between stones is legal and occupied points are excluded', () => {
  let game = at(newGame(), { x: 0, y: 0 });
  game = at(game, { x: 1, y: 0 });
  assert.ok(legalMoves(game).some(move => samePoint(move, { x: 0.5, y: 0 }))
    || game.grids.some(grid => grid.points.some(point => samePoint(point, { x: 0.5, y: 0 }))));
  game = at(game, { x: 0.5, y: 0 });
  for (const stone of game.stones) {
    assert.equal(legalMoves(game).some(move => samePoint(move, stone)), false);
  }
});

test('32 deterministic paths reach only non-finished states with legal follow-ups', () => {
  for (let seed = 0; seed < 32; seed++) {
    let game = newGame();
    let randomState = seed + 1;
    for (let ply = 0; ply < 9 && !game.outcome; ply++) {
      const before = JSON.stringify(game);
      const moves = legalMoves(game);
      assert.ok(moves.length > 0);
      const previous = game;
      const previousStones = structuredClone(game.stones);
      randomState = (randomState * 1103515245 + 12345) >>> 0;
      game = play(game, moves[randomState % moves.length].id);
      assert.equal(JSON.stringify(previous), before);
      assert.deepEqual(game.stones.slice(0, ply), previousStones);
      assert.equal(game.stones.length, ply + 1);
      assert.notEqual(JSON.stringify(game), before);
      if (!game.outcome) assert.ok(legalMoves(game).length > 0);
    }
    assert.ok(game.outcome);
  }
});

test('the 45-degree experiment preserves insertion and its rules through every opening', () => {
  for (let index = 0; index < 8; index++) {
    const first = play(newGame({ limitRotation: true }), 'start');
    const game = play(first, `opening-${index}`);
    assert.equal(game.grids.length, 14);
    assert.equal(legalMoves(game).length, 37);
    const midpoint = {
      x: game.stones[1].x / 2,
      y: game.stones[1].y / 2,
    };
    const inserted = at(game, midpoint);
    assert.equal(inserted.limitRotation, true);
    assert.ok(inserted.grids.every(grid => game.grids.includes(grid)));
    assert.deepEqual(inserted.stones.slice(0, 2), game.stones);
  }
  assert.equal(legalMoves(opening()).length, 57);
});

test('the 45-degree experiment retains the screenshot edge move that blocks O', () => {
  let game = newGame({ limitRotation: true });
  for (const id of [
    'start', 'opening-3', 'point-70710678-212132034', 'point-70710678-70710678',
  ]) game = play(game, id);
  const right = 'point-212132034-70710678';
  const missed = play(game, 'point-0-141421356');
  assert.equal(play(missed, right).outcome.winner, 'O');
  const blocked = play(game, right);
  assert.equal(blocked.stones.at(-1).player, 'X');
  assert.equal(blocked.outcome, null);
  assert.ok(legalMoves(blocked).every(move => play(blocked, move.id).outcome?.winner !== 'O'));
});
