// Headless verification for Win Go frontend logic (config.js + rng.js + api.js)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const FIXED_NOW = Date.UTC(2026, 11, 30, 0, 1, 10);
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [FIXED_NOW])); }
  static now() { return FIXED_NOW; }
}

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
  console, Math, Date: FixedDate, Set, Object, Array, Number, String, JSON, Error, Boolean, Uint32Array,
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
  assert.strictEqual(CFG.START_BALANCE, 0);
  assert.strictEqual(CFG.GATEWAY_LIVE, false);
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
  assert.strictEqual(TP.API.getUser().balance, 0);
  await assert.rejects(TP.API.addBalance(100, 'QA'), /Deposits open soon/);
  // Enable the simulated deposit path only for wallet mechanics in this test.
  CFG.GATEWAY_LIVE = true;
  TP.API.getUser().balance = 500;
  await TP.API.addBalance(100, 'QA');
  assert.strictEqual(TP.API.getUser().balance, 600);
  await TP.API.moveSafe(50, 'Vault');
  assert.strictEqual(TP.API.getUser().balance, 550);

  // Verify bet math & payout formula
  assert.strictEqual(TP.Fmt.settleBet({ type: 'color', selection: 'green', stake: 10 }, 5), 14.5);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'color', selection: 'green', stake: 10 }, 1), 19.6);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'color', selection: 'violet', stake: 10 }, 5), 45);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'number', selection: '7', stake: 10 }, 7), 83);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'size', selection: 'big', stake: 10 }, 8), 19.5);
  assert.strictEqual(TP.Fmt.settleBet({ type: 'size', selection: 'small', stake: 10 }, 8), 0);
  let stageRounds = 10;
  assert.strictEqual(TP.Fmt.postUnlockRtp(stageRounds), 1.08);
  for (let i = 0; i < 10; i++) stageRounds = TP.Fmt.decrementPostUnlockRounds(stageRounds);
  assert.strictEqual(stageRounds, 0);
  assert.strictEqual(TP.Fmt.postUnlockRtp(stageRounds), 0.96);
  for (const targetRtp of [1.08, 0.96]) {
    let payoutRatio = 0;
    const ratios = [0, 1.96, 0, 1.96, 0, 1.45, 0, 1.96, 0, 1.96];
    for (let i = 0; i < 10000; i++) {
      const digit = TP.Fmt.selectDigitForRtp(`local-stage-${i}`, ratios, targetRtp);
      payoutRatio += ratios[digit];
    }
    assert.ok(Math.abs(payoutRatio / 10000 - targetRtp) < 0.015);
  }
  stageRounds = TP.Fmt.decrementPostUnlockRounds(stageRounds);
  assert.strictEqual(TP.Fmt.postUnlockRtp(stageRounds), 0.96);

  // Verify 7-day attendance, gift code history, first gift, rebate, missions & wheel
  const attAmt = TP.API.claimDailyCheckIn();
  assert.strictEqual(attAmt, 5);
  assert.strictEqual(TP.API.getUser().balance, 555);
  TP.API.redeemCode('TIRANGA50');
  assert.strictEqual(TP.API.getUser().balance, 605);
  assert.strictEqual(TP.API.getGiftHistory().length, 1);

  // First gift unlocked by the initial deposit -> 30% = ₹30
  assert.strictEqual(TP.API.getFirstGiftInfo().canClaim, true);
  assert.strictEqual(TP.API.claimFirstGift(), 30);

  // Real-time rebate after placing ₹500 bet (0.06% = ₹0.30) + daily mission ₹500 -> ₹2
  await TP.API.placeBet({ mode: 30, type: 'color', selection: 'green', unit: 100, qty: 5, mult: 1 });
  const unlockedWager = TP.API.getWageringInfo();
  assert.strictEqual(unlockedWager.unlocked, true);
  assert.strictEqual(unlockedWager.postUnlockRoundsRemaining, 10);
  assert.strictEqual(unlockedWager.targetRtp, 1.08);
  assert.strictEqual(TP.API.getRebateInfo().claimable, 0.3);
  assert.strictEqual(TP.API.claimRebate(), 0.3);
  assert.strictEqual(TP.API.getRebateInfo().history.length, 1);

  const ms = TP.API.getActivityMissions();
  assert.strictEqual(ms.daily[0].canClaim, true);
  assert.strictEqual(TP.API.claimMission('d_500'), 2);

  // Daily spin wheel works once
  const wh = TP.API.spinInviteWheel();
  assert.ok(wh.reward >= 5);
  assert.strictEqual(TP.API.getWheelInfo().spunToday, true);

  assert.ok(TP.API.getBonusSummary().totalBonus > 85);

  // Aviator persistence, refund, cash-out & turnover rebate check
  const balBeforeAv = TP.API.getUser().balance;
  const av1 = TP.API.createAviatorBet({ roundId: 99, stake: 50, panel: 1 });
  assert.strictEqual(av1.ok, true);
  assert.strictEqual(TP.API.getUser().balance, Math.round((balBeforeAv - 50) * 100) / 100);
  assert.strictEqual(TP.API.refundAviatorBet(av1.bet.id), true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeAv);

  const av2 = TP.API.createAviatorBet({ roundId: 100, stake: 100, panel: 2 });
  assert.strictEqual(TP.API.settleAviatorBet(av2.bet.id, 250, 3.12, 2.50), true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeAv + 150);
  assert.strictEqual(TP.API.getAviatorBets().length, 1);
  // Aviator ₹100 bet should appear in claimable rebate (0.06% -> ₹0.06)
  assert.strictEqual(TP.API.getRebateInfo().claimable, 0.06);

  // Account Hub: depositHistory (+3% VIP bonus), vaultHistory (VL... order), Safe, VIP2 unlock & rewards, stats
  assert.strictEqual(TP.API.getDepositHistory().length, 1);
  assert.strictEqual(TP.API.getVaultHistory().length, 1);
  assert.ok(TP.API.getVaultHistory()[0].orderNo.startsWith('VL'));

  const balBeforeTop = TP.API.getUser().balance;
  const dpRes = await TP.API.addBalance(500, 'Instant', { method: 'Instant', bonusPct: 3 });
  assert.strictEqual(dpRes.bonus, 15);
  assert.strictEqual(TP.API.getUser().balance, balBeforeTop + 515);
  assert.strictEqual(TP.API.getDepositHistory()[0].orderNo.startsWith('TP'), true);

  // Safe transfer in / out
  const sfIn = TP.API.safeTransferIn(200);
  assert.strictEqual(sfIn.safeBalance, 200);
  const sfOut = TP.API.safeTransferOut(50);
  assert.strictEqual(sfOut.safeBalance, 150);

  // Place ₹500 Win Go bet to push total EXP >= 1000 (500 Win Go + 100 Aviator + 500 Win Go = 1100 EXP -> VIP2!)
  await TP.API.placeBet({ mode: 30, type: 'color', selection: 'red', unit: 100, qty: 5, mult: 1 });
  const vip = TP.API.getVipInfo();
  assert.ok(vip.exp >= 1100, `Expected EXP >= 1100, got ${vip.exp}`);
  assert.strictEqual(vip.currentLevel, 2);
  assert.strictEqual(vip.tiers[1].canClaim, true);
  assert.strictEqual(TP.API.claimVipLevelReward(2), 180);
  assert.strictEqual(TP.API.getRebateInfo().rate, 0.0006);
  assert.ok(vip.expLog.length >= 3);

  // Unified game history & stats
  assert.strictEqual(TP.API.getUnifiedGameHistory().length, 3);
  const st = TP.API.getGameStats();
  assert.strictEqual(st.all.totalBets, 3);
  assert.strictEqual(st.wingo.totalBets, 2);
  assert.strictEqual(st.aviator.totalBets, 1);
  assert.strictEqual(TP.API.getNotifications().length, 3);
  assert.strictEqual(TP.API.getCoupons().length, 4);

  // Lucky Jet persistence, refund, cash-out & email OTP login fallback
  const balBeforeLj = TP.API.getUser().balance;
  const lj1 = TP.API.createLuckyJetBet({ roundId: 42, stake: 40, panel: 1 });
  assert.strictEqual(lj1.ok, true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeLj - 40);
  assert.strictEqual(TP.API.refundLuckyJetBet(lj1.bet.id), true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeLj);
  const lj2 = TP.API.createLuckyJetBet({ roundId: 43, stake: 50, panel: 2 });
  assert.strictEqual(TP.API.settleLuckyJetBet(lj2.bet.id, 125, 3.00, 2.50), true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeLj + 75);
  assert.strictEqual(TP.API.getLuckyJetBets().length, 1);
  assert.strictEqual(TP.API.getGameStats().luckyjet.totalBets, 1);
  assert.strictEqual(TP.API.getUnifiedGameHistory().length, 4);

  await TP.API.loginEmail('player@example.com');
  assert.strictEqual(TP.API.getUser().email, 'player@example.com');

  // Verify two separate devices (fresh VM context) see the EXACT same Win Go, Aviator & Lucky Jet fallback state at same UTC timestamp
  const second = {
    window: {},
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    crypto: { getRandomValues: (arr) => crypto.randomFillSync(arr) },
    console, Math, Date: FixedDate, Set, Object, Array, Number, String, JSON, Error, Boolean, Uint32Array,
    setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 1,
    document: { querySelectorAll: () => [] },
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}
  };
  second.window = second;
  vm.createContext(second);
  for (const f of ['config.js', 'rng.js', 'api.js', 'aviator-ui.js', 'luckyjet-ui.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), second, { filename: f });
  }
  const h2 = await second.TP.API.getHistory(30, 1, 10);
  assert.strictEqual(h.items[0].period, h2.items[0].period);
  assert.strictEqual(h.items[0].number, h2.items[0].number);

  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'aviator-ui.js'), 'utf8'), sandbox, { filename: 'aviator-ui.js' });
  const avM1 = sandbox.TP.AviatorUI.getLatestMult();
  const avM2 = second.TP.AviatorUI.getLatestMult();
  assert.strictEqual(avM1, avM2, `Aviator latest mult mismatch: ${avM1} vs ${avM2}`);

  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'luckyjet-ui.js'), 'utf8'), sandbox, { filename: 'luckyjet-ui.js' });
  const ljM1 = sandbox.TP.LuckyJetUI.getLatestMult();
  const ljM2 = second.TP.LuckyJetUI.getLatestMult();
  assert.strictEqual(ljM1, ljM2, `Lucky Jet latest mult mismatch: ${ljM1} vs ${ljM2}`);

  // Mines, Plinko & Limbo unit tests + atomic persistence
  for (const f of ['mines-ui.js', 'plinko-ui.js', 'limbo-ui.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), sandbox, { filename: f });
  }
  assert.ok(sandbox.TP.MinesUI.calcMult(3, 1) > 1.05 && sandbox.TP.MinesUI.calcMult(3, 1) < 1.15);
  assert.ok(sandbox.TP.MinesUI.calcMult(3, 5) > sandbox.TP.MinesUI.calcMult(3, 1));
  assert.strictEqual(sandbox.TP.PlinkoUI.TABLES[16].high[0], 1000);
  assert.strictEqual(sandbox.TP.PlinkoUI.TABLES[16].high.length, 17);
  assert.ok(Math.abs(sandbox.TP.LimboUI.chanceForTarget(2) - 48.5) < 0.01);
  assert.ok(sandbox.TP.LimboUI.fairRoll() >= 1.00);

  const balBeforeArc = TP.API.getUser().balance;
  const mnBet = TP.API.debitArcadeBet({ game: 'mines', title: 'Mines (3 Bombs)', detail: '3 mines', stake: 50 });
  assert.strictEqual(mnBet.ok, true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeArc - 50);
  assert.strictEqual(TP.API.settleArcadeBet(mnBet.bet.id, { payout: 110, multiplier: 2.2, status: 'win', resultText: 'Cashed @ 2.20×' }), true);
  assert.strictEqual(TP.API.getUser().balance, balBeforeArc + 60);

  const pkBet = TP.API.debitArcadeBet({ game: 'plinko', title: 'Plinko (12r)', detail: 'medium', stake: 20 });
  assert.strictEqual(TP.API.settleArcadeBet(pkBet.bet.id, { payout: 40, multiplier: 2, status: 'win', resultText: 'Landed 2×' }), true);

  const lmBet = TP.API.debitArcadeBet({ game: 'limbo', title: 'Limbo (2.00×)', detail: 'Target 2x', stake: 30 });
  assert.strictEqual(TP.API.settleArcadeBet(lmBet.bet.id, { payout: 0, multiplier: 1.12, status: 'loss', resultText: 'Rolled 1.12×' }), true);

  assert.strictEqual(TP.API.getArcadeHistory('mines').length, 1);
  assert.strictEqual(TP.API.getArcadeHistory('plinko').length, 1);
  assert.strictEqual(TP.API.getArcadeHistory('limbo').length, 1);
  const arcStats = TP.API.getGameStats();
  assert.strictEqual(arcStats.mines.totalBets, 1);
  assert.strictEqual(arcStats.plinko.totalBets, 1);
  assert.strictEqual(arcStats.limbo.totalBets, 1);
  assert.strictEqual(TP.API.getUnifiedGameHistory().length, 7);

  console.log('FRONTEND WINGO + ACTIVITY + AVIATOR + LUCKY JET + MINES + PLINKO + LIMBO + ACCOUNT + EMAIL OTP TESTS PASSED!');
})().catch((e) => { console.error(e); process.exit(1); });
