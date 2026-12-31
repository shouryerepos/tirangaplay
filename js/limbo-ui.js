/* =====================================================================
   TirangaPlay · Limbo — Instant Multiplier Rocket Game
   Fair 97% RTP curve: winChance = 97 / target, roll = floor((0.97 / u) * 100) / 100.
   TirangaPlay dark-navy UI · Virtual demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.LimboUI = (function () {
  const TARGET_PRESETS = [1.5, 2, 3, 5, 10, 50];
  const STAKE_PRESETS = [10, 50, 100, 500];

  let hostRoot = null;
  let stake = 50;
  let target = 2.00;
  let rolling = false;
  let autoOn = false;
  let autoTimer = null;
  let rollRaf = null;
  let lastResult = 1.00;
  let lastStatus = ''; // '' | 'win' | 'loss'
  let lastSub = 'Pick a target multiplier & tap BET';
  let history = [];

  function randUniform() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return (a[0] + 0.5) / 4294967296;
    }
    return Math.max(1e-7, Math.random());
  }

  function fairRoll() {
    const u = randUniform();
    const raw = Math.floor((0.97 / u) * 100) / 100;
    return Math.max(1.00, Math.min(10000.00, raw));
  }

  function chanceForTarget(t) {
    return Math.max(0.01, Math.min(96.04, 97 / Math.max(1.01, t)));
  }

  function loadHistory() {
    history = (TP.API.getArcadeHistory('limbo') || []).slice(0, 14).map((b) => ({
      mult: Number(b.multiplier || 1),
      win: b.status === 'win'
    }));
  }

  function renderHistory() {
    if (!hostRoot) return;
    const el = hostRoot.querySelector('#lmHistory');
    if (!el) return;
    el.innerHTML = history.length
      ? history.map((h) => `<span class="arc-pill ${h.win ? 'win' : 'loss'}">${h.mult.toFixed(2)}×</span>`).join('')
      : '<span class="arc-pill">Ready to roll · 97% RTP</span>';
  }

  function syncLinkedInputs() {
    if (!hostRoot) return;
    const tInp = hostRoot.querySelector('#lmTarget');
    const cInp = hostRoot.querySelector('#lmChance');
    const prof = hostRoot.querySelector('#lmProfit');
    if (tInp && document.activeElement !== tInp) tInp.value = target.toFixed(2);
    if (cInp && document.activeElement !== cInp) cInp.value = chanceForTarget(target).toFixed(2);
    if (prof) prof.textContent = TP.Fmt.money(Math.round(stake * (target - 1) * 100) / 100);
    hostRoot.querySelectorAll('[data-lm-t]').forEach((b) => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.lmT) - target) < 0.01);
    });
  }

  function updateStage(val, status, sub) {
    if (!hostRoot) return;
    const st = hostRoot.querySelector('#lmStage');
    const mv = hostRoot.querySelector('#lmMult');
    const sb = hostRoot.querySelector('#lmSub');
    const mf = hostRoot.querySelector('#lmMeterFill');
    if (st) st.className = `lm-stage ${status || ''}`.trim();
    if (mv) mv.textContent = `${Number(val).toFixed(2)}×`;
    if (sb) sb.textContent = sub;
    if (mf) {
      const pct = Math.max(4, Math.min(100, (Math.log(Math.max(1, val)) / Math.log(Math.max(1.2, target * 1.4))) * 100));
      mf.style.width = `${pct.toFixed(1)}%`;
    }
  }

  function placeBet() {
    if (rolling) return;
    const cleanStake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 100) / 100));
    stake = cleanStake;
    target = Math.max(1.01, Math.min(1000, Math.round(target * 100) / 100));

    const res = TP.API.debitArcadeBet({
      game: 'limbo',
      title: `Limbo (${target.toFixed(2)}×)`,
      detail: `Target ${target.toFixed(2)}× (${chanceForTarget(target).toFixed(2)}%)`,
      stake
    });
    if (!res.ok) {
      if (autoOn) toggleAuto(false);
      TP.UI.showToast(res.msg, 'error');
      return;
    }

    rolling = true;
    const betBtn = hostRoot && hostRoot.querySelector('#lmBetBtn');
    if (betBtn) betBtn.disabled = true;

    const result = fairRoll();
    const won = result >= target;
    const payout = won ? Math.round(stake * target * 100) / 100 : 0;

    TP.UI.haptic();
    TP.Sound.tap();

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => {
      rolling = false;
      lastResult = result;
      lastStatus = won ? 'win' : 'loss';
      lastSub = won ? `YOU WON +${TP.Fmt.money(payout - stake)} (${target.toFixed(2)}×)` : `Below target ${target.toFixed(2)}×`;
      updateStage(result, lastStatus, lastSub);
      TP.API.settleArcadeBet(res.bet.id, {
        payout,
        multiplier: won ? target : result,
        status: won ? 'win' : 'loss',
        detail: `Target ${target.toFixed(2)}× · Rolled ${result.toFixed(2)}×`,
        resultText: `Rolled ${result.toFixed(2)}×`
      });
      history.unshift({ mult: result, win: won });
      if (history.length > 14) history.length = 14;
      renderHistory();
      if (won) TP.Sound.cashout();
      else TP.Sound.loss();
      if (hostRoot) {
        const b = hostRoot.querySelector('#lmBetBtn');
        if (b) b.disabled = false;
      }
    };

    if (reduced) { finish(); return; }

    const startT = performance.now();
    const dur = 360;
    function step(now) {
      if (!hostRoot) { rolling = false; return; }
      const p = Math.min(1, (now - startT) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const disp = 1 + (result - 1) * eased;
      updateStage(disp, '', 'Rolling...');
      if (p < 1) {
        rollRaf = requestAnimationFrame(step);
      } else {
        rollRaf = null;
        finish();
      }
    }
    rollRaf = requestAnimationFrame(step);
  }

  function toggleAuto(force) {
    autoOn = typeof force === 'boolean' ? force : !autoOn;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (autoOn) {
      placeBet();
      autoTimer = setInterval(() => {
        if (!hostRoot || !autoOn) { toggleAuto(false); return; }
        if (!rolling) placeBet();
      }, 900);
    }
    if (hostRoot) {
      const btn = hostRoot.querySelector('#lmAutoBtn');
      if (btn) {
        btn.classList.toggle('active', autoOn);
        btn.textContent = autoOn ? 'Stop Auto' : 'Auto';
      }
    }
  }

  function renderHTML() {
    const user = TP.API.getUser();
    const winProfit = Math.round(stake * (target - 1) * 100) / 100;
    return `
      <div class="screen arc-screen">
        ${TP.UI.topBar({ title: 'Limbo', back: 'home', rightBadge: true })}

        <div class="arc-history" id="lmHistory"></div>

        <div class="arc-layout">
          <div class="arc-board-col">
            <div class="lm-stage ${lastStatus}" id="lmStage">
              <div class="lm-mult" id="lmMult">${lastResult.toFixed(2)}×</div>
              <div class="lm-sub" id="lmSub">${TP.Fmt.esc(lastSub)}</div>
              <div class="lm-meter"><div class="lm-meter-fill" id="lmMeterFill"></div></div>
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
                  <input type="number" id="lmStake" inputmode="numeric" pattern="[0-9]*" min="${TP_CONFIG.MIN_BET}" max="${TP_CONFIG.MAX_BET}" value="${stake}" aria-label="Bet amount">
                  <button type="button" class="arc-mini-btn" id="lmHalf">½</button>
                  <button type="button" class="arc-mini-btn" id="lmDouble">2×</button>
                  <button type="button" class="arc-mini-btn" id="lmMax">MAX</button>
                </div>
              </div>

              <div class="arc-chips">
                ${STAKE_PRESETS.map((v) => `<button type="button" class="arc-chip ${stake === v ? 'active' : ''}" data-lm-chip="${v}">₹${v}</button>`).join('')}
              </div>

              <div class="lm-pair">
                <div>
                  <div class="arc-field-head"><span>Target (×)</span></div>
                  <div class="arc-input-box">
                    <input type="number" id="lmTarget" step="0.1" min="1.01" max="1000" value="${target.toFixed(2)}" aria-label="Target multiplier">
                    <span class="prefix" style="color:#93a2cd">×</span>
                  </div>
                </div>
                <div>
                  <div class="arc-field-head"><span>Win Chance</span></div>
                  <div class="arc-input-box">
                    <input type="number" id="lmChance" step="0.1" min="0.1" max="96.04" value="${chanceForTarget(target).toFixed(2)}" aria-label="Win chance percentage">
                    <span class="prefix" style="color:#93a2cd">%</span>
                  </div>
                </div>
              </div>

              <div class="lm-target-chips">
                ${TARGET_PRESETS.map((t) => `<button type="button" class="lm-tchip ${Math.abs(target - t) < 0.01 ? 'active' : ''}" data-lm-t="${t}">${t}×</button>`).join('')}
              </div>

              <div class="arc-field-head" style="margin:2px 0 0">
                <span>Win Profit on Hit</span>
                <strong style="color:#47e89b" id="lmProfit">${TP.Fmt.money(winProfit)}</strong>
              </div>

              <div class="arc-cta-row">
                <button type="button" class="arc-cta green" id="lmBetBtn">Bet ${TP.Fmt.money(stake)}</button>
                <button type="button" class="arc-cta-sec ${autoOn ? 'active' : ''}" id="lmAutoBtn">${autoOn ? 'Stop Auto' : 'Auto'}</button>
              </div>

              <div class="arc-note">Virtual demo coins only · Fair 97% RTP instant multiplier</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bind() {
    TP.UI.bindTopBar(hostRoot);
    renderHistory();
    syncLinkedInputs();

    const sInp = hostRoot.querySelector('#lmStake');
    const betBtn = hostRoot.querySelector('#lmBetBtn');
    const setStake = (v) => {
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(v)));
      sInp.value = stake;
      betBtn.textContent = `Bet ${TP.Fmt.money(stake)}`;
      hostRoot.querySelectorAll('[data-lm-chip]').forEach((b) => b.classList.toggle('active', Number(b.dataset.lmChip) === stake));
      syncLinkedInputs();
    };
    sInp.addEventListener('change', () => setStake(Number(sInp.value) || 50));
    hostRoot.querySelector('#lmHalf').addEventListener('click', () => setStake(stake / 2));
    hostRoot.querySelector('#lmDouble').addEventListener('click', () => setStake(stake * 2));
    hostRoot.querySelector('#lmMax').addEventListener('click', () => setStake(Math.floor(TP.API.getUser().balance) || 50));
    hostRoot.querySelectorAll('[data-lm-chip]').forEach((b) => b.addEventListener('click', () => setStake(Number(b.dataset.lmChip) || 50)));

    const tInp = hostRoot.querySelector('#lmTarget');
    const cInp = hostRoot.querySelector('#lmChance');
    tInp.addEventListener('input', () => {
      const v = Number(tInp.value);
      if (Number.isFinite(v) && v >= 1.01 && v <= 1000) {
        target = Math.round(v * 100) / 100;
        syncLinkedInputs();
      }
    });
    cInp.addEventListener('input', () => {
      const c = Number(cInp.value);
      if (Number.isFinite(c) && c >= 0.097 && c <= 96.04) {
        target = Math.max(1.01, Math.min(1000, Math.round((97 / c) * 100) / 100));
        syncLinkedInputs();
      }
    });
    hostRoot.querySelectorAll('[data-lm-t]').forEach((b) => {
      b.addEventListener('click', () => {
        target = Number(b.dataset.lmT) || 2;
        tInp.value = target.toFixed(2);
        syncLinkedInputs();
      });
    });

    betBtn.addEventListener('click', placeBet);
    hostRoot.querySelector('#lmAutoBtn').addEventListener('click', () => toggleAuto());
  }

  function render(root) {
    hostRoot = root;
    loadHistory();
    root.innerHTML = renderHTML();
    bind();
  }

  function unmount() {
    toggleAuto(false);
    if (rollRaf) { cancelAnimationFrame(rollRaf); rollRaf = null; }
    rolling = false;
    hostRoot = null;
  }

  return { render, unmount, fairRoll, chanceForTarget };
})();
