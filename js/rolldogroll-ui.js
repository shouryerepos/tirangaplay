/* =====================================================================
   TirangaPlay · Roll Dog Roll — Wild West 6-Reel Dynamic Ways Slot
   Named strictly "Roll Dog Roll". Variable 2–4 rows per reel (64–4096
   ways), 4 illustrated sheriff dog portraits, Doghouse WILD (2x/3x),
   Paw Gem BONUS (3+ triggers 8 Free Spins), Ante Bet (+25% double
   scatter chance), fair Web Crypto RNG, virtual demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.RollDogRollUI = (function () {
  const BET_STEPS = [10, 20, 40, 60, 100, 200, 500, 1000, 2500, 5000, 10000];
  // Base-bet pays for 3/4/5/6 of a kind (calibrated across dynamic ways)
  const SYMBOLS = {
    ROTT: { label: 'Sheriff Rott', img: 'assets/rdr-rott.jpg?v=20261231g', weight: 6, pays: [0, 0, 0.45, 1.1, 2.6, 6.0] },
    YORK: { label: 'Lady Yorkie', img: 'assets/rdr-york.jpg?v=20261231g', weight: 7, pays: [0, 0, 0.35, 0.9, 2.0, 4.5] },
    BEAG: { label: 'Gent Beagle', img: 'assets/rdr-beag.jpg?v=20261231g', weight: 8, pays: [0, 0, 0.30, 0.7, 1.6, 3.6] },
    PUG: { label: 'Bandana Pug', img: 'assets/rdr-pug.jpg?v=20261231g', weight: 9, pays: [0, 0, 0.25, 0.6, 1.3, 2.8] },
    COLLAR: { label: 'Blue Collar', weight: 12, pays: [0, 0, 0.20, 0.45, 1.0, 2.0] },
    BONE: { label: 'Gold Bone', weight: 13, pays: [0, 0, 0.18, 0.40, 0.85, 1.8] },
    A: { label: 'Ace', cls: 'rdr-sym-a', weight: 16, pays: [0, 0, 0.12, 0.28, 0.60, 1.25] },
    K: { label: 'King', cls: 'rdr-sym-k', weight: 17, pays: [0, 0, 0.10, 0.24, 0.50, 1.10] },
    Q: { label: 'Queen', cls: 'rdr-sym-q', weight: 18, pays: [0, 0, 0.10, 0.22, 0.45, 0.95] },
    J: { label: 'Jack', cls: 'rdr-sym-j', weight: 19, pays: [0, 0, 0.08, 0.18, 0.38, 0.80] },
    '10': { label: 'Ten', cls: 'rdr-sym-10', weight: 20, pays: [0, 0, 0.08, 0.16, 0.32, 0.70] }
  };
  const REGULAR_KEYS = Object.keys(SYMBOLS);

  const COLLAR_SVG = `<svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
    <ellipse cx="24" cy="25" rx="18" ry="12" fill="none" stroke="#1d4ed8" stroke-width="7"/>
    <ellipse cx="24" cy="25" rx="18" ry="12" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="6 4"/>
    <rect x="20" y="31" width="8" height="9" rx="4" fill="#facc15" stroke="#92400e" stroke-width="1.5"/>
    <circle cx="14" cy="15" r="2.2" fill="#fde047"/><circle cx="34" cy="15" r="2.2" fill="#fde047"/>
  </svg>`;
  const BONE_SVG = `<svg viewBox="0 0 48 48" width="44" height="36" aria-hidden="true">
    <path d="M12 18a5 5 0 1 1 5-6l14 14a5 5 0 1 1-4 8l-14-14a5 5 0 1 1-1-2z" transform="rotate(-14 24 24)" fill="#fde047" stroke="#b45309" stroke-width="2.5"/>
    <circle cx="11" cy="20" r="5" fill="#fef08a"/><circle cx="14" cy="30" r="5" fill="#f59e0b"/>
    <circle cx="34" cy="18" r="5" fill="#fef08a"/><circle cx="37" cy="28" r="5" fill="#f59e0b"/>
    <rect x="13" y="20" width="22" height="8" rx="3" transform="rotate(-14 24 24)" fill="#facc15"/>
  </svg>`;
  const WILD_SVG = `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <path d="M6 23L24 7l18 16v18H6V23z" fill="#b45309" stroke="#fde047" stroke-width="2"/>
    <path d="M3 24L24 6l21 18" fill="none" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M17 41V29a7 7 0 0 1 14 0v12H17z" fill="#1c0d06"/>
  </svg>`;
  const BONUS_SVG = `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <circle cx="24" cy="24" r="19" fill="#3f0f21" stroke="#e5e7eb" stroke-width="3"/>
    <circle cx="24" cy="28" r="7" fill="#fb7185"/>
    <circle cx="15" cy="19" r="3.6" fill="#f43f5e"/><circle cx="21" cy="14" r="3.6" fill="#fb7185"/>
    <circle cx="28" cy="14" r="3.6" fill="#fb7185"/><circle cx="34" cy="19" r="3.6" fill="#f43f5e"/>
  </svg>`;

  let mountedRoot = null;
  let betIdx = 0; // ₹10 default
  let anteOn = false;
  let turboOn = false;
  let spinning = false;
  let freeSpins = 0;
  let statusMsg = 'PLACE YOUR BETS!';
  let statusWin = false;
  let lastWays = 864;
  let grid = [];
  let winCoords = new Set();
  let spinTimers = [];

  function cryptoU() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  function baseBet() {
    return BET_STEPS[betIdx] || 10;
  }

  function totalBet() {
    return Math.round(baseBet() * (anteOn ? 1.25 : 1) * 100) / 100;
  }

  function pickSymbol(colIdx, allowBonus) {
    // Scatter bonus chance doubled under Ante Bet
    const bonusChance = allowBonus ? (anteOn ? 0.055 : 0.028) : 0;
    if (colIdx >= 0 && cryptoU() < bonusChance) return { id: 'BONUS' };
    // Doghouse wild on reels 2..5
    if (colIdx >= 1 && colIdx <= 4 && cryptoU() < (freeSpins > 0 ? 0.11 : 0.065)) {
      const mult = cryptoU() < 0.25 ? 3 : cryptoU() < 0.55 ? 2 : 1;
      return { id: 'WILD', mult };
    }
    const totalW = REGULAR_KEYS.reduce((s, k) => s + SYMBOLS[k].weight, 0);
    let r = cryptoU() * totalW;
    for (const k of REGULAR_KEYS) {
      r -= SYMBOLS[k].weight;
      if (r <= 0) return { id: k };
    }
    return { id: '10' };
  }

  function generateGrid() {
    const g = [];
    for (let c = 0; c < 6; c++) {
      const rows = 2 + Math.floor(cryptoU() * 3); // 2, 3, or 4 rows (64..4096 ways)
      let bonusUsed = false;
      const col = [];
      for (let r = 0; r < rows; r++) {
        const sym = pickSymbol(c, !bonusUsed);
        if (sym.id === 'BONUS') bonusUsed = true;
        col.push(sym);
      }
      g.push(col);
    }
    return g;
  }

  function waysOf(g) {
    return g.reduce((p, col) => p * Math.max(1, col.length), 1);
  }

  function evalWaysWin(g, base) {
    const wins = new Set();
    let totalWin = 0;
    let bonusCount = 0;
    for (let c = 0; c < 6; c++) {
      for (let r = 0; r < g[c].length; r++) {
        if (g[c][r].id === 'BONUS') bonusCount++;
      }
    }

    const reel0Set = new Set(g[0].map((s) => s.id).filter((id) => id !== 'BONUS' && id !== 'WILD'));
    for (const symId of reel0Set) {
      let streak = 0;
      let ways = 1;
      let wildMult = 1;
      const tmpCoords = [];
      for (let c = 0; c < 6; c++) {
        const hits = [];
        for (let r = 0; r < g[c].length; r++) {
          const cell = g[c][r];
          if (cell.id === symId || cell.id === 'WILD') {
            hits.push(`${c}:${r}`);
            if (cell.id === 'WILD' && cell.mult > 1) wildMult = Math.max(wildMult, cell.mult);
          }
        }
        if (!hits.length) break;
        streak++;
        ways *= hits.length;
        tmpCoords.push(...hits);
      }
      if (streak >= 3) {
        const mult = SYMBOLS[symId].pays[streak - 1] || 0;
        const pay = base * mult * Math.min(24, ways) * wildMult;
        if (pay > 0) {
          totalWin += pay;
          tmpCoords.forEach((k) => wins.add(k));
        }
      }
    }

    if (bonusCount >= 3) {
      for (let c = 0; c < 6; c++) {
        for (let r = 0; r < g[c].length; r++) {
          if (g[c][r].id === 'BONUS') wins.add(`${c}:${r}`);
        }
      }
    }

    // Cap single spin payout reasonably for demo balance stability
    return { payout: Math.round(Math.min(base * 250, totalWin) * 100) / 100, wins, bonusCount };
  }

  function cellHTML(cell, key) {
    const isWin = winCoords.has(key);
    let inner = '';
    if (cell.id === 'WILD') {
      inner = `${WILD_SVG}<span class="rdr-wild-tag">${cell.mult > 1 ? `${cell.mult}×` : 'WILD'}</span>`;
    } else if (cell.id === 'BONUS') {
      inner = `${BONUS_SVG}<span class="rdr-bonus-tag">BONUS</span>`;
    } else if (cell.id === 'COLLAR') {
      inner = COLLAR_SVG;
    } else if (cell.id === 'BONE') {
      inner = BONE_SVG;
    } else if (SYMBOLS[cell.id] && SYMBOLS[cell.id].img) {
      inner = `<img src="${SYMBOLS[cell.id].img}" alt="${SYMBOLS[cell.id].label}">`;
    } else {
      const m = SYMBOLS[cell.id] || SYMBOLS['10'];
      inner = `<span class="rdr-sym-txt ${m.cls || ''}">${cell.id}</span>`;
    }
    return `<div class="rdr-cell${isWin ? ' is-win' : ''}">${inner}</div>`;
  }

  function renderBoard(spinningCols) {
    if (!mountedRoot) return;
    const host = mountedRoot.querySelector('#rdrReels');
    const waysEl = mountedRoot.querySelector('#rdrWays');
    if (waysEl) waysEl.textContent = String(lastWays);
    if (!host) return;
    host.innerHTML = grid.map((col, c) => {
      const isSp = spinningCols && spinningCols.has(c);
      return `<div class="rdr-col${isSp ? ' spinning' : ''}">${col.map((cell, r) => cellHTML(cell, `${c}:${r}`)).join('')}</div>`;
    }).join('');
  }

  function updateFooter() {
    if (!mountedRoot) return;
    const cred = mountedRoot.querySelector('#rdrCredit');
    const betEl = mountedRoot.querySelector('#rdrBetVal');
    const stat = mountedRoot.querySelector('#rdrStatus');
    const ante = mountedRoot.querySelector('#rdrAnteBtn');
    const spinBtn = mountedRoot.querySelector('#rdrSpinBtn');
    if (cred) cred.textContent = TP.Fmt.money(TP.API.getUser().balance);
    if (betEl) betEl.textContent = TP.Fmt.money(totalBet());
    if (stat) {
      stat.textContent = statusMsg;
      stat.className = `rdr-status${statusWin ? ' win' : ''}`;
    }
    if (ante) {
      ante.classList.toggle('active', anteOn);
      ante.disabled = spinning || freeSpins > 0;
      ante.querySelector('strong').textContent = anteOn ? 'ANTE BET' : 'SPECIAL BETS';
      ante.querySelector('small').textContent = anteOn ? 'ACTIVE (2× BONUS)' : '1 OPTION';
      ante.querySelector('.rdr-ante-sw').textContent = anteOn ? '✓' : '→';
    }
    if (spinBtn) {
      spinBtn.disabled = spinning;
      spinBtn.classList.toggle('spinning', spinning);
    }
    mountedRoot.querySelectorAll('.rdr-pm-btn').forEach((b) => { b.disabled = spinning || freeSpins > 0; });
  }

  function clearSpinTimers() {
    spinTimers.forEach((t) => clearTimeout(t));
    spinTimers = [];
  }

  function doSpin() {
    if (spinning) return;
    const isFree = freeSpins > 0;
    const cost = isFree ? 0 : totalBet();
    const base = baseBet();
    let betId = null;

    if (!isFree) {
      const res = TP.API.debitArcadeBet({
        game: 'rolldogroll',
        title: `Roll Dog Roll · ${lastWays} Ways`,
        detail: anteOn ? 'Ante Bet Active' : 'Standard Spin',
        stake: cost
      });
      if (!res.ok) {
        TP.UI.toast(res.msg, 'error');
        return;
      }
      betId = res.bet.id;
    } else {
      freeSpins--;
    }

    spinning = true;
    winCoords = new Set();
    statusWin = false;
    statusMsg = isFree ? `FREE SPIN (${freeSpins} LEFT)!` : 'GOOD LUCK!';
    TP.Sound.tap();

    const nextGrid = generateGrid();
    const activeCols = new Set([0, 1, 2, 3, 4, 5]);
    renderBoard(activeCols);
    updateFooter();

    const baseDelay = turboOn ? 90 : 190;
    for (let c = 0; c < 6; c++) {
      spinTimers.push(setTimeout(() => {
        if (!mountedRoot) return;
        grid[c] = nextGrid[c];
        activeCols.delete(c);
        TP.Sound.tick();
        if (c === 5) {
          lastWays = waysOf(grid);
          const ev = evalWaysWin(grid, base);
          winCoords = ev.wins;
          let bonusMsg = '';
          if (ev.bonusCount >= 3) {
            freeSpins += 8;
            bonusMsg = ' · +8 FREE SPINS!';
          }
          if (betId) {
            TP.API.settleArcadeBet(betId, {
              payout: ev.payout,
              multiplier: cost > 0 ? Math.round((ev.payout / cost) * 100) / 100 : 0,
              status: ev.payout > 0 ? 'win' : 'loss',
              detail: `${lastWays} Ways${ev.bonusCount >= 3 ? ' · Bonus!' : ''}`,
              resultText: ev.payout > 0 ? `Won ${TP.Fmt.money(ev.payout)}` : `${lastWays} Ways`
            });
          } else if (ev.payout > 0) {
            TP.API.addDemoCoins(ev.payout, 'Roll Dog Roll Free Spin Win');
          }
          if (ev.payout > 0 || ev.bonusCount >= 3) {
            TP.Sound.cashout();
            statusWin = true;
            statusMsg = ev.payout > 0 ? `WIN ${TP.Fmt.money(ev.payout)}!${bonusMsg}` : `BONUS! +8 FREE SPINS`;
          } else {
            statusWin = false;
            statusMsg = freeSpins > 0 ? `FREE SPINS: ${freeSpins} LEFT` : 'PLACE YOUR BETS!';
          }
          spinning = false;
        }
        renderBoard(activeCols);
        updateFooter();
      }, baseDelay + c * (turboOn ? 55 : 95)));
    }
  }

  function openInfoSheet() {
    const payRows = REGULAR_KEYS.map((k) => {
      const m = SYMBOLS[k];
      const thumb = m.img
        ? `<img src="${m.img}" alt="${m.label}">`
        : `<span style="width:28px;text-align:center;font-weight:900" class="${m.cls || ''}">${k === 'COLLAR' ? '◉' : k === 'BONE' ? '🦴' : k}</span>`;
      return `<div class="rdr-pt-row"><span class="rdr-pt-sym">${thumb}<span>${m.label}</span></span><span class="text-xs text-muted">3–6×: ${m.pays.slice(2).map((v) => `${v}×`).join(' / ')}</span></div>`;
    }).join('');
    TP.UI.openSheet({
      title: 'Roll Dog Roll — Paytable & Rules',
      body: `
        <div class="text-xs" style="color:#cbd5e1;line-height:1.5;margin-bottom:8px">
          6 dynamic reels (2–4 rows each, up to <strong>4,096 Ways</strong>). Match 3+ symbols on adjacent reels left-to-right. <strong>Doghouse WILD</strong> substitutes on reels 2–5 with up to <strong>3×</strong> boost. 3+ <strong>Paw Gem BONUS</strong> triggers <strong>8 Free Spins</strong>!
        </div>
        ${payRows}
        <div class="text-xs text-muted mt-3">Virtual demo coins only · Fair Web Crypto RNG.</div>
      `
    });
  }

  function openMenuSheet() {
    const list = TP.API.getArcadeHistory('rolldogroll').slice(0, 12);
    TP.UI.openSheet({
      title: 'Roll Dog Roll — History',
      body: `
        <button type="button" class="sheet-item" id="rdrTurboToggle">
          <span>Turbo Spin Speed</span>
          <span class="badge ${turboOn ? 'badge-green' : 'badge-blue'}">${turboOn ? 'ON' : 'OFF'}</span>
        </button>
        <div class="text-xs text-muted" style="margin:10px 0 6px;font-weight:700">Recent Spins</div>
        ${list.length ? list.map((b) => `
          <div class="rdr-hist-item ${b.status}">
            <span>${TP.Fmt.esc(b.detail || 'Spin')} · ${TP.Fmt.money(b.stake)}</span>
            <strong>${b.status === 'win' ? `<span class="text-green">+${TP.Fmt.money(b.payout)}</span>` : '<span class="text-muted">No win</span>'}</strong>
          </div>
        `).join('') : '<div class="text-xs text-muted">No spins yet. Tap the Spin button!</div>'}
      `,
      onMount(el, close) {
        const tb = el.querySelector('#rdrTurboToggle');
        if (tb) tb.addEventListener('click', () => {
          turboOn = !turboOn;
          close();
          TP.UI.showToast(`Turbo Spin ${turboOn ? 'enabled' : 'disabled'}`, 'info');
        });
      }
    });
  }

  function render(root) {
    mountedRoot = root;
    if (!grid.length) {
      grid = generateGrid();
      lastWays = waysOf(grid);
    }
    root.innerHTML = `
      <div class="rdr-screen">
        <div class="rdr-topbar">
          <button type="button" class="rdr-icon-btn" id="rdrBackBtn" aria-label="Back to home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <span class="rdr-top-tag">Demo Coins</span>
          <button type="button" class="rdr-icon-btn" id="rdrSoundBtn" aria-label="Toggle sound">${TP.API.getSound() ? '🔊' : '🔇'}</button>
        </div>

        <div class="rdr-hero-banner">
          <img src="assets/rolldogroll-banner.jpg?v=20261231g" alt="Roll Dog Roll sheriff dogs">
        </div>

        <div class="rdr-board-head">
          <div class="rdr-sign">
            <strong>Roll Dog Roll</strong>
            <small>Wild West Ways</small>
          </div>
          <div class="rdr-ways-box">
            <small>WAYS</small>
            <strong id="rdrWays">${lastWays}</strong>
          </div>
        </div>

        <div class="rdr-frame">
          <div class="rdr-reels" id="rdrReels"></div>
        </div>

        <div class="rdr-status" id="rdrStatus">${statusMsg}</div>

        <div class="rdr-mid-row">
          <button type="button" class="rdr-ante-btn" id="rdrAnteBtn">
            <div>
              <strong>SPECIAL BETS</strong>
              <small>1 OPTION</small>
            </div>
            <span class="rdr-ante-sw">→</span>
          </button>
        </div>

        <div class="rdr-spin-row">
          <button type="button" class="rdr-pm-btn" id="rdrBetMinus" aria-label="Decrease bet">−</button>
          <button type="button" class="rdr-spin-btn" id="rdrSpinBtn" aria-label="Spin reels">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/>
              <path d="M3 3v5h5"/>
              <path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/>
              <path d="M21 21v-5h-5"/>
            </svg>
          </button>
          <button type="button" class="rdr-pm-btn" id="rdrBetPlus" aria-label="Increase bet">+</button>
        </div>

        <footer class="rdr-footer">
          <button type="button" class="rdr-icon-btn" id="rdrInfoBtn" aria-label="Paytable and rules">i</button>
          <div class="rdr-credit-line">
            <div><span>CREDIT</span><strong id="rdrCredit">${TP.Fmt.money(TP.API.getUser().balance)}</strong></div>
            <div><span>BET</span><strong id="rdrBetVal">${TP.Fmt.money(totalBet())}</strong></div>
          </div>
          <button type="button" class="rdr-icon-btn" id="rdrMenuBtn" aria-label="History and settings">≡</button>
        </footer>
      </div>
    `;

    root.querySelector('#rdrBackBtn').addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); TP.App.go('home'); });
    root.querySelector('#rdrSoundBtn').addEventListener('click', (e) => {
      const next = !TP.API.getSound();
      TP.API.setSound(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });
    root.querySelector('#rdrAnteBtn').addEventListener('click', () => {
      if (spinning || freeSpins > 0) return;
      anteOn = !anteOn;
      TP.Sound.tap();
      updateFooter();
    });
    root.querySelector('#rdrBetMinus').addEventListener('click', () => {
      if (spinning || freeSpins > 0) return;
      betIdx = Math.max(0, betIdx - 1);
      TP.Sound.tap();
      updateFooter();
    });
    root.querySelector('#rdrBetPlus').addEventListener('click', () => {
      if (spinning || freeSpins > 0) return;
      betIdx = Math.min(BET_STEPS.length - 1, betIdx + 1);
      TP.Sound.tap();
      updateFooter();
    });
    root.querySelector('#rdrSpinBtn').addEventListener('click', () => { TP.UI.haptic(); doSpin(); });
    root.querySelector('#rdrInfoBtn').addEventListener('click', () => { TP.UI.haptic(); openInfoSheet(); });
    root.querySelector('#rdrMenuBtn').addEventListener('click', () => { TP.UI.haptic(); openMenuSheet(); });

    renderBoard(null);
    updateFooter();
  }

  function unmount() {
    clearSpinTimers();
    mountedRoot = null;
    spinning = false;
  }

  return { render, unmount };
})();
