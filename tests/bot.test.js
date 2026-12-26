import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBotMove } from '../src/bot.js';
import { newGame, legalMoves, play } from '../src/game.js';
import { REFERENCE, samePoint } from '../src/geometry.js';

function position(owners, angle = 0) {
  const points = REFERENCE.map(({ x, y }) => ({
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  }));
  return {
    stones: owners.flatMap((player, index) => player ? [{
      x: Math.round(points[index].x * 1e8) / 1e8,
      y: Math.round(points[index].y * 1e8) / 1e8,
      player,
    }] : []),
    grids: [{ id: 'test-grid', points }],
    turn: 'O',
    outcome: null,
  };
}

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} selects legal moves without mutating either board mode`, () => {
    for (const limitRotation of [true, false]) {
      let game = play(newGame({ limitRotation }), 'start');
      for (let turn = 0; turn < 4 && !game.outcome; turn++) {
        const before = structuredClone(game);
        const move = chooseBotMove(game, difficulty, { random: () => 0.5 });
        assert.ok(legalMoves(game).some(candidate => candidate.id === move.id));
        assert.deepEqual(game, before);
        game = play(game, move.id);
        if (!game.outcome) game = play(game, legalMoves(game)[0].id);
      }
    }
  });

  test(`${difficulty} never misses an immediate win, even on a rotated grid`, () => {
    for (const angle of [0, Math.PI / 4]) {
      const game = position(['O', 'O', null, 'X', null, 'X', null, null, 'X'], angle);
      const move = chooseBotMove(game, difficulty, { random: () => 0 });
      assert.equal(play(game, move.id).outcome?.winner, 'O');
    }
  });

  test(`${difficulty} blocks an immediate loss on a rotated grid`, () => {
    const game = position(['X', 'X', null, null, 'O'], Math.PI / 4);
    const move = chooseBotMove(game, difficulty, { random: () => 0.99 });
    assert.ok(samePoint(move, game.grids[0].points[2]));
  });
}

test('medium and hard mistakes never abandon a necessary block', () => {
  const game = position(['X', 'X', null, null, 'O']);
  for (const difficulty of ['medium', 'hard']) {
    const move = chooseBotMove(game, difficulty, { random: () => 0 });
    assert.ok(samePoint(move, game.grids[0].points[2]));
  }
});

test('easy can miss an early block using the injected randomness', () => {
  const game = position(['X', 'X', null, null, 'O']);
  const missed = chooseBotMove(game, 'easy', { random: () => 0 });
  const blocked = chooseBotMove(game, 'easy', { random: () => 0.99 });
  assert.ok(!samePoint(missed, game.grids[0].points[2]));
  assert.ok(samePoint(blocked, game.grids[0].points[2]));
});

test('medium and hard recognise the fork caused by opposite corners', () => {
  const game = position(['X', null, null, null, 'O', null, null, null, 'X'], Math.PI / 4);
  for (const difficulty of ['medium', 'hard']) {
    const move = chooseBotMove(game, difficulty, { random: () => 0.5 });
    assert.ok([1, 3, 5, 7].some(index => samePoint(move, game.grids[0].points[index])));
  }
});

test('medium can make a controlled non-critical mistake without selecting an illegal move', () => {
  const game = position(['X', null, null, null, 'O', null, null, null, 'X']);
  const mistake = chooseBotMove(game, 'medium', { random: () => 0 });
  const tactical = chooseBotMove(game, 'medium', { random: () => 0.5 });
  assert.ok([2, 6].some(index => samePoint(mistake, game.grids[0].points[index])));
  assert.ok([1, 3, 5, 7].some(index => samePoint(tactical, game.grids[0].points[index])));
});

test('blocking can remove a threatening grid without occupying the threatened point', () => {
  for (const limitRotation of [true, false]) {
    let game = newGame({ limitRotation });
    for (const id of ['start', 'opening-0', 'point--100000000--100000000']) {
      game = play(game, id);
    }
    for (const difficulty of ['medium', 'hard']) {
      const move = chooseBotMove(game, difficulty, { random: () => 0.5 });
      assert.notEqual(move.id, 'point-100000000-100000000');
      const blocked = play(game, move.id);
      assert.ok(legalMoves(blocked).every(reply => play(blocked, reply.id).outcome?.winner !== 'X'));
    }
  }
});

test('the bot returns no move for a human turn or a finished game', () => {
  assert.equal(chooseBotMove(newGame()), null);
  const game = position(['O', 'O', null, 'X', null, 'X', null, null, 'X']);
  const won = play(game, legalMoves(game).find(move => samePoint(move, game.grids[0].points[2])).id);
  assert.equal(chooseBotMove({ ...won, turn: 'O' }), null);
});

test('unknown difficulty is rejected instead of silently selecting hard', () => {
  assert.throws(() => chooseBotMove(play(newGame(), 'start'), 'expert'), RangeError);
});
