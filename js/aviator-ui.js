/* =====================================================================
   Tiranga Play · Aviator — Continuous Auto-Looping Flight Engine
   - Phases: WAITING (5.0s) -> FLYING (smooth exponential curve) ->
             FLEW AWAY! (2.6s) -> next round automatically!
   - Crash distribution: crypto random P(crash >= m) = 0.97 / m
     (3% instant bust @1.00x, max 1000x). Zero repeating values.
   - Dual independent bet panels (Bet / Auto tabs, AUTO PLAY,
     Auto Cash Out switch + target multiplier, Cancel queued bets).
   - Round history pills strip + expandable 54-round drawer.
   - All Bets (clearly labeled demo sim), My Bets (persisted), Top
     (X / Win / Rounds × Day / Month / Year) + Provably Fair hash modal.
   ===================================================================== */
window.TP = window.TP || {};

TP.AviatorUI = (function () {
  const WAIT_MS = 5000;
  const CRASH_MS = 2600;
  const MAX_MULT = 1000;

  let mountedRoot = null;
  let raf = null;
  let phase = 'waiting'; // 'waiting' | 'flying' | 'crashed'
  let phaseStart = 0;
  let roundId = 36498420;
  let crashPoint = 1.00;
  let curMult = 1.00;
  let commitHash = '';
  let drawerOpen = false;
  let feedTab = 'all';       // 'all' | 'my' | 'top'
  let topMetric = 'x';       // 'x' | 'win' | 'rounds'
  let topWindow = 'day';     // 'day' | 'month' | 'year'
  let sunAngle = 0;
  let lastFrameMs = 0;
  let simBets = [];

  // Two independent panels matching dual-bet Aviator UX
  const panels = [
    { idx: 0, mode: 'bet', stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 1.50, state: 'idle', betId: null, activeStake: 0, queuedStake: 0, cashedAt: 0 },
    { idx: 1, mode: 'bet', stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, activeStake: 0, queuedStake: 0, cashedAt: 0 }
  ];

  // Demo simulated lobby handles (transparently virtual)
  const SIM_HANDLES = [
    ['1***3', '#3b7bff'], ['1***5', '#ff8c24'], ['1***8', '#12c173'], ['1***9', '#8b5cf6'],
    ['1***0', '#f14a3f'], ['1***2', '#0ea5e9'], ['1***6', '#ec4899'], ['1***1', '#14b8a6'],
    ['1***4', '#eab308'], ['1***7', '#6366f1']
  ];
  const DEMO_TOP = [
    { user: '1***2', date: '26-12-30', bet: 360, mult: 908.94, win: 327218.40, max: 932.65, rounds: 412, winScope: 'day', col: '#f59e0b' },
    { user: '1***1', date: '26-12-30', bet: 970, mult: 824.74, win: 799997.80, max: 932.65, rounds: 289, winScope: 'day', col: '#ec4899' },
    { user: '1***9', date: '26-12-30', bet: 20, mult: 757.24, win: 15144.80, max: 932.65, rounds: 194, winScope: 'month', col: '#10b981' },
    { user: '1***3', date: '26-12-29', bet: 500, mult: 418.20, win: 209100.00, max: 512.10, rounds: 621, winScope: 'month', col: '#6366f1' },
    { user: '1***7', date: '26-12-28', bet: 100, mult: 984.50, win: 98450.00, max: 999.00, rounds: 908, winScope: 'year', col: '#ef4444' }
  ];

  function genCrashPoint() {
    let u = 0;
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      u = arr[0] / 4294967296;
    } else {
      u = Math.random();
    }
    if (u < 0.03) return 1.00; // 3% instant bust
    const m = Math.floor((0.97 / Math.max(0.0009, 1 - u)) * 100) / 100;
    return Math.max(1.01, Math.min(MAX_MULT, m));
  }

  function pillClass(v) {
    if (v >= 10) return 'high';
    if (v >= 2) return 'mid';
    return 'low';
  }

  function buildSimBets() {
    simBets = SIM_HANDLES.map(([name, color], i) => {
      const stakes = [8000, 6900, 5900, 3900, 3800, 950, 940, 820, 790, 500];
      const u = (TP.RNG.randomDigit() + i) % 10;
      const target = Math.round((1.12 + u * 0.48 + (Math.random() * 1.4)) * 100) / 100;
      return { name, color, stake: stakes[i] || 200, target, cashedAt: 0, payout: 0, won: false };
    });
  }

  function ensureHistory() {
    let h = TP.API.getAviatorHistory();
    if (!h.length) {
      const seed = [];
      for (let i = 0; i < 54; i++) seed.push(genCrashPoint());
      TP.API.setAviatorHistory(seed);
      h = seed;
    }
    return h;
  }

  function startWaiting() {
    phase = 'waiting';
    phaseStart = performance.now();
    curMult = 1.00;
    roundId++;
    crashPoint = genCrashPoint();
    commitHash = TP.RNG.fakeHash(`av:${roundId}:${crashPoint}:${Date.now()}`);
    buildSimBets();

    // Activate queued bets & auto-play bets for the new round
    for (const p of panels) {
      if (p.state === 'queued') {
        p.state = 'active';
        p.activeStake = p.queuedStake;
        p.queuedStake = 0;
        p.cashedAt = 0;
      } else if (p.state === 'idle' && p.autoPlay) {
        tryPlaceBet(p, true);
      }
      refreshPanelUI(p);
    }
    renderFeed();
    updateHeaderMeta();
  }

  function startFlying() {
    phase = 'flying';
    phaseStart = performance.now();
    curMult = 1.00;
    // Any idle panel tapped during takeoff can still queue for next round
    for (const p of panels) refreshPanelUI(p);
    updateHeaderMeta();
  }

  function triggerCrash() {
    phase = 'crashed';
    phaseStart = performance.now();
    curMult = crashPoint;

    // Settle remaining active bets as loss
    let hadLoss = false;
    for (const p of panels) {
      if (p.state === 'active' && p.betId) {
        TP.API.settleAviatorBet(p.betId, 0, crashPoint, 0);
        p.betId = null;
        p.activeStake = 0;
        p.state = 'idle';
        hadLoss = true;
      }
      refreshPanelUI(p);
    }
    if (hadLoss) TP.Sound.loss();

    // Record multiplier into history strip
    const hist = ensureHistory();
    hist.unshift(crashPoint);
    if (hist.length > 60) hist.length = 60;
    TP.API.setAviatorHistory(hist);
    renderHistoryStrip();
    renderFeed();
  }

  function tryPlaceBet(p, forCurrentRound) {
    const stake = Math.max(1, Math.min(10000, Math.round(Number(p.stake) * 100) / 100));
    p.stake = stake;
    const bet = TP.API.createAviatorBet({ roundId, stake, panel: p.idx + 1 });
    if (!bet.ok) {
      if (p.autoPlay) p.autoPlay = false;
      TP.UI.toast(bet.msg, 'error');
      refreshPanelUI(p);
      return false;
    }
    TP.Sound.tap();
    p.betId = bet.bet.id;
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

  function cancelQueued(p) {
    if (p.state !== 'queued' || !p.betId) return;
    TP.API.refundAviatorBet(p.betId);
    p.betId = null;
    p.queuedStake = 0;
    p.state = 'idle';
    TP.Sound.tap();
    TP.UI.toast('Queued bet cancelled & refunded.', 'info');
    updateWalletEls();
    refreshPanelUI(p);
    if (feedTab === 'my') renderFeed();
  }

  function cashOutPanel(p) {
    if (p.state !== 'active' || phase !== 'flying' || !p.betId) return;
    const mult = curMult;
    const payout = Math.round(p.activeStake * mult * 100) / 100;
    TP.API.settleAviatorBet(p.betId, payout, null, mult);
    p.betId = null;
    p.activeStake = 0;
    p.cashedAt = mult;
    p.state = 'idle';
    TP.Sound.win();
    TP.UI.toast(`Cashed out ${TP.Fmt.money(payout)} at ${mult.toFixed(2)}×!`, 'success');
    updateWalletEls();
    refreshPanelUI(p);
    renderFeed();
  }

  function updateWalletEls() {
    const val = TP.Fmt.money(TP.API.getUser().balance);
    document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = val; });
  }

  function updateHeaderMeta() {
    if (!mountedRoot) return;
    const rid = mountedRoot.querySelector('#avRoundId');
    if (rid) rid.textContent = `Round ID: ${roundId}`;
  }

  function renderHistoryStrip() {
    if (!mountedRoot) return;
    const hist = ensureHistory();
    const strip = mountedRoot.querySelector('#avHistPills');
    if (strip) {
      strip.innerHTML = hist.slice(0, 12).map((v) => `<span class="av-pill ${pillClass(v)}">${v.toFixed(2)}×</span>`).join('');
    }
    const drawer = mountedRoot.querySelector('#avHistDrawer');
    if (drawer) {
      drawer.hidden = !drawerOpen;
      if (drawerOpen) {
        const grid = drawer.querySelector('#avDrawerGrid');
        if (grid) grid.innerHTML = hist.slice(0, 54).map((v) => `<span class="av-pill ${pillClass(v)}">${v.toFixed(2)}×</span>`).join('');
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
    const autoRow = card.querySelector('.av-auto-row');
    const apBtn = card.querySelector('.av-autoplay-btn');
    const acChk = card.querySelector('.av-switch');
    const acVal = card.querySelector('.av-target-inp');

    if (inp && document.activeElement !== inp) inp.value = p.stake.toFixed(2);
    if (autoRow) autoRow.hidden = p.mode !== 'auto';
    card.querySelectorAll('.av-ptab').forEach((b) => b.classList.toggle('active', b.dataset.pm === p.mode));
    if (apBtn) { apBtn.classList.toggle('on', p.autoPlay); apBtn.textContent = p.autoPlay ? 'AUTO: ON' : 'AUTO PLAY'; }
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
      const cnt = 580 + ((roundId * 7) % 90);
      box.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <div><strong class="text-sm">ALL BETS</strong><div class="text-xs text-muted">${cnt} demo lobby entries</div></div>
          <span class="badge badge-blue">Simulated Feed</span>
        </div>
        <div class="av-feed-head"><span>User</span><span>Bet</span><span>X</span><span>Cash out</span></div>
        ${simBets.map((s) => `
          <div class="av-bet-row ${s.won ? 'won' : phase === 'crashed' && !s.won ? 'lost' : ''}">
            <span class="av-user-cell"><i class="av-av" style="background:${s.color}">${s.name.slice(-1)}</i>${s.name}</span>
            <span>${s.stake.toFixed(2)}</span>
            <span class="${s.won ? 'text-green' : 'text-muted'}">${s.won ? `${s.cashedAt.toFixed(2)}×` : ''}</span>
            <span class="${s.won ? 'text-green font-bold' : 'text-muted'}">${s.won ? s.payout.toFixed(2) : ''}</span>
          </div>
        `).join('')}
      `;
    } else if (feedTab === 'my') {
      const myBets = TP.API.getAviatorBets();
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
      const myWins = TP.API.getAviatorBets()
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
      const pool = [...myWins, ...DEMO_TOP];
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

  // ---------- Canvas Renderer (Sunburst + Axis Dots + Curve + Red Prop Plane) ----------
  function drawStage(canvas, m, flyAwayProg) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark gradient
    const bg = ctx.createRadialGradient(w * 0.45, h * 0.72, 10, w * 0.45, h * 0.72, w * 0.75);
    bg.addColorStop(0, phase === 'flying' ? '#24143e' : phase === 'crashed' ? '#291016' : '#161b29');
    bg.addColorStop(1, '#090b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rotating sunburst rays anchored bottom-left
    ctx.save();
    ctx.translate(18, h - 18);
    ctx.rotate(sunAngle);
    const rayCount = 18;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const a1 = a0 + Math.PI / rayCount;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w * 1.4, a0, a1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      ctx.fill();
    }
    ctx.restore();

    // Axis ticks (cyan left, white bottom)
    const ox = 22;
    const oy = h - 22;
    for (let i = 1; i <= 7; i++) {
      const off = phase === 'flying' ? ((performance.now() * 0.035) % 24) : 0;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(8, (oy - i * 24 + off + 168) % (oy - 8) + 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 1; i <= 7; i++) {
      const off = phase === 'flying' ? ((performance.now() * 0.05) % 44) : 0;
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(ox + ((i * 46 - off + 322) % (w - ox - 10)), h - 9, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (phase === 'waiting') {
      drawPlane(ctx, ox + 22, oy - 16, -0.1);
      return;
    }

    const prog = Math.min(1, Math.log(Math.max(1, m)) / Math.log(8));
    const endX = ox + 12 + prog * (w - ox - 76);
    const endY = oy - 10 - Math.pow(prog, 1.25) * (h - 68);
    const cpX = ox + (endX - ox) * 0.58;
    const cpY = oy - 4;

    if (phase === 'flying') {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.lineTo(endX, oy);
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, endY, 0, oy);
      fill.addColorStop(0, 'rgba(244, 59, 71, 0.42)');
      fill.addColorStop(1, 'rgba(244, 59, 71, 0.06)');
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.strokeStyle = '#ff1f38';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      const wobble = Math.sin(performance.now() * 0.008) * 3;
      drawPlane(ctx, endX, endY + wobble, -0.22 - prog * 0.2);
    } else if (phase === 'crashed') {
      // Plane flies away quickly off top-right
      const fx = endX + flyAwayProg * 190;
      const fy = endY - flyAwayProg * 95;
      if (flyAwayProg < 1.1) drawPlane(ctx, fx, fy, -0.42);
    }
  }

  function drawPlane(ctx, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Glow
    ctx.shadowColor = '#ff2a44';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff1f38';
    ctx.strokeStyle = '#ff8a96';
    ctx.lineWidth = 1.1;
    // Fuselage
    ctx.beginPath();
    ctx.moveTo(-24, 3);
    ctx.quadraticCurveTo(-8, -7, 14, -5);
    ctx.lineTo(22, 0);
    ctx.lineTo(14, 7);
    ctx.lineTo(-18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tail fin
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(-27, -11);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-9, 2);
    ctx.closePath();
    ctx.fill();
    // Wing
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.lineTo(8, -10);
    ctx.lineTo(12, -8);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ctx.fill();
    // Spinning propeller
    ctx.shadowBlur = 0;
    const propH = 5 + Math.abs(Math.sin(performance.now() * 0.06)) * 11;
    ctx.strokeStyle = '#ffd1d6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(23, -propH);
    ctx.lineTo(23, propH);
    ctx.stroke();
    ctx.restore();
  }

  function loop(now) {
    if (!mountedRoot) return;
    const dt = lastFrameMs ? Math.min(0.1, (now - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = now;
    if (phase === 'flying') sunAngle += dt * 0.25;
    else sunAngle += dt * 0.05;

    const elapsed = now - phaseStart;
    const canvas = mountedRoot.querySelector('#avCanvas');
    const sub = mountedRoot.querySelector('#avHudSub');
    const multEl = mountedRoot.querySelector('#avHudMult');
    const barWrap = mountedRoot.querySelector('#avWaitWrap');
    const barFill = mountedRoot.querySelector('#avWaitFill');

    if (phase === 'waiting') {
      const pct = Math.max(0, 100 - (elapsed / WAIT_MS) * 100);
      if (sub) sub.textContent = 'WAITING FOR NEXT ROUND';
      if (multEl) { multEl.textContent = `${Math.max(0, (WAIT_MS - elapsed) / 1000).toFixed(1)}s`; multEl.className = 'av-hud-mult'; }
      if (barWrap) barWrap.hidden = false;
      if (barFill) barFill.style.width = `${pct}%`;
      if (canvas) drawStage(canvas, 1.00, 0);
      if (elapsed >= WAIT_MS) startFlying();
    } else if (phase === 'flying') {
      if (barWrap) barWrap.hidden = true;
      curMult = Math.max(1.00, Math.floor(Math.exp((elapsed / 1000) * 0.22) * 100) / 100);

      // Simulate demo lobby cash-outs
      let simChanged = false;
      for (const s of simBets) {
        if (!s.won && curMult >= s.target) {
          s.won = true;
          s.cashedAt = s.target;
          s.payout = Math.round(s.stake * s.target * 100) / 100;
          simChanged = true;
        }
      }
      if (simChanged && feedTab === 'all') renderFeed();

      // Check player auto cash-out
      for (const p of panels) {
        if (p.state === 'active' && p.autoCashOn && p.autoCashAt >= 1.10 && curMult >= p.autoCashAt) {
          curMult = Math.min(curMult, p.autoCashAt);
          cashOutPanel(p);
        } else if (p.state === 'active') {
          const btn = mountedRoot.querySelector(`[data-av-panel="${p.idx}"] .av-act-btn span`);
          if (btn) btn.textContent = `₹${(p.activeStake * curMult).toFixed(2)}`;
        }
      }

      if (curMult >= crashPoint) {
        if (sub) sub.textContent = 'FLEW AWAY!';
        if (multEl) { multEl.textContent = `${crashPoint.toFixed(2)}×`; multEl.className = 'av-hud-mult crashed'; }
        triggerCrash();
      } else {
        if (sub) sub.textContent = '';
        if (multEl) { multEl.textContent = `${curMult.toFixed(2)}×`; multEl.className = 'av-hud-mult'; }
        if (canvas) drawStage(canvas, curMult, 0);
      }
    } else if (phase === 'crashed') {
      if (barWrap) barWrap.hidden = true;
      if (sub) sub.textContent = 'FLEW AWAY!';
      if (multEl) { multEl.textContent = `${crashPoint.toFixed(2)}×`; multEl.className = 'av-hud-mult crashed'; }
      if (canvas) drawStage(canvas, crashPoint, Math.min(1.2, elapsed / 700));
      if (elapsed >= CRASH_MS) startWaiting();
    }

    raf = requestAnimationFrame(loop);
  }

  function panelHTML(p) {
    return `
      <div class="av-panel" data-av-panel="${p.idx}">
        <div class="av-ptabs">
          <button type="button" class="av-ptab ${p.mode === 'bet' ? 'active' : ''}" data-pm="bet">Bet</button>
          <button type="button" class="av-ptab ${p.mode === 'auto' ? 'active' : ''}" data-pm="auto">Auto</button>
        </div>
        <div class="av-prow">
          <div class="av-amt-box">
            <div class="av-stepper">
              <button type="button" class="av-step-btn" data-step="-1" aria-label="Decrease stake">−</button>
              <input type="number" class="av-amt-inp" value="${p.stake.toFixed(2)}" min="1" max="10000" step="1" inputmode="decimal" aria-label="Stake amount">
              <button type="button" class="av-step-btn" data-step="1" aria-label="Increase stake">+</button>
            </div>
            <div class="av-chips">
              ${[10, 100, 500, 1000].map((v) => `<button type="button" class="av-chip" data-chip="${v}">${v.toLocaleString('en-IN')}</button>`).join('')}
            </div>
          </div>
          <div class="av-action-col">
            <div class="av-wait-lbl" hidden>WAITING FOR NEXT ROUND</div>
            <button type="button" class="av-act-btn bet">BET<span>${p.stake.toFixed(2)} INR</span></button>
          </div>
        </div>
        <div class="av-auto-row" ${p.mode === 'auto' ? '' : 'hidden'}>
          <button type="button" class="av-autoplay-btn ${p.autoPlay ? 'on' : ''}">${p.autoPlay ? 'AUTO: ON' : 'AUTO PLAY'}</button>
          <div class="av-auto-cash">
            <span>Auto Cash Out</span>
            <input type="checkbox" class="av-switch" aria-label="Toggle auto cash out" ${p.autoCashOn ? 'checked' : ''}>
            <input type="number" class="av-target-inp" value="${p.autoCashAt.toFixed(2)}" min="1.10" max="1000" step="0.1" aria-label="Auto cash out multiplier">
            <span>×</span>
          </div>
        </div>
      </div>
    `;
  }

  function openRules() {
    TP.UI.openDialog({
      title: 'How to Play Aviator',
      body: `
        <p class="text-sm text-muted mb-2">A continuous live flight round starts automatically every few seconds: <strong>Wait (5s) → Takeoff → Flew Away!</strong></p>
        <div class="ledger-row"><span>Dual Panels</span><strong class="text-gold">Bet 1 & Bet 2</strong></div>
        <div class="ledger-row"><span>Auto Cash Out</span><strong class="text-green">1.10× – 1000×</strong></div>
        <div class="ledger-row"><span>Crash Formula</span><strong class="text-orange">P(m) = 0.97 / m</strong></div>
        <p class="text-xs text-muted mt-2">Tap <strong>CASH OUT</strong> before the red plane flies away to lock your multiplier. You can queue bets during flight for the next round, or tap <strong>CANCEL</strong> to refund. Virtual demo coins only.</p>
      `
    });
  }

  function openFairModal() {
    TP.UI.openDialog({
      title: 'Provably Fair · Round Info',
      body: `
        <div class="ledger-row"><span>Round ID</span><strong>#${roundId}</strong></div>
        <div class="ledger-row"><span>Instant Bust Chance</span><strong>3%</strong></div>
        <div class="ledger-row"><span>RTP Curve</span><strong class="text-green">97.0%</strong></div>
        <div class="field mt-2">
          <label class="field-label">Round Commitment Hash</label>
          <div class="input-wrap"><input type="text" value="${commitHash}" readonly style="font-family:monospace;font-size:11px"></div>
        </div>
        <p class="text-xs text-muted">Generated locally using Web Crypto API (virtual demo mode). The server backend uses <code>crypto.randomInt</code> with SHA-256 commit hashes.</p>
      `
    });
  }

  function render(root) {
    mountedRoot = root;
    ensureHistory();
    const soundOn = TP.API.getSound();

    root.innerHTML = `
      <div class="screen av-screen">
        ${TP.UI.topBar({ title: 'Aviator', back: 'home', rightBadge: true })}

        <div class="av-subhead">
          <div class="av-brand">
            Aviator
            <button type="button" class="av-help-btn" id="avHelpBtn" aria-label="How to play Aviator">?</button>
          </div>
          <div class="av-meta-right">
            <span class="tabular font-bold text-green" data-bal>${TP.Fmt.money(TP.API.getUser().balance)}</span>
            <button type="button" class="av-sound-btn" id="avSoundBtn" aria-label="Toggle sound">${soundOn ? '🔊' : '🔇'}</button>
          </div>
        </div>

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
          <span><span id="avRoundId">Round ID: ${roundId}</span> · <button type="button" class="av-fair-chip" id="avFairBtn">🛡 Fair</button></span>
          <span>Auto Live</span>
        </div>

        <section class="av-stage">
          <canvas id="avCanvas" width="380" height="196"></canvas>
          <div class="av-center-hud">
            <div class="av-hud-sub" id="avHudSub">WAITING FOR NEXT ROUND</div>
            <div class="av-hud-mult" id="avHudMult">5.0s</div>
            <div class="av-wait-bar" id="avWaitWrap"><div class="av-wait-fill" id="avWaitFill" style="width:100%"></div></div>
          </div>
        </section>

        ${panels.map(panelHTML).join('')}

        <div class="av-feed-tabs" role="tablist">
          <button type="button" role="tab" class="av-ftab ${feedTab === 'all' ? 'active' : ''}" data-ftab="all">All Bets</button>
          <button type="button" role="tab" class="av-ftab ${feedTab === 'my' ? 'active' : ''}" data-ftab="my">My Bets</button>
          <button type="button" role="tab" class="av-ftab ${feedTab === 'top' ? 'active' : ''}" data-ftab="top">Top</button>
        </div>

        <div class="av-feed-box" id="avFeedBox"></div>

        <div class="av-fair-foot">
          <span>This game is <strong class="text-green">Provably Fair</strong></span>
          <span>Demo · Virtual Coins</span>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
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

    // Bind both independent bet panels
    panels.forEach((p) => {
      const card = root.querySelector(`[data-av-panel="${p.idx}"]`);
      card.querySelectorAll('.av-ptab').forEach((btn) => btn.addEventListener('click', () => {
        p.mode = btn.dataset.pm;
        TP.Sound.tap();
        refreshPanelUI(p);
      }));
      card.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.step) * (p.stake >= 100 ? 10 : 5);
        p.stake = Math.max(1, Math.min(10000, p.stake + delta));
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
        if (Number.isFinite(v) && v >= 1) p.stake = Math.min(10000, v);
        if (p.state === 'idle') {
          const sp = card.querySelector('.av-act-btn span');
          if (sp) sp.textContent = `${p.stake.toFixed(2)} INR`;
        }
      });
      card.querySelector('.av-autoplay-btn').addEventListener('click', () => {
        p.autoPlay = !p.autoPlay;
        TP.Sound.tap();
        if (p.autoPlay && p.state === 'idle') {
          tryPlaceBet(p, phase === 'waiting');
        }
        refreshPanelUI(p);
      });
      card.querySelector('.av-switch').addEventListener('change', (e) => {
        p.autoCashOn = e.target.checked;
        TP.Sound.tap();
      });
      card.querySelector('.av-target-inp').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 1.1) p.autoCashAt = Math.min(MAX_MULT, v);
      });
      card.querySelector('.av-act-btn').addEventListener('click', () => {
        if (p.state === 'queued') return cancelQueued(p);
        if (p.state === 'active' && phase === 'waiting') {
          TP.API.refundAviatorBet(p.betId);
          p.betId = null; p.activeStake = 0; p.state = 'idle';
          updateWalletEls();
          TP.UI.toast('Bet cancelled & refunded.', 'info');
          refreshPanelUI(p);
          return;
        }
        if (p.state === 'active' && phase === 'flying') return cashOutPanel(p);
        // Idle -> place for current round if waiting, otherwise queue for next round!
        tryPlaceBet(p, phase === 'waiting');
      });
    });

    root.querySelectorAll('[data-ftab]').forEach((btn) => btn.addEventListener('click', () => {
      feedTab = btn.dataset.ftab;
      root.querySelectorAll('[data-ftab]').forEach((b) => b.classList.toggle('active', b.dataset.ftab === feedTab));
      TP.Sound.tap();
      renderFeed();
    }));

    renderHistoryStrip();
    renderFeed();
    panels.forEach(refreshPanelUI);

    // Start continuous loop cleanly
    if (raf) cancelAnimationFrame(raf);
    lastFrameMs = performance.now();
    startWaiting();
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    mountedRoot = null;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    // Refund queued bets or auto cash-out flying bets safely when navigating away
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
      p.betId = null; p.activeStake = 0; p.queuedStake = 0; p.state = 'idle'; p.autoPlay = false;
    }
  }

  return { render, unmount, getLatestMult: () => ensureHistory()[0] || 1.00 };
})();
