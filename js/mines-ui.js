/* =====================================================================
   TirangaPlay · Mines — 5x5 Classic Dark-Navy Grid Game
   Fair 97% RTP multiplier curve: 0.97 / cumulative safe probability.
   Original SVG stars/bombs & virtual demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.MinesUI = (function () {
  const TOTAL = 25;
  const STAR_SVG = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="mnRay" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff4b8" stop-opacity="0.95"/>
        <stop offset="55%" stop-color="#ffc247" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#ff8a1f" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="mnStar" x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fff1a6"/>
        <stop offset="45%" stop-color="#ffc542"/>
        <stop offset="100%" stop-color="#ef820c"/>
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="29" fill="url(#mnRay)"/>
    <path d="M32 6 39.2 21.8 56.5 23.8 43.7 35.6 47.1 52.8 32 44.3 16.9 52.8 20.3 35.6 7.5 23.8 24.8 21.8 32 6Z" fill="url(#mnStar)" stroke="#fff7c2" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M32 13 36.8 23.6 48.2 25 39.7 32.8 41.9 44.2 32 38.6" fill="#ffdf70" fill-opacity="0.4"/>
  </svg>`;

  const BOMB_SVG = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="mnBombBody" cx="36%" cy="32%" r="60%">
        <stop offset="0%" stop-color="#5d6988"/>
        <stop offset="45%" stop-color="#222a40"/>
        <stop offset="100%" stop-color="#0b0e18"/>
      </radialGradient>
      <radialGradient id="mnSpark" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff7c2"/>
        <stop offset="40%" stop-color="#ff9b21"/>
        <stop offset="100%" stop-color="#f04438" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path d="M39 18c2-6 7-8 11-6" stroke="#c89a64" stroke-width="3" stroke-linecap="round"/>
    <circle cx="51" cy="12" r="8" fill="url(#mnSpark)"/>
    <path d="M51 5v4M51 15v4M44 12h4M54 12h4" stroke="#ffe066" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="26" y="15" width="12" height="7" rx="2.5" fill="#465272" stroke="#182034" stroke-width="1.5"/>
    <circle cx="32" cy="38" r="19" fill="url(#mnBombBody)" stroke="#ff6257" stroke-opacity="0.55" stroke-width="1.6"/>
    <ellipse cx="25" cy="30" rx="5.5" ry="3.2" transform="rotate(-28 25 30)" fill="#fff" fill-opacity="0.34"/>
  </svg>`;

  const MINE_PRESETS = [1, 3, 5, 10, 15, 20, 24];
  const STAKE_PRESETS = [10, 50, 100, 500];

  let hostRoot = null;
  let stake = 50;
  let mineCount = 3;
  let state = 'idle'; // idle | active | won | lost
  let activeBetId = null;
  let bombs = new Set();
  let revealed = new Set();
  let hitBombIdx = -1;
  let lastBanner = null;
  let history = [];

  function randUint32() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0];
    }
    return Math.floor(Math.random() * 0xffffffff);
  }

  function fairPlaceBombs(count) {
    const arr = Array.from({ length: TOTAL }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randUint32() % (i + 1);
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return new Set(arr.slice(0, count));
  }

  function calcMult(mines, gems) {
    if (gems <= 0) return 1;
    let prob = 1;
    for (let i = 0; i < gems; i++) {
      prob *= (TOTAL - mines - i) / (TOTAL - i);
    }
    if (prob <= 0) return 1;
    const raw = 0.97 / prob;
    return Math.max(1.01, Math.floor(raw * 100) / 100);
  }

  function safeTotal() {
    return TOTAL - mineCount;
  }

  function curMult() {
    return calcMult(mineCount, revealed.size);
  }

  function nextMult() {
    const n = Math.min(safeTotal(), revealed.size + 1);
    return calcMult(mineCount, n);
  }

  function loadHistory() {
    history = (TP.API.getArcadeHistory('mines') || []).slice(0, 14).map((b) => ({
      win: b.status === 'win',
      label: b.status === 'win' ? `${Number(b.multiplier || 1).toFixed(2)}×` : 'BOOM'
    }));
  }

  function renderHTML() {
    const user = TP.API.getUser();
    const maxSafe = safeTotal();
    const found = revealed.size;
    const mult = curMult();
    const potential = Math.round(stake * mult * 100) / 100;
    const isActive = state === 'active';

    const tilesHTML = Array.from({ length: TOTAL }).map((_, i) => {
      const isRev = revealed.has(i);
      const isBomb = bombs.has(i);
      if (isActive) {
        if (isRev) return `<button type="button" class="mn-tile revealed safe" disabled aria-label="Safe gem">${STAR_SVG}</button>`;
        return `<button type="button" class="mn-tile" data-mn-tile="${i}" aria-label="Tile ${i + 1}"></button>`;
      }
      if (state === 'won' || state === 'lost') {
        if (i === hitBombIdx) return `<button type="button" class="mn-tile revealed bomb" disabled aria-label="Bomb hit">${BOMB_SVG}</button>`;
        if (isRev) return `<button type="button" class="mn-tile revealed safe" disabled aria-label="Safe gem">${STAR_SVG}</button>`;
        if (isBomb) return `<button type="button" class="mn-tile revealed dim" disabled aria-label="Hidden bomb">${BOMB_SVG}</button>`;
        return `<button type="button" class="mn-tile revealed dim" disabled aria-label="Hidden gem">${STAR_SVG}</button>`;
      }
      return `<button type="button" class="mn-tile idle" disabled aria-label="Tile ${i + 1}"></button>`;
    }).join('');

    const ladderSteps = [];
    const maxPreview = Math.min(maxSafe, Math.max(8, found + 4));
    for (let g = 1; g <= maxPreview; g++) {
      const cls = g <= found ? 'done' : g === found + 1 && isActive ? 'next' : '';
      ladderSteps.push(`<div class="mn-step ${cls}"><span>${g} Gem${g > 1 ? 's' : ''}</span><strong>${calcMult(mineCount, g).toFixed(2)}×</strong></div>`);
    }

    return `
      <div class="screen arc-screen">
        ${TP.UI.topBar({ title: 'Mines', back: 'home', rightBadge: true })}

        <div class="arc-history" id="mnHistory">
          ${history.length
            ? history.map((h) => `<span class="arc-pill ${h.win ? 'win' : 'loss'}">${TP.Fmt.esc(h.label)}</span>`).join('')
            : '<span class="arc-pill">Place a bet to start · 97% RTP</span>'}
        </div>

        <div class="arc-layout">
          <div class="arc-board-col">
            <div class="mn-stage">
              <div class="mn-hud">
                <div class="mn-stat"><span>Mines</span><strong class="red">${mineCount}</strong></div>
                <div class="mn-stat"><span>Safe Left</span><strong class="green">${Math.max(0, maxSafe - found)}</strong></div>
                <div class="mn-stat"><span>${isActive && found > 0 ? 'Current' : 'Next'}</span><strong class="gold">${(isActive && found > 0 ? mult : nextMult()).toFixed(2)}×</strong></div>
              </div>

              <div class="mn-grid" id="mnGrid">${tilesHTML}</div>

              ${lastBanner ? `
                <div class="mn-banner ${lastBanner.win ? '' : 'loss'}">
                  <strong>${TP.Fmt.esc(lastBanner.title)}</strong>
                  <span>${TP.Fmt.esc(lastBanner.sub)}</span>
                </div>
              ` : ''}
            </div>

            <div class="mn-ladder" id="mnLadder">${ladderSteps.join('')}</div>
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
                  <input type="number" id="mnStake" inputmode="numeric" pattern="[0-9]*" min="${TP_CONFIG.MIN_BET}" max="${TP_CONFIG.MAX_BET}" value="${stake}" ${isActive ? 'disabled' : ''} aria-label="Bet amount">
                  <button type="button" class="arc-mini-btn" id="mnHalf" ${isActive ? 'disabled' : ''}>½</button>
                  <button type="button" class="arc-mini-btn" id="mnDouble" ${isActive ? 'disabled' : ''}>2×</button>
                  <button type="button" class="arc-mini-btn" id="mnMax" ${isActive ? 'disabled' : ''}>MAX</button>
                </div>
              </div>

              <div class="arc-chips">
                ${STAKE_PRESETS.map((v) => `<button type="button" class="arc-chip ${stake === v ? 'active' : ''}" data-mn-chip="${v}" ${isActive ? 'disabled' : ''}>₹${v}</button>`).join('')}
              </div>

              <div>
                <div class="arc-field-head">
                  <span>Mines Count (1–24)</span>
                  <strong>${mineCount} Bombs · ${maxSafe} Stars</strong>
                </div>
                <div class="mn-count-chips">
                  ${MINE_PRESETS.map((m) => `<button type="button" class="mn-count-chip ${mineCount === m ? 'active' : ''}" data-mn-cnt="${m}" ${isActive ? 'disabled' : ''}>${m}</button>`).join('')}
                </div>
              </div>

              <div class="arc-cta-row">
                ${isActive ? `
                  <button type="button" class="arc-cta-sec" id="mnRandomBtn">Random</button>
                  <button type="button" class="arc-cta cashout" id="mnCashoutBtn" ${found === 0 ? 'disabled' : ''}>
                    ${found > 0 ? `Cash Out ${TP.Fmt.money(potential)}` : 'Pick a tile'}
                  </button>
                ` : `
                  <button type="button" class="arc-cta green" id="mnBetBtn">Bet ${TP.Fmt.money(stake)}</button>
                `}
              </div>

              <div class="arc-note">Virtual demo coins only · Fair crypto-random grid · 97% RTP</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function refresh() {
    if (!hostRoot) return;
    hostRoot.innerHTML = renderHTML();
    bind();
    const activeNext = hostRoot.querySelector('.mn-step.next, .mn-step.done:last-of-type');
    if (activeNext && activeNext.scrollIntoView) {
      try { activeNext.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch { /* */ }
    }
  }

  function startRound() {
    const clean = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 100) / 100));
    stake = clean;
    const res = TP.API.debitArcadeBet({
      game: 'mines',
      title: `Mines (${mineCount} Bombs)`,
      detail: `${mineCount} mines · 25 tiles`,
      stake
    });
    if (!res.ok) {
      TP.UI.showToast(res.msg, 'error');
      return;
    }
    activeBetId = res.bet.id;
    bombs = fairPlaceBombs(mineCount);
    revealed = new Set();
    hitBombIdx = -1;
    lastBanner = null;
    state = 'active';
    TP.UI.haptic();
    TP.Sound.tap();
    refresh();
  }

  function cashOut() {
    if (state !== 'active' || revealed.size === 0 || !activeBetId) return;
    const mult = curMult();
    const payout = Math.round(stake * mult * 100) / 100;
    TP.API.settleArcadeBet(activeBetId, {
      payout,
      multiplier: mult,
      status: 'win',
      detail: `${revealed.size} gems · ${mineCount} mines`,
      resultText: `Cashed @ ${mult.toFixed(2)}×`
    });
    activeBetId = null;
    state = 'won';
    lastBanner = { win: true, title: `WON ${TP.Fmt.money(payout)}`, sub: `${revealed.size} Stars · ${mult.toFixed(2)}× multiplier` };
    history.unshift({ win: true, label: `${mult.toFixed(2)}×` });
    if (history.length > 14) history.length = 14;
    TP.Sound.cashout();
    TP.UI.showToast(`Cashed out ${TP.Fmt.money(payout)} (${mult.toFixed(2)}×)!`, 'success');
    refresh();
  }

  function pickTile(idx) {
    if (state !== 'active' || revealed.has(idx)) return;
    TP.UI.haptic();
    if (bombs.has(idx)) {
      hitBombIdx = idx;
      state = 'lost';
      if (activeBetId) {
        TP.API.settleArcadeBet(activeBetId, {
          payout: 0,
          multiplier: 0,
          status: 'loss',
          detail: `${revealed.size} gems · ${mineCount} mines`,
          resultText: `Bomb after ${revealed.size} gems`
        });
        activeBetId = null;
      }
      lastBanner = { win: false, title: 'BOOM! HIT A MINE', sub: `Lost ${TP.Fmt.money(stake)} · Try again` };
      history.unshift({ win: false, label: 'BOOM' });
      if (history.length > 14) history.length = 14;
      TP.Sound.boom();
      TP.UI.showToast('Oops! You hit a mine.', 'error');
      refresh();
      return;
    }

    revealed.add(idx);
    TP.Sound.gem(revealed.size);
    if (revealed.size >= safeTotal()) {
      cashOut();
      return;
    }
    refresh();
  }

  function pickRandomTile() {
    if (state !== 'active') return;
    const pool = [];
    for (let i = 0; i < TOTAL; i++) if (!revealed.has(i)) pool.push(i);
    if (!pool.length) return;
    pickTile(pool[randUint32() % pool.length]);
  }

  function bind() {
    TP.UI.bindTopBar(hostRoot);

    const stakeInp = hostRoot.querySelector('#mnStake');
    if (stakeInp) {
      stakeInp.addEventListener('change', () => {
        const v = Number(stakeInp.value) || TP_CONFIG.MIN_BET;
        stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, Math.round(v)));
        refresh();
      });
    }
    const half = hostRoot.querySelector('#mnHalf');
    if (half) half.addEventListener('click', () => { stake = Math.max(TP_CONFIG.MIN_BET, Math.round(stake / 2)); refresh(); });
    const dbl = hostRoot.querySelector('#mnDouble');
    if (dbl) dbl.addEventListener('click', () => { stake = Math.min(TP_CONFIG.MAX_BET, Math.round(stake * 2)); refresh(); });
    const maxB = hostRoot.querySelector('#mnMax');
    if (maxB) maxB.addEventListener('click', () => {
      const bal = Math.floor(TP.API.getUser().balance);
      stake = Math.max(TP_CONFIG.MIN_BET, Math.min(TP_CONFIG.MAX_BET, bal || TP_CONFIG.MIN_BET));
      refresh();
    });

    hostRoot.querySelectorAll('[data-mn-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        TP.UI.haptic();
        stake = Number(btn.dataset.mnChip) || 50;
        refresh();
      });
    });
    hostRoot.querySelectorAll('[data-mn-cnt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        TP.UI.haptic();
        mineCount = Math.max(1, Math.min(24, Number(btn.dataset.mnCnt) || 3));
        refresh();
      });
    });

    hostRoot.querySelectorAll('[data-mn-tile]').forEach((btn) => {
      btn.addEventListener('click', () => pickTile(Number(btn.dataset.mnTile)));
    });

    const betBtn = hostRoot.querySelector('#mnBetBtn');
    if (betBtn) betBtn.addEventListener('click', startRound);
    const coBtn = hostRoot.querySelector('#mnCashoutBtn');
    if (coBtn) coBtn.addEventListener('click', cashOut);
    const rndBtn = hostRoot.querySelector('#mnRandomBtn');
    if (rndBtn) rndBtn.addEventListener('click', pickRandomTile);
  }

  function render(root) {
    hostRoot = root;
    loadHistory();
    refresh();
  }

  function unmount() {
    hostRoot = null;
  }

  return { render, unmount, calcMult };
})();
