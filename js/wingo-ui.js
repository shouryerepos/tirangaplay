/* =====================================================================
   Tiranga Play · Win Go — Full Play Screen, Bet Sheet, Lock Overlay,
   Game History (1/N), Trend Chart (SVG + Stats), My History + Detail
   ===================================================================== */
window.TP = window.TP || {};

TP.WinGoUI = (function () {
  let activeMode = 30;
  let activeTab = 'history'; // 'history' | 'chart' | 'my'
  let pageByTab = { history: 1, chart: 1, my: 1 };
  let quickMult = 10;
  let expandedBetId = null;
  let lastSeenPeriodByMode = {};
  let lastResultBanner = null; // { mode, round, mySummary }
  let mountedRoot = null;
  let curSnap = null;
  let randomBusy = false;

  // Bet sheet elements & state
  const sheet = document.getElementById('betSheet');
  const bsHead = document.getElementById('bsHead');
  const bsTitle = document.getElementById('betSheetTitle');
  const bsPickPill = document.getElementById('bsPickPill');
  const bsQtyInput = document.getElementById('bsQtyInput');
  const bsAgree = document.getElementById('bsAgree');
  const bsPeriod = document.getElementById('bsPeriod');
  const bsConfirm = document.getElementById('bsConfirm');
  let sheetState = { type: 'color', selection: 'green', unit: 10, qty: 1, mult: 1, period: '' };

  function clockSVG(sec) {
    // Simple crisp clock face with angle suggesting speed
    const angle = sec === 30 ? 45 : sec === 60 ? 90 : sec === 180 ? 180 : 270;
    return `<svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="11" fill="rgba(255,255,255,0.14)" stroke="currentColor" stroke-width="1.8"/>
      <line x1="14" y1="14" x2="14" y2="7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      <line x1="14" y1="14" x2="14" y2="8.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" transform="rotate(${angle} 14 14)"/>
      <circle cx="14" cy="14" r="1.8" fill="currentColor"/>
    </svg>`;
  }

  function themeForPick(type, selection) {
    if (type === 'color') {
      if (selection === 'green') return { cls: '', color: '#12c173', label: 'Green' };
      if (selection === 'red') return { cls: 'theme-red', color: '#f14a3f', label: 'Red' };
      return { cls: 'theme-violet', color: '#8b5cf6', label: 'Violet' };
    }
    if (type === 'size') {
      return selection === 'big'
        ? { cls: 'theme-big', color: '#e87209', label: 'Big' }
        : { cls: 'theme-small', color: '#2b70f5', label: 'Small' };
    }
    const meta = TP.Fmt.wingoMeta(selection);
    if (meta.ball === 'red-violet') return { cls: 'theme-red-violet', color: '#b83eb3', label: String(selection) };
    if (meta.ball === 'green-violet') return { cls: 'theme-green-violet', color: '#4c8cb3', label: String(selection) };
    return meta.ball === 'green'
      ? { cls: '', color: '#12c173', label: String(selection) }
      : { cls: 'theme-red', color: '#f14a3f', label: String(selection) };
  }

  function syncBetSheet() {
    const total = Math.round(sheetState.unit * sheetState.qty * sheetState.mult * 100) / 100;
    bsConfirm.textContent = `Total amount ${TP.Fmt.money(total)}`;
    bsQtyInput.value = String(sheetState.qty);
    bsPeriod.textContent = sheetState.period || '-';
    sheet.querySelectorAll('[data-unit]').forEach((b) => b.classList.toggle('active', Number(b.dataset.unit) === sheetState.unit));
    sheet.querySelectorAll('[data-mult]').forEach((b) => b.classList.toggle('active', Number(b.dataset.mult) === sheetState.mult));
  }

  function openBetSheet(type, selection) {
    if (!curSnap || curSnap.locked) {
      return TP.UI.toast('Betting is locked in the last 5 seconds!', 'warning');
    }
    const th = themeForPick(type, selection);
    sheetState = {
      type,
      selection: String(selection),
      unit: sheetState.unit || 10,
      qty: 1,
      mult: quickMult || 1,
      period: curSnap.period
    };
    bsHead.className = `bs-head ${th.cls}`.trim();
    sheet.style.setProperty('--bs-accent', th.color);
    bsTitle.textContent = TP.Fmt.modeInfo(activeMode).label;
    bsPickPill.textContent = `Select ${th.label}`;
    bsAgree.checked = true;
    syncBetSheet();
    if (sheet.open) sheet.close();
    sheet.showModal();
  }

  function bindBetSheetOnce() {
    sheet.querySelectorAll('[data-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sheetState.unit = Number(btn.dataset.unit);
        TP.Sound.tap();
        syncBetSheet();
      });
    });
    sheet.querySelectorAll('[data-mult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sheetState.mult = Number(btn.dataset.mult);
        TP.Sound.tap();
        syncBetSheet();
      });
    });
    document.getElementById('bsQtyMinus').addEventListener('click', () => {
      sheetState.qty = Math.max(1, sheetState.qty - 1);
      TP.Sound.tap();
      syncBetSheet();
    });
    document.getElementById('bsQtyPlus').addEventListener('click', () => {
      sheetState.qty = Math.min(999, sheetState.qty + 1);
      TP.Sound.tap();
      syncBetSheet();
    });
    bsQtyInput.addEventListener('input', () => {
      const v = Math.floor(Number(bsQtyInput.value));
      sheetState.qty = Number.isFinite(v) && v >= 1 ? Math.min(999, v) : 1;
      const total = Math.round(sheetState.unit * sheetState.qty * sheetState.mult * 100) / 100;
      bsConfirm.textContent = `Total amount ${TP.Fmt.money(total)}`;
    });
    document.getElementById('bsRulesBtn').addEventListener('click', (e) => {
      e.preventDefault();
      openRulesModal();
    });
    document.getElementById('bsCancel').addEventListener('click', () => sheet.close());
    bsConfirm.addEventListener('click', async () => {
      if (!bsAgree.checked) return TP.UI.toast('Please agree to the Play Rules first.', 'warning');
      if (curSnap && curSnap.locked) { sheet.close(); return TP.UI.toast('Betting is locked for this round.', 'warning'); }
      bsConfirm.disabled = true;
      try {
        const res = await TP.API.placeBet({
          mode: activeMode,
          type: sheetState.type,
          selection: sheetState.selection,
          unit: sheetState.unit,
          qty: sheetState.qty,
          mult: sheetState.mult
        });
        TP.Sound.balance();
        sheet.close();
        TP.UI.toast(`Placed ${TP.Fmt.money(res.bet.stake)} on ${sheetState.selection.toUpperCase()}!`, 'success');
        if (mountedRoot) {
          updateWalletEls();
          if (activeTab === 'my') renderDataTab(mountedRoot);
        }
      } catch (err) {
        TP.UI.toast(err.message || 'Could not place bet.', 'error');
      } finally {
        bsConfirm.disabled = false;
      }
    });
  }

  function openRulesModal() {
    TP.UI.openDialog({
      title: 'How to Play Win Go',
      body: `
        <p class="text-sm text-muted mb-2">Continuous auto-synced rounds: <strong>30s, 1m, 3m, 5m</strong>. Last <strong>5 seconds</strong> lock betting; the server/engine commits the random result privately at <strong>3 seconds</strong> left and reveals it at <strong>00:00</strong>.</p>
        <div class="ledger-row"><span><strong class="text-green">Green</strong> (1, 3, 7, 9)</span><strong class="text-gold">1.96× · 5 pays 1.45×</strong></div>
        <div class="ledger-row"><span><strong class="text-red">Red</strong> (2, 4, 6, 8 · 0)</span><strong class="text-gold">1.96×</strong></div>
        <div class="ledger-row"><span><strong class="text-violet">Violet</strong> (0, 5)</span><strong class="text-gold">4.5×</strong></div>
        <div class="ledger-row"><span><strong>Big</strong> (5–9) / <strong>Small</strong> (0–4)</span><strong class="text-gold">1.95×</strong></div>
        <div class="ledger-row"><span><strong>Exact Number</strong> (0–9)</span><strong class="text-gold">8.3×</strong></div>
        <p class="text-xs text-muted mt-2">After wagering unlock, the RTP target is 108% for 10 settled rounds, then 96% permanently.</p>
        <p class="text-xs text-muted mt-2">Real money gaming · 18+ only. Minimum ₹1, maximum ₹1,00,000 per entry.</p>
      `
    });
  }

  function ballHTML(num, cls) {
    const m = TP.Fmt.wingoMeta(num);
    return `<span class="wg-ball ${m.ball} ${cls || ''}">${m.number}</span>`;
  }

  function updateWalletEls() {
    const bal = TP.Fmt.money(TP.API.getUser().balance);
    document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = bal; });
  }

  function updateLiveTick(root, snap) {
    if (!root || !snap || Number(snap.mode) !== Number(activeMode)) return;
    curSnap = snap;
    const digits = TP.Fmt.digits(snap.secondsLeft);
    root.querySelectorAll('[data-wg-d]').forEach((el, i) => { el.textContent = digits[i]; });
    const perEl = root.querySelector('#wgPeriod');
    if (perEl) perEl.textContent = snap.period;
    const tFill = root.querySelector('#wgTimerFill');
    if (tFill) {
      const pct = Math.max(0, Math.min(100, (Number(snap.secondsLeft) / Math.max(1, Number(activeMode))) * 100));
      tFill.style.width = `${pct.toFixed(1)}%`;
    }

    // Update last 5 balls if period rolled
    const prevPer = lastSeenPeriodByMode[activeMode];
    if (snap.last5 && snap.last5.length && snap.last5[0].period !== prevPer) {
      const firstMount = !prevPer;
      lastSeenPeriodByMode[activeMode] = snap.last5[0].period;
      const l5El = root.querySelector('#wgLast5');
      if (l5El) {
        l5El.innerHTML = snap.last5.map((r, idx) => ballHTML(r.number, (!firstMount && idx === 0) ? 'sm drop-anim' : 'sm')).join('');
      }
      if (!firstMount) renderDataTab(root);
    }

    // Last 5 seconds lock overlay
    const overlay = root.querySelector('#wgLockOverlay');
    const lockD1 = root.querySelector('#wgLockD1');
    const lockD2 = root.querySelector('#wgLockD2');
    if (overlay) {
      if (snap.locked && snap.secondsLeft > 0) {
        overlay.hidden = false;
        const ss = String(snap.secondsLeft).padStart(2, '0');
        if (lockD1) lockD1.textContent = ss[0];
        if (lockD2) lockD2.textContent = ss[1];
        if (sheet.open) sheet.close();
        TP.Sound.lockTick();
      } else {
        overlay.hidden = true;
      }
    }
    // Disable/enable interactive bet buttons while locked
    root.querySelectorAll('[data-wg-bet], #wgRandBtn').forEach((btn) => { btn.disabled = Boolean(snap.locked); });
  }

  function renderResultBannerHTML() {
    if (!lastResultBanner || Number(lastResultBanner.mode) !== Number(activeMode)) return '';
    const { round, mySummary } = lastResultBanner;
    const isLoss = mySummary && mySummary.totalPayout === 0;
    const label = mySummary
      ? (mySummary.totalPayout > 0 ? `Won +${TP.Fmt.money(mySummary.totalPayout)}!` : `Round settled · No win`)
      : `Latest draw · ${round.period.slice(-5)}`;
    return `<div class="wg-result-banner ${isLoss ? 'loss' : ''}" id="wgResBanner">
      <div class="flex items-center gap-2">${ballHTML(round.number, 'sm')}<div><div>${label}</div><div class="text-xs text-muted">${round.size} · ${round.colors.map((c) => c[0].toUpperCase() + c.slice(1)).join(' + ')}</div></div></div>
      <button type="button" class="text-muted text-sm" id="wgCloseBanner" aria-label="Dismiss">×</button>
    </div>`;
  }

  function drawChartLines(container) {
    const svg = container.querySelector('#wgChartSvg');
    if (!svg) return;
    const hits = container.querySelectorAll('.wg-ch-dot.hit');
    if (hits.length < 2) { svg.innerHTML = ''; return; }
    const wrapRect = container.getBoundingClientRect();
    if (!wrapRect.width) return;
    svg.setAttribute('width', String(wrapRect.width - 16));
    svg.setAttribute('height', String(wrapRect.height - 12));
    const pts = [];
    hits.forEach((dot) => {
      const r = dot.getBoundingClientRect();
      const x = r.left - wrapRect.left - 8 + r.width / 2;
      const y = r.top - wrapRect.top - 6 + r.height / 2;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    });
    svg.innerHTML = `<polyline points="${pts.join(' ')}" fill="none" stroke="#ff5e55" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  async function renderDataTab(root) {
    const panel = root.querySelector('#wgDataMount');
    if (!panel) return;
    const page = pageByTab[activeTab] || 1;
    try {
      if (activeTab === 'history') {
        const data = await TP.API.getHistory(activeMode, page, 10);
        pageByTab.history = data.page;
        panel.innerHTML = `
          <div class="wg-panel">
            <div tabindex="0" role="region" aria-label="Win Go game history" class="table-wrap">
              <table class="wg-table">
                <thead><tr><th>Period</th><th>Number</th><th>Big Small</th><th>Color</th></tr></thead>
                <tbody>
                  ${data.items.map((r) => `
                    <tr>
                      <td>${TP.Fmt.esc(r.period)}</td>
                      <td><span class="wg-num-txt ${r.ball}">${r.number}</span></td>
                      <td>${r.size}</td>
                      <td><span class="wg-dots">${r.colors.map((c) => `<i class="wg-dot ${c}" title="${c}"></i>`).join('')}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
          ${pagerHTML(data.page, data.totalPages)}
        `;
      } else if (activeTab === 'chart') {
        const data = await TP.API.getChart(activeMode, page, 10);
        pageByTab.chart = data.page;
        const st = data.stats;
        panel.innerHTML = `
          <div class="wg-panel">
            <div class="wg-stats">
              <div class="wg-stats-title">Statistic (last ${st.count} periods)</div>
              <div class="wg-stat-row"><span>Winning no.</span>${[0,1,2,3,4,5,6,7,8,9].map((d) => `<span class="wg-stat-ball">${d}</span>`).join('')}</div>
              <div class="wg-stat-row"><span>Missing</span>${st.missing.map((v) => `<span>${v}</span>`).join('')}</div>
              <div class="wg-stat-row"><span>Avg missing</span>${st.avgGap.map((v) => `<span>${v}</span>`).join('')}</div>
              <div class="wg-stat-row"><span>Frequency</span>${st.freq.map((v) => `<span>${v}</span>`).join('')}</div>
              <div class="wg-stat-row"><span>Max consec.</span>${st.maxCons.map((v) => `<span>${v}</span>`).join('')}</div>
            </div>
            <div class="wg-chart-wrap" id="wgChartWrap">
              <svg class="wg-chart-svg" id="wgChartSvg" aria-hidden="true"></svg>
              ${data.items.map((r) => `
                <div class="wg-chart-row">
                  <span class="wg-ch-per" title="${TP.Fmt.esc(r.period)}">…${TP.Fmt.esc(r.period.slice(-9))}</span>
                  ${[0,1,2,3,4,5,6,7,8,9].map((d) => `<span class="wg-ch-dot ${r.number === d ? `hit ${r.ball}` : ''}">${d}</span>`).join('')}
                  <span class="wg-bs-chip ${r.size === 'Big' ? 'big' : 'small'}">${r.size === 'Big' ? 'B' : 'S'}</span>
                </div>
              `).join('')}
            </div>
          </div>
          ${pagerHTML(data.page, data.totalPages)}
        `;
        requestAnimationFrame(() => drawChartLines(panel.querySelector('#wgChartWrap')));
      } else {
        const data = await TP.API.getMyHistory(activeMode, page, 10);
        pageByTab.my = data.page;
        if (!data.items.length) {
          panel.innerHTML = `<div class="wg-panel" style="padding:26px 14px;text-align:center"><div class="text-muted text-sm">No entries in ${TP.Fmt.modeInfo(activeMode).label} yet.</div><div class="text-xs text-muted mt-1">Tap Green, Violet, Red, a number ball, or Big/Small above to place a local bet.</div></div>`;
        } else {
          panel.innerHTML = `
            <div class="wg-panel">
              ${data.items.map((b) => {
                const sqCls = b.type === 'color' ? b.selection : b.type === 'size' ? b.selection : TP.Fmt.wingoMeta(b.selection).ball;
                const sqTxt = b.type === 'number' ? b.selection : b.selection.slice(0, 1).toUpperCase();
                const amtTxt = b.status === 'win' ? `+${TP.Fmt.money(b.payout)}` : b.status === 'loss' ? `-${TP.Fmt.money(b.stake)}` : TP.Fmt.money(b.stake);
                const isOpen = expandedBetId === b.id;
                return `
                  <div class="wg-my-row">
                    <button type="button" class="wg-my-btn" data-toggle-bet="${TP.Fmt.esc(b.id)}" aria-expanded="${isOpen}">
                      <span class="wg-my-sq ${sqCls}">${TP.Fmt.esc(sqTxt)}</span>
                      <div class="wg-my-mid">
                        <div class="wg-my-per">${TP.Fmt.esc(b.period)}</div>
                        <div class="wg-my-time">${TP.Fmt.dateTime(b.createdAt)}</div>
                      </div>
                      <div class="wg-my-right">
                        <span class="wg-status-pill ${b.status}">${b.status === 'win' ? 'Win' : b.status === 'loss' ? 'Lose' : 'Pending'}</span>
                        <div class="wg-my-amt ${b.status}">${amtTxt}</div>
                      </div>
                    </button>
                    ${isOpen ? `
                      <div class="wg-my-detail">
                        <div><span>Selection</span><strong>${TP.Fmt.esc(b.type.toUpperCase())} · ${TP.Fmt.esc(b.selection)}</strong></div>
                        <div><span>Formula</span><strong>₹${b.unit} × ${b.qty} × X${b.mult}</strong></div>
                        <div><span>Stake</span><strong>${TP.Fmt.money(b.stake)}</strong></div>
                        <div><span>Payout</span><strong class="${b.payout > 0 ? 'text-green' : ''}">${TP.Fmt.money(b.payout)}</strong></div>
                        <div><span>Result</span><strong>${b.resultNumber !== null && b.resultNumber !== undefined ? `#${b.resultNumber} (${b.resultSize})` : 'Waiting'}</strong></div>
                        <div><span>Mode</span><strong>${TP.Fmt.modeInfo(b.mode).label}</strong></div>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
            ${pagerHTML(data.page, data.totalPages)}
          `;
          panel.querySelectorAll('[data-toggle-bet]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const id = btn.dataset.toggleBet;
              expandedBetId = expandedBetId === id ? null : id;
              TP.Sound.tap();
              renderDataTab(root);
            });
          });
        }
      }
      bindPager(panel, root);
    } catch (err) {
      panel.innerHTML = `<div class="wg-panel text-muted text-sm" style="padding:18px;text-align:center">${TP.Fmt.esc(err.message || 'Failed to load data.')}</div>`;
    }
  }

  function pagerHTML(page, totalPages) {
    return `<div class="wg-pager">
      <button type="button" class="wg-page-btn" data-pg="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>
      <span class="wg-page-info">${page} / ${totalPages}</span>
      <button type="button" class="wg-page-btn" data-pg="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page">›</button>
    </div>`;
  }

  function bindPager(panel, root) {
    panel.querySelectorAll('[data-pg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        pageByTab[activeTab] = Number(btn.dataset.pg);
        TP.Sound.tap();
        renderDataTab(root);
      });
    });
  }

  async function render(root, modeSec) {
    if (modeSec && TP_CONFIG.MODES.some((m) => m.id === Number(modeSec))) {
      activeMode = Number(modeSec);
    }
    mountedRoot = root;
    const modeInfo = TP.Fmt.modeInfo(activeMode);
    const user = TP.API.getUser();

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Win Go', back: 'home', rightBadge: true })}

        <section class="wg-wallet">
          <div class="wg-bal-row">
            <span class="wg-bal-val" data-bal>${TP.Fmt.money(user.balance)}</span>
            <button type="button" class="wg-refresh" id="wgRefreshBal" aria-label="Refresh balance">↻</button>
          </div>
          <div class="wg-wallet-label">Wallet Balance</div>
          <div class="wg-wallet-actions">
            <button type="button" class="btn btn-red" id="wgVaultBtn">Vault</button>
            <button type="button" class="btn btn-green" id="wgDepositBtn">Deposit</button>
          </div>
        </section>

        <div class="notice-bar">
          <span aria-hidden="true" style="color:var(--orange)">📢</span>
          <div class="notice-marquee"><span class="notice-track">${TP.Fmt.esc(TP.API.getTicker())}</span></div>
          <button type="button" class="notice-detail" id="wgNoticeDetail">Detail</button>
        </div>

        <div class="wg-modes" role="tablist" aria-label="Win Go timer modes">
          ${TP_CONFIG.MODES.map((m) => `
            <button type="button" role="tab" class="wg-mode-btn ${m.id === activeMode ? 'active' : ''}" aria-selected="${m.id === activeMode}" data-wg-mode="${m.id}">
              ${clockSVG(m.id)}
              <span>WinGo<br>${m.short}</span>
            </button>
          `).join('')}
        </div>

        <section class="wg-ticket">
          <div class="wg-ticket-left">
            <button type="button" class="wg-howto-btn" id="wgHowToBtn">How to play</button>
            <div class="wg-ticket-mode">${modeInfo.label}</div>
            <div class="wg-last5" id="wgLast5"></div>
          </div>
          <div class="wg-ticket-right">
            <div class="wg-tr-label">Time remaining</div>
            <div class="wg-clock" aria-live="off">
              <span class="wg-digit" data-wg-d="0">0</span>
              <span class="wg-digit" data-wg-d="1">0</span>
              <span class="wg-colon">:</span>
              <span class="wg-digit" data-wg-d="2">0</span>
              <span class="wg-digit" data-wg-d="3">0</span>
            </div>
            <div class="wg-period" id="wgPeriod">-</div>
          </div>
          <div class="wg-timer-bar" aria-hidden="true"><div class="wg-timer-fill" id="wgTimerFill" style="width:100%"></div></div>
        </section>

        <div id="wgBannerSlot">${renderResultBannerHTML()}</div>

        <section class="wg-board" id="wgBoard">
          <div class="wg-colors">
            <button type="button" class="wg-color-btn green" data-wg-bet="color:green">Green<small>1.96×</small><small class="wg-green-note">5 pays 1.45×</small></button>
            <button type="button" class="wg-color-btn violet" data-wg-bet="color:violet">Violet<small>4.5×</small></button>
            <button type="button" class="wg-color-btn red" data-wg-bet="color:red">Red<small>1.96×</small></button>
          </div>

          <div class="wg-num-grid" id="wgNumGrid">
            ${[0,1,2,3,4,5,6,7,8,9].map((n) => `
              <button type="button" class="wg-num-btn" data-wg-bet="number:${n}" aria-label="Select number ${n}">
                ${ballHTML(n, 'lg')}
              </button>
            `).join('')}
          </div>

          <div class="wg-quick-row">
            <button type="button" class="wg-rand-btn" id="wgRandBtn">Random</button>
            ${[10, 50, 100, 500, 1000].map((m) => `<button type="button" class="wg-qmult ${quickMult === m ? 'active' : ''}" data-qmult="${m}">${m}</button>`).join('')}
          </div>

          <div class="wg-bigsmall">
            <button type="button" class="wg-bs-btn big" data-wg-bet="size:big"><span>Big</span><small>1.95×</small></button>
            <button type="button" class="wg-bs-btn small" data-wg-bet="size:small"><span>Small</span><small>1.95×</small></button>
          </div>

          <div class="wg-lock-overlay" id="wgLockOverlay" hidden>
            <div class="wg-lock-digits">
              <div class="wg-lock-card" id="wgLockD1">0</div>
              <div class="wg-lock-card" id="wgLockD2">5</div>
            </div>
            <div class="wg-lock-sub">Betting Locked · Drawing</div>
          </div>
        </section>

        <div class="wg-data-tabs" role="tablist" aria-label="Round history tabs">
          <button type="button" role="tab" class="wg-dtab ${activeTab === 'history' ? 'active' : ''}" aria-selected="${activeTab === 'history'}" data-dtab="history">Game history</button>
          <button type="button" role="tab" class="wg-dtab ${activeTab === 'chart' ? 'active' : ''}" aria-selected="${activeTab === 'chart'}" data-dtab="chart">Chart</button>
          <button type="button" role="tab" class="wg-dtab ${activeTab === 'my' ? 'active' : ''}" aria-selected="${activeTab === 'my'}" data-dtab="my">My history</button>
        </div>

        <div id="wgDataMount"></div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#wgHowToBtn').addEventListener('click', openRulesModal);
    root.querySelector('#wgNoticeDetail').addEventListener('click', TP.UI.openInfoDialog);
    root.querySelector('#wgDepositBtn').addEventListener('click', TP.UI.openDepositScreen);
    root.querySelector('#wgVaultBtn').addEventListener('click', TP.UI.openVaultDialog);
    root.querySelector('#wgRefreshBal').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
      await TP.API.refreshUser().catch(() => {});
      updateWalletEls();
      TP.UI.toast('Balance synced', 'info');
    });
    root.querySelector('#wgCloseBanner')?.addEventListener('click', () => {
      lastResultBanner = null;
      root.querySelector('#wgBannerSlot').innerHTML = '';
    });

    // Mode switch
    root.querySelectorAll('[data-wg-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = Number(btn.dataset.wgMode);
        if (nextMode === activeMode) return;
        activeMode = nextMode;
        TP.Sound.tap();
        TP.App.go(`wingo/${nextMode}`);
      });
    });

    // Bet buttons open bottom sheet
    root.querySelectorAll('[data-wg-bet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [type, selection] = btn.dataset.wgBet.split(':');
        TP.Sound.tap();
        openBetSheet(type, selection);
      });
    });

    // Quick multipliers
    root.querySelectorAll('[data-qmult]').forEach((btn) => {
      btn.addEventListener('click', () => {
        quickMult = Number(btn.dataset.qmult);
        root.querySelectorAll('[data-qmult]').forEach((b) => b.classList.toggle('active', Number(b.dataset.qmult) === quickMult));
        TP.Sound.tap();
      });
    });

    // Random pick animation -> opens bet sheet on picked number
    root.querySelector('#wgRandBtn').addEventListener('click', () => {
      if (randomBusy || (curSnap && curSnap.locked)) return;
      randomBusy = true;
      const cells = Array.from(root.querySelectorAll('.wg-num-btn'));
      let ticks = 0;
      const finalN = TP.RNG.randomDigit();
      const iv = setInterval(() => {
        cells.forEach((c) => c.classList.remove('flash'));
        const idx = ticks < 9 ? TP.RNG.randomDigit() : finalN;
        if (cells[idx]) cells[idx].classList.add('flash');
        TP.Sound.tick();
        ticks++;
        if (ticks >= 10) {
          clearInterval(iv);
          setTimeout(() => {
            cells.forEach((c) => c.classList.remove('flash'));
            randomBusy = false;
            openBetSheet('number', finalN);
          }, 220);
        }
      }, 65);
    });

    // Data tabs
    root.querySelectorAll('[data-dtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.dtab;
        root.querySelectorAll('[data-dtab]').forEach((b) => {
          const on = b.dataset.dtab === activeTab;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        TP.Sound.tap();
        renderDataTab(root);
      });
    });

    try {
      const snap = await TP.API.getState(activeMode);
      lastSeenPeriodByMode[activeMode] = snap.last5 && snap.last5[0] ? snap.last5[0].period : '';
      const l5El = root.querySelector('#wgLast5');
      if (l5El && snap.last5) l5El.innerHTML = snap.last5.map((r) => ballHTML(r.number, 'sm')).join('');
      updateLiveTick(root, snap);
    } catch (err) {
      TP.UI.toast(err.message || 'Connecting...', 'warning');
    }
    await renderDataTab(root);
  }

  function unmount() {
    mountedRoot = null;
    if (sheet.open) sheet.close();
  }

  function init() {
    bindBetSheetOnce();
    TP.API.onTick((snaps) => {
      if (mountedRoot && snaps[activeMode]) updateLiveTick(mountedRoot, snaps[activeMode]);
    });
    TP.API.onReveal(({ mode, round, mySummary }) => {
      if (mySummary) {
        if (mySummary.totalPayout > 0) {
          TP.Sound.win();
          TP.UI.toast(`WinGo ${TP.Fmt.modeInfo(mode).short}: Won +${TP.Fmt.money(mySummary.totalPayout)}!`, 'success');
        } else {
          TP.Sound.loss();
        }
      }
      if (mountedRoot && Number(mode) === Number(activeMode)) {
        lastResultBanner = { mode, round, mySummary };
        const slot = mountedRoot.querySelector('#wgBannerSlot');
        if (slot) {
          slot.innerHTML = renderResultBannerHTML();
          slot.querySelector('#wgCloseBanner')?.addEventListener('click', () => {
            lastResultBanner = null;
            slot.innerHTML = '';
          });
        }
        updateWalletEls();
        renderDataTab(mountedRoot);
      }
    });
    TP.API.onWallet(() => updateWalletEls());
    window.addEventListener('resize', () => {
      if (mountedRoot && activeTab === 'chart') {
        const w = mountedRoot.querySelector('#wgChartWrap');
        if (w) drawChartLines(w);
      }
    });
  }

  return { init, render, unmount, ballHTML, openRulesModal };
})();
