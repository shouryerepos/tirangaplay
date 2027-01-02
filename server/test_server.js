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
assert.strictEqual(eng.settleBet({ bet_type: 'color', selection: 'green', stake: 100 }, 5), 145);
assert.strictEqual(eng.settleBet({ bet_type: 'color', selection: 'green', stake: 100 }, 1), 196);
assert.strictEqual(eng.settleBet({ bet_type: 'color', selection: 'violet', stake: 50 }, 5), 225);
assert.strictEqual(eng.settleBet({ bet_type: 'number', selection: '5', stake: 20 }, 5), 180);
assert.strictEqual(eng.settleBet({ bet_type: 'size', selection: 'big', stake: 10 }, 5), 19);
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

// Aviator server engine unit tests
const av = require('./aviator-engine');
assert.strictEqual(av.WAIT_MS, 5000);
assert.strictEqual(av.CRASH_MS, 2600);
assert.strictEqual(av.multAtElapsed(0), 1.00);
assert.ok(av.multAtElapsed(5000) > 2.5 && av.multAtElapsed(5000) < 3.5);
assert.strictEqual(av.durationForCrash(1.00), 0);
assert.ok(av.durationForCrash(2.00) > 3000 && av.durationForCrash(2.00) < 3300);
for (let i = 0; i < 200; i++) {
  const cp = av.genCrashPoint();
  assert.ok(cp >= 1.00 && cp <= av.MAX_MULT, `Crash out of bounds: ${cp}`);
}
const ah1 = av.commitHashFor(36498401, 2.55, 'deadbeef');
assert.strictEqual(ah1.length, 64);
assert.strictEqual(ah1, av.commitHashFor(36498401, 2.55, 'deadbeef'));
assert.notStrictEqual(ah1, av.commitHashFor(36498401, 2.56, 'deadbeef'));
assert.strictEqual(av.maskHandle('PLAYER01'), 'P***1');

console.log('SERVER ENGINE (WINGO + AVIATOR) TESTS PASSED!');
