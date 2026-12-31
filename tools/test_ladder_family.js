const assert = require('node:assert/strict');
const test = require('node:test');
const ladder = require('../js/families/ladder-family.js');

test('ladder family exposes 5 unique configs with valid steps', () => {
  assert.equal(ladder.CONFIGS.length, 5);
  assert.equal(new Set(ladder.CONFIGS.map((c) => c.slug)).size, 5);
  for (const c of ladder.CONFIGS) {
    assert.equal(c.family, 'ladder');
    assert.equal(c.accent, '#12b76a');
    assert.ok(c.steps >= 1 && c.safePerStep < c.tilesPerStep);
  }
});

test('ladder multiplier curves are strictly increasing and match cliffjump 1.18x', () => {
  for (const c of ladder.CONFIGS) {
    const curve = ladder.multiplierCurve(c);
    assert.equal(curve.length, c.steps);
    for (let i = 1; i < curve.length; i++) {
      assert.ok(curve[i] > curve[i - 1], `${c.slug} step ${i} must increase`);
    }
  }
  const cliff = ladder.getConfig('cliffjump');
  assert.equal(ladder.multiplierCurve(cliff)[0], 1.18);
  assert.equal(ladder.payoutAtStep(cliff, 100, 1), 118);
  assert.equal(ladder.payoutAtStep(cliff, 100, 0), 0);
});
