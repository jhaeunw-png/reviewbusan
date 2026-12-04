import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutInterestBubbles } from './interestBubbleLayout.js';

function checkLayout(counts) {
  const words = counts.map((count, id) => ({ id, name: `관광지 ${id}`, count }));
  const before = structuredClone(words);
  const circles = layoutInterestBubbles(words);
  const expected = words.filter(word => Number.isFinite(word.count) && word.count > 0)
    .sort((a, b) => b.count - a.count).slice(0, 20);
  assert.deepEqual(words, before);
  assert.deepEqual(circles.map(word => word.id), expected.map(word => word.id));
  circles.forEach((a, index) => {
    assert.ok(a.radius > 0);
    assert.ok(a.x - a.radius >= 16 - 1e-6);
    assert.ok(a.x + a.radius <= 984 + 1e-6);
    assert.ok(a.y - a.radius >= 160 - 1e-6, 'bridge must remain clear');
    assert.ok(a.y + a.radius <= 384 + 1e-6);
    const areaRatio = a.radius ** 2 / circles[0].radius ** 2;
    assert.ok(Math.abs(areaRatio - a.count / circles[0].count) < 1e-8);
    circles.slice(index + 1).forEach(b => {
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.radius + b.radius + 8 - 1e-6, 'bubbles must not overlap');
    });
  });
  assert.deepEqual(layoutInterestBubbles(words), circles, 'layout must be stable');
}

test('keeps up to 20 ranked bubbles below the bridge with proportional areas', () => {
  for (const counts of [[], [100], [0, -1, NaN, Infinity],
    Array(7).fill(100), Array(20).fill(100),
    Array.from({ length: 35 }, (_, index) => index + 1),
    Array.from({ length: 20 }, (_, index) => 10000 / (index + 1) ** 2),
    [1e12, ...Array(19).fill(1)],
  ]) checkLayout(counts);
});

test('handles different count distributions without losing circles or covering the bridge', () => {
  let seed = 20;
  for (let sample = 0; sample < 25; sample++) {
    const counts = Array.from({ length: 20 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return 1 + seed % 100000;
    });
    checkLayout(counts);
  }
});
