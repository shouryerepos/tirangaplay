/* =====================================================================
   Tiranga Play · Lucky Jet — Purple Space Crash Game
   Uses its own independent UTC clock-synced epoch seed (lj_sync_v1)
   and its own history & bet persistence table in TP.API.
   P(crash >= m) = 0.97 / m, 3% instant bust at 1.00x.
   Real money gaming · 18+ only.
   ===================================================================== */
window.TP = window.TP || {};

TP.LuckyJetUI = (function () {
  const WAIT_MS = 5000;
  const CRASH_MS = 2600;
  const GROWTH_RATE = 0.21;
  const MAX_MULT = 1000;
  const EPOCH_MS = 600000;

  let mountedRoot = null;
  let raf = null;
  let phase = 'waiting';
  let phaseStartMs = 0;
  let flyingAtMs = 0;
  let roundId = 0;
  let crashPoint = 1.00;
  let curMult = 1.00;
  let commitHash = '';
  let historyCache = [];
  let lastHandledRoundId = 0;
  let lastCrashRoundId = 0;

  let drawerOpen = false;
  let feedTab = 'all';       // 'all' | 'my' | 'top'
  let topMetric = 'win';     // 'win' | 'x'
  let topWindow = 'month';   // 'day' | 'month' | 'year'
  let simBets = [];

  const panels = [
    { idx: 0, stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0, cashedAt: 0 },
    { idx: 1, stake: 20, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0, cashedAt: 0 }
  ];

  const SIM_PLAYERS = [
    ['Xurshedbek', '#12b76a', 2250],
    ['JetPilot88', '#8b5cf6', 2250],
    ['Kiran_99', '#3b82f6', 1800],
    ['Aleks73', '#f43f5e', 1580],
    ['Fluent6672', '#eab308', 1510],
    ['RohanPlay', '#06b6d4', 1200],
    ['StarFlyer', '#ec4899', 950],
    ['Vikas_X', '#10b981', 700]
  ];

  const PREVIEW_TOP = [
    { user: 'JetAce01', bet: 15470, mult: 1.50, win: 23205.00, scope: 'day', col: '#8b5cf6' },
    { user: 'SkyKing7', bet: 2810, mult: 7.27, win: 20428.70, scope: 'month', col: '#f59e0b' },
    { user: 'Nova_99', bet: 5000, mult: 2.42, win: 12100.00, scope: 'month', col: '#3b82f6' },
    { user: 'ArjunX', bet: 500, mult: 18.40, win: 9200.00, scope: 'year', col: '#10b981' },
    { user: 'Meera_LJ', bet: 1000, mult: 12.71, win: 12710.00, scope: 'year', col: '#ec4899' }
  ];

  const RADAR_SVG = `<svg viewBox="0 0 36 36" width="30" height="30" fill="none" aria-hidden="true">
    <path d="M18 6c3 0 5.2 2.8 5.2 7v8l-2.6 2v-3h-5.2v3l-2.6-2v-8c0-4.2 2.2-7 5.2-7Z" fill="#a855f7"/>
    <circle cx="18" cy="13" r="2.2" fill="#fde047"/>
    <path d="M12 15l-3 5h4v-5ZM24 15l3 5h-4v-5Z" fill="#7c3aed"/>
    <path d="M15.5 23l1.2 6.5L18 27l1.3 2.5 1.2-6.5" fill="#fb923c"/>
  </svg>`;

  function multAtElapsed(elapsedMs) {
    const sec = Math.max(0, Number(elapsedMs) || 0) / 1000;
    return Math.max(1.00, Math.floor(Math.exp(sec * GROWTH_RATE) * 100) / 100);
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

  function seededU(seedStr) {
    const h = TP.RNG.hash32(seedStr);
    const t = Math.imul(h ^ (h >>> 15), 2246822507);
    const u = Math.imul(t ^ (t >>> 13), 3266489909);
    return ((u ^ (u >>> 16)) >>> 0) / 4294967296;
  }
  function seededCrash(epochId, seq) {
    const u = seededU(`lj_sync_v1:${epochId}:${seq}`);
    if (u < 0.03) return 1.00;
    const m = Math.floor((0.97 / Math.max(0.0009, 1 - u)) * 100) / 100;
    return Math.max(1.01, Math.min(MAX_MULT, m));
  }
  function computeEpochHistory(epochId) {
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
  function getClockSnapshot(nowMs) {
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
        const off = inEpoch - t;
        let ph = 'waiting';
        let phStart = epochStart + t;
        const flyStart = epochStart + t + WAIT_MS;
        if (off >= WAIT_MS && off < WAIT_MS + flyDur) {
          ph = 'flying';
          phStart = flyStart;
        } else if (off >= WAIT_MS + flyDur) {
          ph = 'crashed';
          phStart = flyStart + flyDur;
        }
        cur = {
          roundId: rid,
          phase: ph,
          phaseStartMs: phStart,
          flyingAtMs: flyStart,
          crashPoint: cp,
          commitHash: TP.RNG.fakeHash(`lj_preview:${rid}:${cp.toFixed(2)}`)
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
        commitHash: TP.RNG.fakeHash(`lj_preview:${rid}:${cp.toFixed(2)}`)
      };
    }
    const hist = [...histCur].reverse();
    if (hist.length < 54) {
      const prev = computeEpochHistory(epochId - 1).reverse();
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
      simBets = TP.CrashFeed.buildRoundBetters(rid, 'lj', 12);
      return;
    }
    simBets = SIM_PLAYERS.map(([name, color, baseStake], i) => {
      const u = seededU(`lj_sim:${rid}:${i}`);
      const target = Math.round((1.15 + u * 3.1) * 100) / 100;
      return { name, color, stake: baseStake, target, cashedAt: 0, payout: 0, won: false };
    });
  }

  function updateWalletEls() {
    const bal = TP.Fmt.money(TP.API.getUser().balance);
    document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = bal; });
  }

  function renderHistoryStrip() {
    if (!mountedRoot) return;
    const strip = mountedRoot.querySelector('#ljHistPills');
    if (strip) {
      strip.innerHTML = historyCache.slice(0, 14).map((v) => `<span class="lj-pill ${pillClass(v)}">${Number(v).toFixed(2)}x</span>`).join('');
    }
    const drawer = mountedRoot.querySelector('#ljHistDrawer');
    if (drawer) {
      drawer.hidden = !drawerOpen;
      if (drawerOpen) {
        const grid = drawer.querySelector('#ljDrawerGrid');
        if (grid) grid.innerHTML = historyCache.slice(0, 54).map((v) => `<span class="lj-pill ${pillClass(v)}">${Number(v).toFixed(2)}x</span>`).join('');
      }
    }
  }

  function showWinBanner(mult, amount) {
    if (typeof document === 'undefined') return;
    let stack = document.getElementById('ljWinStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'ljWinStack';
      stack.className = 'lj-win-stack';
      document.body.appendChild(stack);
    }
    while (stack.children.length >= 2) stack.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'lj-win-banner';
    const amtFmt = Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    el.innerHTML = `
      <div class="lj-wb-left">
        <small>You managed to get it!</small>
        <strong>x${Number(mult).toFixed(2)}</strong>
      </div>
      <div class="lj-wb-pill">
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
      }, 300);
    }, 3200);
  }

  function refreshPanelUI(p) {
    if (!mountedRoot) return;
    const card = mountedRoot.querySelector(`[data-lj-panel="${p.idx}"]`);
    if (!card) return;
    card.classList.toggle('queued', p.state === 'queued');
    card.classList.toggle('active', p.state === 'active' && phase === 'flying');
    card.classList.toggle('waiting-lock', p.state === 'active' && phase === 'waiting');

    const actBtn = card.querySelector('.lj-act-btn');
    const inp = card.querySelector('.lj-amt-inp');
    const abChk = card.querySelector('.lj-autobet-chk');
    const acChk = card.querySelector('.lj-autocash-chk');
    const acVal = card.querySelector('.lj-target-inp');

    if (inp && document.activeElement !== inp) {
      inp.value = Number.isInteger(p.stake) ? String(p.stake) : p.stake.toFixed(2);
    }
    if (abChk) abChk.checked = p.autoPlay;
    if (acChk) acChk.checked = p.autoCashOn;
    if (acVal && document.activeElement !== acVal) acVal.value = p.autoCashAt.toFixed(2);

    if (p.state === 'queued') {
      actBtn.className = 'lj-act-btn cancel';
      actBtn.disabled = false;
      actBtn.innerHTML = `CANCEL`;
    } else if (p.state === 'active' && phase === 'flying') {
      const liveWin = (p.activeStake * curMult).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      actBtn.className = 'lj-act-btn cashout';
      actBtn.disabled = false;
      actBtn.innerHTML = `<span>${liveWin} ₹</span>WITHDRAWAL`;
    } else if (p.state === 'active' && phase === 'waiting') {
      actBtn.className = 'lj-act-btn waiting';
      actBtn.disabled = true;
      actBtn.innerHTML = `WAITING`;
    } else {
      actBtn.className = 'lj-act-btn bet';
      actBtn.disabled = false;
      actBtn.innerHTML = `BET`;
    }
  }

  function renderFeed() {
    if (!mountedRoot) return;
    const box = mountedRoot.querySelector('#ljFeedBox');
    if (!box) return;
    if (feedTab === 'all') {
      const totalCnt = TP.CrashFeed ? TP.CrashFeed.getTotalCount(roundId, 'lj') : (260 + (Math.abs(roundId * 11) % 80));
      box.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <div><div class="text-xs" style="color:#a799cf">Total bets</div><strong style="font-size:16px">${totalCnt}</strong></div>
          <span class="badge badge-blue" style="background:rgba(139,92,246,0.22);color:#e9d5ff">${phase === 'flying' ? 'In Flight' : phase === 'crashed' ? 'Crashed' : 'Pre-round'}</span>
        </div>
        <div class="lj-feed-head"><span>Name / Bet INR</span><span>Multiplier</span><span>Win INR</span></div>
        ${simBets.map((s) => `
          <div class="lj-bet-row ${s.won ? 'won' : ''}">
            <div class="lj-user-cell">
              ${s.avatar ? s.avatar : `<i class="lj-av" style="background:${s.color}">${s.name.slice(0, 1)}</i>`}
              <div class="lj-user-meta"><small>${TP.Fmt.esc(s.name)}</small><strong>${(s.stake >= 1000 ? `${(s.stake / 1000).toFixed(2)}K` : s.stake.toFixed(2))}</strong></div>
            </div>
            <span>${s.won ? `<i class="lj-mpill ${pillClass(s.cashedAt)}">${s.cashedAt.toFixed(2)}x</i>` : '<span style="color:#a799cf">--</span>'}</span>
            <span>${s.won ? TP.Fmt.money(s.payout) : '<span style="color:#a799cf">--</span>'}</span>
          </div>
        `).join('')}
      `;
    } else if (feedTab === 'my') {
      const myBets = TP.API.getLuckyJetBets();
      if (!myBets.length) {
        box.innerHTML = `<div class="lj-feed-head"><span>Date / Bet INR</span><span>Multiplier</span><span>Win INR</span></div><div class="text-center text-sm" style="color:#a799cf;padding:24px 0">No Lucky Jet bets yet.</div>`;
      } else {
        box.innerHTML = `
          <div class="lj-feed-head"><span>Date / Bet INR</span><span>Multiplier</span><span>Win INR</span></div>
          ${myBets.slice(0, 25).map((b) => {
            const multVal = b.cashedAt || b.crashAt || 0;
            return `
              <div class="lj-bet-row ${b.status === 'win' ? 'won' : ''}">
                <div class="lj-user-meta"><small>${TP.Fmt.dateTime(b.createdAt).slice(11, 19)}</small><strong>${Number(b.stake).toFixed(2)}</strong></div>
                <span>${multVal ? `<i class="lj-mpill ${pillClass(multVal)}">${Number(multVal).toFixed(2)}x</i>` : '<span style="color:#a799cf">--</span>'}</span>
                <span>${b.status === 'win' ? Number(b.payout).toFixed(2) : '<span style="color:#a799cf">--</span>'}</span>
              </div>
            `;
          }).join('')}
        `;
      }
    } else {
      const myWins = TP.API.getLuckyJetBets().filter((b) => b.status === 'win').map((b) => ({
        user: TP.API.getUser().name.slice(0, 8),
        bet: Number(b.stake),
        mult: Number(b.cashedAt || 1),
        win: Number(b.payout),
        scope: 'day',
        col: '#12b76a'
      }));
      const list = [...myWins, ...PREVIEW_TOP].filter((item) => {
        if (topWindow === 'day') return item.scope === 'day';
        if (topWindow === 'month') return item.scope === 'day' || item.scope === 'month';
        return true;
      });
      list.sort((a, b) => (topMetric === 'x' ? b.mult - a.mult : b.win - a.win));
      box.innerHTML = `
        <div class="lj-top-filters">
          <select class="lj-select" id="ljTopMetric" aria-label="Sort by">
            <option value="win" ${topMetric === 'win' ? 'selected' : ''}>Amount</option>
            <option value="x" ${topMetric === 'x' ? 'selected' : ''}>Multiplier</option>
          </select>
          <select class="lj-select" id="ljTopWindow" aria-label="Timeframe">
            <option value="day" ${topWindow === 'day' ? 'selected' : ''}>Today</option>
            <option value="month" ${topWindow === 'month' ? 'selected' : ''}>Month</option>
            <option value="year" ${topWindow === 'year' ? 'selected' : ''}>All Time</option>
          </select>
        </div>
        <div class="lj-feed-head"><span>Name / Bet INR</span><span>Multiplier</span><span>Win INR</span></div>
        ${list.slice(0, 8).map((t) => `
          <div class="lj-bet-row won">
            <div class="lj-user-cell">
              <i class="lj-av" style="background:${t.col}">${t.user.slice(0, 1)}</i>
              <div class="lj-user-meta"><small>${TP.Fmt.esc(t.user)}</small><strong>${t.bet.toFixed(2)}</strong></div>
            </div>
            <span><i class="lj-mpill ${pillClass(t.mult)}">${t.mult.toFixed(2)}x</i></span>
            <span>${TP.Fmt.money(t.win)}</span>
          </div>
        `).join('')}
      `;
      box.querySelector('#ljTopMetric').addEventListener('change', (e) => { topMetric = e.target.value; renderFeed(); });
      box.querySelector('#ljTopWindow').addEventListener('change', (e) => { topWindow = e.target.value; renderFeed(); });
    }
  }

  function tryPlaceBet(p, forCurrentRound) {
    const stake = Math.max(1, Math.min(100000, Math.round(Number(p.stake) * 100) / 100));
    p.stake = stake;
    const targetRid = forCurrentRound ? roundId : roundId + 1;
    const res = TP.API.createLuckyJetBet({ roundId: targetRid, stake, panel: p.idx + 1 });
    if (!res.ok) {
      if (p.autoPlay) p.autoPlay = false;
      TP.UI.toast(res.msg, 'error');
      refreshPanelUI(p);
      return false;
    }
    TP.Sound.tap();
    p.betId = res.bet.id;
    p.betRoundId = targetRid;
    if (forCurrentRound) {
      p.state = 'active'; p.activeStake = stake; p.queuedStake = 0;
    } else {
      p.state = 'queued'; p.queuedStake = stake; p.activeStake = 0;
    }
    updateWalletEls();
    refreshPanelUI(p);
    if (feedTab === 'my') renderFeed();
    return true;
  }

  function cancelBetPanel(p) {
    if (!p.betId) return;
    TP.API.refundLuckyJetBet(p.betId);
    p.betId = null; p.betRoundId = 0; p.queuedStake = 0; p.activeStake = 0; p.state = 'idle';
    TP.Sound.tap();
    TP.UI.toast('Bet cancelled & refunded.', 'info');
    updateWalletEls();
    refreshPanelUI(p);
    if (feedTab === 'my') renderFeed();
  }

  function cashOutPanel(p) {
    if (p.state !== 'active' || phase !== 'flying' || !p.betId) return;
    const mult = curMult;
    const pay = Math.round(p.activeStake * mult * 100) / 100;
    TP.API.settleLuckyJetBet(p.betId, pay, null, mult);
    p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.cashedAt = mult; p.state = 'idle';
    TP.Sound.cashout();
    showWinBanner(mult, pay);
    updateWalletEls();
    refreshPanelUI(p);
    renderFeed();
  }

  // Preload festive jetpack hero sprite (guarded for headless Node VM tests)
  let heroImg = null;
  if (typeof Image !== 'undefined') {
    heroImg = new Image();
    heroImg.src = 'assets/lucky-jet-hero.png';
  }

  // ---------- Purple Space Canvas Renderer + Jetpack Hero ----------
  function drawHero(ctx, x, y, rot, scale, nowT) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      const targetH = 68 * scale;
      const aspect = heroImg.naturalWidth / heroImg.naturalHeight;
      const drawW = targetH * aspect;
      const drawH = targetH;
      // Pulsing thruster glow behind nozzle aligning right onto the curve endpoint
      const pulse = 0.85 + Math.sin(nowT * 38) * 0.18;
      const glow = ctx.createRadialGradient(-drawW * 0.12, drawH * 0.08, 2, -drawW * 0.12, drawH * 0.08, 28 * scale * pulse);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      glow.addColorStop(0.45, 'rgba(251, 146, 60, 0.42)');
      glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-drawW * 0.12, drawH * 0.08, 28 * scale * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Anchor flame/boots area cleanly onto (0, 0) curve tip
      ctx.shadowColor = 'rgba(168, 85, 247, 0.45)';
      ctx.shadowBlur = 10;
      ctx.drawImage(heroImg, -drawW * 0.24, -drawH * 0.74, drawW, drawH);
      ctx.restore();
      return;
    }

    // Fallback procedural jetpack silhouette while image loads
    ctx.scale(scale, scale);
    const flicker = 0.85 + Math.sin(nowT * 42) * 0.22;
    const flameG = ctx.createLinearGradient(-16, 4, -46 * flicker, 14);
    flameG.addColorStop(0, '#fef08a');
    flameG.addColorStop(0.45, '#fb923c');
    flameG.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = flameG;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-42 * flicker, 8 + Math.sin(nowT * 30) * 3);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4c1d95';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-14, -10, 11, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-3, -10, 17, 17, 5);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(8, -14, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawStage(canvas, m, flyAwayProg) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 380));
    const h = Math.max(170, Math.round(rect.height || 235));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Deep space purple backdrop
    const bg = ctx.createRadialGradient(w * 0.25, h * 0.25, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#2a155c');
    bg.addColorStop(0.55, '#150c30');
    bg.addColorStop(1, '#090517');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const nowT = performance.now() * 0.001;

    // Twinkling stars
    const stars = [
      [0.08, 0.2, 1.3], [0.19, 0.14, 1.0], [0.3, 0.28, 1.5], [0.42, 0.12, 1.2],
      [0.54, 0.22, 1.1], [0.66, 0.14, 1.7], [0.76, 0.3, 1.1], [0.85, 0.16, 1.5],
      [0.92, 0.32, 1.2], [0.24, 0.48, 1.0], [0.61, 0.44, 1.2], [0.78, 0.54, 1.4],
      [0.48, 0.58, 1.0], [0.12, 0.62, 1.1]
    ];
    for (let i = 0; i < stars.length; i++) {
      const [sx, sy, sr] = stars[i];
      const alpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(nowT * (1.7 + (i % 4) * 0.5) + i * 1.9));
      ctx.fillStyle = `rgba(240, 231, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx * w, sy * h, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Full Moon (top-left)
    const moonR = w >= 640 ? 32 : 22;
    const moonX = w * 0.12;
    const moonY = h * 0.24;
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 2.5);
    halo.addColorStop(0, 'rgba(233, 213, 255, 0.42)');
    halo.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    const moon = ctx.createRadialGradient(moonX - moonR * 0.25, moonY - moonR * 0.25, 2, moonX, moonY, moonR);
    moon.addColorStop(0, '#ffffff');
    moon.addColorStop(0.65, '#d8d0ec');
    moon.addColorStop(1, '#9b8ec2');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(104, 88, 146, 0.26)';
    ctx.beginPath(); ctx.arc(moonX - moonR * 0.25, moonY + moonR * 0.15, moonR * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + moonR * 0.28, moonY - moonR * 0.18, moonR * 0.16, 0, Math.PI * 2); ctx.fill();

    // Soft layered misty purple clouds along bottom horizon
    const drift = (nowT * (phase === 'flying' ? 28 : 7)) % (w + 220);
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? 'rgba(64, 38, 128, 0.28)' : 'rgba(38, 22, 78, 0.52)';
      const count = 7;
      for (let c = 0; c < count; c++) {
        const speed = layer === 0 ? 0.65 : 1.0;
        const bx = (((c * ((w + 220) / count)) - drift * speed) + (w + 220) * 3) % (w + 220) - 110;
        const rx = (w >= 640 ? 64 : 44) * (layer === 0 ? 1.15 : 0.92);
        const ry = (w >= 640 ? 28 : 19) * (layer === 0 ? 1.15 : 0.9);
        const by = h - (layer === 0 ? 16 : 6) - ((c % 3) * 5);
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const haze = ctx.createLinearGradient(0, h - 32, 0, h);
    haze.addColorStop(0, 'rgba(20, 11, 48, 0)');
    haze.addColorStop(1, 'rgba(13, 7, 33, 0.72)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, h - 32, w, 32);

    const ox = w >= 640 ? 28 : 16;
    const oy = h - (w >= 640 ? 18 : 12);
    const scale = w >= 900 ? 1.35 : w >= 640 ? 1.18 : 0.96;

    if (phase === 'waiting') return;

    const prog = Math.min(1, Math.log(Math.max(1, m)) / Math.log(10));
    const endX = ox + 22 + prog * (w - ox - (w >= 640 ? 120 : 80));
    const endY = oy - 10 - Math.pow(prog, 1.25) * (h - (w >= 640 ? 96 : 64));
    const cpX = ox + (endX - ox) * 0.58;
    const cpY = oy - 4;

    if (phase === 'flying') {
      const area = ctx.createLinearGradient(0, endY, 0, oy);
      area.addColorStop(0, 'rgba(139, 92, 246, 0.52)');
      area.addColorStop(1, 'rgba(109, 40, 217, 0.08)');
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.lineTo(endX, oy);
      ctx.closePath();
      ctx.fillStyle = area;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = w >= 640 ? 4 : 3.2;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const bob = Math.sin(nowT * 7) * 3;
      drawHero(ctx, endX + 6 * scale, endY - 10 * scale + bob, -0.22 - prog * 0.14, scale, nowT);
    } else if (phase === 'crashed') {
      // Retain fading purple curve line matching reference screenshot
      const area = ctx.createLinearGradient(0, endY, 0, oy);
      area.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
      area.addColorStop(1, 'rgba(109, 40, 217, 0.03)');
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.lineTo(endX, oy);
      ctx.closePath();
      ctx.fillStyle = area;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 3;
      ctx.stroke();

      const fx = endX + 10 + flyAwayProg * (w * 0.6);
      const fy = endY - 10 - flyAwayProg * (h * 0.6);
      if (flyAwayProg < 1.15) drawHero(ctx, fx, fy, -0.45, scale, nowT);
    }
  }

  function stepClock(serverNow) {
    const snap = getClockSnapshot(serverNow);
    const isNew = snap.roundId !== lastHandledRoundId;
    const prevPhase = phase;
    roundId = snap.roundId;
    phase = snap.phase;
    phaseStartMs = snap.phaseStartMs;
    flyingAtMs = snap.flyingAtMs;
    crashPoint = snap.crashPoint;
    commitHash = snap.commitHash;
    historyCache = snap.history;
    TP.API.setLuckyJetHistory(historyCache);

    if (prevPhase === 'waiting' && phase === 'flying') {
      TP.Sound.takeoff();
      panels.forEach(refreshPanelUI);
    }

    if (isNew) {
      lastHandledRoundId = roundId;
      buildSimBets(roundId);
      for (const p of panels) {
        if (p.state === 'queued' && p.betRoundId <= roundId) {
          p.state = 'active'; p.activeStake = p.queuedStake; p.queuedStake = 0; p.cashedAt = 0;
        } else if (p.state === 'idle' && p.autoPlay && phase === 'waiting') {
          tryPlaceBet(p, true);
        }
        refreshPanelUI(p);
      }
      renderHistoryStrip();
      renderFeed();
      const ridEl = mountedRoot && mountedRoot.querySelector('#ljRoundId');
      if (ridEl) ridEl.textContent = `Round ID: ${roundId}`;
    }

    if (phase === 'crashed' && lastCrashRoundId !== roundId) {
      lastCrashRoundId = roundId;
      let lostAny = false;
      for (const p of panels) {
        if (p.state === 'active' && p.betId && p.betRoundId === roundId) {
          TP.API.settleLuckyJetBet(p.betId, 0, crashPoint, 0);
          p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.state = 'idle';
          lostAny = true;
        }
        refreshPanelUI(p);
      }
      if (lostAny) TP.Sound.loss();
      else TP.Sound.flewAway();
      renderHistoryStrip();
      renderFeed();
    }
  }

  function loop() {
    if (!mountedRoot) return;
    const serverNow = TP.API.getServerNow();
    stepClock(serverNow);

    const canvas = mountedRoot.querySelector('#ljCanvas');
    const waitBox = mountedRoot.querySelector('#ljWaitBox');
    const flyBox = mountedRoot.querySelector('#ljFlyBox');
    const barFill = mountedRoot.querySelector('#ljWaitFill');
    const multEl = mountedRoot.querySelector('#ljHudMult');
    const subEl = mountedRoot.querySelector('#ljHudSub');

    if (phase === 'waiting') {
      const elapsed = Math.max(0, serverNow - phaseStartMs);
      const leftMs = Math.max(0, WAIT_MS - elapsed);
      curMult = 1.00;
      if (waitBox) waitBox.hidden = false;
      if (flyBox) flyBox.hidden = true;
      if (barFill) barFill.style.width = `${Math.max(0, (leftMs / WAIT_MS) * 100)}%`;
      if (canvas) drawStage(canvas, 1.00, 0);
    } else if (phase === 'flying') {
      if (waitBox) waitBox.hidden = true;
      if (flyBox) flyBox.hidden = false;
      curMult = Math.min(multAtElapsed(serverNow - flyingAtMs), crashPoint);

      let simDirty = false;
      for (const s of simBets) {
        if (!s.won && curMult >= s.target && s.target < crashPoint) {
          s.won = true; s.cashedAt = s.target;
          s.payout = Math.round(s.stake * s.target * 100) / 100;
          simDirty = true;
        }
      }
      if (simDirty && feedTab === 'all') renderFeed();

      for (const p of panels) {
        if (p.state === 'active' && p.autoCashOn && p.autoCashAt >= 1.10 && curMult >= p.autoCashAt && p.autoCashAt <= crashPoint && crashPoint > 1.00) {
          curMult = Math.min(curMult, p.autoCashAt);
          cashOutPanel(p);
        } else if (p.state === 'active') {
          const sp = mountedRoot.querySelector(`[data-lj-panel="${p.idx}"] .lj-act-btn span`);
          if (sp) sp.textContent = `${(p.activeStake * curMult).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₹`;
        }
      }
      if (multEl) { multEl.textContent = `x${curMult.toFixed(2)}`; multEl.className = 'lj-hud-mult flying'; }
      if (subEl) subEl.textContent = '';
      if (canvas) drawStage(canvas, curMult, 0);
    } else {
      const elapsed = Math.max(0, serverNow - phaseStartMs);
      if (waitBox) waitBox.hidden = true;
      if (flyBox) flyBox.hidden = false;
      if (multEl) { multEl.textContent = `x${Number(crashPoint).toFixed(2)}`; multEl.className = 'lj-hud-mult crashed'; }
      if (subEl) subEl.textContent = 'FLEW AWAY';
      if (canvas) drawStage(canvas, crashPoint, Math.min(1.2, elapsed / 700));
    }

    TP.FlightMusic?.sync('luckyjet', phase, flyingAtMs, serverNow);
    raf = requestAnimationFrame(loop);
  }

  function panelHTML(p) {
    return `
      <div class="lj-panel" data-lj-panel="${p.idx}">
        <div class="lj-auto-row">
          <label class="lj-chk-label">
            <input type="checkbox" class="lj-chk lj-autobet-chk" ${p.autoPlay ? 'checked' : ''} aria-label="Toggle Auto bet">
            <span>Auto bet</span>
          </label>
          <label class="lj-chk-label">
            <input type="checkbox" class="lj-chk lj-autocash-chk" ${p.autoCashOn ? 'checked' : ''} aria-label="Toggle Auto withdrawal">
            <span>Auto withdrawal</span>
          </label>
          <span class="lj-target-wrap">x<input type="number" class="lj-target-inp" value="${p.autoCashAt.toFixed(2)}" min="1.10" max="1000" step="0.1" aria-label="Target multiplier"></span>
        </div>
        <div class="lj-prow">
          <div class="lj-amt-box">
            <div class="lj-stepper">
              <button type="button" class="lj-step-btn" data-step="-1" aria-label="Decrease stake">−</button>
              <input type="number" class="lj-amt-inp" value="${Number.isInteger(p.stake) ? p.stake : p.stake.toFixed(2)}" min="1" max="100000" step="1" inputmode="decimal" aria-label="Stake">
              <button type="button" class="lj-step-btn" data-step="1" aria-label="Increase stake">+</button>
            </div>
            <div class="lj-chips">
              ${[50, 100, 200, 500].map((v) => `<button type="button" class="lj-chip" data-add-chip="${v}">+${v}</button>`).join('')}
            </div>
          </div>
          <div class="lj-action-col">
            <button type="button" class="lj-act-btn bet">BET</button>
          </div>
        </div>
      </div>
    `;
  }

  function openRules() {
    TP.UI.openDialog({
      title: 'How to Play Lucky Jet',
      body: `
        <p class="text-sm text-muted mb-2">Lucky Jet runs continuous purple-space crash rounds using its own independent engine table (max ₹1,00,000 per bet).</p>
        <div class="ledger-row"><span>Crash Formula</span><strong class="text-orange">P(m) = 0.97 / m</strong></div>
        <div class="ledger-row"><span>Instant Bust</span><strong>3% @ 1.00×</strong></div>
        <div class="ledger-row"><span>Auto Withdrawal</span><strong class="text-green">1.10× – 1000×</strong></div>
        <p class="text-xs text-muted mt-2">Tap <strong>WITHDRAWAL</strong> before the jetpack hero flies off!</p>
      `
    });
  }

  function openFairModal() {
    TP.UI.openDialog({
      title: 'Lucky Jet · Round Verification',
      body: `
        <div class="ledger-row"><span>Round ID</span><strong>#${roundId}</strong></div>
        <div class="ledger-row"><span>RTP Curve</span><strong class="text-green">97.0%</strong></div>
        <div class="field mt-2">
          <label class="field-label">Commitment Hash</label>
          <div class="input-wrap"><input type="text" value="${TP.Fmt.esc(commitHash)}" readonly style="font-family:monospace;font-size:11px"></div>
        </div>
        <p class="text-xs text-muted">Connect the private <code>tirangaplay-api</code> Vercel backend with Neon PostgreSQL for secret server-side HMAC-SHA256 crash draws.</p>
      `
    });
  }

  const WALLET_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 6a2 2 0 0 1 2-2h11a1 1 0 1 1 0 2H6v12h13v-2h2v3a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6Zm11 4a2 2 0 0 1 2-2h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a2 2 0 0 1-2-2v-2Zm2 1a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>`;

  function render(root) {
    mountedRoot = root;
    const soundOn = TP.API.getSound();
    root.innerHTML = `
      <div class="screen lj-screen">
        ${TP.UI.topBar({ title: 'Lucky Jet', back: 'home', rightBadge: true })}

        <div class="lj-subhead">
          <div class="lj-brand">
            <span class="lj-b1">LUCKY</span><span class="lj-b2">JET</span>
            <button type="button" class="lj-help-btn" id="ljHelpBtn" aria-label="How to play Lucky Jet">?</button>
          </div>
          <div class="av-desk-links" aria-label="Quick links">
            <button type="button" data-go="home">Home</button>
            <button type="button" data-go="wingo/30">Win Go</button>
            <button type="button" data-go="aviator">Aviator</button>
            <button type="button" data-go="account">Account</button>
          </div>
          <div class="lj-meta-right">
            <button type="button" class="lj-bal-chip" data-go="account">${WALLET_SVG}<span data-bal>${TP.Fmt.money(TP.API.getUser().balance)}</span></button>
            <button type="button" class="lj-sound-btn" id="ljSoundBtn" aria-label="Toggle sound">${soundOn ? '🔊' : '🔇'}</button>
          </div>
        </div>

        <div class="lj-layout">
          <div class="lj-main-col">
            <div class="lj-hist-wrap">
              <div class="lj-hist-bar">
                <div class="lj-hist-pills-mask"><div class="lj-hist-pills" id="ljHistPills"></div></div>
                <button type="button" class="lj-hist-toggle" id="ljHistToggle" aria-expanded="${drawerOpen}" aria-label="Round history">🕒</button>
              </div>
              <div class="lj-hist-drawer" id="ljHistDrawer" hidden>
                <div class="lj-drawer-head"><span>Lucky Jet History</span><button type="button" id="ljDrawerClose" style="color:#fff">×</button></div>
                <div class="lj-drawer-grid" id="ljDrawerGrid"></div>
              </div>
            </div>

            <div class="lj-round-meta">
              <span><span id="ljRoundId">Round ID: —</span> · <button type="button" class="lj-fair-chip" id="ljFairBtn">🛡 Fair</button></span>
              <span style="color:#c4b5fd">${TP.API.isLive ? 'Server Engine' : 'Clock Sync'}</span>
            </div>

            <section class="lj-stage">
              <canvas id="ljCanvas" width="760" height="440"></canvas>
              <div class="lj-center-hud">
                <div id="ljWaitBox" class="lj-wait-col">
                  <div class="lj-radar">${RADAR_SVG}</div>
                  <div class="lj-wait-title">WAITING FOR THE NEXT<br>ROUND</div>
                  <div class="lj-wait-bar"><div class="lj-wait-fill" id="ljWaitFill" style="width:100%"></div></div>
                </div>
                <div id="ljFlyBox" class="lj-fly-hud" hidden>
                  <div class="lj-hud-mult flying" id="ljHudMult">x1.00</div>
                  <div class="lj-hud-sub" id="ljHudSub"></div>
                </div>
              </div>
            </section>

            <div class="lj-panels-grid">
              ${panels.map(panelHTML).join('')}
            </div>
          </div>

          <aside class="lj-feed-col">
            <div class="lj-feed-tabs" role="tablist">
              <button type="button" role="tab" class="lj-ftab ${feedTab === 'all' ? 'active' : ''}" data-ljtab="all">All</button>
              <button type="button" role="tab" class="lj-ftab ${feedTab === 'my' ? 'active' : ''}" data-ljtab="my">My</button>
              <button type="button" role="tab" class="lj-ftab ${feedTab === 'top' ? 'active' : ''}" data-ljtab="top">Top</button>
            </div>
            <div class="lj-feed-box" id="ljFeedBox"></div>
            <div class="lj-fair-foot">
              <span>Independent Crash Table</span>
              <strong style="color:#c084fc">97% RTP</strong>
            </div>
          </aside>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#ljHelpBtn').addEventListener('click', openRules);
    root.querySelector('#ljFairBtn').addEventListener('click', openFairModal);
    root.querySelector('#ljSoundBtn').addEventListener('click', (e) => {
      const next = !TP.API.getSound();
      TP.API.setSound(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });
    root.querySelector('#ljHistToggle').addEventListener('click', (e) => {
      drawerOpen = !drawerOpen;
      e.currentTarget.setAttribute('aria-expanded', String(drawerOpen));
      renderHistoryStrip();
    });
    root.querySelector('#ljDrawerClose').addEventListener('click', () => {
      drawerOpen = false;
      renderHistoryStrip();
    });

    panels.forEach((p) => {
      const card = root.querySelector(`[data-lj-panel="${p.idx}"]`);
      card.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.step) * (p.stake >= 100 ? 10 : 5);
        p.stake = Math.max(1, Math.min(100000, p.stake + delta));
        TP.Sound.tap();
        refreshPanelUI(p);
      }));
      card.querySelectorAll('[data-add-chip]').forEach((btn) => btn.addEventListener('click', () => {
        p.stake = Math.max(1, Math.min(100000, Math.round((p.stake + Number(btn.dataset.addChip)) * 100) / 100));
        TP.Sound.tap();
        refreshPanelUI(p);
      }));
      card.querySelector('.lj-amt-inp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 1) p.stake = Math.min(100000, v);
      });
      card.querySelector('.lj-autobet-chk').addEventListener('change', (e) => {
        p.autoPlay = e.target.checked;
        TP.Sound.tap();
        if (p.autoPlay && p.state === 'idle') tryPlaceBet(p, phase === 'waiting');
        refreshPanelUI(p);
      });
      card.querySelector('.lj-autocash-chk').addEventListener('change', (e) => {
        p.autoCashOn = e.target.checked;
        TP.Sound.tap();
      });
      card.querySelector('.lj-target-inp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 1.1) p.autoCashAt = Math.min(MAX_MULT, v);
      });
      card.querySelector('.lj-act-btn').addEventListener('click', (e) => {
        if (TP.UI && TP.UI.haptic) TP.UI.haptic();
        if (p.state === 'active' && phase === 'waiting') return;
        const btn = e.currentTarget;
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          if (p.state === 'queued') return cancelBetPanel(p);
          if (p.state === 'active' && phase === 'flying') return cashOutPanel(p);
          tryPlaceBet(p, phase === 'waiting');
        } finally {
          setTimeout(() => { if (mountedRoot && document.body.contains(btn)) refreshPanelUI(p); }, 120);
        }
      });
    });

    root.querySelectorAll('[data-ljtab]').forEach((btn) => btn.addEventListener('click', () => {
      feedTab = btn.dataset.ljtab;
      root.querySelectorAll('[data-ljtab]').forEach((b) => b.classList.toggle('active', b.dataset.ljtab === feedTab));
      TP.Sound.tap();
      renderFeed();
    }));

    if (raf) cancelAnimationFrame(raf);
    lastHandledRoundId = 0;
    lastCrashRoundId = 0;
    stepClock(TP.API.getServerNow());
    renderHistoryStrip();
    renderFeed();
    panels.forEach(refreshPanelUI);
    TP.FlightMusic?.mount('luckyjet');
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    mountedRoot = null;
    TP.FlightMusic?.unmount('luckyjet');
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    for (const p of panels) {
      if (p.state === 'queued' && p.betId) TP.API.refundLuckyJetBet(p.betId);
      else if (p.state === 'active' && p.betId) {
        if (phase === 'flying') {
          TP.API.settleLuckyJetBet(p.betId, Math.round(p.activeStake * curMult * 100) / 100, null, curMult);
        } else TP.API.refundLuckyJetBet(p.betId);
      }
      p.betId = null; p.betRoundId = 0; p.activeStake = 0; p.queuedStake = 0; p.state = 'idle'; p.autoPlay = false;
    }
  }

  function getLatestMult() {
    return getClockSnapshot(TP.API.getServerNow()).history[0] || 1.00;
  }

  return { render, unmount, getLatestMult };
})();
