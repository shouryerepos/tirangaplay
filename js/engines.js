/* =====================================================================
   TirangaPlay — 5 Shared Playable Game Engine Families
   Config-driven engines serving 23+ titles alongside the 7 dedicated UIs:
   A) crash   (JetX, Space XY, Jet Rush, Balloon Burst, Rocket X)
   B) mines   (Mines Pro, Turbo Mines, Diamond Rush, Bomb Squad, Treasure Tiles)
   C) ladder  (Tower, Chicken Road, Chicken Road 2, Ladder Climb, Cliff Jump)
   D) wheel   (Wheel 54, Dice 0-100, Color Game 6)
   E) lottery / table (K3 Dice, 5D Draw, Dragon Tiger, Andar Bahar)
   Strictly fair Web Crypto RNG · Virtual, non-redeemable demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.Engines = (function () {
  let hostRoot = null;
  let activeGame = null;
  let cleanupFns = [];

  function registerCleanup(fn) { cleanupFns.push(fn); }
  function runCleanups() {
    while (cleanupFns.length) {
      const fn = cleanupFns.pop();
      try { fn(); } catch { /* ignore */ }
    }
  }

  function randU32() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0];
    }
    return Math.floor(Math.random() * 0xffffffff);
  }
  function randUniform() { return (randU32() + 0.5) / 4294967296; }
  function randInt(min, max) { return min + (randU32() % (max - min + 1)); }
  function fairCrashPoint() {
    if (randU32() % 33 === 0) return 1.00; // ~3% instant bust
    const u = randUniform();
    return Math.max(1.00, Math.min(100.00, Math.floor((0.97 / u) * 100) / 100));
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function loadHist10(slug) {
    return (TP.API.getArcadeHistory(slug) || []).slice(0, 10);
  }

  function openRulesSheet(game) {
    TP.UI.openSheet({
      title: `${game.name} — Rules`,
      body: `
        <div class="ledger-row"><span>Family</span><strong style="color:${game.accent}">${TP.Fmt.esc(game.badge)}</strong></div>
        <div class="ledger-row"><span>Unique Twist</span><strong>${TP.Fmt.esc(game.twist)}</strong></div>
        <div class="ledger-row"><span>RTP</span><strong class="text-green">${TP.Fmt.esc(game.rtp)}</strong></div>
        <div class="ledger-row"><span>Stake Limits</span><strong>₹${game.minStake} – ₹${game.maxStake.toLocaleString('en-IN')}</strong></div>
        <p class="text-xs text-muted mt-2">Virtual, non-redeemable demo coins only. Every outcome uses fair cryptographic randomness (zero manipulation).</p>
      `
    });
  }

  function shellTop(game, histList, innerHTML) {
    const user = TP.API.getUser();
    const strip = histList.length
      ? histList.map((b) => `<span class="arc-pill ${b.status === 'win' ? 'win' : 'loss'}">${TP.Fmt.esc(b.shortTag || b.resultText || (b.status === 'win' ? 'WIN' : 'MISS'))}</span>`).join('')
      : `<span class="arc-pill">${TP.Fmt.esc(game.badge)} · ${TP.Fmt.esc(game.rtp)} RTP</span>`;
    return `
      <div class="screen arc-screen eng-screen" style="--fam:${game.accent}">
        ${TP.UI.topBar({ title: game.name, back: 'home', rightBadge: true })}
        <div class="eng-meta">
          <span class="eng-badge" style="background:${game.accent}22;border-color:${game.accent}66;color:${game.accent}">${TP.Fmt.esc(game.badge)}</span>
          <span class="eng-twist">${TP.Fmt.esc(game.twist)}</span>
          <button type="button" class="eng-rules-btn" id="engRulesBtn">Rules</button>
        </div>
        <div class="arc-history" id="engHist">${strip}</div>
        ${innerHTML}
        <div class="arc-note">Balance: <strong data-bal>${TP.Fmt.money(user.balance)}</strong> · Virtual demo coins only · Fair RNG</div>
      </div>
    `;
  }

  function bindRules(game) {
    const btn = hostRoot && hostRoot.querySelector('#engRulesBtn');
    if (btn) btn.addEventListener('click', () => { TP.UI.haptic(); openRulesSheet(game); });
  }

  function pushHistPill(slug, label, win) {
    const el = hostRoot && hostRoot.querySelector('#engHist');
    if (!el) return;
    if (el.querySelectorAll('.arc-pill').length === 1 && !el.querySelector('.win,.loss')) el.innerHTML = '';
    const sp = document.createElement('span');
    sp.className = `arc-pill ${win ? 'win' : 'loss'}`;
    sp.textContent = label;
    el.prepend(sp);
    while (el.children.length > 10) el.lastElementChild.remove();
  }

  function stakeControlsHTML(stake, game, idPrefix) {
    return `
      <div>
        <div class="arc-field-head"><span>Stake</span><strong>₹${game.minStake}–₹${game.maxStake.toLocaleString('en-IN')}</strong></div>
        <div class="arc-input-box">
          <span class="prefix">₹</span>
          <input type="number" id="${idPrefix}Stake" inputmode="numeric" pattern="[0-9]*" min="${game.minStake}" max="${game.maxStake}" value="${stake}">
          <button type="button" class="arc-mini-btn" id="${idPrefix}Half">½</button>
          <button type="button" class="arc-mini-btn" id="${idPrefix}Dbl">2×</button>
        </div>
      </div>
      <div class="arc-chips">
        ${[10, 50, 100, 500].map((v) => `<button type="button" class="arc-chip ${stake === v ? 'active' : ''}" data-sc="${v}">₹${v}</button>`).join('')}
      </div>
    `;
  }

  function bindStakeControls(idPrefix, game, getStake, setStake) {
    const inp = hostRoot.querySelector(`#${idPrefix}Stake`);
    const apply = (val) => {
      const clamped = Math.max(game.minStake, Math.min(game.maxStake, Math.round(Number(val) || game.minStake)));
      setStake(clamped);
      if (inp) inp.value = clamped;
      hostRoot.querySelectorAll('[data-sc]').forEach((b) => b.classList.toggle('active', Number(b.dataset.sc) === clamped));
    };
    if (inp) inp.addEventListener('change', () => apply(inp.value));
    const h = hostRoot.querySelector(`#${idPrefix}Half`);
    if (h) h.addEventListener('click', () => apply(getStake() / 2));
    const d = hostRoot.querySelector(`#${idPrefix}Dbl`);
    if (d) d.addEventListener('click', () => apply(getStake() * 2));
    hostRoot.querySelectorAll('[data-sc]').forEach((b) => b.addEventListener('click', () => apply(Number(b.dataset.sc))));
  }

  // ==================== A) SHARED CRASH ENGINE ====================
  function mountCrash(root, game) {
    let stake = 50;
    let phase = 'idle'; // idle | flying | crashed
    let mult = 1.00;
    let crashAt = 1.00;
    let startT = 0;
    let rafId = null;
    let slots = game.variant === 'dual'
      ? [{ id: 1, betId: null, cashed: false, stake: 50 }, { id: 2, betId: null, cashed: false, stake: 50 }]
      : [{ id: 1, betId: null, cashed: false, stake: 50 }];
    const turbo = game.variant === 'turbo';
    const speed = turbo ? 0.42 : 0.16;

    const hist = loadHist10(game.slug).map((b) => ({ ...b, shortTag: `${Number(b.multiplier || 1).toFixed(2)}×` }));
    root.innerHTML = shellTop(game, hist, `
      <div class="eng-stage eng-crash-stage" id="crStage">
        ${game.variant === 'balloon' ? `<div class="eng-balloon" id="crBalloon"></div>` : ''}
        ${game.variant === 'stages' ? `
          <div class="eng-fuel-bar" id="crFuel">
            <span data-st="1">S1 · 1.5×</span><span data-st="2">S2 · 3×</span><span data-st="3">S3 · 5×+</span>
          </div>` : ''}
        <div class="eng-mult" id="crMult">1.00×</div>
        <div class="eng-sub" id="crSub">${turbo ? '5s Turbo Round · Ready' : 'Press Launch to play'}</div>
        <div class="eng-prog"><i id="crProg"></i></div>
      </div>
      <div class="arc-panel">
        ${stakeControlsHTML(stake, game, 'cr')}
        <div class="arc-cta-row" id="crBtns">
          <button type="button" class="arc-cta green" id="crMainBtn">${game.variant === 'dual' ? 'Launch Slot 1 + 2' : 'Launch Round'}</button>
          ${game.variant === 'dual' ? `<button type="button" class="arc-cta-sec" id="crCash2" disabled>Cash Slot 2</button>` : ''}
        </div>
      </div>
    `);
    TP.UI.bindTopBar(root);
    bindRules(game);
    bindStakeControls('cr', game, () => stake, (v) => { stake = v; });

    const stage = root.querySelector('#crStage');
    const multEl = root.querySelector('#crMult');
    const subEl = root.querySelector('#crSub');
    const progEl = root.querySelector('#crProg');
    const balloon = root.querySelector('#crBalloon');
    const mainBtn = root.querySelector('#crMainBtn');
    const cash2Btn = root.querySelector('#crCash2');

    function stopLoop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }
    registerCleanup(stopLoop);

    function finishRound(crashed) {
      stopLoop();
      phase = 'crashed';
      stage.classList.toggle('loss', crashed);
      stage.classList.toggle('win', !crashed);
      slots.forEach((s) => {
        if (s.betId && !s.cashed) {
          TP.API.settleArcadeBet(s.betId, { payout: 0, multiplier: crashAt, status: 'loss', detail: `Crashed @ ${crashAt.toFixed(2)}×`, resultText: `${crashAt.toFixed(2)}×` });
          s.betId = null;
        }
      });
      pushHistPill(game.slug, `${crashAt.toFixed(2)}×`, !crashed);
      mainBtn.disabled = false;
      mainBtn.className = 'arc-cta green';
      mainBtn.textContent = game.variant === 'dual' ? 'Launch Slot 1 + 2' : 'Launch Round';
      if (cash2Btn) { cash2Btn.disabled = true; cash2Btn.textContent = 'Cash Slot 2'; }
    }

    function cashSlot(idx) {
      const s = slots[idx];
      if (phase !== 'flying' || !s || !s.betId || s.cashed) return;
      s.cashed = true;
      const pay = round2(s.stake * mult);
      TP.API.settleArcadeBet(s.betId, { payout: pay, multiplier: mult, status: 'win', detail: `Slot ${s.id} cashed @ ${mult.toFixed(2)}×`, resultText: `${mult.toFixed(2)}×` });
      s.betId = null;
      TP.Sound.cashout();
      TP.UI.showToast(`Cashed out ${TP.Fmt.money(pay)} (${mult.toFixed(2)}×)!`, 'success');
      if (idx === 0) {
        mainBtn.disabled = true;
        mainBtn.textContent = `Cashed ${mult.toFixed(2)}×`;
      } else if (cash2Btn) {
        cash2Btn.disabled = true;
        cash2Btn.textContent = `Cashed ${mult.toFixed(2)}×`;
      }
      if (slots.every((x) => !x.betId)) finishRound(false);
    }

    function frame(now) {
      if (phase !== 'flying') return;
      const elapsed = (now - startT) / 1000;
      mult = Math.min(crashAt, Math.floor(Math.exp(elapsed * speed) * 100) / 100);
      multEl.textContent = `${mult.toFixed(2)}×`;
      progEl.style.width = `${Math.min(100, (Math.log(mult) / Math.log(10)) * 100).toFixed(1)}%`;
      if (balloon) {
        const sc = Math.min(1.65, 0.72 + Math.log(mult + 0.2) * 0.48);
        balloon.style.transform = `scale(${sc.toFixed(3)})`;
      }
      if (game.variant === 'stages') {
        root.querySelectorAll('[data-st]').forEach((el) => {
          const st = Number(el.dataset.st);
          el.classList.toggle('lit', (st === 1 && mult >= 1.5) || (st === 2 && mult >= 3) || (st === 3 && mult >= 5));
        });
      }
      slots.forEach((s, i) => {
        if (s.betId && !s.cashed) {
          const txt = `Cash ${TP.Fmt.money(round2(s.stake * mult))}`;
          if (i === 0) mainBtn.textContent = txt;
          else if (cash2Btn) cash2Btn.textContent = txt;
        }
      });
      if (mult >= crashAt) {
        subEl.textContent = `BUSTED @ ${crashAt.toFixed(2)}×`;
        TP.Sound.flewAway();
        finishRound(true);
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    mainBtn.addEventListener('click', () => {
      if (phase === 'flying') { cashSlot(0); return; }
      const totalNeed = game.variant === 'dual' ? stake * 2 : stake;
      if (TP.API.getUser().balance < totalNeed) return TP.UI.showToast('Insufficient virtual balance.', 'error');
      slots.forEach((s) => {
        const d = TP.API.debitArcadeBet({ game: game.slug, title: `${game.name} S${s.id}`, detail: game.twist, stake });
        if (d.ok) { s.betId = d.bet.id; s.cashed = false; s.stake = stake; }
      });
      crashAt = fairCrashPoint();
      mult = 1.00;
      phase = 'flying';
      startT = performance.now();
      stage.className = 'eng-stage eng-crash-stage';
      subEl.textContent = game.variant === 'balloon' ? 'Inflating… cash out before pop!' : 'Rising… cash out anytime!';
      mainBtn.className = 'arc-cta cashout';
      mainBtn.disabled = false;
      if (cash2Btn) { cash2Btn.disabled = false; cash2Btn.textContent = 'Cash Slot 2'; }
      TP.Sound.takeoff();
      rafId = requestAnimationFrame(frame);
    });
    if (cash2Btn) cash2Btn.addEventListener('click', () => cashSlot(1));
  }

  // ==================== B) SHARED MINES ENGINE ====================
  function mountMines(root, game) {
    const N = game.gridSize || 5;
    const TOTAL = N * N;
    let stake = 50;
    let bombCount = game.fixedBombs || 3;
    let active = false;
    let betId = null;
    let bombs = new Set();
    let revealed = new Set();
    let turnLeft = 0;
    let timerId = null;
    let layer = 1;

    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    registerCleanup(stopTimer);

    function calcMult(bCnt, found) {
      if (found <= 0) return 1;
      let p = 1;
      for (let i = 0; i < found; i++) p *= (TOTAL - bCnt - i) / (TOTAL - i);
      const layerBoost = game.layers === 2 && layer === 2 ? 1.35 : 1;
      return Math.max(1.01, Math.floor((0.97 / Math.max(1e-6, p)) * layerBoost * 100) / 100);
    }

    function draw() {
      const hist = loadHist10(game.slug).map((b) => ({ ...b, shortTag: b.status === 'win' ? `${Number(b.multiplier).toFixed(2)}×` : 'BOOM' }));
      const curRow = game.sequential ? Math.floor(revealed.size / 1) : -1;
      const targetRow = game.sequential ? revealed.size % N : -1;
      const tiles = Array.from({ length: TOTAL }).map((_, i) => {
        const isRev = revealed.has(i);
        const isB = bombs.has(i);
        const rowAllowed = !game.sequential || Math.floor(i / N) === Math.min(N - 1, Math.floor(revealed.size));
        if (active) {
          if (isRev) return `<button type="button" class="mn-tile revealed safe" disabled>★</button>`;
          return `<button type="button" class="mn-tile ${!rowAllowed ? 'dim' : ''}" data-mt="${i}" ${!rowAllowed ? 'disabled' : ''}></button>`;
        }
        if (bombs.size) {
          if (isB) return `<button type="button" class="mn-tile revealed bomb" disabled>💣</button>`;
          if (isRev) return `<button type="button" class="mn-tile revealed safe" disabled>★</button>`;
          return `<button type="button" class="mn-tile revealed dim" disabled>·</button>`;
        }
        return `<button type="button" class="mn-tile idle" disabled></button>`;
      }).join('');

      const mult = calcMult(bombCount, revealed.size);
      root.innerHTML = shellTop(game, hist, `
        <div class="mn-stage">
          <div class="mn-hud">
            <div class="mn-stat"><span>Grid</span><strong>${N}×${N}${game.layers === 2 ? ` · L${layer}` : ''}</strong></div>
            <div class="mn-stat"><span>Bombs</span><strong class="red">${bombCount}</strong></div>
            <div class="mn-stat"><span>${game.turnTimerSec && active ? 'Timer' : 'Mult'}</span><strong class="gold" id="emTimer">${game.turnTimerSec && active ? `${turnLeft}s` : `${mult.toFixed(2)}×`}</strong></div>
          </div>
          <div class="mn-grid" style="grid-template-columns:repeat(${N},1fr);max-width:${N >= 6 ? 348 : 310}px">${tiles}</div>
        </div>
        <div class="arc-panel">
          ${stakeControlsHTML(stake, game, 'em')}
          ${game.pickableBombs ? `
            <div>
              <div class="arc-field-head"><span>Bombs (1–${TOTAL - 1})</span><strong>${bombCount}</strong></div>
              <div class="mn-count-chips">
                ${[1, 3, 5, 8, 12, 16, 20].filter((x) => x < TOTAL).map((c) => `<button type="button" class="mn-count-chip ${bombCount === c ? 'active' : ''}" data-mb="${c}" ${active ? 'disabled' : ''}>${c}</button>`).join('')}
              </div>
            </div>` : ''}
          <div class="arc-cta-row">
            ${active
              ? `<button type="button" class="arc-cta cashout" id="emCash" ${revealed.size === 0 ? 'disabled' : ''}>${revealed.size ? `Cash Out ${TP.Fmt.money(round2(stake * mult))}` : 'Pick a tile'}</button>`
              : `<button type="button" class="arc-cta green" id="emStart">Start ${TP.Fmt.money(stake)}</button>`}
          </div>
        </div>
      `);
      TP.UI.bindTopBar(root);
      bindRules(game);
      bindStakeControls('em', game, () => stake, (v) => { stake = v; });
      root.querySelectorAll('[data-mb]').forEach((b) => b.addEventListener('click', () => { bombCount = Number(b.dataset.mb); draw(); }));

      const startBtn = root.querySelector('#emStart');
      if (startBtn) startBtn.addEventListener('click', () => {
        const res = TP.API.debitArcadeBet({ game: game.slug, title: game.name, detail: `${N}×${N} · ${bombCount} bombs`, stake });
        if (!res.ok) return TP.UI.showToast(res.msg, 'error');
        betId = res.bet.id;
        layer = 1;
        bombs = new Set();
        const pool = Array.from({ length: TOTAL }, (_, i) => i);
        for (let i = pool.length - 1; i > 0; i--) { const j = randU32() % (i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        pool.slice(0, bombCount).forEach((x) => bombs.add(x));
        revealed = new Set();
        active = true;
        if (game.turnTimerSec) {
          turnLeft = game.turnTimerSec;
          stopTimer();
          timerId = setInterval(() => {
            turnLeft--;
            const tEl = root.querySelector('#emTimer');
            if (tEl) tEl.textContent = `${Math.max(0, turnLeft)}s`;
            if (turnLeft <= 0) { stopTimer(); doCash(true); }
          }, 1000);
        }
        draw();
      });

      const doCash = (auto) => {
        stopTimer();
        if (!active || !betId) return;
        const m = revealed.size ? calcMult(bombCount, revealed.size) : 0;
        const pay = m > 0 ? round2(stake * m) : 0;
        TP.API.settleArcadeBet(betId, { payout: pay, multiplier: m, status: pay > 0 ? 'win' : 'loss', resultText: pay > 0 ? `${m.toFixed(2)}×` : 'Timeout' });
        active = false; betId = null;
        if (pay > 0) { TP.Sound.cashout(); TP.UI.showToast(`${auto ? 'Auto-' : ''}Cashed ${TP.Fmt.money(pay)}!`, 'success'); }
        draw();
      };
      const cashBtn = root.querySelector('#emCash');
      if (cashBtn) cashBtn.addEventListener('click', () => doCash(false));

      root.querySelectorAll('[data-mt]').forEach((b) => b.addEventListener('click', () => {
        const idx = Number(b.dataset.mt);
        if (!active || revealed.has(idx)) return;
        TP.UI.haptic();
        if (bombs.has(idx)) {
          stopTimer();
          TP.API.settleArcadeBet(betId, { payout: 0, multiplier: 0, status: 'loss', resultText: 'BOOM' });
          active = false; betId = null;
          TP.Sound.boom();
          TP.UI.showToast('Hit a bomb!', 'error');
          draw();
          return;
        }
        revealed.add(idx);
        if (game.layers === 2 && revealed.size === 3) { layer = 2; TP.UI.showToast('Layer 2 unlocked! +35% boost', 'success'); }
        if (game.turnTimerSec) turnLeft = game.turnTimerSec;
        TP.Sound.gem(revealed.size);
        if (revealed.size >= TOTAL - bombCount || (game.sequential && revealed.size >= N)) { doCash(true); return; }
        draw();
      }));
    }
    draw();
  }

  // ==================== C) SHARED LADDER ENGINE ====================
  function mountLadder(root, game) {
    const totalLevels = game.levels || 9;
    const cols = game.tilesPerLevel || 3;
    const bad = game.bombsPerLevel || 1;
    let stake = 50;
    let active = false;
    let betId = null;
    let step = 0; // 0..totalLevels
    let bombRows = [];
    let pickedRows = [];
    let busted = false;
    let timerId = null;
    let left = 0;

    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    registerCleanup(stopTimer);

    function multAt(lv) {
      if (lv <= 0) return 1;
      if (game.ledgeMult) return Math.floor(Math.pow(game.ledgeMult, lv) * 100) / 100;
      const safeProb = (cols - bad) / cols;
      return Math.max(1.05, Math.floor((0.97 / Math.pow(safeProb, lv)) * 100) / 100);
    }

    function draw() {
      const hist = loadHist10(game.slug).map((b) => ({ ...b, shortTag: b.status === 'win' ? `${Number(b.multiplier).toFixed(2)}×` : `L${b.level || 0}` }));
      const visibleStart = Math.max(0, step - 1);
      const visibleEnd = Math.min(totalLevels, visibleStart + 6);
      const rowsHTML = [];
      for (let r = visibleEnd - 1; r >= visibleStart; r--) {
        const isCurrent = active && r === step;
        const isPast = r < step;
        const m = multAt(r + 1);
        const cells = Array.from({ length: cols }).map((_, c) => {
          const isBomb = bombRows[r] && bombRows[r].has(c);
          const isPick = pickedRows[r] === c;
          let cls = 'ld-cell';
          let lbl = `${m.toFixed(2)}×`;
          if (isPast && isPick) { cls += ' safe'; lbl = '✓'; }
          else if ((busted || (!active && bombRows.length)) && isBomb) { cls += ' bomb'; lbl = '✕'; }
          else if (isCurrent) { cls += ' cur'; }
          return `<button type="button" class="${cls}" data-ld-r="${r}" data-ld-c="${c}" ${!isCurrent ? 'disabled' : ''}>${lbl}</button>`;
        }).join('');
        rowsHTML.push(`<div class="ld-row ${isCurrent ? 'active' : ''}"><span class="ld-lvl">L${r + 1}</span><div class="ld-cells" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div></div>`);
      }

      root.innerHTML = shellTop(game, hist, `
        <div class="mn-stage">
          <div class="mn-hud">
            <div class="mn-stat"><span>Step</span><strong>${step} / ${totalLevels}</strong></div>
            <div class="mn-stat"><span>Current</span><strong class="gold">${multAt(step).toFixed(2)}×</strong></div>
            <div class="mn-stat"><span>${game.turnTimerSec && active ? 'Jump Timer' : 'Next'}</span><strong class="green" id="ldTimer">${game.turnTimerSec && active ? `${left}s` : `${multAt(Math.min(totalLevels, step + 1)).toFixed(2)}×`}</strong></div>
          </div>
          <div class="ld-stack">${rowsHTML.join('')}</div>
        </div>
        <div class="arc-panel">
          ${stakeControlsHTML(stake, game, 'ld')}
          <div class="arc-cta-row">
            ${active
              ? `<button type="button" class="arc-cta cashout" id="ldCash" ${step === 0 ? 'disabled' : ''}>${step ? `Cash Out ${TP.Fmt.money(round2(stake * multAt(step)))}` : 'Step onto L1'}</button>`
              : `<button type="button" class="arc-cta green" id="ldStart">Start ${TP.Fmt.money(stake)}</button>`}
          </div>
        </div>
      `);
      TP.UI.bindTopBar(root);
      bindRules(game);
      bindStakeControls('ld', game, () => stake, (v) => { stake = v; });

      const finish = (win) => {
        stopTimer();
        active = false;
        const m = win ? multAt(step) : 0;
        const pay = win ? round2(stake * m) : 0;
        if (betId) TP.API.settleArcadeBet(betId, { payout: pay, multiplier: m, status: win ? 'win' : 'loss', resultText: win ? `${m.toFixed(2)}×` : `Fell L${step + 1}` });
        betId = null;
        if (win) { TP.Sound.cashout(); TP.UI.showToast(`Cashed ${TP.Fmt.money(pay)} (${m.toFixed(2)}×)!`, 'success'); }
        else { TP.Sound.boom(); TP.UI.showToast(`Missed on Level ${step + 1}!`, 'error'); }
        draw();
      };

      const startBtn = root.querySelector('#ldStart');
      if (startBtn) startBtn.addEventListener('click', () => {
        const res = TP.API.debitArcadeBet({ game: game.slug, title: game.name, detail: `${totalLevels} levels`, stake });
        if (!res.ok) return TP.UI.showToast(res.msg, 'error');
        betId = res.bet.id; step = 0; busted = false; pickedRows = [];
        bombRows = Array.from({ length: totalLevels }, () => {
          const s = new Set();
          while (s.size < bad) s.add(randInt(0, cols - 1));
          return s;
        });
        active = true;
        if (game.turnTimerSec) {
          left = game.turnTimerSec;
          stopTimer();
          timerId = setInterval(() => {
            left--;
            const el = root.querySelector('#ldTimer');
            if (el) el.textContent = `${Math.max(0, left)}s`;
            if (left <= 0) { busted = true; finish(false); }
          }, 1000);
        }
        draw();
      });

      const cashBtn = root.querySelector('#ldCash');
      if (cashBtn) cashBtn.addEventListener('click', () => finish(true));

      root.querySelectorAll('[data-ld-c]').forEach((btn) => btn.addEventListener('click', () => {
        const c = Number(btn.dataset.ldC);
        TP.UI.haptic();
        pickedRows[step] = c;
        if (bombRows[step].has(c)) { busted = true; finish(false); return; }
        step++;
        if (game.turnTimerSec) left = game.turnTimerSec;
        TP.Sound.gem(step);
        if (step >= totalLevels) { finish(true); return; }
        draw();
      }));
    }
    draw();
  }

  // ==================== D) SHARED WHEEL & DICE ENGINE ====================
  function mountWheelDice(root, game) {
    let stake = 50;
    const hist = loadHist10(game.slug).map((b) => ({ ...b, shortTag: b.resultText || (b.status === 'win' ? 'WIN' : 'MISS') }));

    if (game.wheelKind === 'dice100') {
      let target = 50;
      let over = true;
      function chance() { return Math.max(2, Math.min(96, over ? 100 - target : target)); }
      function mult() { return Math.floor((97 / chance()) * 100) / 100; }
      root.innerHTML = shellTop(game, hist, `
        <div class="eng-stage">
          <div class="eng-mult" id="dcRes">--.--</div>
          <div class="eng-sub" id="dcSub">Slide target &amp; roll 0–100</div>
          <input type="range" id="dcRange" min="5" max="95" value="${target}" class="eng-slider">
          <div class="arc-field-head w-full" style="margin-top:8px">
            <span>Chance: <strong id="dcCh">${chance()}%</strong></span>
            <span>Payout: <strong id="dcMt" class="text-gold">${mult().toFixed(2)}×</strong></span>
          </div>
        </div>
        <div class="arc-panel">
          ${stakeControlsHTML(stake, game, 'dc')}
          <div class="arc-seg" style="grid-template-columns:1fr 1fr">
            <button type="button" id="dcOver" class="active">Roll Over ${target}</button>
            <button type="button" id="dcUnder">Roll Under ${target}</button>
          </div>
          <button type="button" class="arc-cta green" id="dcRoll">Roll Dice</button>
        </div>
      `);
      TP.UI.bindTopBar(root); bindRules(game); bindStakeControls('dc', game, () => stake, (v) => { stake = v; });
      const sync = () => {
        root.querySelector('#dcCh').textContent = `${chance()}%`;
        root.querySelector('#dcMt').textContent = `${mult().toFixed(2)}×`;
        root.querySelector('#dcOver').textContent = `Roll Over ${target}`;
        root.querySelector('#dcUnder').textContent = `Roll Under ${target}`;
        root.querySelector('#dcOver').classList.toggle('active', over);
        root.querySelector('#dcUnder').classList.toggle('active', !over);
      };
      root.querySelector('#dcRange').addEventListener('input', (e) => { target = Number(e.target.value); sync(); });
      root.querySelector('#dcOver').addEventListener('click', () => { over = true; sync(); });
      root.querySelector('#dcUnder').addEventListener('click', () => { over = false; sync(); });
      root.querySelector('#dcRoll').addEventListener('click', () => {
        const res = TP.API.debitArcadeBet({ game: game.slug, title: 'Dice', detail: `${over ? '>' : '<'} ${target}`, stake });
        if (!res.ok) return TP.UI.showToast(res.msg, 'error');
        const roll = round2(randUniform() * 100);
        const win = over ? roll > target : roll < target;
        const m = win ? mult() : 0;
        const pay = win ? round2(stake * m) : 0;
        TP.API.settleArcadeBet(res.bet.id, { payout: pay, multiplier: m, status: win ? 'win' : 'loss', resultText: roll.toFixed(1) });
        root.querySelector('#dcRes').textContent = roll.toFixed(2);
        root.querySelector('#dcSub').textContent = win ? `WIN +${TP.Fmt.money(pay - stake)} (${m.toFixed(2)}×)` : `Missed target ${over ? '>' : '<'} ${target}`;
        pushHistPill(game.slug, roll.toFixed(1), win);
        if (win) TP.Sound.cashout(); else TP.Sound.loss();
      });
      return;
    }

    const isColor = game.wheelKind === 'color6';
    const picks = isColor
      ? [
        { k: 'Red', m: 3, c: '#f04438' }, { k: 'Green', m: 3, c: '#12b76a' }, { k: 'Blue', m: 3, c: '#3d7bff' },
        { k: 'Amber', m: 3, c: '#ff8a1f' }, { k: 'Violet', m: 3, c: '#8b5cf6' }, { k: 'Cyan', m: 3, c: '#22d3ee' }
      ]
      : [
        { k: '2×', m: 2, c: '#22d3ee' }, { k: '3×', m: 3, c: '#12b76a' },
        { k: '5×', m: 5, c: '#ff8a1f' }, { k: '10×', m: 10, c: '#8b5cf6' }, { k: '50×', m: 50, c: '#ffc247' }
      ];
    let sel = picks[0];

    root.innerHTML = shellTop(game, hist, `
      <div class="eng-stage">
        <div class="eng-wheel-disc" id="whDisc" style="background:conic-gradient(${picks.map((p, i) => `${p.c} ${(i * 100 / picks.length).toFixed(1)}% ${((i + 1) * 100 / picks.length).toFixed(1)}%`).join(',')})">
          <div class="eng-wheel-hub" id="whOut">SPIN</div>
        </div>
        <div class="eng-sub" id="whSub">${isColor ? 'Pick a colour · 3× payout' : '54 segments · Pick multiplier & spin'}</div>
      </div>
      <div class="arc-panel">
        ${stakeControlsHTML(stake, game, 'wh')}
        <div class="eng-pick-grid" style="grid-template-columns:repeat(${isColor ? 3 : 5},1fr)">
          ${picks.map((p, i) => `<button type="button" class="eng-pick ${i === 0 ? 'active' : ''}" data-wp="${i}" style="--pc:${p.c}">${p.k}</button>`).join('')}
        </div>
        <button type="button" class="arc-cta green" id="whSpin">Spin Wheel</button>
      </div>
    `);
    TP.UI.bindTopBar(root); bindRules(game); bindStakeControls('wh', game, () => stake, (v) => { stake = v; });
    root.querySelectorAll('[data-wp]').forEach((b) => b.addEventListener('click', () => {
      sel = picks[Number(b.dataset.wp)];
      root.querySelectorAll('[data-wp]').forEach((x) => x.classList.toggle('active', x === b));
    }));
    root.querySelector('#whSpin').addEventListener('click', () => {
      const res = TP.API.debitArcadeBet({ game: game.slug, title: game.name, detail: sel.k, stake });
      if (!res.ok) return TP.UI.showToast(res.msg, 'error');
      let landed;
      if (isColor) {
        landed = picks[randInt(0, picks.length - 1)];
      } else {
        const s = randInt(1, 54);
        landed = s <= 26 ? picks[0] : s <= 43 ? picks[1] : s <= 50 ? picks[2] : s <= 53 ? picks[3] : picks[4];
      }
      const win = landed.k === sel.k;
      const pay = win ? round2(stake * sel.m) : 0;
      const disc = root.querySelector('#whDisc');
      disc.style.transition = 'transform .55s cubic-bezier(.16,.84,.44,1)';
      disc.style.transform = `rotate(${360 * 3 + randInt(0, 359)}deg)`;
      setTimeout(() => {
        if (!hostRoot) return;
        disc.style.transition = 'none';
        TP.API.settleArcadeBet(res.bet.id, { payout: pay, multiplier: win ? sel.m : 0, status: win ? 'win' : 'loss', resultText: landed.k });
        root.querySelector('#whOut').textContent = landed.k;
        root.querySelector('#whSub').textContent = win ? `HIT ${landed.k}! +${TP.Fmt.money(pay - stake)}` : `Landed ${landed.k}`;
        pushHistPill(game.slug, landed.k, win);
        if (win) TP.Sound.cashout(); else TP.Sound.loss();
      }, 560);
    });
  }

  // ==================== E) LOTTERY (K3/5D) & TABLE (DT/AB) ====================
  function mountLotteryTable(root, game) {
    let stake = 50;
    const hist = loadHist10(game.slug).map((b) => ({ ...b, shortTag: b.resultText || (b.status === 'win' ? 'WIN' : 'MISS') }));
    const kind = game.lotteryKind || game.tableKind || 'dt';

    const opts = kind === 'k3'
      ? [{ k: 'Small (3–10)', m: 2 }, { k: 'Big (11–18)', m: 2 }, { k: 'Odd', m: 2 }, { k: 'Even', m: 2 }, { k: '2-Same', m: 1.9 }, { k: 'Triple', m: 207 }]
      : kind === 'd5'
        ? [{ k: 'Small', m: 2 }, { k: 'Big', m: 2 }, { k: 'Odd', m: 2 }, { k: 'Even', m: 2 }]
        : kind === 'ab'
          ? [{ k: 'Andar', m: 1.9 }, { k: 'Bahar', m: 2.0 }]
          : [{ k: 'Dragon', m: 2.0 }, { k: 'Tiger', m: 2.0 }, { k: 'Tie', m: 8.0 }];

    let sel = opts[0];
    root.innerHTML = shellTop(game, hist, `
      <div class="eng-stage">
        <div class="eng-table-res" id="ltRes">${kind === 'k3' ? '🎲 🎲 🎲' : kind === 'd5' ? 'A B C D E' : kind === 'ab' ? '🂠 vs 🂠' : '🐉 vs 🐅'}</div>
        <div class="eng-sub" id="ltSub">Select side &amp; tap Play</div>
      </div>
      <div class="arc-panel">
        ${stakeControlsHTML(stake, game, 'lt')}
        <div class="eng-pick-grid" style="grid-template-columns:repeat(${opts.length === 2 ? 2 : opts.length === 3 ? 3 : 2},1fr)">
          ${opts.map((o, i) => `<button type="button" class="eng-pick ${i === 0 ? 'active' : ''}" data-lp="${i}">${o.k} <b>${o.m}×</b></button>`).join('')}
        </div>
        <button type="button" class="arc-cta green" id="ltPlay">Play ${TP.Fmt.money(stake)}</button>
      </div>
    `);
    TP.UI.bindTopBar(root); bindRules(game); bindStakeControls('lt', game, () => stake, (v) => { stake = v; root.querySelector('#ltPlay').textContent = `Play ${TP.Fmt.money(v)}`; });
    root.querySelectorAll('[data-lp]').forEach((b) => b.addEventListener('click', () => {
      sel = opts[Number(b.dataset.lp)];
      root.querySelectorAll('[data-lp]').forEach((x) => x.classList.toggle('active', x === b));
    }));

    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    root.querySelector('#ltPlay').addEventListener('click', () => {
      const res = TP.API.debitArcadeBet({ game: game.slug, title: game.name, detail: sel.k, stake });
      if (!res.ok) return TP.UI.showToast(res.msg, 'error');
      let win = false; let text = ''; let tag = '';

      if (kind === 'k3') {
        const d = [randInt(1, 6), randInt(1, 6), randInt(1, 6)];
        const sum = d[0] + d[1] + d[2];
        const triple = d[0] === d[1] && d[1] === d[2];
        const pair = d[0] === d[1] || d[1] === d[2] || d[0] === d[2];
        win = (sel.k.startsWith('Small') && sum <= 10) || (sel.k.startsWith('Big') && sum >= 11) || (sel.k === 'Odd' && sum % 2 === 1) || (sel.k === 'Even' && sum % 2 === 0) || (sel.k === '2-Same' && pair) || (sel.k === 'Triple' && triple);
        text = `[${d.join(' · ')}] = ${sum}`; tag = `Sum ${sum}`;
      } else if (kind === 'd5') {
        const d = Array.from({ length: 5 }, () => randInt(0, 9));
        const sum = d.reduce((a, b) => a + b, 0);
        win = (sel.k === 'Small' && sum <= 22) || (sel.k === 'Big' && sum >= 23) || (sel.k === 'Odd' && sum % 2 === 1) || (sel.k === 'Even' && sum % 2 === 0);
        text = `${d.join(' ')} (${sum})`; tag = `${sum}`;
      } else if (kind === 'ab') {
        const j = randInt(0, 12);
        const side = randInt(0, 1) === 0 ? 'Andar' : 'Bahar';
        win = sel.k === side;
        text = `Joker ${RANKS[j]} → ${side}`; tag = side;
      } else {
        const dr = randInt(1, 13); const tg = randInt(1, 13);
        const out = dr > tg ? 'Dragon' : tg > dr ? 'Tiger' : 'Tie';
        win = sel.k === out;
        text = `D:${RANKS[dr - 1]} vs T:${RANKS[tg - 1]} · ${out}`; tag = out;
      }

      const pay = win ? round2(stake * sel.m) : 0;
      TP.API.settleArcadeBet(res.bet.id, { payout: pay, multiplier: win ? sel.m : 0, status: win ? 'win' : 'loss', resultText: tag });
      root.querySelector('#ltRes').textContent = text;
      root.querySelector('#ltSub').textContent = win ? `WIN +${TP.Fmt.money(pay - stake)} (${sel.m}×)` : `Outcome: ${tag}`;
      pushHistPill(game.slug, tag, win);
      if (win) TP.Sound.cashout(); else TP.Sound.loss();
    });
  }

  function render(root, slug) {
    unmount();
    const game = TP.getGameBySlug(slug);
    if (!game) { TP.App.go('home'); return; }
    if (game.dedicated) { TP.App.go(game.dedicated); return; }
    hostRoot = root;
    activeGame = game;
    if (game.family === 'crash') mountCrash(root, game);
    else if (game.family === 'mines') mountMines(root, game);
    else if (game.family === 'ladder') mountLadder(root, game);
    else if (game.family === 'wheel') mountWheelDice(root, game);
    else mountLotteryTable(root, game);
  }

  function unmount() {
    runCleanups();
    hostRoot = null;
    activeGame = null;
  }

  return { render, unmount, fairCrashPoint };
})();
