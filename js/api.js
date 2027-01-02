/* =====================================================================
   Tiranga Play · Win Go — Unified Dual-Mode Client API Adapter
   - LIVE SERVER MODE: When TP_CONFIG.API_BASE is set (Render + Neon),
     talks to REST + SSE (/api/wingo/*).
   - LOCAL WALL-CLOCK MODE: When API_BASE is empty (''), runs continuous
     UTC-aligned 30s/60s/180s/300s rounds in localStorage with automatic
     history backfill (500 rounds/mode), lock @5s, hidden commit @3s,
     reveal & atomic bet settlement @0s!
   ===================================================================== */
window.TP = window.TP || {};

TP.API = (function () {
  const STORE_KEY = 'tiranga_wingo_v2';
  const HISTORY_CAP = 500;
  const BASE = (TP_CONFIG.API_BASE || '').replace(/\/+$/, '');
  const isLive = BASE.length > 0;

  const listeners = { tick: new Set(), reveal: new Set(), wallet: new Set() };
  let serverOffsetMs = 0;
  let sse = null;
  let ticker = null;
  let liveStateCache = {};     // mode -> latest state from server
  let lastLocalSlots = {};     // mode -> last revealed slotIndex
  let committedHidden = {};    // `${mode}:${slotIndex}` -> { number, hash } (NOT shown to UI!)

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.user && p.history) return p;
      }
    } catch { /* ignore */ }
    return {
      session: { loggedIn: false, token: '' },
      user: {
        id: 'u_preview',
        uid: '5841920',
        phone: '',
        name: 'PLAYER01',
        balance: Number(TP_CONFIG.START_BALANCE) || 0,
        postUnlockRoundsRemaining: 0,
        postUnlockStageInitialized: false,
        inviteCode: '',
        referredBy: '',
        referrals: [],
        vip: 1
      },
      ticker: 'Real money gaming · 18+ only · Automatic 30s / 1m / 3m / 5m rounds',
      settings: { sound: true },
      activity: { lastCheckIn: '', checkIns: [], redeemedCodes: [] },
      bets: [],          // newest first
      transactions: [],
      history: {}        // [mode]: [{ period, slotIndex, number, size, colors, ball, hash, closedAt }]
    };
  }

  let local = loadLocal();
  function saveLocal() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(local)); } catch { /* quota */ }
  }
  if (local.historySyncVer !== 'v2_utc_sync') {
    local.history = {};
    local.aviatorHistory = [];
    local.historySyncVer = 'v2_utc_sync';
    saveLocal();
  }

  if (typeof TP.Sound !== 'undefined') TP.Sound.setEnabled(local.settings.sound !== false);

  function nowMs() { return Date.now() + serverOffsetMs; }
  function emit(evt, payload) {
    listeners[evt].forEach((fn) => { try { fn(payload); } catch { /* */ } });
  }

  async function http(path, opts) {
    const headers = { 'Content-Type': 'application/json', ...(opts && opts.headers) };
    if (local.session.token) headers.Authorization = `Bearer ${local.session.token}`;
    const res = await fetch(`${BASE}${path}`, { credentials: 'include', ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // ---------- Continuous Wall-Clock Local Engine ----------
  function localRoundNumber(mode, slotIndex) {
    const seed = `wingo_local_v2:${mode}:${slotIndex}`;
    const randomDigit = () => TP.RNG.pickDigitFromSeed(seed);
    if (!local.user.postUnlockStageInitialized) return randomDigit();

    const period = TP.Fmt.periodForIndex(mode, slotIndex);
    const bets = local.bets.filter((bet) =>
      bet.status === 'pending'
      && Number(bet.mode) === Number(mode)
      && bet.period === period
    );
    const totalStake = bets.reduce((sum, bet) => sum + Number(bet.stake), 0);
    if (totalStake <= 0) return randomDigit();

    const liabilities = Array.from({ length: 10 }, (_, result) =>
      bets.reduce((sum, bet) => sum + TP.Fmt.settleBet(bet, result), 0) / totalStake
    );
    return TP.Fmt.selectDigitForRtp(
      seed,
      liabilities,
      TP.Fmt.postUnlockRtp(local.user.postUnlockRoundsRemaining)
    );
  }

  function ensureLocalHistory(mode) {
    const curSlot = Math.floor(nowMs() / 1000 / mode);
    const arr = local.history[mode] || [];
    const lastSettledSlot = curSlot - 1;

    if (!arr.length) {
      // Seed 500 historical periods cleanly (oldest -> newest, then reverse)
      const seeded = [];
      for (let s = lastSettledSlot - HISTORY_CAP + 1; s <= lastSettledSlot; s++) {
        const period = TP.Fmt.periodForIndex(mode, s);
        const number = TP.RNG.pickDigitFromSeed(`wingo_local_v2:${mode}:${s}`);
        const meta = TP.Fmt.wingoMeta(number);
        seeded.push({
          period,
          slotIndex: s,
          number,
          size: meta.size,
          colors: meta.colors,
          ball: meta.ball,
          hash: TP.RNG.fakeHash(`h:${mode}:${s}:${number}`),
          closedAt: (s + 1) * mode * 1000
        });
      }
      local.history[mode] = seeded.reverse();
      lastLocalSlots[mode] = lastSettledSlot;
      saveLocal();
      return;
    }

    const newestSlot = arr[0].slotIndex;
    if (lastSettledSlot > newestSlot) {
      const start = Math.max(newestSlot + 1, lastSettledSlot - HISTORY_CAP + 1);
      for (let s = start; s <= lastSettledSlot; s++) {
        const key = `${mode}:${s}`;
        const com = committedHidden[key];
        const number = com ? com.number : localRoundNumber(mode, s);
        const hash = com ? com.hash : TP.RNG.fakeHash(`h:${mode}:${s}:${number}`);
        delete committedHidden[key];
        const period = TP.Fmt.periodForIndex(mode, s);
        const meta = TP.Fmt.wingoMeta(number);
        const rec = { period, slotIndex: s, number, size: meta.size, colors: meta.colors, ball: meta.ball, hash, closedAt: (s + 1) * mode * 1000 };
        arr.unshift(rec);
        settleLocalBets(mode, rec);
      }
      if (arr.length > HISTORY_CAP) arr.length = HISTORY_CAP;
      local.history[mode] = arr;
      saveLocal();
    }
    lastLocalSlots[mode] = lastSettledSlot;
  }

  function settleLocalBets(mode, roundRec) {
    let won = 0;
    let lost = 0;
    let totalPayout = 0;
    let touched = false;
    let userRoundSettled = false;
    for (const b of local.bets) {
      if (b.status === 'pending' && Number(b.mode) === Number(mode) && b.period === roundRec.period) {
        const payout = TP.Fmt.settleBet(b, roundRec.number);
        b.payout = payout;
        b.resultNumber = roundRec.number;
        b.resultSize = roundRec.size;
        b.resultColors = roundRec.colors;
        b.resultBall = roundRec.ball;
        b.status = payout > 0 ? 'win' : 'loss';
        touched = true;
        userRoundSettled = true;
        if (payout > 0) {
          won++;
          totalPayout = Math.round((totalPayout + payout) * 100) / 100;
          local.user.balance = Math.round((local.user.balance + payout) * 100) / 100;
          local.transactions.unshift({
            id: TP.Fmt.uid('tx'),
            type: 'win',
            label: `WinGo ${TP.Fmt.modeInfo(mode).short} Win · ${b.period.slice(-5)}`,
            amount: payout,
            balanceAfter: local.user.balance,
            ts: Date.now()
          });
        } else {
          lost++;
        }
      }
    }
    if (userRoundSettled && Number(local.user.postUnlockRoundsRemaining) > 0) {
      local.user.postUnlockRoundsRemaining = TP.Fmt.decrementPostUnlockRounds(local.user.postUnlockRoundsRemaining);
    }
    if (touched) {
      if (local.transactions.length > 300) local.transactions.length = 300;
      saveLocal();
      emit('wallet', local.user.balance);
    }
    emit('reveal', { mode, round: roundRec, mySummary: (won || lost) ? { won, lost, totalPayout } : null });
  }

  function localSnapshot(mode) {
    ensureLocalHistory(mode);
    const nowSec = Math.floor(nowMs() / 1000);
    const slotIndex = Math.floor(nowSec / mode);
    const endSec = (slotIndex + 1) * mode;
    const secondsLeft = Math.max(0, endSec - nowSec);
    const period = TP.Fmt.periodForIndex(mode, slotIndex);
    const hist = local.history[mode] || [];
    const key = `${mode}:${slotIndex}`;

    // Commit hidden result internally at <= 3s left (UTC clock-synced in offline preview; real secret crypto RNG lives on backend server!)
    if (secondsLeft <= TP_CONFIG.COMMIT_SECONDS && !committedHidden[key]) {
      const n = localRoundNumber(mode, slotIndex);
      committedHidden[key] = { number: n, hash: TP.RNG.fakeHash(`c:${mode}:${slotIndex}:${n}`) };
    }

    return {
      mode,
      period,
      secondsLeft,
      locked: secondsLeft <= TP_CONFIG.LOCK_SECONDS,
      committed: Boolean(committedHidden[key]),
      commitHash: committedHidden[key] ? committedHidden[key].hash : null,
      last5: hist.slice(0, 5),
      serverTime: nowMs(),
      source: 'preview'
    };
  }

  // ---------- Unified Ticker / SSE ----------
  function connectSSE() {
    if (!isLive || sse) return;
    try {
      sse = new EventSource(`${BASE}/api/wingo/stream`);
      sse.addEventListener('state', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.serverTime) serverOffsetMs = data.serverTime - Date.now();
          if (data.modes) {
            for (const st of data.modes) liveStateCache[st.mode] = { ...st, source: 'live' };
          }
          emit('tick', liveStateCache);
        } catch { /* ignore */ }
      });
      sse.addEventListener('reveal', (e) => {
        try {
          const data = JSON.parse(e.data);
          emit('reveal', data);
          // Refresh wallet when a round settles
          if (local.session.token) refreshUser().catch(() => {});
        } catch { /* ignore */ }
      });
      sse.onerror = () => {
        try { sse.close(); } catch { /* */ }
        sse = null;
        setTimeout(() => { if (isLive) connectSSE(); }, 4000);
      };
    } catch { /* fallback polling handles updates */ }
  }

  function startSync() {
    if (ticker) return;
    TP_CONFIG.MODES.forEach((m) => { if (!isLive) ensureLocalHistory(m.id); });
    if (isLive) connectSSE();

    ticker = setInterval(() => {
      if (isLive) {
        // Interpolate live countdown cleanly between SSE updates
        const out = {};
        for (const m of TP_CONFIG.MODES) {
          const cached = liveStateCache[m.id];
          const nowSec = Math.floor(nowMs() / 1000);
          const slotIndex = Math.floor(nowSec / m.id);
          const secondsLeft = Math.max(0, (slotIndex + 1) * m.id - nowSec);
          out[m.id] = cached
            ? { ...cached, secondsLeft, locked: secondsLeft <= TP_CONFIG.LOCK_SECONDS, source: 'live' }
            : { mode: m.id, period: TP.Fmt.periodForIndex(m.id, slotIndex), secondsLeft, locked: secondsLeft <= TP_CONFIG.LOCK_SECONDS, last5: [], source: 'live' };
        }
        emit('tick', out);
      } else {
        const out = {};
        for (const m of TP_CONFIG.MODES) {
          const prev = lastLocalSlots[m.id];
          const snap = localSnapshot(m.id);
          out[m.id] = snap;
          if (prev !== undefined && lastLocalSlots[m.id] > prev) {
            // settleLocalBets already emitted reveal
          }
        }
        emit('tick', out);
      }
    }, 1000);
  }

  // ---------- Public Methods ----------
  async function exchangeClerkSession(clerkJwt) {
    if (!isLive) throw new Error('Live API_BASE is not configured.');
    const data = await http('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ token: clerkJwt || undefined }),
      headers: clerkJwt ? { Authorization: `Bearer ${clerkJwt}` } : {}
    });
    // Store NO session token in localStorage — rely strictly on httpOnly cookie
    local.session = { loggedIn: true, token: '', mode: 'clerk' };
    if (data && data.user) {
      local.user = {
        ...local.user,
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || (data.user.email ? data.user.email.split('@')[0].toUpperCase() : local.user.name),
        balance: Number(data.user.balance ?? local.user.balance)
      };
    }
    saveLocal();
    emit('wallet', local.user.balance);
    return local.user;
  }

  async function loginEmail(email, opts) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (isLive && opts && opts.clerkJwt) {
      return exchangeClerkSession(opts.clerkJwt);
    }
    const cleanPhone = opts && opts.phone ? String(opts.phone).trim().slice(0, 20) : '';
    local.session = { loggedIn: true, token: '', mode: 'preview' };
    local.user.email = cleanEmail;
    if (cleanPhone) local.user.phone = cleanPhone;
    if (!local.user.name || local.user.name === 'PLAYER01') {
      local.user.name = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').slice(0, 14).toUpperCase() || 'PLAYER01';
    }
    local.user.lastLogin = TP.Fmt.dateTime();
    ensureAccount();
    saveLocal();
    emit('wallet', local.user.balance);
    return local.user;
  }

  async function registerEmail({ email, name, phone, inviteCode, clerkJwt }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (isLive && clerkJwt) {
      return exchangeClerkSession(clerkJwt);
    }
    const cleanName = String(name || '').trim() || cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').slice(0, 14).toUpperCase() || 'PLAYER01';
    const cleanPhone = String(phone || '').trim().slice(0, 20);
    const newUid = String(Math.floor(1000000 + Math.random() * 8999999));
    const myCode = `TP${newUid.slice(-6)}`;
    const cleanRef = String(inviteCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
    local.session = { loggedIn: true, token: '', mode: 'preview' };
    local.user = {
      ...local.user,
      email: cleanEmail,
      name: cleanName,
      phone: cleanPhone || local.user.phone || '',
      uid: newUid,
      inviteCode: myCode,
      balance: Number(TP_CONFIG.START_BALANCE) || 0,
      referredBy: cleanRef && cleanRef !== myCode ? cleanRef : '',
      referrals: Array.isArray(local.user.referrals) ? local.user.referrals : [],
      lastLogin: TP.Fmt.dateTime()
    };
    ensureAccount();
    saveLocal();
    emit('wallet', local.user.balance);
    return local.user;
  }

  async function login(phone, password) {
    const cleanPhone = String(phone || '').trim() || '9876543210';
    if (isLive) {
      const data = await http('/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: cleanPhone, password }) });
      local.session = { loggedIn: true, token: data.token || '' };
      local.user = data.user;
      saveLocal();
      emit('wallet', local.user.balance);
      return data.user;
    }
    local.session.loggedIn = true;
    local.user.phone = cleanPhone;
    local.user.name = local.user.name || `PLAYER${cleanPhone.slice(-4)}`;
    local.user.lastLogin = TP.Fmt.dateTime();
    ensureAccount();
    saveLocal();
    return local.user;
  }

  async function register({ phone, name, password }) {
    const cleanPhone = String(phone || '').trim() || '9876543210';
    const cleanName = String(name || '').trim() || `PLAYER${cleanPhone.slice(-4)}`;
    if (isLive) {
      const data = await http('/api/auth/register', { method: 'POST', body: JSON.stringify({ phone: cleanPhone, name: cleanName, password }) });
      local.session = { loggedIn: true, token: data.token || '' };
      local.user = data.user;
      saveLocal();
      emit('wallet', local.user.balance);
      return data.user;
    }
    local.session.loggedIn = true;
    local.user = {
      ...local.user,
      phone: cleanPhone,
      name: cleanName,
      uid: String(Math.floor(1000000 + Math.random() * 8999999)),
      balance: TP_CONFIG.START_BALANCE,
      lastLogin: TP.Fmt.dateTime()
    };
    ensureAccount();
    saveLocal();
    return local.user;
  }

  function logout() {
    if (isLive) {
      http('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    try {
      if (window.Clerk && window.Clerk.loaded && window.Clerk.session) {
        window.Clerk.signOut().catch(() => {});
      }
    } catch { /* ignore */ }
    local.session = { loggedIn: false, token: '', mode: '' };
    saveLocal();
  }

  async function refreshUser() {
    if (isLive && (local.session.token || local.session.loggedIn)) {
      const data = await http('/api/me');
      if (data && data.user) local.user = data.user;
      saveLocal();
      emit('wallet', local.user.balance);
    }
    return local.user;
  }

  async function getState(mode) {
    if (isLive) {
      const data = await http(`/api/wingo/state?mode=${mode}`);
      if (data.serverTime) serverOffsetMs = data.serverTime - Date.now();
      liveStateCache[mode] = { ...data, source: 'live' };
      return liveStateCache[mode];
    }
    return localSnapshot(mode);
  }

  async function getHistory(mode, page = 1, limit = 10) {
    if (isLive) return http(`/api/wingo/history?mode=${mode}&page=${page}&limit=${limit}`);
    ensureLocalHistory(mode);
    const arr = local.history[mode] || [];
    const total = arr.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.max(1, Math.min(totalPages, page));
    const start = (safePage - 1) * limit;
    return { items: arr.slice(start, start + limit), page: safePage, totalPages, total };
  }

  async function getChart(mode, page = 1, limit = 10) {
    if (isLive) return http(`/api/wingo/chart?mode=${mode}&page=${page}&limit=${limit}`);
    ensureLocalHistory(mode);
    const arr = local.history[mode] || [];
    const stats = TP.Fmt.computeStats(arr);
    const totalPages = Math.max(1, Math.ceil(arr.length / limit));
    const safePage = Math.max(1, Math.min(totalPages, page));
    const start = (safePage - 1) * limit;
    return { stats, items: arr.slice(start, start + limit), page: safePage, totalPages, total: arr.length };
  }

  async function getMyHistory(mode, page = 1, limit = 10) {
    if (isLive) return http(`/api/wingo/my-history?mode=${mode}&page=${page}&limit=${limit}`);
    const filtered = local.bets.filter((b) => !mode || Number(b.mode) === Number(mode));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.max(1, Math.min(totalPages, page));
    const start = (safePage - 1) * limit;
    return { items: filtered.slice(start, start + limit), page: safePage, totalPages, total };
  }

  async function placeBet({ mode, type, selection, unit, qty, mult }) {
    const u = Number(unit);
    const q = Math.floor(Number(qty));
    const m = Number(mult);
    const stake = Math.round(u * q * m * 100) / 100;
    if (!Number.isFinite(stake) || stake < TP_CONFIG.MIN_BET) throw new Error(`Minimum bet is ₹${TP_CONFIG.MIN_BET}.`);
    if (stake > TP_CONFIG.MAX_BET) throw new Error(`Maximum bet is ₹${TP_CONFIG.MAX_BET}.`);

    if (isLive) {
      const data = await http('/api/wingo/bet', {
        method: 'POST',
        body: JSON.stringify({ mode, type, selection: String(selection), unit: u, qty: q, mult: m })
      });
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
      return data;
    }

    const snap = localSnapshot(mode);
    if (snap.locked) throw new Error('Betting is locked for the last 5 seconds.');
    if (local.user.balance < stake) throw new Error('Insufficient balance.');

    local.user.balance = Math.round((local.user.balance - stake) * 100) / 100;
    const bet = {
      id: TP.Fmt.uid('bet'),
      mode: Number(mode),
      period: snap.period,
      type,
      selection: String(selection),
      unit: u,
      qty: q,
      mult: m,
      stake,
      payout: 0,
      status: 'pending',
      resultNumber: null,
      resultSize: null,
      resultColors: null,
      resultBall: null,
      createdAt: Date.now()
    };
    local.bets.unshift(bet);
    getWageringInfo();
    if (local.bets.length > 500) local.bets.length = 500;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'bet',
      label: `WinGo ${TP.Fmt.modeInfo(mode).short} · ${type} ${selection}`,
      amount: -stake,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return { bet, balance: local.user.balance };
  }

  function makeOrderNo(prefix) {
    const d = new Date();
    const p = (v) => String(v).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    const tail = Math.random().toString(16).slice(2, 8);
    return `${prefix}${stamp}${tail}`;
  }

  async function addBalance(amount, note, opts) {
    if (!TP_CONFIG.GATEWAY_LIVE) {
      throw new Error('Deposits open soon.');
    }
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10 || val > 50000) throw new Error('Enter an amount from ₹10 – ₹50,000.');
    const method = (opts && opts.method) || (note ? String(note) : 'Quick Top-up');
    const bonusPct = opts && Number(opts.bonusPct) > 0 ? Number(opts.bonusPct) : 0;
    if (isLive) {
      const data = await http('/api/wallet/preview-topup', { method: 'POST', body: JSON.stringify({ amount: val, note: note || method }) });
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
      return data;
    }
    ensureAccount();
    local.user.balance = Math.round((local.user.balance + val) * 100) / 100;
    const ts = Date.now();
    const orderNo = makeOrderNo('TP');
    local.transactions.unshift({ id: TP.Fmt.uid('tx'), type: 'deposit', label: note ? `Top-Up (${note})` : `Top-Up (${method})`, amount: val, balanceAfter: local.user.balance, ts });
    if (local.transactions.length > 300) local.transactions.length = 300;
    let bonus = 0;
    if (bonusPct > 0) {
      bonus = Math.round(val * (bonusPct / 100) * 100) / 100;
      if (bonus > 0) recordBonus('topup_bonus', `Top-Up Bonus (${bonusPct}% · ${method})`, bonus);
    }
    local.depositHistory.unshift({
      id: TP.Fmt.uid('dp'),
      orderNo,
      amount: val,
      bonus,
      total: Math.round((val + bonus) * 100) / 100,
      method,
      note: note || '',
      status: 'completed',
      ts
    });
    if (local.depositHistory.length > 100) local.depositHistory.length = 100;
    saveLocal();
    emit('wallet', local.user.balance);
    return { balance: local.user.balance, bonus, orderNo };
  }

  async function moveSafe(amount, label) {
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10) throw new Error('Minimum amount is ₹10.');
    const dest = String(label || 'Vault').trim() || 'Vault';
    if (isLive) {
      const data = await http('/api/wallet/preview-vault', { method: 'POST', body: JSON.stringify({ amount: val, label: dest }) });
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
      return data;
    }
    if (val > local.user.balance) throw new Error('Insufficient balance.');
    ensureAccount();
    local.user.balance = Math.round((local.user.balance - val) * 100) / 100;
    const ts = Date.now();
    const orderNo = makeOrderNo('VL');
    const ref = String(Math.floor(100000000000 + Math.random() * 899999999999));
    local.transactions.unshift({ id: TP.Fmt.uid('tx'), type: 'withdraw', label: `Vault (${dest})`, amount: -val, balanceAfter: local.user.balance, ts });
    if (local.transactions.length > 300) local.transactions.length = 300;
    local.vaultHistory.unshift({
      id: TP.Fmt.uid('vl'),
      orderNo,
      amount: val,
      dest,
      ref,
      status: 'completed',
      remarks: 'Vault transfer',
      ts
    });
    if (local.vaultHistory.length > 100) local.vaultHistory.length = 100;
    saveLocal();
    emit('wallet', local.user.balance);
    return { balance: local.user.balance, orderNo, ref };
  }

  const DAILY_MISSIONS = [
    { id: 'd_500', period: 'daily', title: 'Daily betting bonus', target: 500, reward: 2 },
    { id: 'd_5000', period: 'daily', title: 'Daily betting bonus', target: 5000, reward: 20 },
    { id: 'd_50000', period: 'daily', title: 'Daily betting bonus', target: 50000, reward: 200 },
    { id: 'd_100000', period: 'daily', title: 'Daily betting bonus', target: 100000, reward: 500 }
  ];
  const WEEKLY_MISSIONS = [
    { id: 'w_50000', period: 'weekly', title: 'Win Go weekly task', target: 50000, reward: 100 }
  ];
  const ATTENDANCE_REWARDS = [5, 15, 30, 60, 100, 200, 500];
  const JACKPOT_TIERS = [
    { id: 'j_3', wins: 3, reward: 50, label: '3 Win Streak' },
    { id: 'j_5', wins: 5, reward: 150, label: '5 Win Streak' },
    { id: 'j_8', wins: 8, reward: 500, label: '8 Win Streak' }
  ];
  const WHEEL_SLICES = [5, 10, 20, 50, 15, 25, 100, 200];

  const DEFAULT_REWARD_CONFIG = {
    lossBackAmount: 50,
    lossBackThreshold: 1000,
    lossBackTurnoverReq: 1000,
    dailyDepositTarget: 500,
    dailyDepositReward: 10,
    depositBonusPct: 10,
    depositBonusCap: 200,
    rebatePct: 0.06,
    wageringMult: 5,
    inviteTarget: 20,
    inviteMinDeposit: 200,
    inviteFlatReward: 500,
    spinBase: 470,
    spinWeights: { X0: 25, X1: 30, X2: 20, X3: 12, X5: 7, X10: 4, X20: 1.5, X50: 0.4, X100: 0.1 }
  };

  function ensureActivity() {
    if (!local.activity || typeof local.activity !== 'object') local.activity = {};
    const a = local.activity;
    if (!Array.isArray(a.checkIns)) a.checkIns = [];
    if (!Array.isArray(a.redeemedCodes)) a.redeemedCodes = [];
    if (!Array.isArray(a.giftHistory)) a.giftHistory = [];
    if (!Array.isArray(a.bonusLog)) a.bonusLog = [];
    if (!Array.isArray(a.rebateHistory)) a.rebateHistory = [];
    if (!a.claimedMissions || typeof a.claimedMissions !== 'object') a.claimedMissions = {};
    if (!Array.isArray(a.claimedJackpots)) a.claimedJackpots = [];
    if (typeof a.rebatedTurnover !== 'number') a.rebatedTurnover = 0;
    if (typeof a.firstTopupAmount !== 'number') a.firstTopupAmount = 0;
    if (typeof a.firstGiftClaimed !== 'boolean') a.firstGiftClaimed = false;
    if (typeof a.lastWheelDate !== 'string') a.lastWheelDate = '';
    if (typeof a.lastCheckIn !== 'string') a.lastCheckIn = '';
    if (typeof a.bonusLocked !== 'number' || !Number.isFinite(a.bonusLocked)) a.bonusLocked = 0;
    if (!Array.isArray(a.claimedLossBackDates)) a.claimedLossBackDates = [];
    if (!Array.isArray(a.claimedDailyDeposits)) a.claimedDailyDeposits = [];
    if (!Array.isArray(a.claimedDepositBonusIds)) a.claimedDepositBonusIds = [];
    if (typeof a.inviteCount !== 'number') a.inviteCount = 0;
    if (typeof a.inviteMilestonesClaimed !== 'number') a.inviteMilestonesClaimed = 0;
    if (typeof a.wheelSpins !== 'number') a.wheelSpins = 0;
    if (typeof a.wheelFirstDone !== 'boolean') a.wheelFirstDone = false;
    if (!a.rewardConfig || typeof a.rewardConfig !== 'object') a.rewardConfig = {};
    return a;
  }

  function getRewardConfig() {
    const a = ensureActivity();
    return {
      ...DEFAULT_REWARD_CONFIG,
      ...a.rewardConfig,
      spinWeights: {
        ...DEFAULT_REWARD_CONFIG.spinWeights,
        ...(a.rewardConfig.spinWeights || {})
      }
    };
  }

  function updateRewardConfig(patch) {
    const a = ensureActivity();
    if (patch && typeof patch === 'object') {
      const next = { ...a.rewardConfig, ...patch };
      if (patch.spinWeights) {
        next.spinWeights = { ...(a.rewardConfig.spinWeights || {}), ...patch.spinWeights };
      }
      a.rewardConfig = next;
      saveLocal();
    }
    return getRewardConfig();
  }

  function recordBonus(kind, label, amount) {
    const a = ensureActivity();
    const val = Math.round(Number(amount) * 100) / 100;
    local.user.balance = Math.round((local.user.balance + val) * 100) / 100;
    const ts = Date.now();
    const date = TP.Fmt.dateStamp(ts);
    a.bonusLog.unshift({ id: TP.Fmt.uid('bn'), kind, label, amount: val, date, ts, locked: false });
    if (a.bonusLog.length > 200) a.bonusLog.length = 200;
    local.transactions.unshift({ id: TP.Fmt.uid('tx'), type: 'bonus', label, amount: val, balanceAfter: local.user.balance, ts });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return val;
  }

  function recordLockedBonus(kind, label, amount) {
    const a = ensureActivity();
    const val = Math.round(Math.max(0, Number(amount) || 0) * 100) / 100;
    const wag = getWageringInfo();
    const ts = Date.now();
    const date = TP.Fmt.dateStamp(ts);
    if (wag.unlocked && wag.required > 0) {
      return recordBonus(kind, label, val);
    }
    a.bonusLocked = Math.round((a.bonusLocked + val) * 100) / 100;
    a.bonusLog.unshift({ id: TP.Fmt.uid('bn'), kind, label, amount: val, date, ts, locked: true });
    if (a.bonusLog.length > 200) a.bonusLog.length = 200;
    saveLocal();
    return val;
  }

  function weekKey(ms) {
    const d = new Date(ms || Date.now());
    const day = (d.getDay() + 6) % 7; // Mon=0
    d.setDate(d.getDate() - day);
    return TP.Fmt.dateStamp(d.getTime());
  }

  function getTurnoverStats() {
    const today = TP.Fmt.dateStamp();
    const weekStart = Date.now() - 7 * 86400 * 1000;
    let daily = 0;
    let weekly = 0;
    let total = 0;
    let dailyStaked = 0;
    let dailyWon = 0;
    const scan = (arr) => {
      for (const b of (arr || [])) {
        const s = Number(b.stake) || 0;
        const p = Number(b.payout) || 0;
        const ts = b.createdAt || b.ts || 0;
        total += s;
        if (ts && TP.Fmt.dateStamp(ts) === today) {
          daily += s;
          dailyStaked += s;
          dailyWon += p;
        }
        if (ts >= weekStart) weekly += s;
      }
    };
    scan(local.bets);
    scan(local.aviatorBets);
    scan(local.luckyJetBets);
    scan(local.rocketQueenBets);
    scan(local.arcadeBets);
    return {
      daily: Math.round(daily * 100) / 100,
      weekly: Math.round(weekly * 100) / 100,
      total: Math.round(total * 100) / 100,
      dailyNetLoss: Math.max(0, Math.round((dailyStaked - dailyWon) * 100) / 100)
    };
  }

  function getTotalDeposits() {
    const deps = Array.isArray(local.depositHistory) ? local.depositHistory : [];
    let sum = 0;
    for (const d of deps) {
      if (!d || d.status === 'failed' || d.status === 'rejected') continue;
      sum += Number(d.amount) || 0;
    }
    return Math.round(sum * 100) / 100;
  }

  function getWageringInfo() {
    const a = ensureActivity();
    const cfg = getRewardConfig();
    const mult = Math.max(1, Number(cfg.wageringMult) || 5);
    const totalDeposits = getTotalDeposits();
    const required = Math.round(totalDeposits * mult * 100) / 100;
    const turnover = getTurnoverStats().total;
    const unlocked = required === 0 ? true : turnover >= required;
    const pct = required === 0 ? 100 : Math.min(100, Math.round((turnover / required) * 100));
    if (required > 0 && unlocked && !local.user.postUnlockStageInitialized) {
      local.user.postUnlockRoundsRemaining = 10;
      local.user.postUnlockStageInitialized = true;
      saveLocal();
    }

    // Auto-release locked bonus to main balance once 5x wagering is completed
    if (unlocked && required > 0 && a.bonusLocked > 0) {
      const release = Math.round(a.bonusLocked * 100) / 100;
      a.bonusLocked = 0;
      local.user.balance = Math.round((local.user.balance + release) * 100) / 100;
      local.transactions.unshift({
        id: TP.Fmt.uid('tx'),
        type: 'bonus',
        label: `Bonus Unlocked (${mult}x wagering complete)`,
        amount: release,
        balanceAfter: local.user.balance,
        ts: Date.now()
      });
      if (local.transactions.length > 300) local.transactions.length = 300;
      saveLocal();
      emit('wallet', local.user.balance);
    }

    const roundsRemaining = Math.max(0, Number(local.user.postUnlockRoundsRemaining) || 0);
    return {
      mult,
      totalDeposits,
      turnover,
      required,
      pct,
      unlocked,
      postUnlockRoundsRemaining: roundsRemaining,
      targetRtp: TP.Fmt.postUnlockRtp(roundsRemaining)
    };
  }

  function getRewardsOverview() {
    const a = ensureActivity();
    const cfg = getRewardConfig();
    const tv = getTurnoverStats();
    const wag = getWageringInfo();
    const today = TP.Fmt.dateStamp();

    // 1. Loss back
    const lbClaimed = a.claimedLossBackDates.includes(today);
    const lbPct = Math.min(100, Math.round(Math.min(
      tv.dailyNetLoss / Math.max(1, cfg.lossBackThreshold),
      tv.daily / Math.max(1, cfg.lossBackTurnoverReq)
    ) * 100));
    const lbCanClaim = !lbClaimed && tv.dailyNetLoss >= cfg.lossBackThreshold && tv.daily >= cfg.lossBackTurnoverReq;

    // 2. Daily deposit
    const deps = Array.isArray(local.depositHistory) ? local.depositHistory : [];
    let todayDep = 0;
    for (const d of deps) {
      if (!d || d.status === 'failed' || d.status === 'rejected') continue;
      if (TP.Fmt.dateStamp(d.ts) === today) todayDep += Number(d.amount) || 0;
    }
    const ddClaimed = a.claimedDailyDeposits.includes(today);
    const ddCanClaim = !ddClaimed && todayDep >= cfg.dailyDepositTarget;
    const streak = a.claimedDailyDeposits.length % 7 || (a.claimedDailyDeposits.length > 0 ? 7 : 0);

    // 3. Deposit bonus (per deposit, 10% capped at ₹200)
    const unclaimedDep = deps.find((d) => d && d.id && d.status !== 'failed' && d.status !== 'rejected' && !a.claimedDepositBonusIds.includes(d.id));
    const dbReward = unclaimedDep ? Math.min(cfg.depositBonusCap, Math.round((Number(unclaimedDep.amount) || 0) * (cfg.depositBonusPct / 100) * 100) / 100) : 0;
    const dbCanClaim = Boolean(unclaimedDep && dbReward > 0);

    // 4. Betting rebate (0.06% of turnover to main balance)
    const rebateInfo = getRebateInfo();
    const rbRate = Number(cfg.rebatePct) / 100;
    const rbPending = Math.max(0, Math.round((tv.total - a.rebatedTurnover) * 100) / 100);
    const rbReward = Math.round(rbPending * rbRate * 100) / 100;
    const rbCanClaim = rbReward >= 0.01;

    // 5. Invite wheel milestone (20 invites + ₹200 deposit)
    const ivTarget = Math.max(1, Number(cfg.inviteTarget) || 20);
    const ivUsed = a.inviteMilestonesClaimed * ivTarget;
    const ivProgress = Math.max(0, a.inviteCount - ivUsed);
    const ivCanClaim = ivProgress >= ivTarget && wag.totalDeposits >= cfg.inviteMinDeposit;
    const isFirstSpinPending = !a.wheelFirstDone && a.inviteMilestonesClaimed === 0;
    const ivRewardLabel = isFirstSpinPending ? '1 Spin' : `₹${cfg.inviteFlatReward}`;

    const claimableNow = Math.round((
      (lbCanClaim ? cfg.lossBackAmount : 0) +
      (ddCanClaim ? cfg.dailyDepositReward : 0) +
      (dbCanClaim ? dbReward : 0) +
      (rbCanClaim ? rbReward : 0) +
      (ivCanClaim && !isFirstSpinPending ? cfg.inviteFlatReward : 0)
    ) * 100) / 100;

    return {
      cfg,
      claimableNow,
      rebateEarned: rebateInfo.totalRebate,
      bonusLocked: Math.round(a.bonusLocked * 100) / 100,
      wagering: wag,
      tasks: {
        lossBack: {
          reward: cfg.lossBackAmount,
          threshold: cfg.lossBackThreshold,
          turnoverReq: cfg.lossBackTurnoverReq,
          netLoss: tv.dailyNetLoss,
          pct: lbClaimed ? 100 : lbPct,
          claimed: lbClaimed,
          canClaim: lbCanClaim
        },
        dailyDeposit: {
          target: cfg.dailyDepositTarget,
          reward: cfg.dailyDepositReward,
          todayDep: Math.round(todayDep * 100) / 100,
          streak: Math.min(7, streak),
          claimed: ddClaimed,
          canClaim: ddCanClaim
        },
        depositBonus: {
          pctRate: cfg.depositBonusPct,
          cap: cfg.depositBonusCap,
          reward: dbReward,
          depositId: unclaimedDep ? unclaimedDep.id : null,
          pct: dbCanClaim ? 100 : 0,
          canClaim: dbCanClaim
        },
        rebate: {
          reward: rbReward,
          pendingTurnover: rbPending,
          pct: rbCanClaim ? 100 : Math.min(95, Math.round((rbPending / 20) * 100)),
          canClaim: rbCanClaim
        },
        inviteWheel: {
          inviteTarget: ivTarget,
          minDeposit: cfg.inviteMinDeposit,
          inviteCount: ivProgress,
          rewardLabel: ivRewardLabel,
          pct: Math.min(100, Math.round((ivProgress / ivTarget) * 100)),
          canClaim: ivCanClaim
        }
      },
      history: a.bonusLog.slice(0, 40)
    };
  }

  function claimLossBack() {
    const a = ensureActivity();
    const ov = getRewardsOverview();
    const t = ov.tasks.lossBack;
    if (t.claimed) throw new Error('Loss back already claimed today.');
    if (!t.canClaim) throw new Error(`Need ₹${t.threshold} net loss and ₹${t.turnoverReq} turnover today.`);
    a.claimedLossBackDates.push(TP.Fmt.dateStamp());
    const amt = recordLockedBonus('lossback', `Loss back (₹${t.threshold} net loss)`, t.reward);
    return { kind: 'bonus', amount: amt };
  }

  function claimDailyDeposit() {
    const a = ensureActivity();
    const ov = getRewardsOverview();
    const t = ov.tasks.dailyDeposit;
    if (t.claimed) throw new Error('Daily deposit bonus already claimed today.');
    if (!t.canClaim) throw new Error(`Deposit at least ₹${t.target} today first.`);
    a.claimedDailyDeposits.push(TP.Fmt.dateStamp());
    const amt = recordLockedBonus('daily_deposit', `Daily deposit streak (${t.target})`, t.reward);
    return { kind: 'bonus', amount: amt };
  }

  function claimDepositBonus() {
    const a = ensureActivity();
    const ov = getRewardsOverview();
    const t = ov.tasks.depositBonus;
    if (!t.canClaim || !t.depositId) throw new Error('No unclaimed deposit bonus available.');
    a.claimedDepositBonusIds.push(t.depositId);
    const amt = recordLockedBonus('deposit_bonus', `Deposit bonus (${t.pctRate}%)`, t.reward);
    return { kind: 'bonus', amount: amt };
  }

  function claimInviteMilestone() {
    const a = ensureActivity();
    const ov = getRewardsOverview();
    const t = ov.tasks.inviteWheel;
    if (!t.canClaim) throw new Error(`Need ${t.inviteTarget} invites and ₹${t.minDeposit} deposit.`);
    const isFirst = !a.wheelFirstDone && a.inviteMilestonesClaimed === 0;
    a.inviteMilestonesClaimed += 1;
    if (isFirst) {
      a.wheelSpins += 1;
      a.bonusLog.unshift({
        id: TP.Fmt.uid('bn'),
        kind: 'invite_spin',
        label: 'Invite Milestone (1 Reward Wheel spin)',
        amount: 0,
        date: TP.Fmt.dateStamp(),
        ts: Date.now(),
        locked: false
      });
      saveLocal();
      return { kind: 'spin', amount: 1 };
    }
    const amt = recordLockedBonus('invite_flat', `Invite Milestone (${t.inviteTarget} friends)`, ov.cfg.inviteFlatReward);
    return { kind: 'bonus', amount: amt };
  }

  function recordWheelSpin(amount, mult) {
    const a = ensureActivity();
    const val = Math.round(Math.max(0, Number(amount) || 0) * 100) / 100;
    a.wheelFirstDone = true;
    if (a.wheelSpins > 0) a.wheelSpins -= 1;
    if (val > 0) {
      return recordLockedBonus('wheel', `Reward Wheel (X${mult})`, val);
    }
    a.bonusLog.unshift({
      id: TP.Fmt.uid('bn'),
      kind: 'wheel',
      label: `Reward Wheel (X${mult})`,
      amount: 0,
      date: TP.Fmt.dateStamp(),
      ts: Date.now(),
      locked: false
    });
    saveLocal();
    return 0;
  }

  function getBonusSummary() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    let todayBonus = 0;
    let totalBonus = 0;
    for (const b of a.bonusLog) {
      totalBonus += Number(b.amount) || 0;
      if (b.date === today) todayBonus += Number(b.amount) || 0;
    }
    return {
      todayBonus: Math.round(todayBonus * 100) / 100,
      totalBonus: Math.round(totalBonus * 100) / 100,
      records: a.bonusLog.slice(0, 60)
    };
  }

  function getActivityMissions() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    const wk = weekKey();
    const tv = getTurnoverStats();
    const mapM = (m) => {
      const scope = m.period === 'daily' ? today : wk;
      const progress = m.period === 'daily' ? tv.daily : tv.weekly;
      const claimed = Boolean(a.claimedMissions[`${m.id}:${scope}`]);
      return { ...m, progress, claimed, canClaim: !claimed && progress >= m.target };
    };
    return {
      daily: DAILY_MISSIONS.map(mapM),
      weekly: WEEKLY_MISSIONS.map(mapM),
      records: a.bonusLog.filter((x) => x.kind === 'mission').slice(0, 40)
    };
  }

  function claimMission(id) {
    const a = ensureActivity();
    const all = getActivityMissions();
    const item = [...all.daily, ...all.weekly].find((x) => x.id === id);
    if (!item) throw new Error('Mission not found.');
    if (item.claimed) throw new Error('Already claimed.');
    if (!item.canClaim) throw new Error(`Need ₹${item.target - item.progress} more Win Go volume.`);
    const scope = item.period === 'daily' ? TP.Fmt.dateStamp() : weekKey();
    a.claimedMissions[`${item.id}:${scope}`] = true;
    return recordBonus('mission', `${item.title} (₹${item.target})`, item.reward);
  }

  function getRebateInfo() {
    const a = ensureActivity();
    const tv = getTurnoverStats();
    const cfg = getRewardConfig();
    const rate = Math.max(0, Number(cfg.rebatePct) || 0.06) / 100;
    const pendingTurnover = Math.max(0, Math.round((tv.total - a.rebatedTurnover) * 100) / 100);
    const claimable = Math.round(pendingTurnover * rate * 100) / 100;
    const today = TP.Fmt.dateStamp();
    let todayRebate = 0;
    let totalRebate = 0;
    for (const r of a.rebateHistory) {
      totalRebate += Number(r.amount) || 0;
      if (TP.Fmt.dateStamp(r.ts) === today) todayRebate += Number(r.amount) || 0;
    }
    return {
      rate,
      ratePct: `${(rate * 100).toFixed(2).replace(/\.?0+$/, '')}%`,
      pendingTurnover,
      claimable,
      todayRebate: Math.round(todayRebate * 100) / 100,
      totalRebate: Math.round(totalRebate * 100) / 100,
      history: a.rebateHistory.slice(0, 40)
    };
  }

  function claimRebate() {
    const a = ensureActivity();
    const info = getRebateInfo();
    if (info.claimable < 0.01) throw new Error('Play more Win Go rounds to accumulate rebate (min ₹0.01).');
    a.rebatedTurnover = Math.round((a.rebatedTurnover + info.pendingTurnover) * 100) / 100;
    a.rebateHistory.unshift({
      id: TP.Fmt.uid('rb'),
      game: 'Win Go',
      turnover: info.pendingTurnover,
      ratePct: info.ratePct,
      amount: info.claimable,
      ts: Date.now()
    });
    if (a.rebateHistory.length > 60) a.rebateHistory.length = 60;
    return recordBonus('rebate', `Betting Rebate (${info.ratePct})`, info.claimable);
  }

  function getFirstGiftInfo() {
    const a = ensureActivity();
    const potential = a.firstTopupAmount > 0 ? Math.min(200, Math.round(a.firstTopupAmount * 0.3 * 100) / 100) : 0;
    return {
      firstTopupAmount: a.firstTopupAmount,
      potential,
      claimed: a.firstGiftClaimed,
      canClaim: !a.firstGiftClaimed && potential > 0
    };
  }

  function claimFirstGift() {
    const a = ensureActivity();
    const info = getFirstGiftInfo();
    if (info.claimed) throw new Error('First gift already claimed.');
    if (!info.canClaim) throw new Error('Make a deposit to unlock this 30% bonus!');
    a.firstGiftClaimed = true;
    return recordBonus('firstgift', 'First Gift Bonus (30%)', info.potential);
  }

  function getAttendanceInfo() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    const claimedToday = a.lastCheckIn === today;
    const dayIndex = Math.min(6, a.checkIns.length % 7);
    const nextReward = ATTENDANCE_REWARDS[dayIndex];
    return {
      streak: a.checkIns.length,
      dayNumber: (a.checkIns.length % 7) + 1,
      claimedToday,
      nextReward,
      tiers: ATTENDANCE_REWARDS.map((r, i) => ({
        day: i + 1,
        reward: r,
        done: i < (a.checkIns.length % 7) || (claimedToday && a.checkIns.length % 7 === 0 && a.checkIns.length > 0),
        active: !claimedToday && i === (a.checkIns.length % 7)
      }))
    };
  }

  function claimDailyCheckIn() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    if (a.lastCheckIn === today) throw new Error('Already checked in today.');
    const idx = a.checkIns.length % 7;
    const reward = ATTENDANCE_REWARDS[idx];
    a.lastCheckIn = today;
    a.checkIns.push(today);
    return recordBonus('attendance', `Attendance Bonus · Day ${idx + 1}`, reward);
  }

  function getJackpotInfo() {
    const a = ensureActivity();
    let bestStreak = 0;
    let cur = 0;
    const settled = [...local.bets].filter((b) => b.status === 'win' || b.status === 'loss').reverse();
    for (const b of settled) {
      if (b.status === 'win') {
        cur++;
        if (cur > bestStreak) bestStreak = cur;
      } else {
        cur = 0;
      }
    }
    return {
      bestStreak,
      currentStreak: cur,
      tiers: JACKPOT_TIERS.map((t) => {
        const claimed = a.claimedJackpots.includes(t.id);
        return { ...t, claimed, canClaim: !claimed && bestStreak >= t.wins };
      })
    };
  }

  function claimJackpot(id) {
    const a = ensureActivity();
    const info = getJackpotInfo();
    const tier = info.tiers.find((t) => t.id === id);
    if (!tier) throw new Error('Jackpot tier not found.');
    if (tier.claimed) throw new Error('Already claimed.');
    if (!tier.canClaim) throw new Error(`Reach a ${tier.wins}-win streak in Win Go first.`);
    a.claimedJackpots.push(tier.id);
    return recordBonus('jackpot', `Super Jackpot · ${tier.label}`, tier.reward);
  }

  function getWheelInfo() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    return { slices: WHEEL_SLICES, spunToday: a.lastWheelDate === today };
  }

  function spinInviteWheel() {
    const a = ensureActivity();
    const today = TP.Fmt.dateStamp();
    if (a.lastWheelDate === today) throw new Error('Daily spin already used. Come back tomorrow!');
    const idx = Math.floor(TP.RNG.randomDigit() % WHEEL_SLICES.length);
    const reward = WHEEL_SLICES[idx];
    a.lastWheelDate = today;
    recordBonus('wheel', 'Invite Wheel Daily Spin', reward);
    return { index: idx, reward };
  }

  function redeemCode(code) {
    const a = ensureActivity();
    const table = { TIRANGA50: 50, WINGO100: 100, WELCOME500: 500, BONUS25: 25 };
    const c = String(code || '').trim().toUpperCase();
    if (!c) throw new Error('Please enter a gift code.');
    if (!table[c]) throw new Error('Invalid gift code.');
    if (a.redeemedCodes.includes(c)) throw new Error('Code already redeemed.');
    a.redeemedCodes.push(c);
    const amt = table[c];
    a.giftHistory.unshift({ code: c, amount: amt, ts: Date.now() });
    recordBonus('gift', `Gift Code (${c})`, amt);
    return { code: c, amount: amt, balance: local.user.balance };
  }

  function getGiftHistory() {
    return ensureActivity().giftHistory.slice(0, 40);
  }

  function setSound(on) {
    local.settings.sound = !!on;
    TP.Sound.setEnabled(local.settings.sound);
    saveLocal();
  }

  // Record the first deposit for the First Gift bonus.
  const origAddBalance = addBalance;
  async function addBalanceTracked(amount, note, opts) {
    const res = await origAddBalance(amount, note, opts);
    const a = ensureActivity();
    if (a.firstTopupAmount === 0) {
      a.firstTopupAmount = Number(amount) || 0;
      saveLocal();
    }
    return res;
  }

  // ---------- Account Hub, VIP, Safe, Logs & Settings ----------
  const VIP_TIERS = [
    { level: 1, name: 'Silver', minExp: 0, maintExp: 1000, levelReward: 60, depositBonusPct: 3, safeRate: 0.1, rebateRate: 0.001 },
    { level: 2, name: 'Gold', minExp: 1000, maintExp: 1000, levelReward: 180, depositBonusPct: 3, safeRate: 0.12, rebateRate: 0.0015 },
    { level: 3, name: 'Rose', minExp: 5000, maintExp: 2500, levelReward: 500, depositBonusPct: 3.5, safeRate: 0.15, rebateRate: 0.002 },
    { level: 4, name: 'Royal', minExp: 20000, maintExp: 8000, levelReward: 1200, depositBonusPct: 4, safeRate: 0.2, rebateRate: 0.003 },
    { level: 5, name: 'Diamond', minExp: 50000, maintExp: 20000, levelReward: 3000, depositBonusPct: 5, safeRate: 0.25, rebateRate: 0.005 }
  ];

  function ensureAccount() {
    if (!local.user.lastLogin) local.user.lastLogin = TP.Fmt.dateTime();
    if (!local.settings || typeof local.settings !== 'object') local.settings = { sound: true };
    if (!local.settings.language) local.settings.language = 'English';
    if (typeof local.safeBalance !== 'number' || !Number.isFinite(local.safeBalance)) local.safeBalance = 0;
    if (typeof local.safePendingInterest !== 'number' || !Number.isFinite(local.safePendingInterest)) local.safePendingInterest = 0;
    if (typeof local.safeLastTs !== 'number' || !local.safeLastTs) local.safeLastTs = Date.now();
    if (typeof local.safeTotalEarned !== 'number') local.safeTotalEarned = 0;
    if (!Array.isArray(local.depositHistory)) local.depositHistory = [];
    if (!Array.isArray(local.vaultHistory)) local.vaultHistory = [];
    if (!Array.isArray(local.claimedVipRewards)) local.claimedVipRewards = [];
    if (!Array.isArray(local.feedback)) local.feedback = [];
    const exp = Math.floor(getTurnoverStats().total);
    let tier = VIP_TIERS[0];
    for (const t of VIP_TIERS) {
      if (exp >= t.minExp) tier = t;
    }
    local.user.vip = tier.level;
    return local;
  }

  function getCurrentVipTier(totalTurnover) {
    const exp = Math.floor(typeof totalTurnover === 'number' ? totalTurnover : getTurnoverStats().total);
    let tier = VIP_TIERS[0];
    for (const t of VIP_TIERS) {
      if (exp >= t.minExp) tier = t;
    }
    local.user.vip = tier.level;
    return tier;
  }

  function daysUntilNextMonth() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 86400000));
  }

  function getVipInfo() {
    ensureAccount();
    const exp = Math.floor(getTurnoverStats().total);
    const curTier = getCurrentVipTier(exp);
    const expLog = [
      ...(local.bets || []).map((b) => ({
        id: b.id,
        game: `WinGo ${TP.Fmt.modeInfo(b.mode).short}`,
        exp: Math.max(1, Math.round(Number(b.stake) || 0)),
        ts: b.createdAt
      })),
      ...(local.aviatorBets || []).map((b) => ({
        id: b.id,
        game: `Aviator #${b.roundId}`,
        exp: Math.max(1, Math.round(Number(b.stake) || 0)),
        ts: b.createdAt
      })),
      ...(local.luckyJetBets || []).map((b) => ({
        id: b.id,
        game: `Lucky Jet #${b.roundId}`,
        exp: Math.max(1, Math.round(Number(b.stake) || 0)),
        ts: b.createdAt
      })),
      ...(local.arcadeBets || []).map((b) => ({
        id: b.id,
        game: b.title || String(b.game || 'Arcade').toUpperCase(),
        exp: Math.max(1, Math.round(Number(b.stake) || 0)),
        ts: b.createdAt
      }))
    ].sort((a, b) => b.ts - a.ts).slice(0, 50);

    return {
      exp,
      currentLevel: curTier.level,
      currentTier: curTier,
      payoutDays: daysUntilNextMonth(),
      tiers: VIP_TIERS.map((t, idx) => {
        const nextMin = t.minExp > 0 ? t.minExp : 1000;
        const unlocked = exp >= t.minExp;
        const claimed = local.claimedVipRewards.includes(t.level);
        const pct = t.level === 1
          ? Math.min(100, Math.round((exp / t.maintExp) * 100))
          : Math.min(100, Math.round((exp / nextMin) * 100));
        return {
          ...t,
          unlocked,
          claimed,
          canClaim: unlocked && !claimed,
          remaining: Math.max(0, t.minExp - exp),
          pct,
          rebatePct: `${(t.rebateRate * 100).toFixed(2).replace(/\.?0+$/, '')}%`,
          prevLevel: idx > 0 ? VIP_TIERS[idx - 1].level : 0
        };
      }),
      expLog
    };
  }

  function claimVipLevelReward(level) {
    ensureAccount();
    const lv = Number(level);
    const info = getVipInfo();
    const tier = info.tiers.find((t) => t.level === lv);
    if (!tier) throw new Error('VIP level not found.');
    if (!tier.unlocked) throw new Error(`Need ${tier.remaining} more EXP to unlock VIP${lv}.`);
    if (tier.claimed) throw new Error(`VIP${lv} level-up reward already received.`);
    local.claimedVipRewards.push(lv);
    return recordBonus('vip', `VIP${lv} Level Up Reward`, tier.levelReward);
  }

  function accrueSafePending() {
    ensureAccount();
    const now = Date.now();
    const elapsedMin = Math.max(0, (now - local.safeLastTs) / 60000);
    const tier = getCurrentVipTier();
    if (local.safeBalance > 0 && elapsedMin > 0) {
      const add = local.safeBalance * (tier.safeRate / 100) * (elapsedMin / 1440);
      local.safePendingInterest += add;
    }
    local.safeLastTs = now;
    return tier;
  }

  function getSafeInfo() {
    const tier = accrueSafePending();
    const accruedExact = local.safePendingInterest;
    const accrued = Math.floor(accruedExact * 100) / 100;
    const perDay = Math.round(local.safeBalance * (tier.safeRate / 100) * 100) / 100;
    return {
      safeBalance: Math.round(local.safeBalance * 100) / 100,
      mainBalance: Math.round(local.user.balance * 100) / 100,
      dailyRatePct: `${tier.safeRate}%`,
      dailyRate: tier.safeRate,
      perDay,
      accrued,
      accruedExact,
      totalEarned: Math.round(local.safeTotalEarned * 100) / 100,
      vipLevel: tier.level
    };
  }

  function safeTransferIn(amount) {
    accrueSafePending();
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10) throw new Error('Minimum Safe transfer is ₹10.');
    if (val > local.user.balance) throw new Error('Insufficient main balance.');
    local.user.balance = Math.round((local.user.balance - val) * 100) / 100;
    local.safeBalance = Math.round((local.safeBalance + val) * 100) / 100;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'safe',
      label: 'Transfer to Safe',
      amount: -val,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return getSafeInfo();
  }

  function safeTransferOut(amount) {
    accrueSafePending();
    const val = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(val) || val < 10) throw new Error('Minimum Safe withdrawal is ₹10.');
    if (val > local.safeBalance) throw new Error('Insufficient Safe balance.');
    local.safeBalance = Math.round((local.safeBalance - val) * 100) / 100;
    local.user.balance = Math.round((local.user.balance + val) * 100) / 100;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'safe',
      label: 'Transfer from Safe',
      amount: val,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return getSafeInfo();
  }

  function claimSafeInterest() {
    accrueSafePending();
    const claim = Math.floor(local.safePendingInterest * 100) / 100;
    local.safePendingInterest = Math.max(0, local.safePendingInterest - claim);
    local.safeTotalEarned = Math.round((local.safeTotalEarned + claim) * 100) / 100;
    if (claim < 0.01) throw new Error('Keep funds in Safe longer to accrue at least ₹0.01 interest.');
    return recordBonus('safe_interest', 'Safe Daily Interest', claim);
  }

  function getDepositHistory() {
    ensureAccount();
    return local.depositHistory.slice(0, 80);
  }

  function getVaultHistory() {
    ensureAccount();
    return local.vaultHistory.slice(0, 80);
  }

  function getUnifiedGameHistory() {
    const wg = (local.bets || []).map((b) => ({
      id: b.id,
      game: 'wingo',
      title: `WinGo ${TP.Fmt.modeInfo(b.mode).short}`,
      period: b.period,
      detail: `${b.type} · ${b.selection}`,
      stake: Number(b.stake) || 0,
      payout: Number(b.payout) || 0,
      status: b.status,
      resultText: b.resultNumber !== null && b.resultNumber !== undefined ? `Result: ${b.resultNumber} (${b.resultSize || ''})` : 'Pending draw',
      ts: b.createdAt
    }));
    const av = (local.aviatorBets || []).map((b) => ({
      id: b.id,
      game: 'aviator',
      title: `Aviator #${b.roundId}`,
      period: `R${b.roundId}`,
      detail: `Panel ${b.panel}${b.cashedAt ? ` · Out ${Number(b.cashedAt).toFixed(2)}×` : ''}`,
      stake: Number(b.stake) || 0,
      payout: Number(b.payout) || 0,
      status: b.status,
      resultText: b.crashAt ? `Flew @ ${Number(b.crashAt).toFixed(2)}×` : 'In flight',
      ts: b.createdAt
    }));
    const lj = (local.luckyJetBets || []).map((b) => ({
      id: b.id,
      game: 'luckyjet',
      title: `Lucky Jet #${b.roundId}`,
      period: `LJ${b.roundId}`,
      detail: `Panel ${b.panel}${b.cashedAt ? ` · Out ${Number(b.cashedAt).toFixed(2)}×` : ''}`,
      stake: Number(b.stake) || 0,
      payout: Number(b.payout) || 0,
      status: b.status,
      resultText: b.crashAt ? `Flew @ ${Number(b.crashAt).toFixed(2)}×` : 'In flight',
      ts: b.createdAt
    }));
    const rq = (local.rocketQueenBets || []).map((b) => ({
      id: b.id,
      game: 'rocketqueen',
      title: `Rocket Queen #${b.roundId}`,
      period: `RQ${b.roundId}`,
      detail: `Panel ${b.panel}${b.cashedAt ? ` · Out ${Number(b.cashedAt).toFixed(2)}×` : ''}`,
      stake: Number(b.stake) || 0,
      payout: Number(b.payout) || 0,
      status: b.status,
      resultText: b.crashAt ? `Flew @ ${Number(b.crashAt).toFixed(2)}×` : 'In flight',
      ts: b.createdAt
    }));
    const arc = (local.arcadeBets || []).map((b) => ({
      id: b.id,
      game: b.game || 'arcade',
      title: b.title || String(b.game || 'Arcade').toUpperCase(),
      period: b.period || b.id.slice(-6).toUpperCase(),
      detail: b.detail || '',
      stake: Number(b.stake) || 0,
      payout: Number(b.payout) || 0,
      status: b.status,
      resultText: b.resultText || (b.status === 'win' ? 'Win' : b.status === 'loss' ? 'Loss' : 'In progress'),
      ts: b.createdAt
    }));
    return [...wg, ...av, ...lj, ...rq, ...arc].sort((a, b) => b.ts - a.ts).slice(0, 120);
  }

  function calcStats(list) {
    let totalBets = 0;
    let wins = 0;
    let losses = 0;
    let pending = 0;
    let turnover = 0;
    let totalPayout = 0;
    for (const b of list) {
      totalBets++;
      turnover += Number(b.stake) || 0;
      totalPayout += Number(b.payout) || 0;
      if (b.status === 'win') wins++;
      else if (b.status === 'loss') losses++;
      else pending++;
    }
    return {
      totalBets,
      wins,
      losses,
      pending,
      turnover: Math.round(turnover * 100) / 100,
      totalPayout: Math.round(totalPayout * 100) / 100,
      netPnl: Math.round((totalPayout - turnover) * 100) / 100
    };
  }

  function getGameStats() {
    const wg = calcStats(local.bets || []);
    const av = calcStats(local.aviatorBets || []);
    const lj = calcStats(local.luckyJetBets || []);
    const rq = calcStats(local.rocketQueenBets || []);
    const arcAll = local.arcadeBets || [];
    const mn = calcStats(arcAll.filter((b) => b.game === 'mines'));
    const pk = calcStats(arcAll.filter((b) => b.game === 'plinko'));
    const lm = calcStats(arcAll.filter((b) => b.game === 'limbo'));
    const dc = calcStats(arcAll.filter((b) => b.game === 'dice'));
    const tr = calcStats(arcAll.filter((b) => b.game === 'trade'));
    const cr2 = calcStats(arcAll.filter((b) => b.game === 'chickenroad2'));
    const rdr = calcStats(arcAll.filter((b) => b.game === 'rolldogroll'));
    return {
      all: calcStats([...(local.bets || []), ...(local.aviatorBets || []), ...(local.luckyJetBets || []), ...(local.rocketQueenBets || []), ...arcAll]),
      wingo: wg,
      aviator: av,
      luckyjet: lj,
      rocketqueen: rq,
      mines: mn,
      plinko: pk,
      limbo: lm,
      dice: dc,
      trade: tr,
      chickenroad2: cr2,
      rolldogroll: rdr
    };
  }

  function getNotifications() {
    ensureAccount();
    const vip = getCurrentVipTier();
    return [
      { id: 'n1', title: 'Live Sync Active', body: 'Win Go (30s / 1m / 3m / 5m) and Aviator run continuously.', ts: Date.now() - 600000 },
      { id: 'n2', title: `VIP${vip.level} ${vip.name} Benefits Unlocked`, body: `Top-Up bonus: +${vip.depositBonusPct}% · Safe rate: ${vip.safeRate}%/day · Betting rebate: ${(vip.rebateRate * 100).toFixed(2).replace(/\.?0+$/, '')}%.`, ts: Date.now() - 3600000 },
      { id: 'n3', title: 'Redeem Gift Codes', body: 'Visit Activity → Gifts and redeem WELCOME500, WINGO100, TIRANGA50, or BONUS25.', ts: Date.now() - 86400000 }
    ];
  }

  function getCoupons() {
    const a = ensureActivity();
    const codes = [
      { code: 'WELCOME500', amount: 500, desc: 'Welcome pack' },
      { code: 'WINGO100', amount: 100, desc: 'Win Go starter bonus' },
      { code: 'TIRANGA50', amount: 50, desc: 'Daily community gift' },
      { code: 'BONUS25', amount: 25, desc: 'Quick balance booster' }
    ];
    return codes.map((c) => ({ ...c, redeemed: a.redeemedCodes.includes(c.code) }));
  }

  function updateProfileName(name) {
    ensureAccount();
    const clean = String(name || '').trim().slice(0, 20);
    if (clean.length < 2) throw new Error('Nickname must be 2–20 characters.');
    local.user.name = clean;
    saveLocal();
    return local.user;
  }

  function getAvatar() {
    ensureAccount();
    return local.user.avatar || 'assets/avatars/av_01.jpg';
  }

  function setAvatar(src) {
    ensureAccount();
    const clean = String(src || '').trim();
    if (!clean.startsWith('assets/avatars/')) return local.user.avatar || 'assets/avatars/av_01.jpg';
    local.user.avatar = clean;
    saveLocal();
    return clean;
  }

  function getLanguage() {
    ensureAccount();
    return local.settings.language || 'English';
  }

  function setLanguage(lang) {
    ensureAccount();
    const allowed = ['English', 'Hinglish'];
    local.settings.language = allowed.includes(lang) ? lang : 'English';
    saveLocal();
    return local.settings.language;
  }

  function submitFeedback(message) {
    ensureAccount();
    const msg = String(message || '').trim();
    if (msg.length < 4) throw new Error('Please enter at least 4 characters.');
    local.feedback.unshift({ id: TP.Fmt.uid('fb'), message: msg.slice(0, 300), ts: Date.now() });
    if (local.feedback.length > 20) local.feedback.length = 20;
    saveLocal();
    return local.feedback[0];
  }

  function resetAccount() {
    const keepSession = local.session;
    const keepHistory = local.history;
    const keepAvHistory = local.aviatorHistory;
    const keepLjHistory = local.luckyJetHistory;
    local = {
      session: keepSession,
      user: {
        ...local.user,
        balance: TP_CONFIG.START_BALANCE,
        vip: 1,
        lastLogin: TP.Fmt.dateTime()
      },
      ticker: local.ticker,
      settings: { sound: local.settings.sound !== false, language: local.settings.language || 'English' },
      activity: { lastCheckIn: '', checkIns: [], redeemedCodes: [] },
      bets: [],
      aviatorBets: [],
      aviatorHistory: keepAvHistory || [],
      luckyJetBets: [],
      luckyJetHistory: keepLjHistory || [],
      transactions: [],
      history: keepHistory || {},
      safeBalance: 0,
      safePendingInterest: 0,
      safeLastTs: Date.now(),
      safeTotalEarned: 0,
      depositHistory: [],
      vaultHistory: [],
      claimedVipRewards: [],
      feedback: []
    };
    saveLocal();
    emit('wallet', local.user.balance);
    return local.user;
  }

  // ---------- Aviator local Persistence ----------
  function ensureAviator() {
    if (!Array.isArray(local.aviatorBets)) local.aviatorBets = [];
    if (!Array.isArray(local.aviatorHistory)) local.aviatorHistory = [];
  }
  function getAviatorHistory() {
    ensureAviator();
    return local.aviatorHistory;
  }
  function setAviatorHistory(arr) {
    ensureAviator();
    local.aviatorHistory = Array.isArray(arr) ? arr.slice(0, 60) : [];
    saveLocal();
  }
  function getAviatorBets() {
    ensureAviator();
    return local.aviatorBets;
  }
  function createAviatorBet({ roundId, stake, panel }) {
    ensureAviator();
    const s = Math.round(Number(stake) * 100) / 100;
    if (!Number.isFinite(s) || s < 1 || s > TP_CONFIG.MAX_BET) return { ok: false, msg: `Bet must be ₹1 – ₹${TP_CONFIG.MAX_BET.toLocaleString('en-IN')}.` };
    if (local.user.balance < s) return { ok: false, msg: 'Insufficient balance.' };
    local.user.balance = Math.round((local.user.balance - s) * 100) / 100;
    const bet = {
      id: TP.Fmt.uid('av'),
      roundId,
      panel,
      stake: s,
      payout: 0,
      cashedAt: 0,
      crashAt: 0,
      status: 'pending',
      createdAt: Date.now()
    };
    local.aviatorBets.unshift(bet);
    if (local.aviatorBets.length > 200) local.aviatorBets.length = 200;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'bet',
      label: `Aviator #${roundId} (Bet ${panel})`,
      amount: -s,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return { ok: true, bet };
  }
  function refundAviatorBet(betId) {
    ensureAviator();
    const idx = local.aviatorBets.findIndex((b) => b.id === betId && b.status === 'pending');
    if (idx === -1) return false;
    const b = local.aviatorBets[idx];
    local.user.balance = Math.round((local.user.balance + b.stake) * 100) / 100;
    local.aviatorBets.splice(idx, 1);
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'refund',
      label: `Aviator Cancelled (#${b.roundId})`,
      amount: b.stake,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }
  function settleAviatorBet(betId, payout, crashAt, cashedAt) {
    ensureAviator();
    const b = local.aviatorBets.find((x) => x.id === betId);
    if (!b || b.status !== 'pending') return false;
    const pay = Math.round((Number(payout) || 0) * 100) / 100;
    b.payout = pay;
    if (crashAt) b.crashAt = Number(crashAt);
    if (cashedAt) b.cashedAt = Number(cashedAt);
    b.status = pay > 0 ? 'win' : 'loss';
    if (pay > 0) {
      local.user.balance = Math.round((local.user.balance + pay) * 100) / 100;
      local.transactions.unshift({
        id: TP.Fmt.uid('tx'),
        type: 'win',
        label: `Aviator Cash Out (${Number(cashedAt).toFixed(2)}×)`,
        amount: pay,
        balanceAfter: local.user.balance,
        ts: Date.now()
      });
      if (local.transactions.length > 300) local.transactions.length = 300;
    }
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }

  // ---------- Lucky Jet local Persistence (independent crash table) ----------
  function ensureLuckyJet() {
    if (!Array.isArray(local.luckyJetBets)) local.luckyJetBets = [];
    if (!Array.isArray(local.luckyJetHistory)) local.luckyJetHistory = [];
  }
  function getLuckyJetHistory() {
    ensureLuckyJet();
    return local.luckyJetHistory;
  }
  function setLuckyJetHistory(arr) {
    ensureLuckyJet();
    local.luckyJetHistory = Array.isArray(arr) ? arr.slice(0, 60) : [];
    saveLocal();
  }
  function getLuckyJetBets() {
    ensureLuckyJet();
    return local.luckyJetBets;
  }
  function createLuckyJetBet({ roundId, stake, panel }) {
    ensureLuckyJet();
    const s = Math.round(Number(stake) * 100) / 100;
    if (!Number.isFinite(s) || s < 1 || s > TP_CONFIG.MAX_BET) return { ok: false, msg: `Bet must be ₹1 – ₹${TP_CONFIG.MAX_BET.toLocaleString('en-IN')}.` };
    if (local.user.balance < s) return { ok: false, msg: 'Insufficient balance.' };
    local.user.balance = Math.round((local.user.balance - s) * 100) / 100;
    const bet = {
      id: TP.Fmt.uid('lj'),
      roundId,
      panel,
      stake: s,
      payout: 0,
      cashedAt: 0,
      crashAt: 0,
      status: 'pending',
      createdAt: Date.now()
    };
    local.luckyJetBets.unshift(bet);
    if (local.luckyJetBets.length > 200) local.luckyJetBets.length = 200;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'bet',
      label: `Lucky Jet #${roundId} (Bet ${panel})`,
      amount: -s,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return { ok: true, bet };
  }
  function refundLuckyJetBet(betId) {
    ensureLuckyJet();
    const idx = local.luckyJetBets.findIndex((b) => b.id === betId && b.status === 'pending');
    if (idx === -1) return false;
    const b = local.luckyJetBets[idx];
    local.user.balance = Math.round((local.user.balance + b.stake) * 100) / 100;
    local.luckyJetBets.splice(idx, 1);
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'refund',
      label: `Lucky Jet Cancelled (#${b.roundId})`,
      amount: b.stake,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }
  function settleLuckyJetBet(betId, payout, crashAt, cashedAt) {
    ensureLuckyJet();
    const b = local.luckyJetBets.find((x) => x.id === betId);
    if (!b || b.status !== 'pending') return false;
    const pay = Math.round((Number(payout) || 0) * 100) / 100;
    b.payout = pay;
    if (crashAt) b.crashAt = Number(crashAt);
    if (cashedAt) b.cashedAt = Number(cashedAt);
    b.status = pay > 0 ? 'win' : 'loss';
    if (pay > 0) {
      local.user.balance = Math.round((local.user.balance + pay) * 100) / 100;
      local.transactions.unshift({
        id: TP.Fmt.uid('tx'),
        type: 'win',
        label: `Lucky Jet Cash Out (${Number(cashedAt).toFixed(2)}×)`,
        amount: pay,
        balanceAfter: local.user.balance,
        ts: Date.now()
      });
      if (local.transactions.length > 300) local.transactions.length = 300;
    }
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }

  // ---------- Rocket Queen local Persistence (independent crash table) ----------
  function ensureRocketQueen() {
    if (!Array.isArray(local.rocketQueenBets)) local.rocketQueenBets = [];
    if (!Array.isArray(local.rocketQueenHistory)) local.rocketQueenHistory = [];
  }
  function getRocketQueenHistory() {
    ensureRocketQueen();
    return local.rocketQueenHistory;
  }
  function setRocketQueenHistory(arr) {
    ensureRocketQueen();
    local.rocketQueenHistory = Array.isArray(arr) ? arr.slice(0, 60) : [];
    saveLocal();
  }
  function getRocketQueenBets() {
    ensureRocketQueen();
    return local.rocketQueenBets;
  }
  function createRocketQueenBet({ roundId, stake, panel }) {
    ensureRocketQueen();
    const s = Math.round(Number(stake) * 100) / 100;
    if (!Number.isFinite(s) || s < 1 || s > TP_CONFIG.MAX_BET) return { ok: false, msg: `Bet must be ₹1 – ₹${TP_CONFIG.MAX_BET.toLocaleString('en-IN')}.` };
    if (local.user.balance < s) return { ok: false, msg: 'Insufficient balance.' };
    local.user.balance = Math.round((local.user.balance - s) * 100) / 100;
    const bet = {
      id: TP.Fmt.uid('rq'),
      roundId,
      panel,
      stake: s,
      payout: 0,
      cashedAt: 0,
      crashAt: 0,
      status: 'pending',
      createdAt: Date.now()
    };
    local.rocketQueenBets.unshift(bet);
    if (local.rocketQueenBets.length > 200) local.rocketQueenBets.length = 200;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'bet',
      label: `Rocket Queen #${roundId} (Bet ${panel})`,
      amount: -s,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return { ok: true, bet };
  }
  function refundRocketQueenBet(betId) {
    ensureRocketQueen();
    const idx = local.rocketQueenBets.findIndex((b) => b.id === betId && b.status === 'pending');
    if (idx === -1) return false;
    const b = local.rocketQueenBets[idx];
    local.user.balance = Math.round((local.user.balance + b.stake) * 100) / 100;
    local.rocketQueenBets.splice(idx, 1);
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'refund',
      label: `Rocket Queen Cancelled (#${b.roundId})`,
      amount: b.stake,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }
  function settleRocketQueenBet(betId, payout, crashAt, cashedAt) {
    ensureRocketQueen();
    const b = local.rocketQueenBets.find((x) => x.id === betId);
    if (!b || b.status !== 'pending') return false;
    const pay = Math.round((Number(payout) || 0) * 100) / 100;
    b.payout = pay;
    if (crashAt) b.crashAt = Number(crashAt);
    if (cashedAt) b.cashedAt = Number(cashedAt);
    b.status = pay > 0 ? 'win' : 'loss';
    if (pay > 0) {
      local.user.balance = Math.round((local.user.balance + pay) * 100) / 100;
      local.transactions.unshift({
        id: TP.Fmt.uid('tx'),
        type: 'win',
        label: `Rocket Queen Cash Out (${Number(cashedAt).toFixed(2)}×)`,
        amount: pay,
        balanceAfter: local.user.balance,
        ts: Date.now()
      });
      if (local.transactions.length > 300) local.transactions.length = 300;
    }
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }

  // ---------- Arcade Games (Mines, Plinko, Limbo) Atomic Persistence ----------
  function ensureArcade() {
    if (!Array.isArray(local.arcadeBets)) local.arcadeBets = [];
  }
  function getArcadeHistory(game) {
    ensureArcade();
    return game ? local.arcadeBets.filter((b) => b.game === game) : local.arcadeBets;
  }
  function debitArcadeBet({ game, title, detail, stake }) {
    ensureArcade();
    const s = Math.round(Number(stake) * 100) / 100;
    const double = game === 'double';
    if (double && (isLive || TP_CONFIG.GATEWAY_LIVE !== false)) return { ok: false, msg: 'Preview only.' };
    const min = double ? 0.1 : TP_CONFIG.MIN_BET;
    const max = double ? 10000 : TP_CONFIG.MAX_BET;
    if (!Number.isFinite(s) || s < min || s > max) {
      return { ok: false, msg: double ? 'Select 0.1–10,000 coins.' : 'Bet must be ₹' + min + ' – ₹' + max.toLocaleString('en-IN') + '.' };
    }
    if (local.user.balance < s) return { ok: false, msg: 'Insufficient balance.' };
    local.user.balance = Math.round((local.user.balance - s) * 100) / 100;
    const bet = {
      id: TP.Fmt.uid(String(game || 'arc').slice(0, 2)),
      game: String(game || 'arcade'),
      title: String(title || game || 'Arcade'),
      detail: String(detail || ''),
      period: `${String(game || 'AR').slice(0, 2).toUpperCase()}${String(Date.now()).slice(-5)}`,
      stake: s,
      payout: 0,
      multiplier: 0,
      status: 'pending',
      resultText: 'In progress',
      createdAt: Date.now()
    };
    local.arcadeBets.unshift(bet);
    if (local.arcadeBets.length > 250) local.arcadeBets.length = 250;
    local.transactions.unshift({
      id: TP.Fmt.uid('tx'),
      type: 'bet',
      label: bet.title,
      amount: -s,
      balanceAfter: local.user.balance,
      ts: Date.now()
    });
    if (local.transactions.length > 300) local.transactions.length = 300;
    saveLocal();
    emit('wallet', local.user.balance);
    return { ok: true, bet };
  }
  function settleArcadeBet(betId, { payout, multiplier, status, detail, resultText }) {
    ensureArcade();
    const b = local.arcadeBets.find((x) => x.id === betId);
    if (!b || b.status !== 'pending') return false;
    const pay = Math.round((Number(payout) || 0) * 100) / 100;
    b.payout = pay;
    b.multiplier = Number(multiplier) || 0;
    b.status = status || (pay > 0 ? 'win' : 'loss');
    if (detail !== undefined) b.detail = String(detail);
    if (resultText !== undefined) b.resultText = String(resultText);
    if (pay > 0) {
      local.user.balance = Math.round((local.user.balance + pay) * 100) / 100;
      local.transactions.unshift({
        id: TP.Fmt.uid('tx'),
        type: 'win',
        label: `${b.title} (${b.multiplier.toFixed(2)}×)`,
        amount: pay,
        balanceAfter: local.user.balance,
        ts: Date.now()
      });
      if (local.transactions.length > 300) local.transactions.length = 300;
    }
    saveLocal();
    emit('wallet', local.user.balance);
    return true;
  }

  // ---------- Aviator Live Backend Sync (when API_BASE is set) ----------
  function setServerOffset(serverTimeMs) {
    if (Number.isFinite(Number(serverTimeMs))) {
      serverOffsetMs = Number(serverTimeMs) - Date.now();
    }
  }
  async function getAviatorStateRemote() {
    const data = await http('/api/aviator/state');
    if (data && data.serverTime) setServerOffset(data.serverTime);
    return data;
  }
  async function getAviatorMyBetsRemote() {
    if (!local.session.token && !local.session.loggedIn) return { items: [] };
    return http('/api/aviator/my-bets');
  }
  async function placeAviatorBetRemote({ panel, stake, autoCashAt, roundId }) {
    const data = await http('/api/aviator/bet', {
      method: 'POST',
      body: JSON.stringify({ panel, stake, autoCashAt: autoCashAt || null, roundId })
    });
    if (typeof data.balance === 'number') {
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
    }
    return data;
  }
  async function cancelAviatorBetRemote(betId) {
    const data = await http('/api/aviator/cancel', {
      method: 'POST',
      body: JSON.stringify({ betId })
    });
    if (typeof data.balance === 'number') {
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
    }
    return data;
  }
  async function cashOutAviatorBetRemote(betId) {
    const data = await http('/api/aviator/cashout', {
      method: 'POST',
      body: JSON.stringify({ betId })
    });
    if (typeof data.balance === 'number') {
      local.user.balance = data.balance;
      saveLocal();
      emit('wallet', local.user.balance);
    }
    return data;
  }
  function connectAviatorStream({ onState, onCrash, onBets, onError }) {
    if (!isLive || typeof EventSource === 'undefined') return () => {};
    let closed = false;
    let es = null;
    let retryTimer = null;
    function open() {
      if (closed) return;
      try {
        es = new EventSource(`${BASE}/api/aviator/stream`);
        es.addEventListener('state', (e) => {
          try {
            const d = JSON.parse(e.data);
            if (d.serverTime) setServerOffset(d.serverTime);
            if (onState) onState(d);
          } catch { /* ignore */ }
        });
        es.addEventListener('crash', (e) => {
          try {
            const d = JSON.parse(e.data);
            if (d.serverTime) setServerOffset(d.serverTime);
            if (onCrash) onCrash(d);
          } catch { /* ignore */ }
        });
        es.addEventListener('bets', (e) => {
          try {
            const d = JSON.parse(e.data);
            if (onBets) onBets(d);
          } catch { /* ignore */ }
        });
        es.onerror = () => {
          try { es.close(); } catch { /* */ }
          es = null;
          if (onError) onError();
          if (!closed) retryTimer = setTimeout(open, 3000);
        };
      } catch {
        if (!closed) retryTimer = setTimeout(open, 3000);
      }
    }
    open();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (es) { try { es.close(); } catch { /* */ } es = null; }
    };
  }

  return {
    isLive,
    getServerNow: nowMs,
    getUser: () => { ensureAccount(); return local.user; },
    isLoggedIn: () => Boolean(local.session.loggedIn),
    getTicker: () => local.ticker,
    getTransactions: () => local.transactions,
    getAllLocalBets: () => local.bets,
    getActivity: () => ensureActivity(),
    getSound: () => local.settings.sound !== false,
    setSound,
    exchangeClerkSession,
    loginEmail,
    registerEmail,
    login,
    register,
    logout,
    refreshUser,
    getState,
    getHistory,
    getChart,
    getMyHistory,
    placeBet,
    addBalance: addBalanceTracked,
    moveSafe,
    getBonusSummary,
    getRewardConfig,
    updateRewardConfig,
    getWageringInfo,
    getRewardsOverview,
    claimLossBack,
    claimDailyDeposit,
    claimDepositBonus,
    claimInviteMilestone,
    recordWheelSpin,
    getActivityMissions,
    claimMission,
    getRebateInfo,
    claimRebate,
    getReferralInfo: async function () {
      const u = local.user || {};
      const fallbackCode = u.inviteCode || `TP${String(u.uid || '584192').slice(-6)}`;
      if (!u.inviteCode) { u.inviteCode = fallbackCode; saveLocal(); }
      if (isLive) {
        try {
          const data = await http('/referral/summary', { method: 'GET' });
          if (data && data.inviteCode) {
            u.inviteCode = data.inviteCode;
            u.referredBy = data.referredBy || '';
            u.referrals = Array.isArray(data.members) ? data.members : [];
            saveLocal();
            return data;
          }
        } catch { /* fall back to local */ }
      }
      const members = Array.isArray(u.referrals) ? u.referrals : [];
      return {
        inviteCode: u.inviteCode,
        referredBy: u.referredBy || '',
        totalMembers: members.length,
        counts: {
          direct: members.filter((m) => Number(m.level) === 1).length,
          sub: members.filter((m) => Number(m.level) === 2).length,
          team: members.filter((m) => Number(m.level) === 3).length
        },
        members
      };
    },
    applyReferralCode: async function (code) {
      const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
      if (clean.length < 3) throw new Error('Enter a valid invite code.');
      const u = local.user || {};
      const myCode = u.inviteCode || `TP${String(u.uid || '584192').slice(-6)}`;
      if (u.referredBy) throw new Error(`Already linked to ${u.referredBy}`);
      if (clean === myCode) throw new Error('You cannot use your own invite code.');
      if (isLive) {
        const res = await http('/referral/apply', { method: 'POST', body: JSON.stringify({ code: clean }) });
        u.referredBy = res.referredBy || clean;
        saveLocal();
        return res;
      }
      u.referredBy = clean;
      saveLocal();
      return { ok: true, referredBy: clean };
    },
    getFirstGiftInfo,
    claimFirstGift,
    getAttendanceInfo,
    claimDailyCheckIn,
    getJackpotInfo,
    claimJackpot,
    getWheelInfo,
    spinInviteWheel,
    redeemCode,
    getGiftHistory,
    VIP_TIERS,
    getVipInfo,
    claimVipLevelReward,
    getSafeInfo,
    safeTransferIn,
    safeTransferOut,
    claimSafeInterest,
    getDepositHistory,
    getVaultHistory,
    getUnifiedGameHistory,
    getGameStats,
    getNotifications,
    getCoupons,
    updateProfileName,
    getAvatar,
    setAvatar,
    getLanguage,
    setLanguage,
    submitFeedback,
    resetAccount,
    getAviatorHistory,
    setAviatorHistory,
    getAviatorBets,
    createAviatorBet,
    refundAviatorBet,
    settleAviatorBet,
    getLuckyJetHistory,
    setLuckyJetHistory,
    getLuckyJetBets,
    createLuckyJetBet,
    refundLuckyJetBet,
    settleLuckyJetBet,
    getRocketQueenHistory,
    setRocketQueenHistory,
    getRocketQueenBets,
    createRocketQueenBet,
    refundRocketQueenBet,
    settleRocketQueenBet,
    getArcadeHistory,
    debitArcadeBet,
    settleArcadeBet,
    getAviatorStateRemote,
    getAviatorMyBetsRemote,
    placeAviatorBetRemote,
    cancelAviatorBetRemote,
    cashOutAviatorBetRemote,
    connectAviatorStream,
    startSync,
    onTick: (fn) => listeners.tick.add(fn),
    onReveal: (fn) => listeners.reveal.add(fn),
    onWallet: (fn) => listeners.wallet.add(fn)
  };
})();
