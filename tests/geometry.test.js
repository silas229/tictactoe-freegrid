import test from 'node:test';
import assert from 'node:assert/strict';
import { hypotheses, samePoint, REFERENCE } from '../src/geometry.js';

test('each ordered reference assignment is geometrically represented', () => {
  for (const angle of [0, Math.PI / 4, 0.371]) {
    const transform = ({ x, y }) => ({
      x: 4 + 2.3 * (x * Math.cos(angle) - y * Math.sin(angle)),
      y: -7 + 2.3 * (x * Math.sin(angle) + y * Math.cos(angle)),
    });
    const expected = REFERENCE.map(transform);
    for (let a = 0; a < 9; a++) {
      for (let b = 0; b < 9; b++) {
        if (a === b) continue;
        const grids = hypotheses(expected[a], expected[b]);
        assert.ok(grids.some(grid =>
          expected.every(point => grid.points.some(p => samePoint(p, point)))));
        assert.equal(new Set(grids.map(grid => grid.id)).size, grids.length);
      }
    }
  }
});

test('coincident and non-finite reference points are rejected', () => {
  assert.throws(() => hypotheses({ x: 0, y: 0 }, { x: 0, y: 0 }), RangeError);
  assert.throws(() => hypotheses({ x: NaN, y: 0 }, { x: 1, y: 0 }), RangeError);
  assert.throws(() => hypotheses({ x: Infinity, y: 0 }, { x: 1, y: 0 }), RangeError);
});

test('hypotheses are geometrically deduplicated and rows use reference order', () => {
  const grids = hypotheses({ x: 0, y: 0 }, { x: 1, y: 0 });
  assert.ok(grids.length <= 72);
  for (const grid of grids) {
    assert.equal(grid.points.length, 9);
    assert.equal(grid.id, [...grid.id.split(';')].sort().join(';'));
  }
});
