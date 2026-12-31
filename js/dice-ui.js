/* =====================================================================
   TirangaPlay · Dice — Classic Over/Under Slider Game
   Matches attached mobile screenshots: red/green split zone, floating
   tooltip, hex roll badge, synced Multiplier / Over-Under / Win Chance
   (97% RTP fair Web Crypto RNG), 1/2 x2 MAX, Manual / Auto / Strategy.
   Strictly virtual, non-redeemable demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.DiceUI = (function () {
  const RTP = 97;
  let mountedRoot = null;
  let mode = 'over'; // 'over' | 'under'
  let target = 31;   // 2..98
  let stake = 20;
  let gameMode = 'manual'; // 'manual' | 'auto' | 'strategy'
  let autoTimer = null;
  let autoOn = false;
  let lastRoll = 50;
  let lastWin = true;
  let hasRolled = false;

  function cryptoRoll() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return 1 + Math.floor((a[0] / 4294967296) * 100);
    }
    return 1 + Math.floor(Math.random() * 100);
  }

  function winChance() {
    const raw = mode === 'over' ? (100 - target) : target;
    return Math.max(1, Math.min(98, raw));
  }

  function calcMult(wc) {
    return Math.max(1.01, Math.floor((RTP / Math.max(1, wc)) * 100) / 100);
  }

  function stopAuto() {
    autoOn = false;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }

  function updateUI() {
    if (!mountedRoot) return;
    const wc = winChance();
    const mult = calcMult(wc);
    const possible = Math.round(stake * mult * 100) / 100;

    const balEl = mountedRoot.querySelector('#dcBalVal');
    if (balEl) balEl.textContent = TP.Fmt.money(TP.API.getUser().balance);

    // Zone split aligned to slider value
    const zLose = mountedRoot.querySelector('#dcZoneLose');
    const zWin = mountedRoot.querySelector('#dcZoneWin');
    const zLine = mountedRoot.querySelector('#dcZoneLine');
    const tip = mountedRoot.querySelector('#dcTip');
    const trackL = mountedRoot.querySelector('#dcTrackL');
    const trackR = mountedRoot.querySelector('#dcTrackR');

    const pct = Math.max(2, Math.min(98, target));
    if (mode === 'over') {
      if (zLose) { zLose.style.width = `${pct}%`; zLose.style.order = '1'; }
      if (zWin) { zWin.style.width = `${100 - pct}%`; zWin.style.order = '2'; }
      if (trackL) { trackL.style.width = `${pct}%`; trackL.style.background = '#e11d48'; }
      if (trackR) { trackR.style.width = `${100 - pct}%`; trackR.style.background = '#10b96c'; }
    } else {
      if (zWin) { zWin.style.width = `${pct}%`; zWin.style.order = '1'; }
      if (zLose) { zLose.style.width = `${100 - pct}%`; zLose.style.order = '2'; }
      if (trackL) { trackL.style.width = `${pct}%`; trackL.style.background = '#10b96c'; }
      if (trackR) { trackR.style.width = `${100 - pct}%`; trackR.style.background = '#e11d48'; }
    }
    if (zLine) zLine.style.left = `${pct}%`;
    if (tip) {
      const clampedTip = Math.max(13, Math.min(87, pct));
      tip.style.left = `${clampedTip}%`;
      tip.innerHTML = `<small>${mode === 'over' ? 'Over' : 'Under'}</small><strong>${target}</strong><span>x${mult.toFixed(2)}</span>`;
    }

    const hexWrap = mountedRoot.querySelector('#dcHexWrap');
    const hex = mountedRoot.querySelector('#dcHex');
    const stem = mountedRoot.querySelector('#dcHexStem');
    if (hexWrap) hexWrap.style.left = `${Math.max(8, Math.min(92, lastRoll))}%`;
    if (hex) {
      hex.textContent = String(lastRoll);
      const isWin = hasRolled ? lastWin : (mode === 'over' ? lastRoll > target : lastRoll <= target);
      hex.classList.toggle('loss', !isWin);
      if (stem) stem.classList.toggle('loss', !isWin);
    }

    const mInp = mountedRoot.querySelector('#dcMultInp');
    const tInp = mountedRoot.querySelector('#dcTargetInp');
    const wInp = mountedRoot.querySelector('#dcChanceInp');
    const tLbl = mountedRoot.querySelector('#dcTargetLbl');
    const rng = mountedRoot.querySelector('#dcRange');
    const payLbl = mountedRoot.querySelector('#dcPayLbl');
    const payBox = mountedRoot.querySelector('#dcPayBox');
    const betBtn = mountedRoot.querySelector('#dcBetBtn');

    if (mInp && document.activeElement !== mInp) mInp.value = `x${mult.toFixed(2)}`;
    if (tInp && document.activeElement !== tInp) tInp.value = String(target);
    if (wInp && document.activeElement !== wInp) wInp.value = String(wc);
    if (tLbl) tLbl.textContent = mode === 'over' ? 'Over' : 'Under';
    if (rng) rng.value = String(target);
    if (payLbl) payLbl.textContent = `Possible payout x${mult.toFixed(2)}`;
    if (payBox) payBox.textContent = TP.Fmt.money(possible);
    if (betBtn) {
      betBtn.classList.toggle('stop', autoOn);
      betBtn.textContent = autoOn ? 'Stop Auto' : (gameMode === 'auto' ? 'Start Auto' : 'Bet');
    }

    const hist = TP.API.getArcadeHistory('dice').slice(0, 14);
    const hBox = mountedRoot.querySelector('#dcHist');
    if (hBox) {
      hBox.innerHTML = hist.length
        ? hist.map((b) => `<span class="dc-hpill ${b.status}">${TP.Fmt.esc(b.resultText || (b.status === 'win' ? 'WIN' : 'LOSS'))}</span>`).join('')
        : '<span class="text-xs text-muted">Slide target and tap Bet · 97% RTP</span>';
    }
  }

  function rollOnce() {
    const cleanStake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round((Number(stake) || 10) * 100) / 100));
    stake = cleanStake;
    const wc = winChance();
    const mult = calcMult(wc);

    const res = TP.API.debitArcadeBet({
      game: 'dice',
      title: `Dice (${mode === 'over' ? 'Over' : 'Under'} ${target})`,
      detail: `${mode} ${target} · x${mult.toFixed(2)}`,
      stake
    });
    if (!res.ok) {
      stopAuto();
      TP.UI.showToast(res.msg, 'error');
      updateUI();
      return;
    }

    const r = cryptoRoll();
    const win = mode === 'over' ? r > target : r <= target;
    const payout = win ? Math.round(stake * mult * 100) / 100 : 0;

    TP.API.settleArcadeBet(res.bet.id, {
      payout,
      multiplier: win ? mult : 0,
      status: win ? 'win' : 'loss',
      detail: `Rolled ${r} (${mode} ${target})`,
      resultText: `${r}`
    });

    lastRoll = r;
    lastWin = win;
    hasRolled = true;
    if (win) {
      TP.Sound.gem(3);
      if (gameMode === 'strategy') stake = 20;
    } else {
      TP.Sound.tap();
      if (gameMode === 'strategy') stake = Math.min(TP_CONFIG.MAX_BET, stake * 2);
    }
    updateUI();
  }

  function render(root) {
    mountedRoot = root;
    const bal = TP.API.getUser().balance;
    const ticks = Array.from({ length: 21 }).map((_, i) => `<i class="${i === 0 || i === 10 || i === 20 || i === 5 || i === 15 ? 'maj' : ''}"></i>`).join('');

    root.innerHTML = `
      <div class="dc-screen">
        <header class="dc-topbar">
          <div class="dc-left">
            <button type="button" class="dc-icon-btn" id="dcBackBtn" aria-label="Back to home">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>
            </button>
            <div class="dc-bal-chip" id="dcBalVal">${TP.Fmt.money(bal)}</div>
          </div>
          <div class="dc-title">DICE</div>
          <div class="dc-right">
            <button type="button" class="dc-icon-btn" id="dcRulesBtn" aria-label="Rules">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.8-2.3 2.2-2.3 3.7M12 17h.01"/></svg>
            </button>
          </div>
        </header>

        <div class="dc-zone">
          <div class="dc-zone-lose" id="dcZoneLose"></div>
          <div class="dc-zone-win" id="dcZoneWin"></div>
          <div class="dc-zone-line" id="dcZoneLine"></div>
          <div class="dc-tip" id="dcTip"></div>
          <div class="dc-hex-wrap" id="dcHexWrap">
            <div class="dc-hex" id="dcHex">50</div>
            <div class="dc-hex-stem" id="dcHexStem"></div>
          </div>
        </div>

        <div class="dc-slider-card">
          <div class="dc-ruler-labels"><span>1</span><span>50</span><span>100</span></div>
          <div class="dc-ruler-ticks">${ticks}</div>
          <div class="dc-range-wrap">
            <div class="dc-range-track">
              <div class="dc-track-l" id="dcTrackL"></div>
              <div class="dc-track-r" id="dcTrackR"></div>
            </div>
            <input type="range" class="dc-range-inp" id="dcRange" min="2" max="98" step="1" value="${target}" aria-label="Dice target">
          </div>

          <div class="dc-metrics">
            <div class="dc-field">
              <label for="dcMultInp">Multiplier</label>
              <div class="dc-fbox"><input type="text" id="dcMultInp" value="x1.40" aria-label="Multiplier"></div>
            </div>
            <div class="dc-field">
              <label id="dcTargetLbl" for="dcTargetInp">Over</label>
              <div class="dc-fbox">
                <input type="number" id="dcTargetInp" min="2" max="98" value="${target}" inputmode="numeric">
                <button type="button" class="dc-flip-btn" id="dcFlipBtn" aria-label="Switch Over or Under">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>
                </button>
              </div>
            </div>
            <div class="dc-field">
              <label for="dcChanceInp">Win chance</label>
              <div class="dc-fbox"><input type="number" id="dcChanceInp" min="1" max="98" value="${winChance()}" inputmode="numeric"><span>%</span></div>
            </div>
          </div>
        </div>

        <div class="dc-cta-row">
          <button type="button" class="dc-rand-btn" id="dcRandBtn" aria-label="Random target">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/></svg>
          </button>
          <button type="button" class="dc-bet-btn" id="dcBetBtn">Bet</button>
        </div>

        <div class="dc-lbl">Bet amount</div>
        <div class="dc-stake-row">
          <span>₹</span>
          <input type="number" id="dcStakeInp" min="${TP_CONFIG.MIN_BET}" max="${TP_CONFIG.MAX_BET}" value="${stake}" inputmode="numeric">
          <button type="button" class="dc-qchip" id="dcHalf">1/2</button>
          <button type="button" class="dc-qchip" id="dcDouble">x2</button>
          <button type="button" class="dc-qchip" id="dcMax">MAX</button>
        </div>

        <div class="dc-lbl" id="dcPayLbl">Possible payout</div>
        <div class="dc-payout-box" id="dcPayBox"></div>

        <div class="dc-lbl">Game mode</div>
        <div class="dc-modes">
          <button type="button" class="active" data-dcm="manual">Manual</button>
          <button type="button" data-dcm="auto">Auto</button>
          <button type="button" data-dcm="strategy">Strategy</button>
        </div>

        <div class="dc-hist-strip" id="dcHist"></div>
      </div>
    `;

    root.querySelector('#dcBackBtn').addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); TP.App.go('home'); });
    root.querySelector('#dcRulesBtn').addEventListener('click', () => {
      TP.UI.openSheet({
        title: 'Dice — Rules',
        body: '<p class="text-sm" style="color:#cbd5e1;line-height:1.55">Slide the target between <strong>2</strong> and <strong>98</strong>, choose <strong>Over</strong> or <strong>Under</strong>, and roll a fair Web Crypto number from <strong>1 to 100</strong>. Payout scales inversely with win chance at <strong>97% RTP</strong>. Virtual demo coins only.</p>'
      });
    });

    root.querySelector('#dcRange').addEventListener('input', (e) => {
      target = Math.max(2, Math.min(98, Number(e.target.value) || 50));
      updateUI();
    });
    root.querySelector('#dcTargetInp').addEventListener('change', (e) => {
      target = Math.max(2, Math.min(98, Math.round(Number(e.target.value) || 50)));
      updateUI();
    });
    root.querySelector('#dcChanceInp').addEventListener('change', (e) => {
      const wc = Math.max(2, Math.min(98, Math.round(Number(e.target.value) || 50)));
      target = mode === 'over' ? (100 - wc) : wc;
      updateUI();
    });
    root.querySelector('#dcMultInp').addEventListener('change', (e) => {
      const raw = Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 2;
      const wc = Math.max(2, Math.min(98, Math.round(RTP / Math.max(1.01, raw))));
      target = mode === 'over' ? (100 - wc) : wc;
      updateUI();
    });
    root.querySelector('#dcFlipBtn').addEventListener('click', () => {
      mode = mode === 'over' ? 'under' : 'over';
      target = Math.max(2, Math.min(98, 100 - target));
      TP.Sound.tap();
      updateUI();
    });
    root.querySelector('#dcRandBtn').addEventListener('click', () => {
      target = 10 + Math.floor(Math.random() * 80);
      TP.Sound.tap();
      updateUI();
    });
    root.querySelector('#dcStakeInp').addEventListener('change', (e) => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(Number(e.target.value) || 10)));
      e.target.value = String(stake);
      updateUI();
    });
    root.querySelector('#dcHalf').addEventListener('click', () => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.round(stake / 2));
      root.querySelector('#dcStakeInp').value = String(stake);
      updateUI();
    });
    root.querySelector('#dcDouble').addEventListener('click', () => {
      stake = Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 2));
      root.querySelector('#dcStakeInp').value = String(stake);
      updateUI();
    });
    root.querySelector('#dcMax').addEventListener('click', () => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.floor(TP.API.getUser().balance) || 10));
      root.querySelector('#dcStakeInp').value = String(stake);
      updateUI();
    });
    root.querySelectorAll('[data-dcm]').forEach((b) => b.addEventListener('click', () => {
      stopAuto();
      gameMode = b.dataset.dcm;
      root.querySelectorAll('[data-dcm]').forEach((x) => x.classList.toggle('active', x === b));
      updateUI();
    }));
    root.querySelector('#dcBetBtn').addEventListener('click', () => {
      if (gameMode === 'auto') {
        if (autoOn) {
          stopAuto();
          updateUI();
        } else {
          autoOn = true;
          rollOnce();
          autoTimer = setInterval(() => { if (autoOn && mountedRoot) rollOnce(); }, 650);
          updateUI();
        }
      } else {
        rollOnce();
      }
    });

    updateUI();
  }

  function unmount() {
    stopAuto();
    mountedRoot = null;
  }

  return { render, unmount, calcMult };
})();
