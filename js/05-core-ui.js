/* =====================================================================
   PART 1 — 05-core-ui.js · Shared UI Components (Top Bar, Collapse,
   Dialogs, Toasts, Game Cards, Shared Bet Bar, Ball Helper)
   ===================================================================== */
window.TP = window.TP || {};

TP.UI = (function () {
  const dlg = document.getElementById('appDialog');
  const dlgTitle = document.getElementById('appDialogTitle');
  const dlgBody = document.getElementById('appDialogBody');
  const dlgFoot = document.getElementById('appDialogFoot');
  const toastRegion = document.getElementById('toastRegion');
  const live = document.getElementById('ariaLive');

  document.getElementById('appDialogClose').addEventListener('click', () => dlg.close());
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) dlg.close();
    });
  }

  const LOGO_SVG = `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#0b1533" stroke="rgba(255,255,255,0.18)"/><path d="M7 11.5C12 9.5 24 9.5 29 11.5L27.5 15.5C23 13.8 13 13.8 8.5 15.5Z" fill="#ff8a1f"/><path d="M8.5 16.5C13 15 23 15 27.5 16.5L26 20C22 18.8 14 18.8 10 20Z" fill="#eaf0ff"/><path d="M10 21C14 19.9 22 19.9 26 21L24.5 24.8C21 23.8 15 23.8 11.5 24.8Z" fill="#12b76a"/><circle cx="18" cy="18" r="2.6" fill="#3d7bff" stroke="#fff" stroke-width="1.2"/></svg>`;

  const ICONS = {
    popular: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2M6 4h12v5a6 6 0 0 1-12 0zM12 15v4M8 21h8"/></svg>`,
    lottery: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v12" stroke-dasharray="2 2"/></svg>`,
    casino: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3C9 8 4 10 4 14a4 4 0 0 0 7.2 2.4L10 21h4l-1.2-4.6A4 4 0 0 0 20 14c0-4-5-6-8-11z"/></svg>`,
    slots: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2 3 14h7l-1 8 10-12h-7z"/></svg>`,
    back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>`,
    chev: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m9 18 6-6-6-6"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10h8M8 14h5"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/></svg>`,
    bell: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/></svg>`
  };

  function syncBalance() {
    const val = TP.Fmt.money(TP.Store.getUser().balance);
    document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = val; });
  }

  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = `tp-toast ${kind || 'info'}`;
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span>${TP.Fmt.esc(msg)}</span><button type="button" aria-label="Close" style="color:#fff;font-size:15px">×</button>`;
    while (toastRegion.children.length >= 3) toastRegion.firstElementChild.remove();
    toastRegion.appendChild(el);
    if (!toastRegion.hasAttribute('popover')) toastRegion.setAttribute('popover', 'manual');
    try { if (!toastRegion.matches(':popover-open')) toastRegion.showPopover(); } catch { /* inline */ }
    if (live) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 15); }
    const rm = () => {
      el.remove();
      if (!toastRegion.children.length) {
        try { if (toastRegion.matches(':popover-open')) toastRegion.hidePopover(); } catch { /* */ }
      }
    };
    el.querySelector('button').addEventListener('click', rm);
    setTimeout(rm, 2900);
  }

  function openDialog({ title, body, foot, onMount }) {
    dlgTitle.textContent = title || 'Tiranga Play';
    dlgBody.innerHTML = body || '';
    if (foot) { dlgFoot.innerHTML = foot; dlgFoot.hidden = false; } else { dlgFoot.innerHTML = ''; dlgFoot.hidden = true; }
    if (dlg.open) dlg.close();
    dlg.showModal();
    if (onMount) onMount(dlg, () => dlg.close());
  }

  // Top Bar with wordmark, flag pill, balance, collapse toggle
  function topBar({ title, back }) {
    const u = TP.Store.getUser();
    const left = back
      ? `<button type="button" class="icon-btn" data-nav-go="${back}" aria-label="Back">${ICONS.back}</button><strong style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${TP.Fmt.esc(title)}</strong>`
      : `<div class="wordmark">${LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div><span class="flag-pill"><span class="flag-stripes"><i></i><i></i><i></i></span>IN</span>`;
    return `
      <header class="top-bar">
        <div class="top-bar-left">${left}</div>
        <div class="top-bar-right">
          <button type="button" class="bal-pill" data-nav-go="account"><span class="coin">₹</span><span data-bal>${TP.Fmt.money(u.balance)}</span></button>
          <button type="button" class="icon-btn" data-collapse-toggle aria-label="Quick menu">${ICONS.collapse}</button>
        </div>
      </header>
      <div class="collapse-drawer" id="collapseDrawer" hidden>
        <button type="button" class="collapse-chip" data-nav-go="all/popular">Popular</button>
        <button type="button" class="collapse-chip" data-nav-go="all/lottery">Lottery (9)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/original">Original (21)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/casino">Casino (20)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/slots">Slots (30)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/fishing">Fishing (8)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/rummy">Rummy (7)</button>
        <button type="button" class="collapse-chip" data-nav-go="all/sports">Sports (5)</button>
      </div>
    `;
  }

  function bindShellChrome(root) {
    const colBtn = root.querySelector('[data-collapse-toggle]');
    const drawer = root.querySelector('#collapseDrawer');
    if (colBtn && drawer) {
      colBtn.addEventListener('click', () => { drawer.hidden = !drawer.hidden; TP.Sound.tap(); });
    }
    root.querySelectorAll('[data-nav-go]').forEach((el) => {
      el.addEventListener('click', (e) => { e.preventDefault(); TP.Sound.tap(); TP.App.go(el.dataset.navGo); });
    });
  }

  function gameCard(game) {
    const eff = TP.Store.effectiveGame(game.id);
    return `
      <button type="button" class="game-card ${eff.enabled ? '' : 'disabled'}" data-open-game="${game.id}">
        <div class="game-thumb">
          <img src="${game.img}" alt="${TP.Fmt.esc(game.name)}" loading="lazy">
          <span class="game-tag">${TP.Fmt.esc(eff.enabled ? game.badge : 'OFF')}</span>
          <div class="game-scrim"><span class="game-name">${TP.Fmt.esc(game.name)}</span></div>
        </div>
        <div class="game-rtp"><span>RTP</span><span>${eff.rtp.toFixed(2)}%</span></div>
      </button>
    `;
  }

  function ball(num, cls) {
    const m = TP.Fmt.wingoMeta(num);
    return `<span class="ball ${m.ball} ${cls || ''}">${m.number}</span>`;
  }

  function cardFace(card, hidden) {
    if (hidden) return `<div class="play-card back">?</div>`;
    return `<div class="play-card ${card.red ? 'red' : ''}"><span>${card.rank}</span><span>${card.suit}</span></div>`;
  }

  // Shared bet bar controller with 1x/2x/5x/10x, stake chips, min 10 max 10000
  function renderBetBar(game, state) {
    const s = state || { base: 10, mult: 1 };
    const total = Math.round(s.base * s.mult * 100) / 100;
    return `
      <div class="bet-bar" data-betbar>
        <div class="flex items-center justify-between text-xs mb-2">
          <span class="text-muted">Stake (Min ₹${game.minStake} · Max ₹${game.maxStake})</span>
          <strong class="text-gold tabular" data-bb-total>Total: ${TP.Fmt.money(total)}</strong>
        </div>
        <div class="chip-row">
          ${[10, 50, 100, 500, 1000].map((v) => `<button type="button" class="chip-btn ${s.base === v ? 'active' : ''}" data-bb-chip="${v}">₹${v}</button>`).join('')}
        </div>
        <div class="mult-row">
          ${[1, 2, 5, 10].map((m) => `<button type="button" class="mult-btn ${s.mult === m ? 'active' : ''}" data-bb-mult="${m}">${m}×</button>`).join('')}
          <input type="number" class="stake-num" data-bb-input min="${game.minStake}" max="${game.maxStake}" value="${s.base}" inputmode="numeric" aria-label="Base stake">
        </div>
      </div>
    `;
  }

  function bindBetBar(container, state, onChange) {
    const bar = container.querySelector('[data-betbar]');
    if (!bar) return;
    const input = bar.querySelector('[data-bb-input]');
    const tot = bar.querySelector('[data-bb-total]');
    const sync = () => {
      tot.textContent = `Total: ${TP.Fmt.money(state.base * state.mult)}`;
      if (onChange) onChange(state.base, state.mult, state.base * state.mult);
    };
    bar.querySelectorAll('[data-bb-chip]').forEach((b) => {
      b.addEventListener('click', () => {
        state.base = Number(b.dataset.bbChip);
        input.value = state.base;
        bar.querySelectorAll('[data-bb-chip]').forEach((x) => x.classList.toggle('active', x === b));
        TP.Sound.tap(); sync();
      });
    });
    bar.querySelectorAll('[data-bb-mult]').forEach((b) => {
      b.addEventListener('click', () => {
        state.mult = Number(b.dataset.bbMult);
        bar.querySelectorAll('[data-bb-mult]').forEach((x) => x.classList.toggle('active', x === b));
        TP.Sound.tap(); sync();
      });
    });
    input.addEventListener('input', () => {
      state.base = Math.max(1, Number(input.value) || 10);
      bar.querySelectorAll('[data-bb-chip]').forEach((x) => x.classList.toggle('active', Number(x.dataset.bbChip) === state.base));
      sync();
    });
  }

  function secHead(title, count, route) {
    return `
      <div class="sec-head">
        <h2 class="sec-title"><span class="sec-bar"></span>${TP.Fmt.esc(title)}</h2>
        ${route ? `<button type="button" class="sec-all" data-nav-go="${route}">All ${count} ${ICONS.chev}</button>` : ''}
      </div>
    `;
  }

  function gameHeader(game, extraRight) {
    return `
      <div class="game-header-card">
        <div>
          <strong style="font-size:15px;display:block">${TP.Fmt.esc(game.name)}</strong>
          <span class="text-xs text-muted">RTP ${game.rtp.toFixed(2)}% · Min ₹${game.minStake} · Max ₹${game.maxStake}</span>
        </div>
        ${extraRight || `<span class="badge badge-gold">${TP.Fmt.esc(game.badge)}</span>`}
      </div>
    `;
  }

  return { LOGO_SVG, ICONS, syncBalance, toast, openDialog, topBar, bindShellChrome, gameCard, ball, cardFace, renderBetBar, bindBetBar, secHead, gameHeader };
})();
