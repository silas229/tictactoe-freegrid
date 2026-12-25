import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestMove } from '../src/interaction.js';

const camera = { center: { x: 0, y: 0 }, scale: 100, angle: 0 };
const viewport = { width: 400, height: 400 };
const moves = [{ id: 'a', x: -0.1, y: 0 }, { id: 'b', x: 0.1, y: 0 }];

test('snapping retains the previous selection only for equal distances', () => {
  assert.equal(nearestMove({ x: 200, y: 200 }, moves, camera, viewport, 'b').id, 'b');
  assert.equal(nearestMove({ x: 200, y: 200 }, moves, camera, viewport).id, 'a');
  assert.equal(nearestMove({ x: 211, y: 200 }, moves, camera, viewport, 'a').id, 'b');
});

test('snapping is bounded in screen pixels, including the exact boundary', () => {
  assert.equal(nearestMove({ x: 238, y: 200 }, moves, camera, viewport).id, 'b');
  assert.equal(nearestMove({ x: 238.001, y: 200 }, moves, camera, viewport), null);
  assert.equal(nearestMove({ x: 300, y: 300 }, moves, camera, viewport), null);
  assert.equal(nearestMove({ x: 200, y: 200 }, [], camera, viewport), null);
});

test('snapping uses the rotated camera projection', () => {
  const rotated = { ...camera, angle: Math.PI / 2 };
  assert.equal(nearestMove({ x: 200, y: 210 }, moves, rotated, viewport).id, 'b');
});
