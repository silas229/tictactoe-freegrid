import test from 'node:test';
import assert from 'node:assert/strict';
import { project, unproject, fitCamera, alignmentAngle } from '../src/camera.js';

test('projection is invertible with translation, rotation and scale', () => {
  const camera = { center: { x: 0.7, y: -0.4 }, scale: 117, angle: 0.37 };
  const viewport = { width: 700, height: 500 };
  const point = { x: 1.2, y: -0.8 };
  const restored = unproject(project(point, camera, viewport), camera, viewport);
  assert.ok(Math.hypot(restored.x - point.x, restored.y - point.y) < 1e-9);
});

test('fitting centers and contains points with room for fixed-size symbols', () => {
  const viewport = { width: 600, height: 500 };
  const points = [{ x: -1, y: -1 }, { x: 1, y: 1 }];
  const camera = fitCamera(points, viewport, Math.PI / 4);
  for (const point of points) {
    const p = project(point, camera, viewport);
    assert.ok(p.x >= 48 && p.x <= 552);
    assert.ok(p.y >= 48 && p.y <= 452);
  }
});

test('small screens contain every point instead of clipping the outer moves', () => {
  const points = [{ x: -2, y: -2 }, { x: 2, y: 2 }];
  const viewport = { width: 120, height: 120 };
  const camera = fitCamera(points, viewport);
  for (const point of points) {
    const p = project(point, camera, viewport);
    assert.ok(p.x >= 48 && p.x <= 72);
    assert.ok(p.y >= 48 && p.y <= 72);
  }
  assert.ok(Number.isFinite(fitCamera([], { width: 0, height: 0 }).scale));
});

test('final grid alignment chooses the closest symmetric orientation', () => {
  const angle = 0.371;
  const grid = { points: [
    { x: 0, y: 0 },
    { x: Math.cos(angle), y: Math.sin(angle) },
  ] };
  for (const current of [0, Math.PI, -Math.PI * 3, 0.7]) {
    const next = alignmentAngle(grid, current);
    assert.ok(Math.abs(next - current) <= Math.PI / 4 + 1e-9);
    assert.ok(Math.abs(Math.sin(2 * (next + angle))) < 1e-9);
  }
});
