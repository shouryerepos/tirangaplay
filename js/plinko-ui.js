/* =====================================================================
   TirangaPlay · Plinko — HTML5 Canvas Neon Peg Pyramid Game
   Fair binomial crypto-RNG drops across 8 / 12 / 16 rows & 3 risk tiers.
   ~99.0% RTP exact binomial paytables. Virtual demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.PlinkoUI = (function () {
  const TABLES = {
    8: {
      low: [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
      medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
      high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
      extreme: [48, 5.2, 0.8, 0.2, 0.1, 0.2, 0.8, 5.2, 48]
    },
    12: {
      low: [10, 3, 1.6, 1.4, 1.1, 1.0, 0.5, 1.0, 1.1, 1.4, 1.6, 3, 10],
      medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
      high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
      extreme: [360, 38, 7.2, 1.5, 0.4, 0.2, 0.1, 0.2, 0.4, 1.5, 7.2, 38, 360]
    },
    16: {
      low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1.0, 0.5, 1.0, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
      medium: [110, 41, 10, 5, 3, 1.5, 1.0, 0.5, 0.3, 0.5, 1.0, 1.5, 3, 5, 10, 41, 110],
      high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
      extreme: [10000, 213, 22, 5, 2, 0.9, 0.3, 0.2, 0.1, 0.2, 0.3, 0.9, 2, 5, 22, 213, 10000]
    }
  };
  const STAKE_PRESETS = [10, 50, 100, 500];
  const BALL_COUNTS = [1, 10, 20, 50, 100];
  const PRESETS = {
    classic: { label: 'Classic', risk: 'low', rows: 12 },
    balanced: { label: 'Balanced', risk: 'medium', rows: 12 },
    wild: { label: 'Wild', risk: 'high', rows: 16 },
    extreme: { label: 'Extreme', risk: 'extreme', rows: 16 }
  };
  let turboOn = false;
  let ballsPerDrop = 1;
  let presetKey = 'balanced';

  let hostRoot = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let autoTimer = null;
  let stake = 20;
  let rows = 12;
  let risk = 'medium';
  let autoOn = false;
  let balls = [];
  let pegHits = new Map();
  let binGlow = new Map();
  let history = [];
  let lastW = 0;
  let lastH = 0;

  function randBit() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] & 1;
    }
    return Math.random() < 0.5 ? 0 : 1;
  }

  function currentTable() {
    return TABLES[rows][risk];
  }

  function binColor(idx, count) {
    const mid = (count - 1) / 2;
    const t = Math.abs(idx - mid) / Math.max(1, mid); // 0 center -> 1 edge
    if (t < 0.22) return '#facc15';
    if (t < 0.45) return '#fb923c';
    if (t < 0.72) return '#f97316';
    if (t < 0.9) return '#ef4438';
    return '#dc2626';
  }

  function loadHistory() {
    history = (TP.API.getArcadeHistory('plinko') || []).slice(0, 14).map((b) => ({
      mult: Number(b.multiplier || 0)
    }));
  }

  function pillCls(m) {
    if (m >= 10) return 'big';
    if (m >= 2) return 'mid';
    if (m >= 1) return 'win';
    return 'loss';
  }

  function renderHistory() {
    if (!hostRoot) return;
    const el = hostRoot.querySelector('#pkHistory');
    if (!el) return;
    el.innerHTML = history.length
      ? history.map((h) => `<span class="arc-pill ${pillCls(h.mult)}">${h.mult}×</span>`).join('')
      : '<span class="arc-pill">Tap Drop Ball · 99% RTP</span>';
  }

  function renderBins() {
    if (!hostRoot) return;
    const wrap = hostRoot.querySelector('#pkBins');
    if (!wrap) return;
    const mults = currentTable();
    wrap.style.gridTemplateColumns = `repeat(${mults.length}, 1fr)`;
    wrap.innerHTML = mults.map((m, i) => `
      <div class="pk-bin" data-pk-bin="${i}" style="background:${binColor(i, mults.length)}">${m >= 100 ? m : m + '×'}</div>
    `).join('');
  }

  function geometry(w, h) {
    const padX = Math.max(14, w * 0.05);
    const topY = Math.max(22, h * 0.08);
    const botY = h - Math.max(18, h * 0.07);
    const colsBottom = rows + 2;
    const maxSpanX = w - padX * 2;
    const spacingX = maxSpanX / (colsBottom - 1);
    const spacingY = (botY - topY) / rows;
    const pegR = Math.max(2.6, Math.min(5.2, spacingX * 0.145));
    const ballR = Math.max(4.5, Math.min(8.5, spacingX * 0.25));
    return { padX, topY, botY, spacingX, spacingY, pegR, ballR, cx: w / 2 };
  }

  function pegPos(g, r, c) {
    const n = r + 3; // row 0 has 3 pegs -> row rows-1 has rows+2 pegs
    const startX = g.cx - ((n - 1) * g.spacingX) / 2;
    return { x: startX + c * g.spacingX, y: g.topY + r * g.spacingY };
  }

  function resizeCanvas() {
    if (!canvas || !hostRoot) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    lastW = rect.width;
    lastH = rect.height;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function flashBin(idx) {
    if (!hostRoot) return;
    const el = hostRoot.querySelector(`[data-pk-bin="${idx}"]`);
    if (!el) return;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 260);
  }

  function dropBall() {
    const cleanStake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 100) / 100));
    stake = cleanStake;
    const mults = currentTable();
    const res = TP.API.debitArcadeBet({
      game: 'plinko',
      title: `Plinko (${rows}r · ${risk})`,
      detail: `${rows} rows · ${risk} risk`,
      stake
    });
    if (!res.ok) {
      if (autoOn) toggleAuto(false);
      TP.UI.showToast(res.msg, 'error');
      return;
    }

    const dirs = [];
    let bin = 0;
    for (let r = 0; r < rows; r++) {
      const d = randBit(); // 0 = left, 1 = right
      dirs.push(d);
      bin += d;
    }

    const hue = risk === 'high' ? '#ff5f6d' : risk === 'medium' ? '#ffc54d' : '#36f19c';
    balls.push({
      id: res.bet.id,
      betStake: cleanStake,
      rowCount: rows,
      table: mults,
      dirs,
      bin,
      color: hue,
      progress: 0,
      speed: 3.1 + Math.random() * 0.45, // rows per second
      lastHitRow: -1,
      trail: []
    });
    TP.UI.haptic();
    TP.Sound.tap();
    startLoop();
  }

  function drawFrame(now) {
    if (!canvas || !ctx) { rafId = null; return; }
    const w = lastW;
    const h = lastH;
    ctx.clearRect(0, 0, w, h);
    const g = geometry(w, h);

    // Draw subtle peg grid + hit ripples
    for (let r = 0; r < rows; r++) {
      const n = r + 3;
      for (let c = 0; c < n; c++) {
        const p = pegPos(g, r, c);
        const key = `${r}:${c}`;
        const hitT = pegHits.get(key) || 0;
        const glow = hitT > 0 ? Math.max(0, 1 - (now - hitT) / 360) : 0;
        if (hitT && glow === 0) pegHits.delete(key);

        if (glow > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, g.pegR + 6 * (1 - glow) + 2, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(96, 165, 250, ${glow * 0.85})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, g.pegR, 0, Math.PI * 2);
        ctx.fillStyle = glow > 0 ? '#93f5ff' : '#cbd5ff';
        ctx.fill();
      }
    }

    // Drop launcher cap
    ctx.beginPath();
    ctx.arc(g.cx, g.topY - 12, g.ballR * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74, 125, 255, 0.35)';
    ctx.fill();

    // Update & draw falling balls
    const dt = Math.min(0.05, drawFrame.lastNow ? (now - drawFrame.lastNow) / 1000 : 0.016);
    drawFrame.lastNow = now;

    const alive = [];
    for (const b of balls) {
      b.progress += b.speed * dt;
      const curRow = Math.floor(b.progress);
      const frac = b.progress - curRow;

      if (curRow >= b.rowCount) {
        // Settle ball
        const mult = b.table[b.bin];
        const pay = Math.round(b.betStake * mult * 100) / 100;
        TP.API.settleArcadeBet(b.id, {
          payout: pay,
          multiplier: mult,
          status: mult >= 1 ? 'win' : 'loss',
          detail: `Slot ${b.bin + 1}/${b.table.length} · ${mult}×`,
          resultText: `Landed ${mult}×`
        });
        history.unshift({ mult });
        if (history.length > 14) history.length = 14;
        renderHistory();
        if (b.rowCount === rows) flashBin(b.bin);
        if (mult >= 2) TP.Sound.cashout();
        else if (mult >= 1) TP.Sound.coin();
        continue;
      }

      // Compute exact peg index path
      let colIdx = 1; // middle peg of row 0 (3 pegs: 0,1,2)
      for (let i = 0; i < curRow; i++) colIdx += b.dirs[i];
      const fromPeg = pegPos(g, curRow, colIdx);
      const toPeg = pegPos(g, curRow + 1, colIdx + b.dirs[curRow]);

      if (curRow !== b.lastHitRow) {
        b.lastHitRow = curRow;
        pegHits.set(`${curRow}:${colIdx}`, now);
        TP.Sound.peg(curRow / b.rowCount);
      }

      const easeX = fromPeg.x + (toPeg.x - fromPeg.x) * frac;
      // Parabolic bounce arc between rows
      const arcLift = Math.sin(frac * Math.PI) * Math.min(11, g.spacingY * 0.34);
      const easeY = fromPeg.y + (toPeg.y - fromPeg.y) * frac - arcLift;

      b.trail.push({ x: easeX, y: easeY });
      if (b.trail.length > 7) b.trail.shift();

      // Draw luminous trail
      for (let t = 0; t < b.trail.length; t++) {
        const pt = b.trail[t];
        const a = (t + 1) / b.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, g.ballR * (0.45 + 0.45 * a), 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = a * 0.25;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(easeX, easeY, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(easeX - g.ballR * 0.3, easeY - g.ballR * 0.3, g.ballR * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.restore();

      alive.push(b);
    }
    balls = alive;

    if (balls.length || pegHits.size) {
      rafId = requestAnimationFrame(drawFrame);
    } else {
      rafId = null;
      drawFrame.lastNow = 0;
    }
  }

  function startLoop() {
    if (!rafId && canvas) rafId = requestAnimationFrame(drawFrame);
  }

  function toggleAuto(force) {
    autoOn = typeof force === 'boolean' ? force : !autoOn;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (autoOn) {
      dropBall();
      autoTimer = setInterval(() => {
        if (!hostRoot || !autoOn) { toggleAuto(false); return; }
        dropBall();
      }, 540);
    }
    if (hostRoot) {
      const btn = hostRoot.querySelector('#pkAutoBtn');
      if (btn) {
        btn.classList.toggle('active', autoOn);
        btn.textContent = autoOn ? 'Stop Auto' : 'Auto';
      }
    }
  }

  function renderHTML() {
    const user = TP.API.getUser();
    return `
      <div class="screen arc-screen">
        ${TP.UI.topBar({ title: 'Plinko', back: 'home', rightBadge: true })}

        <div class="arc-history" id="pkHistory"></div>

        <div class="arc-layout">
          <div class="arc-board-col">
            <div class="pk-stage">
              <div class="pk-canvas-wrap">
                <canvas id="pkCanvas" aria-label="Plinko peg pyramid"></canvas>
              </div>
              <div class="pk-bins" id="pkBins"></div>
            </div>
          </div>

          <div class="arc-ctrl-col">
            <div class="arc-panel">
              <div>
                <div class="arc-field-head">
                  <span>Bet Amount</span>
                  <strong>Bal: <span data-bal>${TP.Fmt.money(user.balance)}</span></strong>
                </div>
                <div class="arc-input-box">
                  <span class="prefix">₹</span>
                  <input type="number" id="pkStake" inputmode="numeric" pattern="[0-9]*" min="${TP_CONFIG.MIN_BET}" max="${TP_CONFIG.MAX_BET}" value="${stake}" aria-label="Bet amount">
                  <button type="button" class="arc-mini-btn" id="pkHalf">½</button>
                  <button type="button" class="arc-mini-btn" id="pkDouble">2×</button>
                  <button type="button" class="arc-mini-btn" id="pkMax">MAX</button>
                </div>
              </div>

              <div class="arc-chips">
                ${STAKE_PRESETS.map((v) => `<button type="button" class="arc-chip ${stake === v ? 'active' : ''}" data-pk-chip="${v}">₹${v}</button>`).join('')}
              </div>

              <div>
                <div class="arc-field-head"><span>Turbo Mode</span><strong id="pkTurboLbl">${turboOn ? 'ON' : 'OFF'}</strong></div>
                <button type="button" class="arc-cta-sec${turboOn ? ' active' : ''}" id="pkTurboBtn" style="width:100%;min-height:38px">Turbo Mode: ${turboOn ? 'ON' : 'OFF'}</button>
              </div>

              <div>
                <div class="arc-field-head"><span>Balls per drop</span><strong id="pkTotalBetLbl">Total: ${TP.Fmt.money(stake * ballsPerDrop)}</strong></div>
                <div class="arc-seg" id="pkBatchSeg" style="grid-template-columns:repeat(5,1fr)">
                  ${BALL_COUNTS.map((cnt) => `<button type="button" class="${ballsPerDrop === cnt ? 'active' : ''}" data-pk-batch="${cnt}">${cnt}</button>`).join('')}
                </div>
              </div>

              <div>
                <div class="arc-field-head"><span>Risk Level</span><strong id="pkRiskLbl">${risk.toUpperCase()}</strong></div>
                <div class="arc-seg" id="pkRiskSeg" style="grid-template-columns:repeat(4,1fr)">
                  ${['low', 'medium', 'high', 'extreme'].map((rk) => `<button type="button" class="${risk === rk ? `active risk-${rk}` : ''}" data-pk-risk="${rk}">${rk.charAt(0).toUpperCase() + rk.slice(1)}</button>`).join('')}
                </div>
              </div>

              <div>
                <div class="arc-field-head"><span>Rows</span><strong id="pkRowsLbl">${rows} Rows · ${rows === 16 && risk === 'extreme' ? '96.9' : '99'}% RTP</strong></div>
                <div class="arc-seg" id="pkRowsSeg">
                  ${[8, 12, 16].map((r) => `<button type="button" class="${rows === r ? 'active' : ''}" data-pk-rows="${r}">${r}</button>`).join('')}
                </div>
              </div>

              <div>
                <div class="arc-field-head"><span>Presets</span></div>
                <div class="arc-seg" id="pkPresetSeg" style="grid-template-columns:repeat(4,1fr)">
                  ${Object.keys(PRESETS).map((pk) => `<button type="button" class="${presetKey === pk ? 'active' : ''}" data-pk-preset="${pk}">${PRESETS[pk].label}</button>`).join('')}
                </div>
              </div>

              <div class="arc-cta-row">
                <button type="button" class="arc-cta green" id="pkDropBtn">Bet · ${ballsPerDrop} Ball${ballsPerDrop > 1 ? 's' : ''}</button>
                <button type="button" class="arc-cta-sec ${autoOn ? 'active' : ''}" id="pkAutoBtn">${autoOn ? 'Stop Auto' : 'Auto'}</button>
              </div>

              <div class="arc-note">Virtual demo coins only · Fair binomial crypto-RNG · Up to 10,000× Extreme</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function updateBatchUI() {
    if (!hostRoot) return;
    const tb = hostRoot.querySelector('#pkTotalBetLbl');
    if (tb) tb.textContent = `Total: ${TP.Fmt.money(stake * ballsPerDrop)}`;
    const db = hostRoot.querySelector('#pkDropBtn');
    if (db) db.textContent = `Bet · ${ballsPerDrop} Ball${ballsPerDrop > 1 ? 's' : ''}`;
  }

  function dropBatch() {
    const n = ballsPerDrop;
    const gap = turboOn ? 35 : 95;
    for (let i = 0; i < n; i++) {
      setTimeout(() => { if (hostRoot) dropBall(); }, i * gap);
    }
  }

  function bind() {
    TP.UI.bindTopBar(hostRoot);
    canvas = hostRoot.querySelector('#pkCanvas');
    resizeCanvas();
    drawFrame(performance.now());
    renderBins();
    renderHistory();

    const inp = hostRoot.querySelector('#pkStake');
    inp.addEventListener('change', () => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(Number(inp.value) || 20)));
      inp.value = stake;
      hostRoot.querySelectorAll('[data-pk-chip]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pkChip) === stake));
      updateBatchUI();
    });
    hostRoot.querySelector('#pkHalf').addEventListener('click', () => { stake = Math.max(TP_CONFIG.MIN_BET, Math.round(stake / 2)); inp.value = stake; updateBatchUI(); });
    hostRoot.querySelector('#pkDouble').addEventListener('click', () => { stake = Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 2)); inp.value = stake; updateBatchUI(); });
    hostRoot.querySelector('#pkMax').addEventListener('click', () => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.floor((TP.API.getUser().balance || 20) / ballsPerDrop) || 10));
      inp.value = stake;
      updateBatchUI();
    });
    hostRoot.querySelectorAll('[data-pk-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stake = Number(btn.dataset.pkChip) || 20;
        inp.value = stake;
        hostRoot.querySelectorAll('[data-pk-chip]').forEach((b) => b.classList.toggle('active', b === btn));
        updateBatchUI();
      });
    });
    hostRoot.querySelector('#pkTurboBtn').addEventListener('click', (e) => {
      turboOn = !turboOn;
      e.currentTarget.classList.toggle('active', turboOn);
      e.currentTarget.textContent = `Turbo Mode: ${turboOn ? 'ON' : 'OFF'}`;
      const tl = hostRoot.querySelector('#pkTurboLbl');
      if (tl) tl.textContent = turboOn ? 'ON' : 'OFF';
    });
    hostRoot.querySelectorAll('[data-pk-batch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ballsPerDrop = Number(btn.dataset.pkBatch) || 1;
        hostRoot.querySelectorAll('[data-pk-batch]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pkBatch) === ballsPerDrop));
        updateBatchUI();
      });
    });
    hostRoot.querySelectorAll('[data-pk-risk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        risk = btn.dataset.pkRisk;
        hostRoot.querySelectorAll('[data-pk-risk]').forEach((b) => {
          b.className = b.dataset.pkRisk === risk ? `active risk-${risk}` : '';
        });
        const lbl = hostRoot.querySelector('#pkRiskLbl');
        if (lbl) lbl.textContent = risk.toUpperCase();
        const rLbl = hostRoot.querySelector('#pkRowsLbl');
        if (rLbl) rLbl.textContent = `${rows} Rows · ${rows === 16 && risk === 'extreme' ? '96.9' : '99'}% RTP`;
        renderBins();
      });
    });
    hostRoot.querySelectorAll('[data-pk-rows]').forEach((btn) => {
      btn.addEventListener('click', () => {
        rows = Number(btn.dataset.pkRows) || 12;
        balls = [];
        pegHits.clear();
        hostRoot.querySelectorAll('[data-pk-rows]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pkRows) === rows));
        const lbl = hostRoot.querySelector('#pkRowsLbl');
        if (lbl) lbl.textContent = `${rows} Rows · ${rows === 16 && risk === 'extreme' ? '96.9' : '99'}% RTP`;
        renderBins();
        resizeCanvas();
        drawFrame(performance.now());
      });
    });
    hostRoot.querySelectorAll('[data-pk-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.pkPreset;
        const p = PRESETS[key];
        if (!p) return;
        presetKey = key;
        risk = p.risk;
        rows = p.rows;
        balls = [];
        pegHits.clear();
        hostRoot.querySelectorAll('[data-pk-preset]').forEach((b) => b.classList.toggle('active', b === btn));
        hostRoot.querySelectorAll('[data-pk-risk]').forEach((b) => {
          b.className = b.dataset.pkRisk === risk ? `active risk-${risk}` : '';
        });
        hostRoot.querySelectorAll('[data-pk-rows]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pkRows) === rows));
        const lbl = hostRoot.querySelector('#pkRiskLbl');
        if (lbl) lbl.textContent = risk.toUpperCase();
        const rLbl = hostRoot.querySelector('#pkRowsLbl');
        if (rLbl) rLbl.textContent = `${rows} Rows · ${rows === 16 && risk === 'extreme' ? '96.9' : '99'}% RTP`;
        renderBins();
        resizeCanvas();
        drawFrame(performance.now());
      });
    });
    hostRoot.querySelector('#pkDropBtn').addEventListener('click', dropBatch);
    hostRoot.querySelector('#pkAutoBtn').addEventListener('click', () => toggleAuto());
  }

  function onResize() {
    if (!canvas) return;
    resizeCanvas();
    if (!rafId) drawFrame(performance.now());
  }

  function render(root) {
    hostRoot = root;
    loadHistory();
    root.innerHTML = renderHTML();
    bind();
    window.addEventListener('resize', onResize);
  }

  function unmount() {
    toggleAuto(false);
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    // Settle any mid-flight balls cleanly so balance never leaks
    for (const b of balls) {
      const mult = b.table[b.bin];
      const pay = Math.round(b.betStake * mult * 100) / 100;
      TP.API.settleArcadeBet(b.id, {
        payout: pay,
        multiplier: mult,
        status: mult >= 1 ? 'win' : 'loss',
        detail: `Slot ${b.bin + 1}/${b.table.length} · ${mult}×`,
        resultText: `Landed ${mult}×`
      });
    }
    balls = [];
    pegHits.clear();
    canvas = null;
    ctx = null;
    hostRoot = null;
    if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
  }

  return { render, unmount, TABLES };
})();
