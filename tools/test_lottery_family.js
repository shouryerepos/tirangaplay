const assert = require('node:assert/strict');
const test = require('node:test');
const lot = require('../js/families/lottery-family.js');

test('lottery family exposes 7 unique configs', () => {
  assert.equal(lot.CONFIGS.length, 7);
  assert.equal(new Set(lot.CONFIGS.map((c) => c.slug)).size, 7);
});

test('wingo colour map and payouts match specification', () => {
  assert.deepEqual(lot.wingoMeta(0), { number: 0, size: 'Small', colors: ['red', 'violet'] });
  assert.deepEqual(lot.wingoMeta(5), { number: 5, size: 'Big', colors: ['green', 'violet'] });
  assert.deepEqual(lot.wingoMeta(3).colors, ['green']);
  assert.deepEqual(lot.wingoMeta(8).colors, ['red']);

  assert.equal(lot.settleWingo('color', 'violet', 100, 0), 450);
  assert.equal(lot.settleWingo('color', 'green', 100, 7), 200);
  assert.equal(lot.settleWingo('number', '5', 100, 5), 900);
  assert.equal(lot.settleWingo('size', 'big', 100, 6), 200);
  assert.equal(lot.settleWingo('color', 'green', 100, 4), 0);
});

test('k3 triple pays 207x and sum/size settle cleanly', () => {
  assert.equal(lot.settleK3('triple', 'any', 10, [4, 4, 4]), 2070);
  assert.equal(lot.settleK3('triple', 'any', 10, [4, 4, 5]), 0);
  assert.equal(lot.settleK3('size', 'small', 50, [1, 2, 3]), 100);
  assert.equal(lot.settleK3('size', 'big', 50, [5, 5, 6]), 100);
});
