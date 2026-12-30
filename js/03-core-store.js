/* =====================================================================
   PART 1 — 03-core-store.js · localStorage Schema & Atomic Wallet
   Tables: users, rounds, bets, transactions, recharges, withdrawals,
   admin (globalRtp, ticker, maintenance, gameConfigs, forcedResults).
   ===================================================================== */
window.TP = window.TP || {};

TP.Store = (function () {
  const KEY = 'tiranga_play_100_v1';
  const START_BAL = 500;

  function makeInitial() {
    return {
      session: { loggedIn: false, userId: 'u_demo' },
      users: [
        { id: 'u_demo', name: 'MEMBER8492', phone: '9876543210', uid: '5119656', vip: 1, balance: START_BAL, blocked: false, inviteCode: 'TIRANGA589', lastLogin: new Date().toISOString().replace('T', ' ').slice(0, 19) },
        { id: 'u_vip2', name: 'AARAV_PRO', phone: '9811002233', uid: '4820114', vip: 3, balance: 2450, blocked: false, inviteCode: 'AARAV777', lastLogin: '2026-12-29 14:20:00' },
        { id: 'u_new3', name: 'PRIYA_K', phone: '9922334455', uid: '6930441', vip: 1, balance: 850, blocked: false, inviteCode: 'PRIYA909', lastLogin: '2026-12-29 12:08:00' }
      ],
      rounds: [],         // { id, gameId, period, seed, result, forced, closedAt }
      bets: [],           // { id, roundId, gameId, userId, type, selection, stake, payout, status, period, createdAt }
      transactions: [
        { id: 'tx_init', userId: 'u_demo', type: 'bonus', label: 'Welcome Balance', amount: START_BAL, balanceAfter: START_BAL, ts: Date.now() }
      ],
      recharges: [
        { id: 'rc_seed1', userId: 'u_vip2', amount: 500, method: 'Virtual Top-Up (Demo)', ref: 'DEMO902184', status: 'pending', ts: Date.now() - 180000 }
      ],
      withdrawals: [
        { id: 'wd_seed1', userId: 'u_new3', amount: 200, dest: 'Demo Vault', status: 'pending', ts: Date.now() - 120000 }
      ],
      activity: { checkIns: [], lastCheckIn: '', claimedTasks: [], redeemedCodes: [] },
      settings: { sound: true, language: 'English', showResultModal: true },
      admin: {
        ticker: 'Welcome to Tiranga Play · 100 playable games · Virtual demo coins only · Daily check-in rewards inside Activity!',
        maintenance: false,
        globalRtp: null,   // null = per-game default, or number 94-97
        gameOverrides: {}, // [gameId]: { enabled, minStake, maxStake, rtp, autoRandom, payoutMap }
        forcedResults: {}  // [gameId]: object (consumed then cleared on close)
      },
      seq: {}              // [gameId]: number
    };
  }

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return makeInitial();
      const p = JSON.parse(raw);
      const base = makeInitial();
      const mergedAdmin = {
        ...base.admin, ...(p.admin || {}),
        gameOverrides: { ...((p.admin && p.admin.gameOverrides) || {}) },
        forcedResults: { ...((p.admin && p.admin.forcedResults) || {}) }
      };
      if (typeof mergedAdmin.ticker === 'string' && /admin gear/i.test(mergedAdmin.ticker)) {
        mergedAdmin.ticker = base.admin.ticker;
      }
      return {
        ...base, ...p,
        session: { ...base.session, ...(p.session || {}) },
        activity: { ...base.activity, ...(p.activity || {}) },
        settings: { ...base.settings, ...(p.settings || {}) },
        admin: mergedAdmin
      };
    } catch { return makeInitial(); }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  }

  function getUser(id) {
    const target = id || state.session.userId;
    return state.users.find((u) => u.id === target) || state.users[0];
  }

  // Atomic wallet debit/credit with full transaction ledger audit
  function atomicAdjust(userId, delta, type, label) {
    const u = getUser(userId);
    if (!u) return { ok: false, msg: 'User not found.' };
    if (u.blocked && delta < 0 && type === 'bet') return { ok: false, msg: 'Account is currently paused.' };
    const amt = Math.round(Number(delta) * 100) / 100;
    if (!Number.isFinite(amt)) return { ok: false, msg: 'Invalid amount.' };
    if (amt < 0 && Math.round((u.balance + amt) * 100) / 100 < 0) {
      return { ok: false, msg: 'Insufficient balance.' };
    }
    u.balance = Math.round((u.balance + amt) * 100) / 100;
    const tx = { id: TP.Fmt.uid('tx'), userId: u.id, type, label, amount: amt, balanceAfter: u.balance, ts: Date.now() };
    state.transactions.unshift(tx);
    if (state.transactions.length > 300) state.transactions.length = 300;
    save();
    return { ok: true, balance: u.balance, tx };
  }

  function debit(amount, label, type, userId) {
    return atomicAdjust(userId, -Math.abs(Number(amount)), type || 'bet', label);
  }
  function credit(amount, label, type, userId) {
    return atomicAdjust(userId, Math.abs(Number(amount)), type || 'win', label);
  }

  function nextPeriod(gameId) {
    const n = (state.seq[gameId] || 100) + 1;
    state.seq[gameId] = n;
    save();
    return `${TP.Fmt.dateStamp()}${String(gameId).padStart(2, '0')}${String(n).padStart(4, '0')}`;
  }

  function getGameOverride(gameId) {
    return state.admin.gameOverrides[gameId] || {};
  }

  function effectiveGame(gameId) {
    const base = TP.Catalog.byId(gameId);
    if (!base) return null;
    const ov = getGameOverride(gameId);
    const rtp = ov.rtp !== undefined && ov.rtp !== null && ov.rtp !== ''
      ? Number(ov.rtp)
      : (state.admin.globalRtp !== null ? Number(state.admin.globalRtp) : base.rtp);
    return {
      ...base,
      enabled: ov.enabled !== undefined ? !!ov.enabled : true,
      minStake: ov.minStake !== undefined ? Number(ov.minStake) : base.minStake,
      maxStake: ov.maxStake !== undefined ? Number(ov.maxStake) : base.maxStake,
      autoRandom: ov.autoRandom !== undefined ? !!ov.autoRandom : true,
      rtp: Math.max(85, Math.min(99, rtp)),
      payoutMap: { ...base.payoutMap, ...(ov.payoutMap || {}) }
    };
  }

  function setGameOverride(gameId, patch) {
    state.admin.gameOverrides[gameId] = { ...(state.admin.gameOverrides[gameId] || {}), ...patch };
    save();
  }

  function requestRecharge(amount, method, ref) {
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10) return { ok: false, msg: 'Minimum amount is ₹10.' };
    const rec = { id: TP.Fmt.uid('rc'), userId: getUser().id, amount: val, method: method || 'Virtual Top-Up (Demo)', ref: ref || `DEMO${Math.floor(100000 + Math.random() * 899999)}`, status: 'pending', ts: Date.now() };
    state.recharges.unshift(rec);
    save();
    return { ok: true, rec };
  }

  function requestWithdraw(amount, dest) {
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10) return { ok: false, msg: 'Minimum amount is ₹10.' };
    const u = getUser();
    if (val > u.balance) return { ok: false, msg: 'Insufficient balance.' };
    const deb = debit(val, `Demo Withdraw (${dest || 'Demo Vault'})`, 'withdraw', u.id);
    if (!deb.ok) return deb;
    const wd = { id: TP.Fmt.uid('wd'), userId: u.id, amount: val, dest: dest || 'Demo Vault', status: 'pending', ts: Date.now() };
    state.withdrawals.unshift(wd);
    save();
    return { ok: true, wd };
  }

  function approveRecharge(id) {
    const r = state.recharges.find((x) => x.id === id);
    if (!r || r.status !== 'pending') return { ok: false, msg: 'Already processed.' };
    r.status = 'approved';
    credit(r.amount, `Recharge Approved (${r.method})`, 'recharge', r.userId);
    save();
    return { ok: true };
  }

  function rejectRecharge(id) {
    const r = state.recharges.find((x) => x.id === id);
    if (!r || r.status !== 'pending') return { ok: false };
    r.status = 'rejected'; save(); return { ok: true };
  }

  function approveWithdraw(id) {
    const w = state.withdrawals.find((x) => x.id === id);
    if (!w || w.status !== 'pending') return { ok: false };
    w.status = 'approved'; save(); return { ok: true };
  }

  function rejectWithdraw(id) {
    const w = state.withdrawals.find((x) => x.id === id);
    if (!w || w.status !== 'pending') return { ok: false };
    w.status = 'rejected';
    credit(w.amount, 'Withdraw Refunded', 'refund', w.userId);
    save(); return { ok: true };
  }

  return {
    START_BAL,
    get: () => state,
    save,
    getUser,
    debit,
    credit,
    atomicAdjust,
    nextPeriod,
    effectiveGame,
    getGameOverride,
    setGameOverride,
    requestRecharge,
    requestWithdraw,
    approveRecharge,
    rejectRecharge,
    approveWithdraw,
    rejectWithdraw,
    login(phone) {
      const u = getUser('u_demo');
      u.phone = (phone || '9876543210').trim();
      u.lastLogin = new Date().toISOString().replace('T', ' ').slice(0, 19);
      state.session.loggedIn = true;
      state.session.userId = u.id;
      save();
    },
    register({ phone, name }) {
      const u = getUser('u_demo');
      u.phone = (phone || '9876543210').trim();
      if (name) u.name = name.trim().toUpperCase().slice(0, 16);
      u.lastLogin = new Date().toISOString().replace('T', ' ').slice(0, 19);
      state.session.loggedIn = true;
      state.session.userId = u.id;
      save();
    },
    logout() { state.session.loggedIn = false; save(); },
    resetAll() { state = makeInitial(); save(); }
  };
})();
