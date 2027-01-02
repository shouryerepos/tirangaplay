const assert = require('node:assert/strict');
const test = require('node:test');
const dbl = require('../js/double-ui.js');

test('DOUBLE strip has 28 balanced outcomes (13 Red, 13 Green, 2 Blue) with no adjacent repeats', () => {
  assert.equal(dbl.BASE_STRIP.length, 28);
  const counts = { red: 0, green: 0, blue: 0 };
  for (let i = 0; i < dbl.BASE_STRIP.length; i++) {
    const cur = dbl.BASE_STRIP[i];
    const next = dbl.BASE_STRIP[(i + 1) % dbl.BASE_STRIP.length];
    counts[cur]++;
    assert.notEqual(cur, next, `Adjacent duplicate at ${i}: ${cur}`);
  }
  assert.deepEqual(counts, { red: 13, green: 13, blue: 2 });
});

test('DOUBLE blocks opposite betting (Red + Green) and permits Blue combinations', () => {
  const onlyRed = { red: 1, blue: 0, green: 0 };
  const opp = dbl.canPlaceBets(onlyRed, { green: 1 }, 100);
  assert.equal(opp.ok, false);
  assert.equal(opp.message, 'Opposite betting not allowed');

  const oppCombo = dbl.canPlaceBets(onlyRed, { green: 1, blue: 1 }, 100);
  assert.equal(oppCombo.ok, false);
  assert.equal(oppCombo.reason, 'opposite');

  assert.equal(dbl.canPlaceBets(onlyRed, { blue: 5 }, 100).ok, true);
  assert.equal(dbl.canPlaceBets({ red: 0, blue: 0, green: 0 }, { green: 5, blue: 5 }, 100).ok, true);
  assert.equal(dbl.canPlaceBets({ red: 0, blue: 0, green: 0 }, { red: 50 }, 10).reason, 'balance');
});

test('DOUBLE 3-phase spin profile is C1 continuous, monotonic, and stops exactly at 1.0', () => {
  const t1 = dbl.TIMINGS.ACCEL_MS;
  const t2 = dbl.TIMINGS.CRUISE_MS;
  const t3 = dbl.TIMINGS.DECEL_MS;
  const total = t1 + t2 + t3;

  assert.equal(dbl.evalSpinProgress(0).progress, 0);
  assert.equal(dbl.evalSpinProgress(total).progress, 1);
  assert.equal(dbl.evalSpinProgress(total).phase, 'RESULT');

  // Monotonic progression
  let prev = -1;
  for (let t = 0; t <= total; t += 25) {
    const p = dbl.evalSpinProgress(t).progress;
    assert.ok(p >= prev - 1e-12, `Non-monotonic at t=${t}: ${p} < ${prev}`);
    assert.ok(p <= 1 + 1e-12, `Overshoot at t=${t}: ${p}`);
    prev = p;
  }

  // Velocity continuity across accel->cruise and cruise->decel
  const eps = 0.01;
  const vBeforeT1 = (dbl.evalSpinProgress(t1).progress - dbl.evalSpinProgress(t1 - eps).progress) / eps;
  const vAfterT1 = (dbl.evalSpinProgress(t1 + eps).progress - dbl.evalSpinProgress(t1).progress) / eps;
  assert.ok(Math.abs(vBeforeT1 - vAfterT1) < 1e-4, `Velocity jump at T1: ${vBeforeT1} vs ${vAfterT1}`);

  const vBeforeT2 = (dbl.evalSpinProgress(t1 + t2).progress - dbl.evalSpinProgress(t1 + t2 - eps).progress) / eps;
  const vAfterT2 = (dbl.evalSpinProgress(t1 + t2 + eps).progress - dbl.evalSpinProgress(t1 + t2).progress) / eps;
  assert.ok(Math.abs(vBeforeT2 - vAfterT2) < 1e-4, `Velocity jump at T2: ${vBeforeT2} vs ${vAfterT2}`);
});

test('DOUBLE settles Red x2, Green x2, and Blue x14 accurately', () => {
  assert.deepEqual(dbl.settleRound({ red: 10, blue: 5, green: 0 }, 'red'), {
    winColor: 'red', multiplier: 2, totalStake: 15, stakeOnWinner: 10, payout: 20, won: true
  });
  assert.deepEqual(dbl.settleRound({ red: 10, blue: 5, green: 0 }, 'blue'), {
    winColor: 'blue', multiplier: 14, totalStake: 15, stakeOnWinner: 5, payout: 70, won: true
  });
  assert.deepEqual(dbl.settleRound({ red: 10, blue: 5, green: 0 }, 'green'), {
    winColor: 'green', multiplier: 2, totalStake: 15, stakeOnWinner: 0, payout: 0, won: false
  });
});

test('DOUBLE cryptoRandomIndex stays strictly within [0, max)', () => {
  for (let i = 0; i < 500; i++) {
    const idx = dbl.cryptoRandomIndex(28);
    assert.ok(Number.isInteger(idx) && idx >= 0 && idx < 28);
  }
});
