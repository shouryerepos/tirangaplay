const assert = require('node:assert/strict');
const test = require('node:test');
const wheel = require('../js/families/wheel-family.js');

test('wheel family exposes 5 unique configs', () => {
  assert.equal(wheel.CONFIGS.length, 5);
  assert.equal(new Set(wheel.CONFIGS.map((c) => c.slug)).size, 5);
  assert.equal(wheel.getConfig('wheel').payoutTable.length, 54);
  assert.equal(wheel.getConfig('plinko').edgePayouts.length, 17);
  assert.equal(wheel.getConfig('plinko').edgePayouts[0], 1000);
});

test('dice odds and limbo chance match 97/x formula', () => {
  const over50 = wheel.diceOdds(50, 'over', 97);
  assert.equal(over50.chance, 50);
  assert.equal(over50.multiplier, 1.94);

  assert.equal(wheel.limboChance(2, 97), 48.5);
  assert.equal(wheel.limboChance(10, 97), 9.7);
});

test('color game settles 3x on matching colour', () => {
  assert.deepEqual(wheel.settleColorWheel(50, 'red', 'red'), { status: 'win', payout: 150 });
  assert.deepEqual(wheel.settleColorWheel(50, 'red', 'blue'), { status: 'loss', payout: 0 });
});
