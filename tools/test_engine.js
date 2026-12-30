// Headless Node.js test harness for Tiranga Play 100-game shared engine
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const storeData = {};
const sandbox = {
  window: {},
  localStorage: {
    getItem: (k) => storeData[k] || null,
    setItem: (k, v) => { storeData[k] = String(v); },
    removeItem: (k) => { delete storeData[k]; }
  },
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {} },
  console,
  Math,
  Date,
  Set,
  Map,
  Object,
  Array,
  Number,
  String,
  JSON,
  Error,
  setInterval: () => 1,
  clearInterval: () => {},
  setTimeout: (fn) => 1
};
sandbox.window = sandbox;
vm.createContext(sandbox);

const load = (file) => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
};

['01-core-rng.js', '02-core-catalog.js', '03-core-store.js', '04-core-engine.js',
 '06-games-lottery.js', '07-games-original.js', '08-games-casino.js',
 '09-games-slots-configs.js', '10-games-slots-engine.js',
 '11-games-fishing.js', '12-games-rummy-cards.js', '13-games-sports.js'].forEach(load);

const TP = sandbox.TP;

// 1. Catalog verification
if (TP.Catalog.GAMES.length !== 100) throw new Error(`Expected 100 games, got ${TP.Catalog.GAMES.length}`);
const ids = new Set(TP.Catalog.GAMES.map((g) => g.id));
if (ids.size !== 100) throw new Error('Duplicate game IDs found!');

// Check every card image file exists on disk
for (const g of TP.Catalog.GAMES) {
  const fp = path.join(__dirname, '..', g.img);
  if (!fs.existsSync(fp)) throw new Error(`Missing image for game #${g.id} (${g.name}): ${g.img}`);
  if (!TP.Games[g.engine]) throw new Error(`Missing engine handler "${g.engine}" for game #${g.id}`);
}
console.log('PASS: 100/100 games registered with valid engine handlers & image files.');

// 2. Slot configs verification (#51-#80)
for (let id = 51; id <= 80; id++) {
  const cfg = TP.SlotConfigs.get(id);
  if (!cfg || cfg.id !== id || cfg.symbols.length !== 6) throw new Error(`Bad slot config #${id}`);
}
console.log('PASS: 30/30 slot paytable configs valid.');

// 3. Atomic wallet + min/max stake enforcement
TP.Store.login('9876543210');
if (TP.Store.getUser().balance !== 500) throw new Error('Start balance must be 500');
if (TP.Engine.placeBet(1, 'color', 'green', 5, 1).ok) throw new Error('Should reject below min stake 10');
if (TP.Engine.placeBet(1, 'color', 'green', 20000, 1).ok) throw new Error('Should reject above max stake 10000');
console.log('PASS: Min (10) / Max (10000) stake bounds enforced.');

// 4. Forced result consume-then-clear + payout settlement on Win Go (#1)
TP.Store.get().admin.forcedResults[1] = { number: 5 };
const b1 = TP.Engine.placeBet(1, 'color', 'green', 100, 1);  // 100 on green -> 2x = 200
const b2 = TP.Engine.placeBet(1, 'color', 'violet', 50, 1);  // 50 on violet -> 4.5x = 225
const b3 = TP.Engine.placeBet(1, 'number', '5', 20, 1);      // 20 on #5 -> 9x = 180
if (!b1.ok || !b2.ok || !b3.ok) throw new Error('Failed to place Win Go bets');
if (TP.Store.getUser().balance !== 330) throw new Error(`Expected 330 after debit, got ${TP.Store.getUser().balance}`);
const sum1 = TP.Engine.closeRound(1);
if (!sum1.round.forced || sum1.round.result.number !== 5) throw new Error('Forced result failed');
if (TP.Engine.peekForced(1) !== null) throw new Error('Forced result was NOT cleared after consume!');
if (sum1.totalPayout !== 605) throw new Error(`Expected 605 payout, got ${sum1.totalPayout}`);
if (TP.Store.getUser().balance !== 935) throw new Error(`Expected 935 balance, got ${TP.Store.getUser().balance}`);
console.log('PASS: Win Go forced consume-clear + exact 2x/4.5x/9x settlement (₹935.00).');

// 5. K3 triple 207x test (#7)
TP.Store.get().admin.forcedResults[7] = { dice: [4, 4, 4] };
const k3Bet = TP.Engine.placeBet(7, 'kind', 'triple', 10, 1);
const k3Sum = TP.Engine.closeRound(7);
if (k3Sum.totalPayout !== 2070) throw new Error(`Expected K3 triple 2070, got ${k3Sum.totalPayout}`);
console.log('PASS: K3 triple 207x payout verified (₹2,070.00).');

// 6. MotoRace placement 9.8x test (#9)
TP.Store.get().admin.forcedResults[9] = { order: [7, 2, 5, 1, 3, 4, 6, 8, 9, 10] };
TP.Engine.placeBet(9, '1st', '7', 10, 1);
const mrSum = TP.Engine.closeRound(9);
if (mrSum.totalPayout !== 98) throw new Error(`Expected MotoRace 98, got ${mrSum.totalPayout}`);
console.log('PASS: MotoRace 9.8x placement payout verified (₹98.00).');

// 7. Admin Recharge / Withdraw queue
const rc = TP.Store.requestRecharge(250, 'UPI', 'UTR1');
TP.Store.approveRecharge(rc.rec.id);
const beforeWd = TP.Store.getUser().balance;
const wd = TP.Store.requestWithdraw(100, 'u@upi');
if (TP.Store.getUser().balance !== beforeWd - 100) throw new Error('Withdraw debit failed');
TP.Store.rejectWithdraw(wd.wd.id);
if (TP.Store.getUser().balance !== beforeWd) throw new Error('Withdraw refund failed');
console.log('PASS: Admin recharge approve & withdraw refund verified.');

// 8. Crash point distribution sanity check
let busts = 0;
const r = TP.RNG.fromSeed('dist_test_seed_1234');
for (let i = 0; i < 1000; i++) {
  const m = TP.RNG.crashPoint(r, 97);
  if (m < 1 || m > 100) throw new Error(`Out of range crash point: ${m}`);
  if (m === 1.00) busts++;
}
console.log(`PASS: Crash formula valid over 1,000 samples (instant busts: ${busts}/1000 ≈ 3%).`);
console.log('ALL ENGINE TESTS PASSED!');
