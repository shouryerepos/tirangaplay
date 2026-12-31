const assert = require('node:assert/strict');
const test = require('node:test');
const crash = require('../js/families/crash-family.js');

test('crash family exposes 7 unique configs with valid stakes', () => {
  assert.equal(crash.CONFIGS.length, 7);
  const slugs = new Set(crash.CONFIGS.map((c) => c.slug));
  assert.equal(slugs.size, 7);
  for (const c of crash.CONFIGS) {
    assert.equal(c.family, 'crash');
    assert.equal(c.accent, '#ff8a1f');
    assert.ok(c.minStake >= 10 && c.maxStake >= c.minStake);
    assert.ok(c.rtp >= 94 && c.rtp <= 98);
  }
});

test('crash math enforces 3% instant bust and bounds', () => {
  const cfg = crash.getConfig('aviator');
  assert.equal(crash.crashPointFromUnit(0.01, cfg), 1.0);
  assert.equal(crash.crashPointFromUnit(0.029, cfg), 1.0);
  const mid = crash.crashPointFromUnit(0.5, cfg);
  assert.ok(mid > 1.01 && mid <= cfg.maxMult);
  assert.equal(crash.crashPointFromUnit(0.999999, cfg), cfg.maxMult);
});

test('crash settleBet pays valid cashout and loses at/above crash point', () => {
  const cfg = crash.getConfig('jetrush');
  assert.equal(cfg.roundMs, 5000);
  assert.equal(crash.settleBet(5, 2, 5, cfg).ok, false);
  const win = crash.settleBet(100, 2.5, 4.0, cfg);
  assert.equal(win.status, 'win');
  assert.equal(win.payout, 250);
  const loss = crash.settleBet(100, 4.0, 4.0, cfg);
  assert.equal(loss.status, 'loss');
  assert.equal(loss.payout, 0);
  assert.equal(crash.settleBet(100, 1.5, 1.0, cfg).status, 'loss');
});
