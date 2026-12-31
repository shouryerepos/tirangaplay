/* =====================================================================
   TirangaPlay · Chicken Road 2 — Lane-by-Lane Crossing Game
   4 difficulty levels (Easy, Medium, Hard, Hardcore), exact Hard curve
   matching user screenshots, fair 96.0% RTP Web Crypto RNG per step,
   side-scrolling tunnel highway, golden coins, fiery grate bursts,
   CASH OUT + GO dual controls, and virtual-coin persistence.
   ===================================================================== */
window.TP = window.TP || {};

TP.ChickenRoad2UI = (function () {
  const DIFFS = {
    easy: {
      label: 'Easy',
      chance: '1 in 25',
      mults: [1.03, 1.07, 1.12, 1.17, 1.23, 1.29, 1.36, 1.44, 1.53, 1.63, 1.75, 1.88, 2.04, 2.22, 2.45, 2.72, 3.06, 3.50, 4.08, 4.90, 6.13, 8.17, 12.25, 24.50]
    },
    medium: {
      label: 'Medium',
      chance: '3 in 25',
      mults: [1.12, 1.28, 1.47, 1.70, 1.98, 2.33, 2.76, 3.31, 4.03, 4.96, 6.20, 7.90, 10.27, 13.70, 18.83, 26.91, 40.36, 64.58, 113.0, 226.0, 565.0, 2260]
    },
    hard: {
      label: 'Hard',
      chance: '5 in 25',
      // Exact multiplier ladder matching user screenshots
      mults: [1.54, 1.97, 2.55, 3.35, 4.47, 6.07, 8.41, 11.92, 17.33, 26.00, 40.45, 65.74, 112.69, 206.60, 413.20, 909.04, 2272.6, 6817.8, 27271]
    },
    hardcore: {
      label: 'Hardcore',
      chance: '10 in 25',
      mults: [1.63, 2.80, 4.95, 9.08, 17.40, 35.10, 75.20, 173.0, 433.0, 1212, 3879, 14546, 67880]
    }
  };

  let mountedRoot = null;
  let stake = 100;
  let diff = 'hard';
  let active = false;
  let step = 0;         // 0 = starting sidewalk, 1..N = lane crossed
  let bustLane = 0;     // >0 when hit trap at that lane
  let betId = null;
  let activeStake = 0;
  let busy = false;
  let lastMsg = 'Tap PLAY to hop onto Lane 1';
  let lastState = 'idle'; // 'idle' | 'live' | 'win' | 'bust'
  let keyHandler = null;

  function cryptoU() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  function formatMult(m) {
    if (m >= 1000) return `${Math.round(m)}x`;
    if (m >= 100) return `${m.toFixed(1)}x`;
    return `${m.toFixed(2)}x`;
  }

  function currentMult() {
    if (step <= 0) return 1.00;
    const arr = DIFFS[diff].mults;
    return arr[Math.min(step - 1, arr.length - 1)] || 1.00;
  }

  function updateWallet() {
    if (!mountedRoot) return;
    const el = mountedRoot.querySelector('#cr2BalVal');
    if (el) el.textContent = TP.Fmt.money(TP.API.getUser().balance);
  }

  function scrollToLane(idx) {
    if (!mountedRoot) return;
    const vp = mountedRoot.querySelector('#cr2Viewport');
    if (!vp) return;
    const target = Math.max(0, (idx * 96) - (vp.clientWidth * 0.28));
    vp.scrollTo({ left: target, behavior: 'smooth' });
  }

  function renderRoad() {
    if (!mountedRoot) return;
    const track = mountedRoot.querySelector('#cr2Track');
    if (!track) return;
    const arr = DIFFS[diff].mults;
    const chickenHTML = `<img src="assets/chicken-hero.png?v=20261231g" alt="Chicken" class="cr2-chicken${bustLane ? ' is-bust' : ''}">`;

    const lanesHTML = arr.map((m, i) => {
      const laneNum = i + 1;
      const isPassed = !bustLane && laneNum < step;
      const isActive = !bustLane && laneNum === step;
      const isBust = bustLane === laneNum;
      const isNext = active && !bustLane && laneNum === step + 1;
      const isEmber = !isBust && ((laneNum + diff.length) % 4 === 0);
      const cls = ['cr2-lane'];
      if (isPassed) cls.push('is-passed');
      if (isActive) cls.push('is-active');
      if (isBust) cls.push('is-bust');
      if (isNext) cls.push('is-next');
      if (isEmber) cls.push('ember');

      const discInner = isPassed
        ? `<span style="font-size:20px;line-height:1">🪙</span><span class="cr2-coin-sub">${formatMult(m)}</span>`
        : `<span>${formatMult(m)}</span>`;

      return `
        <div class="${cls.join(' ')}" data-lane="${laneNum}">
          <div class="cr2-disc">${discInner}</div>
          ${(isActive || isBust) ? chickenHTML : ''}
          <div class="cr2-grate"><span class="cr2-flame"></span></div>
        </div>
      `;
    }).join('');

    track.innerHTML = `
      <div class="cr2-lane-start">
        <span class="cr2-start-tag">START</span>
        <div class="cr2-start-arch"></div>
        ${(step === 0 && !bustLane) ? chickenHTML : ''}
      </div>
      ${lanesHTML}
      <div class="cr2-lane-finish">
        <div class="cr2-finish-badge">GOLDEN<br>EGG</div>
      </div>
    `;

    scrollToLane(bustLane || step);
  }

  function renderHist() {
    if (!mountedRoot) return;
    const box = mountedRoot.querySelector('#cr2HistStrip');
    if (!box) return;
    const list = TP.API.getArcadeHistory('chickenroad2').slice(0, 12);
    box.innerHTML = list.length
      ? list.map((b) => `<span class="cr2-hpill ${b.status}">${b.status === 'win' ? `${Number(b.multiplier).toFixed(2)}×` : 'BUST'}</span>`).join('')
      : '<span class="text-xs text-muted">No crossings yet — hit PLAY to start!</span>';
  }

  function renderControls() {
    if (!mountedRoot) return;
    const statusTxt = mountedRoot.querySelector('#cr2StatusText');
    const statusPill = mountedRoot.querySelector('#cr2StatusPill');
    const chanceLbl = mountedRoot.querySelector('#cr2ChanceLbl');
    const stakeInp = mountedRoot.querySelector('#cr2StakeInp');
    const actions = mountedRoot.querySelector('#cr2Actions');

    if (statusTxt) statusTxt.textContent = lastMsg;
    if (statusPill) {
      statusPill.className = `cr2-status-pill${lastState === 'bust' ? ' bust' : lastState === 'win' ? ' win' : ''}`;
      statusPill.textContent = active ? `${formatMult(currentMult())}` : lastState === 'bust' ? 'ROASTED' : lastState === 'win' ? 'CASHED' : 'READY';
    }
    if (chanceLbl) chanceLbl.textContent = `Risk: ${DIFFS[diff].chance} per step`;
    if (stakeInp) {
      stakeInp.disabled = active;
      if (document.activeElement !== stakeInp) stakeInp.value = String(stake);
    }
    mountedRoot.querySelectorAll('.cr2-step, .cr2-chip, .cr2-diff-btn').forEach((b) => {
      b.disabled = active;
    });
    mountedRoot.querySelectorAll('.cr2-diff-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === diff);
    });

    if (actions) {
      if (active) {
        const cashVal = Math.round(activeStake * currentMult() * 100) / 100;
        actions.className = 'cr2-actions playing';
        actions.innerHTML = `
          <button type="button" class="cr2-btn cr2-btn-cash" id="cr2CashBtn">
            <span>CASH OUT</span>
            <small>${TP.Fmt.money(cashVal)}</small>
          </button>
          <button type="button" class="cr2-btn cr2-btn-go" id="cr2GoBtn">GO</button>
        `;
        actions.querySelector('#cr2CashBtn').addEventListener('click', cashOut);
        actions.querySelector('#cr2GoBtn').addEventListener('click', advanceStep);
      } else {
        actions.className = 'cr2-actions';
        actions.innerHTML = `<button type="button" class="cr2-btn cr2-btn-play" id="cr2PlayBtn">PLAY</button>`;
        actions.querySelector('#cr2PlayBtn').addEventListener('click', startGame);
      }
    }
  }

  function stepPassChance(nextIdx) {
    const arr = DIFFS[diff].mults;
    if (nextIdx === 0) return Math.min(0.99, 0.96 / arr[0]);
    return Math.min(0.99, arr[nextIdx - 1] / arr[nextIdx]);
  }

  function startGame() {
    if (active || busy) return;
    const s = Math.max(10, Math.min(10000, Math.round(Number(stake) || 10)));
    stake = s;
    const res = TP.API.debitArcadeBet({
      game: 'chickenroad2',
      title: `Chicken Road 2 · ${DIFFS[diff].label}`,
      detail: `Started on ${DIFFS[diff].label}`,
      stake: s
    });
    if (!res.ok) {
      TP.UI.toast(res.msg, 'error');
      return;
    }
    betId = res.bet.id;
    activeStake = s;
    active = true;
    step = 0;
    bustLane = 0;
    lastState = 'live';
    updateWallet();
    TP.Sound.tap();
    // Immediately advance onto Lane 1 just like Chicken Road 2!
    advanceStep();
  }

  function advanceStep() {
    if (!active || busy) return;
    busy = true;
    const arr = DIFFS[diff].mults;
    const nextIdx = step; // 0-indexed next multiplier
    const laneNum = step + 1;
    const pPass = stepPassChance(nextIdx);
    const roll = cryptoU();

    if (roll < pPass) {
      step = laneNum;
      const mult = arr[nextIdx];
      TP.Sound.gem(step);
      lastMsg = `Safe! Lane ${step} (${formatMult(mult)}) — Go or Cash Out`;
      if (step >= arr.length) {
        // Reached the Golden Egg! Auto cash out max prize.
        busy = false;
        cashOut();
        return;
      }
      renderRoad();
      renderControls();
    } else {
      bustLane = laneNum;
      active = false;
      lastState = 'bust';
      lastMsg = `Oh no! Hit flame trap on Lane ${laneNum}`;
      TP.Sound.boom();
      TP.API.settleArcadeBet(betId, {
        payout: 0,
        multiplier: 0,
        status: 'loss',
        detail: `${DIFFS[diff].label} · Bust Lane ${laneNum}`,
        resultText: `Bust @ Lane ${laneNum}`
      });
      betId = null;
      activeStake = 0;
      renderRoad();
      renderControls();
      renderHist();
      updateWallet();
    }
    setTimeout(() => { busy = false; }, 160);
  }

  function cashOut() {
    if (!active || step <= 0 || !betId) return;
    const mult = currentMult();
    const payout = Math.round(activeStake * mult * 100) / 100;
    TP.API.settleArcadeBet(betId, {
      payout,
      multiplier: mult,
      status: 'win',
      detail: `${DIFFS[diff].label} · Cleared ${step} lane${step > 1 ? 's' : ''}`,
      resultText: `Cashed ${formatMult(mult)}`
    });
    TP.Sound.cashout();
    TP.UI.showToast(`Cashed out ${TP.Fmt.money(payout)} (${formatMult(mult)})!`, 'success');
    active = false;
    betId = null;
    activeStake = 0;
    lastState = 'win';
    lastMsg = `Won ${TP.Fmt.money(payout)} at ${formatMult(mult)}!`;
    renderControls();
    renderHist();
    updateWallet();
  }

  function openRulesSheet() {
    TP.UI.openSheet({
      title: 'Chicken Road 2 — Rules',
      body: `
        <div class="text-sm" style="line-height:1.55;color:#cbd5e1">
          <p><strong>How to play:</strong> Pick your stake and difficulty (<code>Easy</code>, <code>Medium</code>, <code>Hard</code>, or <code>Hardcore</code>), then tap <strong>PLAY</strong>. Hop lane-by-lane across the road grates.</p>
          <p style="margin-top:8px">Every safe step turns the lane into a golden coin and unlocks the next multiplier. Tap <strong>CASH OUT</strong> anytime or <strong>GO</strong> to keep going. Spacebar also hops on desktop!</p>
          <p style="margin-top:8px"><strong>Fair Math:</strong> Every step uses Web Crypto RNG calibrated to <strong>96.0% RTP</strong> across all 4 risk levels.</p>
          <p style="margin-top:8px;color:#93a2cd">Virtual demo coins only — no real money or redeemable value.</p>
        </div>
      `
    });
  }

  function render(root) {
    mountedRoot = root;
    const bal = TP.API.getUser().balance;
    root.innerHTML = `
      <div class="cr2-screen">
        <header class="cr2-topbar">
          <div class="cr2-left">
            <button type="button" class="cr2-icon-btn" id="cr2BackBtn" aria-label="Back to home">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>
            </button>
            <div class="cr2-brand">Chicken <em>Road 2</em></div>
          </div>
          <div class="cr2-right">
            <div class="cr2-bal-chip"><span id="cr2BalVal">${TP.Fmt.money(bal)}</span></div>
            <button type="button" class="cr2-icon-btn" id="cr2RulesBtn" aria-label="Rules">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.8-2.3 2.2-2.3 3.7M12 17h.01"/></svg>
            </button>
          </div>
        </header>

        <div class="cr2-status-strip">
          <span id="cr2StatusText">${TP.Fmt.esc(lastMsg)}</span>
          <span class="cr2-status-pill" id="cr2StatusPill">READY</span>
        </div>

        <div class="cr2-road-viewport" id="cr2Viewport">
          <div class="cr2-road-track" id="cr2Track"></div>
        </div>

        <div class="cr2-deck">
          <div class="cr2-bet-row">
            <div class="cr2-stake-box">
              <button type="button" class="cr2-step" data-cr2-step="-10" aria-label="Decrease bet">−</button>
              <input type="number" class="cr2-stake-inp" id="cr2StakeInp" min="10" max="10000" value="${stake}" inputmode="numeric" aria-label="Stake amount">
              <button type="button" class="cr2-step" data-cr2-step="10" aria-label="Increase bet">+</button>
            </div>
          </div>
          <div class="cr2-chips">
            <button type="button" class="cr2-chip" data-cr2-chip="10">10</button>
            <button type="button" class="cr2-chip" data-cr2-chip="50">50</button>
            <button type="button" class="cr2-chip" data-cr2-chip="100">100</button>
            <button type="button" class="cr2-chip" data-cr2-chip="500">500</button>
            <button type="button" class="cr2-chip" data-cr2-chip="1000">1K</button>
            <button type="button" class="cr2-chip" data-cr2-chip="max">MAX</button>
          </div>

          <div class="cr2-diff-lbl">
            <span>Difficulty</span>
            <span id="cr2ChanceLbl">Risk: ${DIFFS[diff].chance} per step</span>
          </div>
          <div class="cr2-diff-row">
            ${Object.keys(DIFFS).map((k) => `<button type="button" class="cr2-diff-btn ${k === diff ? 'active' : ''}" data-diff="${k}">${DIFFS[k].label}</button>`).join('')}
          </div>

          <div class="cr2-actions" id="cr2Actions"></div>
        </div>

        <div class="cr2-hist-strip" id="cr2HistStrip"></div>
      </div>
    `;

    root.querySelector('#cr2BackBtn').addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); TP.App.go('home'); });
    root.querySelector('#cr2RulesBtn').addEventListener('click', () => { TP.UI.haptic(); openRulesSheet(); });
    root.querySelector('#cr2StakeInp').addEventListener('change', (e) => {
      stake = Math.max(10, Math.min(10000, Math.round(Number(e.target.value) || 10)));
      e.target.value = String(stake);
    });
    root.querySelectorAll('[data-cr2-step]').forEach((b) => b.addEventListener('click', () => {
      stake = Math.max(10, Math.min(10000, stake + Number(b.dataset.cr2Step)));
      root.querySelector('#cr2StakeInp').value = String(stake);
      TP.Sound.tap();
    }));
    root.querySelectorAll('[data-cr2-chip]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.cr2Chip === 'max') {
        stake = Math.max(10, Math.min(10000, Math.floor(TP.API.getUser().balance)));
      } else {
        stake = Number(b.dataset.cr2Chip);
      }
      root.querySelector('#cr2StakeInp').value = String(stake);
      TP.Sound.tap();
    }));
    root.querySelectorAll('.cr2-diff-btn').forEach((b) => b.addEventListener('click', () => {
      if (active) return;
      diff = b.dataset.diff;
      step = 0;
      bustLane = 0;
      lastState = 'idle';
      lastMsg = `Difficulty set to ${DIFFS[diff].label}`;
      TP.Sound.tap();
      renderRoad();
      renderControls();
    }));

    keyHandler = (e) => {
      if (e.code === 'Space' && mountedRoot && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        if (active) advanceStep();
        else startGame();
      }
    };
    window.addEventListener('keydown', keyHandler);

    renderRoad();
    renderControls();
    renderHist();
  }

  function unmount() {
    mountedRoot = null;
    if (keyHandler) {
      window.removeEventListener('keydown', keyHandler);
      keyHandler = null;
    }
    if (active && betId) {
      if (step > 0) {
        const mult = currentMult();
        TP.API.settleArcadeBet(betId, {
          payout: Math.round(activeStake * mult * 100) / 100,
          multiplier: mult,
          status: 'win',
          detail: `${DIFFS[diff].label} · Auto cashout on exit`,
          resultText: `Cashed ${formatMult(mult)}`
        });
      } else {
        TP.API.settleArcadeBet(betId, {
          payout: activeStake,
          multiplier: 1,
          status: 'win',
          detail: 'Refunded on exit',
          resultText: 'Refunded'
        });
      }
    }
    active = false;
    betId = null;
    activeStake = 0;
    busy = false;
  }

  return { render, unmount };
})();
