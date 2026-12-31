const assert = require('node:assert/strict');
const test = require('node:test');
const mines = require('../js/families/mines-family.js');

test('mines family exposes 6 unique configs with valid grid & bomb bounds', () => {
  assert.equal(mines.CONFIGS.length, 6);
  assert.equal(new Set(mines.CONFIGS.map((c) => c.slug)).size, 6);
  for (const c of mines.CONFIGS) {
    assert.equal(c.family, 'mines');
    assert.equal(c.accent, '#8b5cf6');
    const total = c.gridSize * c.gridSize;
    assert.ok(c.minBombs >= 1 && c.maxBombs < total);
  }
});

test('mines multiplier increases strictly with reveals and bombs', () => {
  const m1 = mines.calcMultiplier(25, 3, 1, 97, 1);
  const m2 = mines.calcMultiplier(25, 3, 3, 97, 1);
  const mHard = mines.calcMultiplier(25, 10, 3, 97, 1);
  assert.ok(m1 > 1.0);
  assert.ok(m2 > m1);
  assert.ok(mHard > m2);
  assert.equal(mines.calcMultiplier(25, 3, 23, 97, 1), 0); // impossible reveal count
});

test('diamond rush layer 2 applies boost and board places exact bomb count', () => {
  const dr = mines.getConfig('diamondrush');
  const l1 = mines.multiplierForConfig(dr, 4, 2, 1);
  const l2 = mines.multiplierForConfig(dr, 4, 2, 2);
  assert.ok(l2 > l1);

  const bombs = mines.generateBoard(25, 5, (min, max) => min + ((max - min) >> 1));
  assert.equal(bombs.size, 5);
  assert.equal(mines.getConfig('bombsquad').sequential, true);
});
