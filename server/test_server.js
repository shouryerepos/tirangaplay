// Headless unit tests for server/engine.js (no PostgreSQL required)
const assert = require('assert');
const eng = require('./engine');

assert.strictEqual(eng.MODES.length, 4);
assert.strictEqual(eng.LOCK_SECONDS, 5);
assert.strictEqual(eng.COMMIT_SECONDS, 3);

// Color & size mapping
assert.deepStrictEqual(eng.wingoMeta(0).colors, ['red', 'violet']);
assert.strictEqual(eng.wingoMeta(0).size, 'Small');
assert.deepStrictEqual(eng.wingoMeta(5).colors, ['green', 'violet']);
assert.strictEqual(eng.wingoMeta(5).size, 'Big');
assert.deepStrictEqual(eng.wingoMeta(7).colors, ['green']);
assert.deepStrictEqual(eng.wingoMeta(8).colors, ['red']);

// Payout settlement
assert.strictEqual(eng.settleBet({ bet_type: 'color', selection: 'green', stake: 100 }, 5), 200);
assert.strictEqual(eng.settleBet({ bet_type: 'color', selection: 'violet', stake: 50 }, 5), 225);
assert.strictEqual(eng.settleBet({ bet_type: 'number', selection: '5', stake: 20 }, 5), 180);
assert.strictEqual(eng.settleBet({ bet_type: 'size', selection: 'big', stake: 10 }, 5), 20);
assert.strictEqual(eng.settleBet({ bet_type: 'size', selection: 'small', stake: 10 }, 5), 0);

// Commit hash determinism (SHA-256)
const h1 = eng.commitHashFor(30, '202612301000500001', 7, 'abc');
assert.strictEqual(h1.length, 64);
assert.strictEqual(h1, eng.commitHashFor(30, '202612301000500001', 7, 'abc'));
assert.notStrictEqual(h1, eng.commitHashFor(30, '202612301000500001', 8, 'abc'));

// Period format consistency across modes
const slot = Math.floor(Date.UTC(2026, 11, 30, 0, 1, 0) / 1000 / 30);
assert.strictEqual(eng.periodForIndex(30, slot), '202612301000500003');

// Trend stats sanity
const rows = [{ number: 5 }, { number: 5 }, { number: 0 }, { number: 9 }, { number: 5 }];
const st = eng.computeStats(rows);
assert.strictEqual(st.freq[5], 3);
assert.strictEqual(st.maxCons[5], 2);
assert.strictEqual(st.missing[5], 0);
assert.strictEqual(st.missing[0], 2);

console.log('SERVER ENGINE TESTS PASSED!');
