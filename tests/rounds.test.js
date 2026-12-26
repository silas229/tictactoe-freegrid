import test from 'node:test';
import assert from 'node:assert/strict';
import * as gameRules from '../src/game.js';
import { chooseBotMove } from '../src/bot.js';
import { winningMoves, secondPlayerWinningMoves, drawingMoves } from './browser/fixtures.js';

const { newGame, play } = gameRules;
const replay = (ids, startingPlayer) =>
  ids.reduce((game, id) => play(game, id), newGame({ startingPlayer }));

test('O can open either board mode and the second player is X', () => {
  for (const limitRotation of [true, false]) {
    const first = play(newGame({ limitRotation, startingPlayer: 'O' }), 'start');
    assert.equal(first.stones[0].player, 'O');
    assert.equal(first.turn, 'X');
    const second = play(first, 'opening-0');
    assert.equal(second.stones[1].player, 'X');
    assert.equal(second.turn, 'O');
    assert.equal(second.limitRotation, limitRotation);
    assert.ok(second.grids.length > 0);
  }
});

test('the loser starts after a win by either player', () => {
  for (const startingPlayer of ['X', 'O']) {
    for (const [ids, winner] of [
      [winningMoves, startingPlayer],
      [secondPlayerWinningMoves, startingPlayer === 'X' ? 'O' : 'X'],
    ]) {
      const game = replay(ids, startingPlayer);
      assert.equal(game.outcome.winner, winner);
      const before = structuredClone(game);
      assert.equal(gameRules.nextStartingPlayer(game), winner === 'X' ? 'O' : 'X');
      assert.deepEqual(game, before);
    }
  }
});

test('a draw switches the starter rather than reusing the previous one', () => {
  for (const startingPlayer of ['X', 'O']) {
    const game = replay(drawingMoves, startingPlayer);
    assert.equal(game.outcome.draw, true);
    assert.equal(gameRules.nextStartingPlayer(game), startingPlayer === 'X' ? 'O' : 'X');
  }
});

test('unfinished and empty games keep their starter on restart', () => {
  for (const startingPlayer of ['X', 'O']) {
    for (const count of [0, 1, 2]) {
      const game = replay(['start', 'opening-0'].slice(0, count), startingPlayer);
      assert.equal(gameRules.nextStartingPlayer(game), startingPlayer);
    }
  }
});

test('every bot level can open as O at the center', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const game = newGame({ startingPlayer: 'O' });
    const move = chooseBotMove(game, difficulty, { random: () => 0.5 });
    assert.equal(move?.id, 'start');
    assert.equal(play(game, move.id).stones[0].player, 'O');
  }
});

test('an invalid starter is rejected', () => {
  assert.throws(() => newGame({ startingPlayer: 'Y' }), RangeError);
});
