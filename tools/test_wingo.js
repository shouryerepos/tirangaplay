// Headless verification for Win Go frontend logic (config.js + rng.js + api.js)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const store = {};
const sandbox = {
  window: {},
  localStorage: {
    getItem: (k) => store[k] || null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  crypto: {
    getRandomValues: (arr) => crypto.randomFillSync(arr)
  },
  console, Math, Date, Set, Object, Array, Number, String, JSON, Error, Boolean, Uint32Array,
  setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 1
};
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const f of ['config.js', 'rng.js', 'api.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), sandbox, { filename: f });
}

const TP = sandbox.TP;
const CFG = sandbox.TP_CONFIG;

(async () => {
  assert.strictEqual(CFG.MODES.length, 4);
  assert.strictEqual(CFG.LOCK_SECONDS, 5);
  assert.strictEqual(CFG.COMMIT_SECONDS, 3);

  // Verify parity with server/engine.js math
  const srv = require('../server/engine');
  for (let n = 0; n <= 9; n++) {
    assert.strictEqual(JSON.stringify(TP.Fmt.wingoMeta(n)), JSON.stringify(srv.wingoMeta(n)));
  }
  const slot = Math.floor(Date.UTC(2026, 11, 30, 0, 1, 0) / 1000 / 30);
  assert.strictEqual(TP.Fmt.periodForIndex(30, slot), srv.periodForIndex(30, slot));

  // Verify local history backfill = 500 periods (50 pages of 10)
  const h = await TP.API.getHistory(30, 1, 10);
  assert.strictEqual(h.total, 500);
  assert.strictEqual(h.totalPages, 50);
  assert.strictEqual(h.items.length, 10);

  // Verify chart stats
  const ch = await TP.API.getChart(30, 1, 10);
  assert.strictEqual(ch.stats.count, 100);
  assert.strictEqual(ch.stats.freq.reduce((a, b) => a + b, 0), 100);

  // Verify wallet flow & login
  await TP.API.login('9876543210', '123456');
  assert.strictEqual(TP.API.getUser().balance, 500);
  await TP.API.addDemoCoins(100, 'QA');
  assert.strictEqual(TP.API.getUser().balance, 600);
  await TP.API.moveDemoVault(50, 'Vault');
  assert.strictEqual(TP.API.getUser().balance, 550);

  // Verify bet math & payout formula
  assert.strictEqual(TP.Fmt.settleBet({ type: 'color', selection: 'green', stake: 10 }, 5), 20);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'color', selection: 'violet', stake: 10 }, 5), 45);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'number', selection: '7', stake: 10 }, 7), 90);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'size', selection: 'big', stake: 10 }, 8), 20);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'size', selection: 'small', stake: 10 }, 8), 0);

  // Verify gift code & check-in
  TP.API.claimDailyCheckIn();
  assert.strictEqual(TP.API.getUser().balance, 575);
  TP.API.redeemCode('TIRANGA50');
  assert.strictEqual(TP.API.getUser().balance, 625);

  console.log('FRONTEND WINGO TESTS PASSED!');
})().catch((e) => { console.error(e); process.exit(1); });
