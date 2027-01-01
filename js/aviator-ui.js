/* =====================================================================
   Tiranga Play · Aviator — Synchronized Continuous Flight Engine
   - LIVE MODE (TP.API.isLive): Streams authoritative rounds, commitHash,
     real multiplayer bets, cashouts & crashes straight from the backend
     server (/api/aviator/stream + REST) so EVERY mobile sees the exact
     same flight & crash point!
   - PREVIEW MODE (API_BASE empty): Uses deterministic UTC clock-synced
     10-minute epochs so every device sees the exact same round ID,
     multiplier curve & history strip even before Render is connected.
     (NOTE: Deploy /server & set API_BASE in js/config.js for real secret
     unpredictable server-side RNG!)
   ===================================================================== */
window.TP = window.TP || {};

TP.AviatorUI = (function () {
  const WAIT_MS = 5000;
  const CRASH_MS = 2600;
  const GROWTH_RATE = 0.22;
  const MAX_MULT = 1000;
  const EPOCH_MS = 600000; // 10-minute UTC preview epochs

  let mountedRoot = null;
  let raf = null;
  let stopStream = null;
  let splashTimer = null;

  // Crisp 3/4 line-art vintage prop plane matching reference loading screen
  const SPLASH_PLANE_SVG = `<svg class="av-splash-plane" viewBox="0 0 260 155" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#f04a6c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <!-- Tail fin & horizontal stabilizer -->
      <path d="M72 64 L54 44 C51 40 57 36 62 41 L88 58" fill="#18121a"/>
      <path d="M68 68 L48 72 C44 73 45 78 51 78 L80 74" fill="#18121a"/>
      <!-- Far top wing stretching up-right -->
      <path d="M138 56 L186 22 C194 16 208 19 204 26 L160 66" fill="#24111a"/>
      <path d="M150 56 L195 25" stroke-width="1.6" opacity="0.65"/>
      <!-- Main fuselage body -->
      <path d="M62 63 C78 52 128 48 164 56 C181 60 190 73 185 88 C181 100 165 104 146 101 C116 96 76 81 61 70 Z" fill="#141117"/>
      <!-- Inner fuselage highlight swoosh -->
      <path d="M75 68 C100 76 124 85 152 89" stroke-width="1.8" opacity="0.7"/>
      <!-- Open domed cockpit canopy -->
      <path d="M106 54 C112 36 138 33 145 52" fill="#231620"/>
      <path d="M114 52 C118 41 134 39 138 51" stroke-width="1.7" opacity="0.75"/>
      <path d="M126 38 L124 52" stroke-width="1.7" opacity="0.75"/>
      <!-- Near swept wing stretching down-left -->
      <path d="M126 78 L58 118 C47 125 36 118 44 109 L102 68" fill="#24111a"/>
      <path d="M51 114 L112 75" stroke-width="1.8" opacity="0.68"/>
      <!-- Landing gear struts & dual wheels -->
      <path d="M138 96 L128 118 M150 98 L138 122 M126 114 L145 108" stroke-width="2.4"/>
      <ellipse cx="129" cy="126" rx="10" ry="13" transform="rotate(-12 129 126)" fill="#120f15"/>
      <ellipse cx="129" cy="126" rx="4.5" ry="6" transform="rotate(-12 129 126)" stroke-width="2"/>
      <path d="M158 98 L160 112" stroke-width="2.2"/>
      <ellipse cx="163" cy="116" rx="7.5" ry="9.5" transform="rotate(-10 163 116)" fill="#120f15"/>
      <ellipse cx="163" cy="116" rx="3" ry="4" transform="rotate(-10 163 116)" stroke-width="1.8"/>
      <!-- Round radial engine cowling ring -->
      <ellipse cx="171" cy="79" rx="16" ry="20" transform="rotate(-10 171 79)" fill="#1f1118"/>
      <ellipse cx="174" cy="79" rx="10" ry="13" transform="rotate(-10 174 79)" stroke-width="2"/>
      <!-- Horizontal twin-blade propeller + spinner -->
      <ellipse cx="151" cy="83" rx="22" ry="4.6" transform="rotate(-10 151 83)" fill="#29121c"/>
      <ellipse cx="198" cy="74" rx="21" ry="4.6" transform="rotate(-10 198 74)" fill="#29121c"/>
      <circle cx="175" cy="79" r="5" fill="#f04a6c"/>
    </g>
  </svg>`;

  const SPLASH_SPINNER_SVG = `<svg class="av-splash-spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <g stroke="#86efac" stroke-width="2.4" stroke-linecap="round">
      <line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22" opacity="0.3"/>
      <line x1="2" y1="12" x2="6" y2="12" opacity="0.5"/><line x1="18" y1="12" x2="22" y2="12" opacity="0.8"/>
      <line x1="4.9" y1="4.9" x2="7.7" y2="7.7" opacity="0.9"/><line x1="16.3" y1="16.3" x2="19.1" y2="19.1" opacity="0.4"/>
      <line x1="19.1" y1="4.9" x2="16.3" y2="7.7" opacity="0.7"/><line x1="7.7" y1="16.3" x2="4.9" y2="19.1" opacity="0.25"/>
    </g>
  </svg>`;

  let phase = 'waiting'; // 'waiting' | 'flying' | 'crashed'
  let phaseStartMs = 0;
  let flyingAtMs = 0;
  let roundId = 0;
  let crashPoint = 1.00;
  let curMult = 1.00;
  let commitHash = '';
  let secretSeed = '';
  let historyCache = [];
  let serverBets = [];
  let myRemoteBets = [];
  let lastHandledRoundId = 0;
  let lastCrashRoundId = 0;
  let activeGrowthRate = GROWTH_RATE;
  let activeWaitMs = WAIT_MS;
  let activeCrashMs = CRASH_MS;
  let streamConnected = false;

  let drawerOpen = false;
  let feedTab = 'all';       // 'all' | 'my' | 'top'
  let topMetric = 'x';       // 'x' | 'win' | 'rounds'
  let topWindow = 'day';     // 'day' | 'month' | 'year'
  let sunAngle = 0;
  let lastFrameMs = 0;
  let simBets = [];

  // Two independent panels matching dual-bet Aviator UX
  const panels = [
    { idx: 0, mode: 'bet', stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 1.50, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0, cashedAt: 0 },
    { idx: 1, mode: 'bet', stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0, cashedAt: 0 }
  ];

  const SIM_HANDLES = [
    ['1***3', '#3b7bff'], ['1***5', '#ff8c24'], ['1***8', '#12c173'], ['1***9', '#8b5cf6'],
    ['1***0', '#f14a3f'], ['1***2', '#0ea5e9'], ['1***6', '#ec4899'], ['1***1', '#14b8a6'],
    ['1***4', '#eab308'], ['1***7', '#6366f1']
  ];
  const PREVIEW_TOP = [
    { user: '1***2', date: '26-12-30', bet: 360, mult: 908.94, win: 327218.40, max: 932.65, rounds: 412, winScope: 'day', col: '#f59e0b' },
    { user: '1***1', date: '26-12-30', bet: 970, mult: 824.74, win: 799997.80, max: 932.65, rounds: 289, winScope: 'day', col: '#ec4899' },
    { user: '1***9', date: '26-12-30', bet: 20, mult: 757.24, win: 15144.80, max: 932.65, rounds: 194, winScope: 'month', col: '#10b981' },
    { user: '1***3', date: '26-12-29', bet: 500, mult: 418.20, win: 209100.00, max: 512.10, rounds: 621, winScope: 'month', col: '#6366f1' },
    { user: '1***7', date: '26-12-28', bet: 100, mult: 984.50, win: 98450.00, max: 999.00, rounds: 908, winScope: 'year', col: '#ef4444' }
  ];

  function multAtElapsed(elapsedMs, rate) {
    const sec = Math.max(0, Number(elapsedMs) || 0) / 1000;
    return Math.max(1.00, Math.floor(Math.exp(sec * (rate || GROWTH_RATE)) * 100) / 100);
  }

  function durationForCrash(cp) {
    const v = Number(cp) || 1.00;
    if (v <= 1.00) return 0;
    return Math.ceil((Math.log(v) / GROWTH_RATE) * 1000);
  }

  function pillClass(v) {
    if (v >= 10) return 'high';
    if (v >= 2) return 'mid';
    return 'low';
  }

  // ---------- Deterministic UTC Clock-Sync (OFFLINE PREVIEW ONLY) ----------
  function seededU(seedStr) {
    const h = TP.RNG.hash32(seedStr);
    const t = Math.imul(h ^ (h >>> 15), 2246822507);
    const u = Math.imul(t ^ (t >>> 13), 3266489909);
    return ((u ^ (u >>> 16)) >>> 0) / 4294967296;
  }

  function seededCrash(epochId, seq) {
    const u = seededU(`av_sync_v1:${epochId}:${seq}`);
    if (u < 0.03) return 1.00;
    const m = Math.floor((0.97 / Math.max(0.0009, 1 - u)) * 100) / 100;
    return Math.max(1.01, Math.min(MAX_MULT, m));
  }

  function computePreviewEpochHistory(epochId) {
    const arr = [];
    let t = 0;
    let seq = 0;
    while (t < EPOCH_MS && seq < 120) {
      const cp = seededCrash(epochId, seq);
      arr.push(cp);
      t += WAIT_MS + durationForCrash(cp) + CRASH_MS;
      seq++;
    }
    return arr;
  }

  function getPreviewClockSnapshot(nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const epochId = Math.floor(now / EPOCH_MS);
    const epochStart = epochId * EPOCH_MS;
    const inEpoch = now - epochStart;

    let t = 0;
    let seq = 0;
    const histCur = [];
    let cur = null;

    while (seq < 150) {
      const cp = seededCrash(epochId, seq);
      const flyDur = durationForCrash(cp);
      const total = WAIT_MS + flyDur + CRASH_MS;
      const rid = epochId * 100 + seq;
      if (inEpoch < t + total) {
        const localOff = inEpoch - t;
        let ph = 'waiting';
        let phStart = epochStart + t;
        let flyStart = epochStart + t + WAIT_MS;
        if (localOff < WAIT_MS) {
          ph = 'waiting';
        } else if (localOff < WAIT_MS + flyDur) {
          ph = 'flying';
          phStart = flyStart;
        } else {
          ph = 'crashed';
          phStart = flyStart + flyDur;
        }
        cur = {
          roundId: rid,
          phase: ph,
          phaseStartMs: phStart,
          flyingAtMs: flyStart,
          crashPoint: cp,
          flyDur,
          commitHash: TP.RNG.fakeHash(`av_preview:${rid}:${cp.toFixed(2)}`),
          seq
        };
        break;
      }
      histCur.push(cp);
      t += total;
      seq++;
    }

    if (!cur) {
      const rid = epochId * 100 + seq;
      const cp = seededCrash(epochId, seq);
      cur = {
        roundId: rid,
        phase: 'waiting',
        phaseStartMs: now,
        flyingAtMs: now + WAIT_MS,
        crashPoint: cp,
        flyDur: durationForCrash(cp),
        commitHash: TP.RNG.fakeHash(`av_preview:${rid}:${cp.toFixed(2)}`),
        seq
      };
    }

    const hist = [...histCur].reverse();
    if (hist.length < 54) {
      const prev = computePreviewEpochHistory(epochId - 1).reverse();
      for (const v of prev) {
        if (hist.length >= 54) break;
        hist.push(v);
      }
    }
    cur.history = hist.slice(0, 54);
    return cur;
  }

  function buildSimBets(rid) {
    if (TP.CrashFeed && typeof TP.CrashFeed.buildRoundBetters === 'function') {
      simBets = TP.CrashFeed.buildRoundBetters(rid, 'av', 13);
      return;
    }
    simBets = SIM_HANDLES.map(([name, color], i) => {
      const stakes = [8000, 6900, 5900, 3900, 3800, 950, 940, 820, 790, 500];
      const u = seededU(`av_sim:${rid}:${i}`);
      const target = Math.round((1.12 + u * 2.8) * 100) / 100;
      return { name, color, stake: stakes[i] || 200, target, cashedAt: 0, payout: 0, won: false };
    });
  }

  function updateWalletEls() {
    const val = TP.Fmt.money(TP.API.getUser().balance);
    document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = val; });
  }

  function updateHeaderMeta() {
    if (!mountedRoot) return;
    const rid = mountedRoot.querySelector('#avRoundId');
    if (rid) rid.textContent = `Round ID: ${roundId || '—'}`;
    const modeEl = mountedRoot.querySelector('#avSyncLbl');
    if (modeEl) {
      if (TP.API.isLive) {
        modeEl.textContent = streamConnected ? 'Live Server' : 'Connecting…';
        modeEl.style.color = streamConnected ? 'var(--green)' : 'var(--gold)';
      } else {
        modeEl.textContent = 'Clock Sync';
        modeEl.style.color = 'var(--gold)';
      }
    }
  }

  function renderHistoryStrip() {
    if (!mountedRoot) return;
    const strip = mountedRoot.querySelector('#avHistPills');
    if (strip) {
      strip.innerHTML = historyCache.slice(0, 12).map((v) => `<span class="av-pill ${pillClass(v)}">${Number(v).toFixed(2)}×</span>`).join('');
    }
    const drawer = mountedRoot.querySelector('#avHistDrawer');
    if (drawer) {
      drawer.hidden = !drawerOpen;
      if (drawerOpen) {
        const grid = drawer.querySelector('#avDrawerGrid');
        if (grid) grid.innerHTML = historyCache.slice(0, 54).map((v) => `<span class="av-pill ${pillClass(v)}">${Number(v).toFixed(2)}×</span>`).join('');
      }
    }
  }

  function refreshPanelUI(p) {
    if (!mountedRoot) return;
    const card = mountedRoot.querySelector(`[data-av-panel="${p.idx}"]`);
    if (!card) return;
    card.classList.toggle('queued', p.state === 'queued');
    card.classList.toggle('active', p.state === 'active');

    const waitLbl = card.querySelector('.av-wait-lbl');
    const actBtn = card.querySelector('.av-act-btn');
    const inp = card.querySelector('.av-amt-inp');
    const abChk = card.querySelector('.av-autobet-chk');
    const acChk = card.querySelector('.av-switch');
    const acVal = card.querySelector('.av-target-inp');

    if (inp && document.activeElement !== inp) inp.value = p.stake.toFixed(2);
    card.querySelectorAll('.av-ptab').forEach((b) => b.classList.toggle('active', b.dataset.pm === p.mode));
    if (abChk) abChk.checked = p.autoPlay;
    if (acChk) acChk.checked = p.autoCashOn;
    if (acVal && document.activeElement !== acVal) acVal.value = p.autoCashAt.toFixed(2);

    if (p.state === 'queued') {
      if (waitLbl) { waitLbl.hidden = false; waitLbl.textContent = 'WAITING FOR NEXT ROUND'; }
      actBtn.className = 'av-act-btn cancel';
      actBtn.innerHTML = `CANCEL<span>₹${p.queuedStake.toFixed(2)}</span>`;
    } else if (p.state === 'active' && phase === 'flying') {
      if (waitLbl) waitLbl.hidden = true;
      actBtn.className = 'av-act-btn cashout';
      actBtn.innerHTML = `CASH OUT<span>₹${(p.activeStake * curMult).toFixed(2)}</span>`;
    } else if (p.state === 'active' && phase === 'waiting') {
      if (waitLbl) { waitLbl.hidden = false; waitLbl.textContent = 'BET LOCKED IN'; }
      actBtn.className = 'av-act-btn cancel';
      actBtn.innerHTML = `CANCEL<span>₹${p.activeStake.toFixed(2)}</span>`;
    } else {
      if (waitLbl) waitLbl.hidden = true;
      actBtn.className = 'av-act-btn bet';
      actBtn.innerHTML = `BET<span>${p.stake.toFixed(2)} INR</span>`;
    }
  }

  function renderFeed() {
    if (!mountedRoot) return;
    const box = mountedRoot.querySelector('#avFeedBox');
    if (!box) return;
    if (feedTab === 'all') {
      if (TP.API.isLive) {
        box.innerHTML = `
          <div class="flex items-center justify-between mb-2">
            <div><strong class="text-sm">ALL BETS</strong><div class="text-xs text-muted">${serverBets.length} live server bets</div></div>
            <span class="badge badge-green">Live Server</span>
          </div>
          <div class="av-feed-head"><span>User</span><span>Bet</span><span>X</span><span>Cash out</span></div>
          ${serverBets.length ? serverBets.map((s) => `
            <div class="av-bet-row ${s.status === 'win' ? 'won' : s.status === 'loss' ? 'lost' : ''}">
              <span class="av-user-cell"><i class="av-av" style="background:#3b7bff">${TP.Fmt.esc(String(s.user || 'P').slice(-1))}</i>${TP.Fmt.esc(s.user)}</span>
              <span>${Number(s.stake).toFixed(2)}</span>
              <span class="${s.status === 'win' ? 'text-green' : 'text-muted'}">${s.cashedAt ? `${Number(s.cashedAt).toFixed(2)}×` : ''}</span>
              <span class="${s.status === 'win' ? 'text-green font-bold' : 'text-muted'}">${s.status === 'win' ? Number(s.payout).toFixed(2) : ''}</span>
            </div>
          `).join('') : '<div class="text-center text-muted text-sm" style="padding:20px 0">No bets in this round yet.</div>'}
        `;
      } else {
        const cnt = TP.CrashFeed ? TP.CrashFeed.getTotalCount(roundId, 'av') : (1420 + (Math.abs(roundId * 7) % 240));
        const fmtN = (n) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        box.innerHTML = `
          <div class="flex items-center justify-between mb-2">
            <div><strong class="text-sm">ALL BETS</strong><div class="text-xs text-muted">${cnt}</div></div>
            <span class="badge badge-blue">Synced</span>
          </div>
          <div class="av-feed-head"><span>User</span><span>Bet INR</span><span>X</span><span>Cash out INR</span></div>
          ${simBets.map((s) => `
            <div class="av-bet-row ${s.won ? 'won' : phase === 'crashed' && !s.won ? 'lost' : ''}">
              <span class="av-user-cell">${s.avatar ? s.avatar : `<i class="av-av" style="background:${s.color}">${s.name.slice(-1)}</i>`}${TP.Fmt.esc(s.name)}</span>
              <span>${fmtN(s.stake)}</span>
              <span>${s.won ? `<i class="av-xpill ${s.cashedAt >= 2 ? 'mid' : ''}">${s.cashedAt.toFixed(2)}x</i>` : ''}</span>
              <span class="${s.won ? 'text-green font-bold' : 'text-muted'}">${s.won ? fmtN(s.payout) : ''}</span>
            </div>
          `).join('')}
        `;
      }
    } else if (feedTab === 'my') {
      const myBets = TP.API.isLive ? myRemoteBets : TP.API.getAviatorBets();
      if (!myBets.length) {
        box.innerHTML = `<div class="av-feed-head"><span>Date</span><span>Bet</span><span>X</span><span>Cash out</span></div><div class="text-center text-muted text-sm" style="padding:26px 0">No Aviator bets yet.</div>`;
      } else {
        box.innerHTML = `
          <div class="av-feed-head"><span>Date</span><span>Bet</span><span>X</span><span>Cash out</span></div>
          ${myBets.slice(0, 25).map((b) => `
            <div class="av-bet-row ${b.status === 'win' ? 'won' : b.status === 'loss' ? 'lost' : ''}">
              <span>${TP.Fmt.dateTime(b.createdAt).slice(5, 16)}</span>
              <span>${Number(b.stake).toFixed(2)}</span>
              <span class="${b.status === 'win' ? 'text-green' : 'text-muted'}">${b.cashedAt ? `${Number(b.cashedAt).toFixed(2)}×` : (b.crashAt ? `${Number(b.crashAt).toFixed(2)}×` : '—')}</span>
              <span class="${b.status === 'win' ? 'text-green font-bold' : b.status === 'loss' ? 'text-red' : 'text-muted'}">${b.status === 'win' ? `+${Number(b.payout).toFixed(2)}` : b.status === 'loss' ? 'Busted' : 'Live'}</span>
            </div>
          `).join('')}
        `;
      }
    } else {
      const src = TP.API.isLive ? myRemoteBets : TP.API.getAviatorBets();
      const myWins = src
        .filter((b) => b.status === 'win')
        .map((b) => ({
          user: TP.API.getUser().name.slice(0, 6),
          date: TP.Fmt.dateTime(b.createdAt).slice(2, 10),
          bet: Number(b.stake),
          mult: Number(b.cashedAt || 1),
          win: Number(b.payout),
          max: Number(b.crashAt || b.cashedAt || 1),
          rounds: 1,
          winScope: 'day',
          col: '#12c173'
        }));
      const pool = [...myWins, ...PREVIEW_TOP];
      const filtered = pool.filter((item) => {
        if (topWindow === 'day') return item.winScope === 'day';
        if (topWindow === 'month') return item.winScope === 'day' || item.winScope === 'month';
        return true;
      });
      filtered.sort((a, b) => topMetric === 'x' ? b.mult - a.mult : topMetric === 'win' ? b.win - a.win : b.rounds - a.rounds);

      box.innerHTML = `
        <div class="av-top-filters">
          <div class="av-top-row">
            ${[['x', 'X'], ['win', 'Win'], ['rounds', 'Rounds']].map(([k, l]) => `<button type="button" class="av-top-fbtn ${topMetric === k ? 'active' : ''}" data-tm="${k}">${l}</button>`).join('')}
          </div>
          <div class="av-top-row">
            ${[['day', 'Day'], ['month', 'Month'], ['year', 'Year']].map(([k, l]) => `<button type="button" class="av-top-fbtn ${topWindow === k ? 'active' : ''}" data-tw="${k}">${l}</button>`).join('')}
          </div>
        </div>
        ${filtered.slice(0, 6).map((t) => `
          <div class="av-top-card">
            <div class="flex items-center justify-between">
              <span class="av-user-cell"><i class="av-av" style="background:${t.col}">${t.user.slice(-1)}</i>${TP.Fmt.esc(t.user)} <small class="text-muted">${t.date}</small></span>
              <span class="badge badge-green">Fair</span>
            </div>
            <div class="av-top-stats">
              <div><span>Bet INR</span><strong>${t.bet.toFixed(2)}</strong></div>
              <div><span>Result</span><strong class="text-violet">${t.mult.toFixed(2)}×</strong></div>
              <div><span>Win INR</span><strong class="text-green">${t.win.toFixed(2)}</strong></div>
              <div><span>Round max.</span><strong class="text-gold">${t.max.toFixed(2)}×</strong></div>
            </div>
          </div>
        `).join('')}
      `;
      box.querySelectorAll('[data-tm]').forEach((b) => b.addEventListener('click', () => { topMetric = b.dataset.tm; renderFeed(); }));
      box.querySelectorAll('[data-tw]').forEach((b) => b.addEventListener('click', () => { topWindow = b.dataset.tw; renderFeed(); }));
    }
  }

  // ---------- Remote Mode Hydration & Actions ----------
  async function syncRemoteMyBets() {
    if (!TP.API.isLive) return;
    try {
      const data = await TP.API.getAviatorMyBetsRemote();
      myRemoteBets = Array.isArray(data.items) ? data.items : [];
      // Reconcile panel states against authoritative DB pending bets
      for (const p of panels) {
        const match = myRemoteBets.find((b) => b.status === 'pending' && Number(b.panel) === p.idx + 1);
        if (match) {
          p.betId = match.id;
          p.betRoundId = Number(match.roundId);
          if (Number(match.roundId) > roundId) {
            p.state = 'queued';
            p.queuedStake = Number(match.stake);
            p.activeStake = 0;
          } else {
            p.state = 'active';
            p.activeStake = Number(match.stake);
            p.queuedStake = 0;
          }
        } else if (p.state !== 'idle') {
          p.betId = null;
          p.betRoundId = 0;
          p.activeStake = 0;
          p.queuedStake = 0;
          p.state = 'idle';
        }
        refreshPanelUI(p);
      }
      if (feedTab === 'my' || feedTab === 'top') renderFeed();
    } catch { /* ignore */ }
  }

  function applyServerState(s) {
    if (!s) return;
    const prevRound = roundId;
    const prevPhase = phase;
    streamConnected = true;
    roundId = Number(s.roundId) || roundId;
    phase = s.phase || 'waiting';
    phaseStartMs = Number(s.phaseStartMs) || Date.now();
    flyingAtMs = Number(s.flyingAtMs) || 0;
    activeWaitMs = Number(s.waitMs) || WAIT_MS;
    activeCrashMs = Number(s.crashMs) || CRASH_MS;
    activeGrowthRate = Number(s.growthRate) || GROWTH_RATE;
    commitHash = s.commitHash || '';
    if (s.crashPoint !== undefined) crashPoint = Number(s.crashPoint);
    if (s.secretSeed !== undefined) secretSeed = s.secretSeed;
    if (Array.isArray(s.history)) {
      historyCache = s.history.map(Number);
      renderHistoryStrip();
    }
    if (Array.isArray(s.bets)) {
      serverBets = s.bets;
      if (feedTab === 'all') renderFeed();
    }
    if (roundId !== prevRound) {
      secretSeed = '';
      for (const p of panels) {
        if (p.state === 'queued' && p.betRoundId === roundId) {
          p.state = 'active';
          p.activeStake = p.queuedStake;
          p.queuedStake = 0;
          p.cashedAt = 0;
        } else if (p.state === 'idle' && p.autoPlay && phase === 'waiting') {
          tryPlaceBet(p, true);
        }
        refreshPanelUI(p);
      }
      syncRemoteMyBets();
    } else if (phase !== prevPhase) {
      if (phase === 'crashed') {
        TP.API.refreshUser().catch(() => {});
        syncRemoteMyBets();
      }
      panels.forEach(refreshPanelUI);
    }
    updateHeaderMeta();
  }

  function handleServerCrash(s) {
    if (!s) return;
    crashPoint = Number(s.crashPoint) || crashPoint;
    secretSeed = s.secretSeed || '';
    const hadActive = panels.some((p) => p.state === 'active');
    if (hadActive) TP.Sound.loss();
    applyServerState(s);
    TP.API.refreshUser().catch(() => {});
    syncRemoteMyBets();
  }

  // ---------- Unified Bet / Cancel / Cashout ----------
  async function tryPlaceBet(p, forCurrentRound) {
    const stake = Math.max(1, Math.min(100000, Math.round(Number(p.stake) * 100) / 100));
    p.stake = stake;

    if (TP.API.isLive) {
      const targetRid = forCurrentRound ? roundId : roundId + 1;
      try {
        const res = await TP.API.placeAviatorBetRemote({
          panel: p.idx + 1,
          stake,
          autoCashAt: p.autoCashOn ? p.autoCashAt : null,
          roundId: targetRid
        });
        TP.Sound.tap();
        p.betId = res.bet.id;
        p.betRoundId = Number(res.bet.roundId);
        if (res.bet.queued || Number(res.bet.roundId) > roundId) {
          p.state = 'queued';
          p.queuedStake = stake;
          p.activeStake = 0;
        } else {
          p.state = 'active';
          p.activeStake = stake;
          p.queuedStake = 0;
        }
        updateWalletEls();
        refreshPanelUI(p);
        syncRemoteMyBets();
        return true;
      } catch (err) {
        if (p.autoPlay) p.autoPlay = false;
        TP.UI.toast(err.message || 'Bet failed.', 'error');
        refreshPanelUI(p);
        return false;
      }
    }

    // Local clock-synced preview mode
    const targetRid = forCurrentRound ? roundId : roundId + 1;
    const bet = TP.API.createAviatorBet({ roundId: targetRid, stake, panel: p.idx + 1 });
    if (!bet.ok) {
      if (p.autoPlay) p.autoPlay = false;
      TP.UI.toast(bet.msg, 'error');
      refreshPanelUI(p);
      return false;
    }
    TP.Sound.tap();
    p.betId = bet.bet.id;
    p.betRoundId = targetRid;
    if (forCurrentRound) {
      p.state = 'active';
      p.activeStake = stake;
      p.queuedStake = 0;
    } else {
      p.state = 'queued';
      p.queuedStake = stake;
      p.activeStake = 0;
    }
    updateWalletEls();
    refreshPanelUI(p);
    if (feedTab === 'my') renderFeed();
    return true;
  }

  async function cancelBetPanel(p) {
    if (!p.betId) return;
    if (TP.API.isLive) {
      try {
        await TP.API.cancelAviatorBetRemote(p.betId);
        p.betId = null; p.betRoundId = 0; p.queuedStake = 0; p.activeStake = 0; p.state = 'idle';
        TP.Sound.tap();
        TP.UI.toast('Bet cancelled & refunded.', 'info');
        updateWalletEls();
        refreshPanelUI(p);
        syncRemoteMyBets();
      } catch (err) {
        TP.UI.toast(err.message || 'Cancel failed.', 'error');
      }
      return;
    }
    TP.API.refundAviatorBet(p.betId);
    p.betId = null; p.betRoundId = 0; p.queuedStake = 0; p.activeStake = 0; p.state = 'idle';
    TP.Sound.tap();
    TP.UI.toast('Bet cancelled & refunded.', 'info');
    updateWalletEls();
    refreshPanelUI(p);
    if (feedTab === 'my') renderFeed();
  }

  function showAvWinBanner(mult, amount) {
    if (typeof document === 'undefined') return;
    let stack = document.getElementById('avWinStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'avWinStack';
      stack.className = 'av-win-stack';
      document.body.appendChild(stack);
    }
    while (stack.children.length >= 2) stack.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'av-win-banner';
    const amtFmt = Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    el.innerHTML = `
      <div class="av-wb-left">
        <small>You cashed out!</small>
        <strong>${Number(mult).toFixed(2)}×</strong>
      </div>
      <div class="av-wb-pill">
        <strong>${amtFmt} ₹</strong>
        <small>Your winnings</small>
      </div>
    `;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        if (stack && !stack.children.length) stack.remove();
      }, 280);
    }, 3200);
  }

  async function cashOutPanel(p) {
    if (p.state !== 'active' || phase !== 'flying' || !p.betId) return;
    if (TP.API.isLive) {
      try {
        const res = await TP.API.cashOutAviatorBetRemote(p.betId);
        p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.cashedAt = res.cashedAt; p.state = 'idle';
        TP.Sound.cashout();
        showAvWinBanner(res.cashedAt, res.payout);
        updateWalletEls();
        refreshPanelUI(p);
        syncRemoteMyBets();
      } catch (err) {
        TP.UI.toast(err.message || 'Too late — plane flew away!', 'error');
        syncRemoteMyBets();
      }
      return;
    }
    const mult = curMult;
    const payout = Math.round(p.activeStake * mult * 100) / 100;
    TP.API.settleAviatorBet(p.betId, payout, null, mult);
    p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.cashedAt = mult; p.state = 'idle';
    TP.Sound.cashout();
    showAvWinBanner(mult, payout);
    updateWalletEls();
    refreshPanelUI(p);
    renderFeed();
  }

  // ---------- Canvas Renderer (Responsive DPR + Reference Red Monoplane) ----------
  function drawStage(canvas, m, flyAwayProg) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 380));
    const h = Math.max(170, Math.round(rect.height || 196));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Base dark canvas
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, w, h);

    // Atmospheric radial glow behind multiplier (bright cyan-blue <2x, violet 2-10x, magenta >=10x)
    const cx = w * 0.56;
    const cy = h * 0.46;
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.62);
    if (phase === 'crashed') {
      glow.addColorStop(0, 'rgba(186, 28, 52, 0.52)');
      glow.addColorStop(0.5, 'rgba(92, 14, 28, 0.24)');
      glow.addColorStop(1, 'rgba(6, 8, 13, 0)');
    } else if (m >= 10 && phase === 'flying') {
      glow.addColorStop(0, 'rgba(202, 42, 138, 0.56)');
      glow.addColorStop(0.5, 'rgba(88, 22, 92, 0.24)');
      glow.addColorStop(1, 'rgba(6, 8, 13, 0)');
    } else if (m >= 2 && phase === 'flying') {
      glow.addColorStop(0, 'rgba(124, 62, 238, 0.54)');
      glow.addColorStop(0.5, 'rgba(56, 30, 118, 0.24)');
      glow.addColorStop(1, 'rgba(6, 8, 13, 0)');
    } else {
      glow.addColorStop(0, 'rgba(72, 198, 238, 0.64)');
      glow.addColorStop(0.45, 'rgba(22, 112, 152, 0.36)');
      glow.addColorStop(1, 'rgba(6, 8, 13, 0)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const ox = w >= 640 ? 34 : 22;
    const oy = h - (w >= 640 ? 30 : 22);

    // Rotating sunburst beams anchored bottom-left
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(sunAngle);
    const rayCount = 24;
    const rayR = Math.hypot(w, h) * 1.15;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const a1 = a0 + (Math.PI / rayCount) * 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rayR, a0, a1);
      ctx.closePath();
      ctx.fillStyle = phase === 'flying' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
    }
    ctx.restore();

    // Subtle night sky stars & glowing moon behind flight curve
    const nowT = performance.now() * 0.001;
    const starSeeds = [
      [0.09, 0.22, 1.3], [0.18, 0.14, 1.0], [0.27, 0.30, 1.5], [0.36, 0.12, 1.1],
      [0.48, 0.20, 1.2], [0.58, 0.11, 1.4], [0.69, 0.26, 1.0], [0.78, 0.15, 1.6],
      [0.86, 0.28, 1.1], [0.92, 0.18, 1.3], [0.43, 0.36, 1.0], [0.72, 0.38, 1.2]
    ];
    for (let i = 0; i < starSeeds.length; i++) {
      const [sx, sy, sr] = starSeeds[i];
      const twinkle = 0.32 + 0.52 * (0.5 + 0.5 * Math.sin(nowT * (1.8 + (i % 3) * 0.7) + i * 2.1));
      ctx.fillStyle = `rgba(232, 244, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx * w, sy * h, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    const moonR = w >= 640 ? 28 : 20;
    const moonX = w * 0.14;
    const moonY = h * 0.23;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 2.4);
    moonHalo.addColorStop(0, 'rgba(218, 232, 255, 0.28)');
    moonHalo.addColorStop(1, 'rgba(218, 232, 255, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.4, 0, Math.PI * 2);
    ctx.fill();
    const moonBody = ctx.createRadialGradient(moonX - moonR * 0.28, moonY - moonR * 0.28, moonR * 0.15, moonX, moonY, moonR);
    moonBody.addColorStop(0, '#f4f7ff');
    moonBody.addColorStop(0.7, '#b9c8e8');
    moonBody.addColorStop(1, '#7e90b8');
    ctx.fillStyle = moonBody;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(108, 122, 158, 0.28)';
    ctx.beginPath(); ctx.arc(moonX - moonR * 0.22, moonY + moonR * 0.18, moonR * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + moonR * 0.26, moonY - moonR * 0.16, moonR * 0.13, 0, Math.PI * 2); ctx.fill();

    // Drifting low misty cloud layer along the horizon
    const cloudSpeed = phase === 'flying' ? 24 : 7;
    const cloudDrift = (nowT * cloudSpeed) % (w + 220);
    ctx.fillStyle = phase === 'crashed' ? 'rgba(92, 26, 40, 0.30)' : 'rgba(28, 38, 64, 0.42)';
    for (let c = 0; c < 7; c++) {
      const baseX = (((c * ((w + 220) / 7)) - cloudDrift) + (w + 220) * 3) % (w + 220) - 110;
      const baseY = oy - 6 - ((c % 3) * 5);
      const rx = w >= 640 ? 60 : 42;
      const ry = w >= 640 ? 24 : 16;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Axis ticks (cyan left, warm cream bottom)
    const yTicks = w >= 640 ? 9 : 7;
    const xTicks = w >= 640 ? 11 : 7;
    const ySpan = oy - 12;
    const yStep = ySpan / yTicks;
    const yOff = phase === 'flying' ? ((performance.now() * 0.035) % yStep) : 0;
    for (let i = 0; i < yTicks; i++) {
      const yy = oy - ((i * yStep + yOff) % ySpan) - 4;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ox * 0.42, yy, w >= 640 ? 2.2 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    const xSpan = w - ox - 16;
    const xStep = xSpan / xTicks;
    const xOff = phase === 'flying' ? ((performance.now() * 0.05) % xStep) : 0;
    for (let i = 0; i < xTicks; i++) {
      const xx = ox + ((i * xStep - xOff + xSpan) % xSpan) + 6;
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(xx, h - (w >= 640 ? 12 : 9), w >= 640 ? 2.2 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    const pScale = w >= 900 ? 1.5 : w >= 640 ? 1.32 : 1.1;

    if (phase === 'waiting') {
      drawPlane(ctx, ox + 30 * pScale, oy - 10 * pScale, -0.04, pScale);
      return;
    }

    const prog = Math.min(1, Math.log(Math.max(1, m)) / Math.log(8));
    const endX = ox + 20 + prog * (w - ox - (w >= 640 ? 140 : 88));
    const endY = oy - 6 - Math.pow(prog, 1.3) * (h - (w >= 640 ? 110 : 68));
    const cpX = ox + (endX - ox) * 0.56;
    const cpY = oy - 2;

    if (phase === 'flying') {
      // Vibrant crimson area fill underneath curve
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.lineTo(endX, oy);
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, endY, 0, oy);
      fill.addColorStop(0, 'rgba(235, 38, 62, 0.68)');
      fill.addColorStop(1, 'rgba(195, 24, 46, 0.44)');
      ctx.fillStyle = fill;
      ctx.fill();

      // Bright red curve stroke leading right under the plane skid
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.strokeStyle = '#ff2947';
      ctx.lineWidth = w >= 640 ? 3.8 : 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      const wobble = Math.sin(performance.now() * 0.008) * (w >= 640 ? 3.2 : 2.2);
      drawPlane(ctx, endX + 10 * pScale, endY - 7 * pScale + wobble, -0.14 - prog * 0.18, pScale);
    } else if (phase === 'crashed') {
      const fx = endX + 10 * pScale + flyAwayProg * (w * 0.55);
      const fy = endY - 7 * pScale - flyAwayProg * (h * 0.45);
      if (flyAwayProg < 1.15) drawPlane(ctx, fx, fy, -0.34, pScale);
    }
  }

  // Hollow-styled coral-red side-profile monoplane matching reference screenshot
  function drawPlane(ctx, x, y, rot, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale || 1.1, scale || 1.1);

    ctx.shadowColor = '#ff2d55';
    ctx.shadowBlur = 11;

    // 1. Horizontal bottom skid rail that sits cleanly on top of the red curve
    ctx.strokeStyle = '#ff5474';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-27, 6.2);
    ctx.lineTo(18, 5.2);
    ctx.stroke();

    // 2. Main stylized hollow-outlined crimson-coral body + swept tail fin
    ctx.fillStyle = 'rgba(232, 42, 74, 0.28)';
    ctx.strokeStyle = '#f84c6c';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 2.2);
    ctx.quadraticCurveTo(-29, -8.5, -22, -9.2); // upturned tail tip
    ctx.quadraticCurveTo(-18, -9.2, -16, -2);  // inner tail curve
    ctx.quadraticCurveTo(-9, -2.5, -2, -2);    // rear spine
    ctx.quadraticCurveTo(3, -8.8, 10, -6.4);   // cockpit hump
    ctx.quadraticCurveTo(16, -5.2, 20, -4.5);  // forward hood
    ctx.quadraticCurveTo(25, -3.5, 24.5, 1.5); // rounded nose
    ctx.quadraticCurveTo(24, 5.4, 15.5, 5.8);  // chin
    ctx.lineTo(-19.5, 5.8);                    // belly
    ctx.quadraticCurveTo(-25, 5.5, -26, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Diagonal solid coral swept wing wedge
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f63e60';
    ctx.beginPath();
    ctx.moveTo(-11, -1.5);
    ctx.quadraticCurveTo(-4, -9.5, 4.5, -6.2);
    ctx.lineTo(12, 0.8);
    ctx.quadraticCurveTo(-1, 3.6, -11, -1.5);
    ctx.closePath();
    ctx.fill();

    // 4. Tail cutout stroke & ribbon stripe
    ctx.strokeStyle = '#ff98ad';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-23.5, -5.5);
    ctx.lineTo(-16.5, 2.5);
    ctx.stroke();

    // 5. Cockpit rounded window glint
    ctx.fillStyle = 'rgba(255, 185, 198, 0.55)';
    ctx.beginPath();
    ctx.ellipse(9.5, -4, 4.2, 1.8, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // 6. Dual-blade vertical spinning propeller + nose spinner
    const t = performance.now() * 0.055;
    const h1 = 6.5 + Math.abs(Math.sin(t)) * 10.5;
    const h2 = 5.5 + Math.abs(Math.cos(t)) * 9.5;
    ctx.fillStyle = 'rgba(255, 92, 122, 0.72)';
    ctx.beginPath();
    ctx.ellipse(26.2, -0.2, 2.2, h1, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 196, 208, 0.52)';
    ctx.beginPath();
    ctx.ellipse(26.2, -0.2, 1.4, h2, 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcfd8';
    ctx.beginPath();
    ctx.arc(25.2, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function stepPreviewClock(serverNow) {
    const snap = getPreviewClockSnapshot(serverNow);
    const isNewRound = snap.roundId !== lastHandledRoundId;
    const prevPhase = phase;
    roundId = snap.roundId;
    phase = snap.phase;
    phaseStartMs = snap.phaseStartMs;
    flyingAtMs = snap.flyingAtMs;
    crashPoint = snap.crashPoint;
    commitHash = snap.commitHash;
    historyCache = snap.history;
    TP.API.setAviatorHistory(historyCache);

    if (prevPhase === 'waiting' && phase === 'flying') {
      TP.Sound.takeoff();
      panels.forEach(refreshPanelUI);
    }

    if (isNewRound) {
      lastHandledRoundId = roundId;
      buildSimBets(roundId);
      for (const p of panels) {
        if (p.state === 'queued' && p.betRoundId <= roundId) {
          p.state = 'active';
          p.activeStake = p.queuedStake;
          p.queuedStake = 0;
          p.cashedAt = 0;
        } else if (p.state === 'idle' && p.autoPlay && phase === 'waiting') {
          tryPlaceBet(p, true);
        }
        refreshPanelUI(p);
      }
      renderHistoryStrip();
      renderFeed();
      updateHeaderMeta();
    }

    if (phase === 'crashed' && lastCrashRoundId !== roundId) {
      lastCrashRoundId = roundId;
      let hadLoss = false;
      for (const p of panels) {
        if (p.state === 'active' && p.betId && p.betRoundId === roundId) {
          TP.API.settleAviatorBet(p.betId, 0, crashPoint, 0);
          p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.state = 'idle';
          hadLoss = true;
        }
        refreshPanelUI(p);
      }
      if (hadLoss) TP.Sound.loss();
      else TP.Sound.flewAway();
      renderHistoryStrip();
      renderFeed();
    }
  }

  function loop(now) {
    if (!mountedRoot) return;
    const dt = lastFrameMs ? Math.min(0.1, (now - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = now;
    sunAngle += dt * (phase === 'flying' ? 0.25 : 0.05);

    const serverNow = TP.API.getServerNow();
    if (!TP.API.isLive) {
      stepPreviewClock(serverNow);
    }

    const canvas = mountedRoot.querySelector('#avCanvas');
    const sub = mountedRoot.querySelector('#avHudSub');
    const multEl = mountedRoot.querySelector('#avHudMult');
    const barWrap = mountedRoot.querySelector('#avWaitWrap');
    const barFill = mountedRoot.querySelector('#avWaitFill');

    if (phase === 'waiting') {
      const elapsed = Math.max(0, serverNow - phaseStartMs);
      const leftMs = Math.max(0, activeWaitMs - elapsed);
      const pct = Math.max(0, (leftMs / activeWaitMs) * 100);
      curMult = 1.00;
      if (sub) sub.textContent = 'WAITING FOR NEXT ROUND';
      if (multEl) { multEl.textContent = `${(leftMs / 1000).toFixed(1)}s`; multEl.className = 'av-hud-mult'; }
      if (barWrap) barWrap.hidden = false;
      if (barFill) barFill.style.width = `${pct}%`;
      if (canvas) drawStage(canvas, 1.00, 0);
    } else if (phase === 'flying') {
      if (barWrap) barWrap.hidden = true;
      const flyElapsed = Math.max(0, serverNow - flyingAtMs);
      curMult = multAtElapsed(flyElapsed, activeGrowthRate);
      if (!TP.API.isLive) {
        curMult = Math.min(curMult, crashPoint);
        let simChanged = false;
        for (const s of simBets) {
          if (!s.won && curMult >= s.target && s.target < crashPoint) {
            s.won = true; s.cashedAt = s.target;
            s.payout = Math.round(s.stake * s.target * 100) / 100;
            simChanged = true;
          }
        }
        if (simChanged && feedTab === 'all') renderFeed();

        for (const p of panels) {
          if (p.state === 'active' && p.autoCashOn && p.autoCashAt >= 1.10 && curMult >= p.autoCashAt && p.autoCashAt <= crashPoint && crashPoint > 1.00) {
            curMult = Math.min(curMult, p.autoCashAt);
            cashOutPanel(p);
          }
        }
      }

      for (const p of panels) {
        if (p.state === 'active') {
          const btn = mountedRoot.querySelector(`[data-av-panel="${p.idx}"] .av-act-btn span`);
          if (btn) btn.textContent = `₹${(p.activeStake * curMult).toFixed(2)}`;
        }
      }

      if (sub) sub.textContent = '';
      if (multEl) { multEl.textContent = `${curMult.toFixed(2)}×`; multEl.className = 'av-hud-mult'; }
      if (canvas) drawStage(canvas, curMult, 0);
    } else if (phase === 'crashed') {
      if (barWrap) barWrap.hidden = true;
      const elapsed = Math.max(0, serverNow - phaseStartMs);
      if (sub) sub.textContent = 'FLEW AWAY!';
      if (multEl) { multEl.textContent = `${Number(crashPoint).toFixed(2)}×`; multEl.className = 'av-hud-mult crashed'; }
      if (canvas) drawStage(canvas, crashPoint, Math.min(1.2, elapsed / 700));
    }

    TP.FlightMusic?.sync('aviator', phase, flyingAtMs, serverNow);
    raf = requestAnimationFrame(loop);
  }

  function panelHTML(p) {
    return `
      <div class="av-panel" data-av-panel="${p.idx}">
        <div class="av-auto-row">
          <label class="av-chk-label">
            <input type="checkbox" class="av-switch av-autobet-chk" aria-label="Toggle Autobet" ${p.autoPlay ? 'checked' : ''}>
            <span>Autobet</span>
          </label>
          <div class="av-auto-cash">
            <label class="av-chk-label">
              <input type="checkbox" class="av-switch av-autocash-chk" aria-label="Toggle Autowithdrawal" ${p.autoCashOn ? 'checked' : ''}>
              <span>Autowithdrawal</span>
            </label>
            <span class="av-target-wrap">x<input type="number" class="av-target-inp" value="${p.autoCashAt.toFixed(2)}" min="1.10" max="1000" step="0.1" aria-label="Auto withdrawal multiplier"></span>
          </div>
        </div>
        <div class="av-prow">
          <div class="av-amt-box">
            <div class="av-stepper">
              <button type="button" class="av-step-btn" data-step="-1" aria-label="Decrease stake">−</button>
              <input type="number" class="av-amt-inp" value="${p.stake.toFixed(2)}" min="1" max="100000" step="1" inputmode="decimal" aria-label="Stake amount">
              <button type="button" class="av-step-btn" data-step="1" aria-label="Increase stake">+</button>
            </div>
            <div class="av-chips">
              ${[100, 500, 2500, 10000].map((v) => `<button type="button" class="av-chip" data-chip="${v}">${v >= 1000 ? `${v / 1000}K` : v}</button>`).join('')}
            </div>
          </div>
          <div class="av-action-col">
            <div class="av-wait-lbl" hidden>WAITING FOR NEXT ROUND</div>
            <button type="button" class="av-act-btn bet">BET<span>${p.stake.toFixed(2)} INR</span></button>
          </div>
        </div>
      </div>
    `;
  }

  function openRules() {
    TP.UI.openDialog({
      title: 'How to Play Aviator',
      body: `
        <p class="text-sm text-muted mb-2">A single synchronized flight round runs continuously: <strong>Wait (5s) → Takeoff → Flew Away!</strong></p>
        <div class="ledger-row"><span>Sync Source</span><strong class="${TP.API.isLive ? 'text-green' : 'text-gold'}">${TP.API.isLive ? 'Live Backend Server (SSE)' : 'UTC Clock Sync'}</strong></div>
        <div class="ledger-row"><span>Dual Panels</span><strong class="text-gold">Bet 1 & Bet 2</strong></div>
        <div class="ledger-row"><span>Auto Cash Out</span><strong class="text-green">1.10× – 1000×</strong></div>
        <div class="ledger-row"><span>Crash Formula</span><strong class="text-orange">P(m) = 0.97 / m</strong></div>
        <p class="text-xs text-muted mt-2">Tap <strong>CASH OUT</strong> before the red plane flies away. In Live Server mode, Auto Cash Out runs directly on the backend even if your phone lags.</p>
      `
    });
  }

  function openFairModal() {
    TP.UI.openDialog({
      title: 'Provably Fair · Round Info',
      body: `
        <div class="ledger-row"><span>Sync Mode</span><strong class="${TP.API.isLive ? 'text-green' : 'text-gold'}">${TP.API.isLive ? 'Live Server (Secret RNG)' : 'UTC Clock Sync'}</strong></div>
        <div class="ledger-row"><span>Round ID</span><strong>#${roundId}</strong></div>
        <div class="ledger-row"><span>Instant Bust Chance</span><strong>3%</strong></div>
        <div class="ledger-row"><span>RTP Curve</span><strong class="text-green">97.0%</strong></div>
        <div class="field mt-2">
          <label class="field-label">Round Commitment Hash (SHA-256)</label>
          <div class="input-wrap"><input type="text" value="${TP.Fmt.esc(commitHash)}" readonly style="font-family:monospace;font-size:11px"></div>
        </div>
        ${TP.API.isLive && secretSeed ? `<div class="field mt-2"><label class="field-label">Revealed Server Seed</label><div class="input-wrap"><input type="text" value="${TP.Fmt.esc(secretSeed)}" readonly style="font-family:monospace;font-size:11px"></div></div>` : ''}
        <p class="text-xs text-muted">${TP.API.isLive
          ? 'Generated strictly on the backend using crypto.randomBytes. Every mobile receives the exact same round and hash.'
          : 'UTC Clock Sync keeps every phone synced to the same preview round. For secret unpredictable server-side draws, deploy /server and paste your Render URL into js/config.js (API_BASE).'}</p>
      `
    });
  }

  function runSplashLoader(root) {
    if (splashTimer) { clearInterval(splashTimer); splashTimer = null; }
    const splash = root.querySelector('#avSplash');
    const fill = root.querySelector('#avSplashFill');
    const pctEl = root.querySelector('#avSplashPct');
    if (!splash || !fill || !pctEl) return;
    let pct = 0;
    splashTimer = setInterval(() => {
      if (!mountedRoot) { clearInterval(splashTimer); splashTimer = null; return; }
      pct = Math.min(100, pct + (pct < 70 ? 9 : pct < 92 ? 6 : 4));
      fill.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
      if (pct >= 100) {
        clearInterval(splashTimer);
        splashTimer = null;
        setTimeout(() => {
          if (splash) splash.classList.add('done');
          setTimeout(() => { if (splash && splash.parentNode) splash.remove(); }, 420);
        }, 160);
      }
    }, 55);
  }

  function render(root) {
    mountedRoot = root;
    const soundOn = TP.API.getSound();

    root.innerHTML = `
      <div class="av-splash" id="avSplash" aria-label="Loading Aviator">
        ${SPLASH_PLANE_SVG}
        ${SPLASH_SPINNER_SVG}
        <div class="av-splash-title">Aviator</div>
        <div class="av-splash-bar-row">
          <div class="av-splash-track"><div class="av-splash-fill" id="avSplashFill"></div></div>
          <span class="av-splash-pct" id="avSplashPct">0%</span>
        </div>
        <div class="av-splash-sub"><strong>Aviator</strong> is a 100% provably fair game.</div>
        <div class="av-splash-note">Real money gaming · 18+ only · Synchronized continuous rounds</div>
      </div>

      <div class="screen av-screen">
        ${TP.UI.topBar({ title: 'Aviator', back: 'home', rightBadge: true })}

        <div class="av-subhead">
          <div class="av-brand">
            Aviator
            <button type="button" class="av-help-btn" id="avHelpBtn" aria-label="How to play Aviator">?</button>
          </div>
          <div class="av-desk-links" aria-label="Quick links">
            <button type="button" data-go="home">Home</button>
            <button type="button" data-go="wingo/30">Win Go</button>
            <button type="button" data-go="activity">Activity</button>
            <button type="button" data-go="account">Account</button>
          </div>
          <div class="av-meta-right">
            <span class="tabular font-bold text-green" data-bal>${TP.Fmt.money(TP.API.getUser().balance)}</span>
            <button type="button" class="av-sound-btn" id="avSoundBtn" aria-label="Toggle sound">${soundOn ? '🔊' : '🔇'}</button>
          </div>
        </div>

        <div class="av-layout">
          <div class="av-main-col">
            <div class="av-hist-wrap">
              <div class="av-hist-bar">
                <div class="av-hist-pills" id="avHistPills"></div>
                <button type="button" class="av-hist-toggle" id="avHistToggle" aria-expanded="${drawerOpen}">🕒 ▾</button>
              </div>
              <div class="av-hist-drawer" id="avHistDrawer" hidden>
                <div class="av-drawer-head"><span>Round History</span><button type="button" id="avDrawerClose" aria-label="Close history" style="color:#fff">×</button></div>
                <div class="av-drawer-grid" id="avDrawerGrid"></div>
              </div>
            </div>

            <div class="av-round-meta">
              <span><span id="avRoundId">Round ID: —</span> · <button type="button" class="av-fair-chip" id="avFairBtn">🛡 Fair</button></span>
              <span id="avSyncLbl">${TP.API.isLive ? 'Connecting…' : 'Clock Sync'}</span>
            </div>

            <section class="av-stage">
              <canvas id="avCanvas" width="760" height="392"></canvas>
              <div class="av-center-hud">
                <div class="av-hud-sub" id="avHudSub">WAITING FOR NEXT ROUND</div>
                <div class="av-hud-mult" id="avHudMult">5.0s</div>
                <div class="av-wait-bar" id="avWaitWrap"><div class="av-wait-fill" id="avWaitFill" style="width:100%"></div></div>
              </div>
            </section>

            <div class="av-panels-grid">
              ${panels.map(panelHTML).join('')}
            </div>
          </div>

          <aside class="av-feed-col">
            <div class="av-feed-tabs" role="tablist">
              <button type="button" role="tab" class="av-ftab ${feedTab === 'all' ? 'active' : ''}" data-ftab="all">All Bets</button>
              <button type="button" role="tab" class="av-ftab ${feedTab === 'my' ? 'active' : ''}" data-ftab="my">My Bets</button>
              <button type="button" role="tab" class="av-ftab ${feedTab === 'top' ? 'active' : ''}" data-ftab="top">Top</button>
            </div>

            <div class="av-feed-box" id="avFeedBox"></div>

            <div class="av-fair-foot">
              <span>This game is <strong class="text-green">Provably Fair</strong></span>
              <span>${TP.API.isLive ? 'Backend Synced' : 'Clock Sync'}</span>
            </div>
          </aside>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    runSplashLoader(root);
    root.querySelector('#avHelpBtn').addEventListener('click', openRules);
    root.querySelector('#avFairBtn').addEventListener('click', openFairModal);
    root.querySelector('#avSoundBtn').addEventListener('click', (e) => {
      const next = !TP.API.getSound();
      TP.API.setSound(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });
    root.querySelector('#avHistToggle').addEventListener('click', (e) => {
      drawerOpen = !drawerOpen;
      e.currentTarget.setAttribute('aria-expanded', String(drawerOpen));
      renderHistoryStrip();
    });
    root.querySelector('#avDrawerClose').addEventListener('click', () => {
      drawerOpen = false;
      renderHistoryStrip();
    });

    panels.forEach((p) => {
      const card = root.querySelector(`[data-av-panel="${p.idx}"]`);
      card.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.step) * (p.stake >= 100 ? 10 : 5);
        p.stake = Math.max(1, Math.min(100000, p.stake + delta));
        TP.Sound.tap();
        refreshPanelUI(p);
      }));
      card.querySelectorAll('[data-chip]').forEach((btn) => btn.addEventListener('click', () => {
        p.stake = Number(btn.dataset.chip);
        TP.Sound.tap();
        refreshPanelUI(p);
      }));
      card.querySelector('.av-amt-inp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 1) p.stake = Math.min(100000, v);
        if (p.state === 'idle') {
          const sp = card.querySelector('.av-act-btn span');
          if (sp) sp.textContent = `${p.stake.toFixed(2)} INR`;
        }
      });
      card.querySelector('.av-autobet-chk').addEventListener('change', (e) => {
        p.autoPlay = e.target.checked;
        TP.Sound.tap();
        if (p.autoPlay && p.state === 'idle') {
          tryPlaceBet(p, phase === 'waiting');
        }
        refreshPanelUI(p);
      });
      card.querySelector('.av-autocash-chk').addEventListener('change', (e) => {
        p.autoCashOn = e.target.checked;
        TP.Sound.tap();
      });
      card.querySelector('.av-target-inp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 1.1) p.autoCashAt = Math.min(MAX_MULT, v);
      });
      card.querySelector('.av-act-btn').addEventListener('click', () => {
        if (p.state === 'queued' || (p.state === 'active' && phase === 'waiting')) {
          return cancelBetPanel(p);
        }
        if (p.state === 'active' && phase === 'flying') {
          return cashOutPanel(p);
        }
        tryPlaceBet(p, phase === 'waiting');
      });
    });

    root.querySelectorAll('[data-ftab]').forEach((btn) => btn.addEventListener('click', () => {
      feedTab = btn.dataset.ftab;
      root.querySelectorAll('[data-ftab]').forEach((b) => b.classList.toggle('active', b.dataset.ftab === feedTab));
      TP.Sound.tap();
      renderFeed();
    }));

    if (raf) cancelAnimationFrame(raf);
    if (stopStream) { stopStream(); stopStream = null; }
    lastFrameMs = performance.now();

    if (TP.API.isLive) {
      streamConnected = false;
      TP.API.getAviatorStateRemote().then(applyServerState).catch(() => {});
      syncRemoteMyBets();
      stopStream = TP.API.connectAviatorStream({
        onState: applyServerState,
        onCrash: handleServerCrash,
        onBets: (d) => {
          if (d && Array.isArray(d.bets)) {
            serverBets = d.bets;
            if (feedTab === 'all') renderFeed();
          }
        },
        onError: () => {
          streamConnected = false;
          updateHeaderMeta();
        }
      });
    } else {
      lastHandledRoundId = 0;
      lastCrashRoundId = 0;
      stepPreviewClock(TP.API.getServerNow());
    }

    renderHistoryStrip();
    renderFeed();
    panels.forEach(refreshPanelUI);
    updateHeaderMeta();
    TP.FlightMusic?.mount('aviator');
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    mountedRoot = null;
    TP.FlightMusic?.unmount('aviator');
    if (splashTimer) { clearInterval(splashTimer); splashTimer = null; }
    const oldSplash = document.getElementById('avSplash');
    if (oldSplash) oldSplash.remove();
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (stopStream) { stopStream(); stopStream = null; }
    // In LIVE mode, keep server bets untouched (server settles auto-cashout & crash cleanly).
    if (!TP.API.isLive) {
      for (const p of panels) {
        if (p.state === 'queued' && p.betId) {
          TP.API.refundAviatorBet(p.betId);
        } else if (p.state === 'active' && p.betId) {
          if (phase === 'flying') {
            const pay = Math.round(p.activeStake * curMult * 100) / 100;
            TP.API.settleAviatorBet(p.betId, pay, null, curMult);
          } else {
            TP.API.refundAviatorBet(p.betId);
          }
        }
        p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.queuedStake = 0; p.state = 'idle'; p.autoPlay = false;
      }
    }
  }

  function getLatestMult() {
    if (TP.API.isLive) return historyCache[0] || TP.API.getAviatorHistory()[0] || 1.00;
    const snap = getPreviewClockSnapshot(TP.API.getServerNow());
    return snap.history[0] || 1.00;
  }

  return { render, unmount, getLatestMult };
})();
