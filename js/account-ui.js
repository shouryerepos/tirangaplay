/* =====================================================================
   Tiranga Play — Account Hub, Unified History, VIP, Safe, Virtual Top-Up,
   Demo Vault Log, Transaction History, Stats & Settings
   Strictly virtual, non-redeemable demo coins (no real-money gateways).
   ===================================================================== */
window.TP = window.TP || {};

TP.AccountUI = (function () {
  let selectedVipLv = null;
  let depMethod = 'instant'; // 'instant' | 'quick' | 'bonus'
  let depAmount = 500;
  let vaultFilter = 'all';
  let vaultDate = '';
  let txTypeFilter = 'all';
  let txDate = '';
  let histFilter = 'all';
  let statsTab = 'all';

  function svgIcon(paths, size = 22, sw = 1.8) {
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }

  const ICONS = {
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6"/><path d="M20 4v7h-7"/>',
    vault: '<rect x="3" y="4" width="18" height="15" rx="2"/><circle cx="12" cy="11.5" r="3"/><path d="M7 19v2M17 19v2"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M12 12h.01M15 15h.01"/>',
    swap: '<path d="M7 8h13l-3-3M17 16H4l3 3"/>',
    plusCircle: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    star: '<path d="m12 3 2.5 5.5L20 9.2l-4 3.9 1 5.6L12 16l-5 2.7 1-5.6-4-3.9 5.5-.7z"/>',
    gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C9 7 7 3 10 3c2 0 2 4 2 4s0-4 2-4c3 0 1 4-2 4"/>',
    coupon: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10"/>',
    chart: '<path d="M4 20h16M7 17v-5M12 17V6M17 17v-8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-6 6-6 12 0 18M12 3c6 6 6 12 0 18"/>',
    headset: '<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H4zM17 14h3v6h-3z"/>',
    book: '<path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14"/>',
    horn: '<path d="M4 10v4h3l9 5V5l-9 5zM19 9v6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>'
  };

  function getInitials(name) {
    const clean = String(name || 'TP').trim().toUpperCase();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).slice(0, 2);
    if (clean.length >= 2) return clean[0] + clean[clean.length > 6 ? 6 : 1];
    return clean.slice(0, 2) || 'TP';
  }

  function fmtCoins(n) {
    const v = Number(n) || 0;
    return v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function copyText(text, label, onCopied) {
    const val = String(text || '');
    const done = () => {
      TP.UI.toast(`${label || 'Copied'}: ${val}`, 'success');
      if (onCopied) onCopied();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(done).catch(() => fallbackCopy(val, done));
    } else {
      fallbackCopy(val, done);
    }
  }

  function fallbackCopy(val, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (cb) cb();
  }

  function bindCopy(root) {
    root.querySelectorAll('[data-copy]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        TP.Sound.tap();
        copyText(el.dataset.copy, el.dataset.copyLabel || 'Copied');
      });
    });
  }

  function toDateInput(ts) {
    const d = new Date(ts);
    const p = (v) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function emptyState(text) {
    return `<div class="ac-h-empty">${TP.Fmt.esc(text)}</div>`;
  }

  function openNotificationsDialog() {
    const list = TP.API.getNotifications();
    TP.UI.openDialog({
      title: 'Notifications',
      body: list.map((n) => `
        <div style="padding:10px 0;border-bottom:1px solid #2a313d">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-sm" style="color:#f2f4f7">${TP.Fmt.esc(n.title)}</strong>
          </div>
          <p class="text-xs text-muted" style="margin:4px 0">${TP.Fmt.esc(n.body)}</p>
          <span class="text-xs" style="color:#8f9bad">${TP.Fmt.dateTime(n.ts)}</span>
        </div>
      `).join('')
    });
  }

  function openCouponsDialog() {
    const list = TP.API.getCoupons();
    TP.UI.openDialog({
      title: 'Top-up coupons',
      body: `
        <p class="text-xs text-muted mb-2">Virtual demo gift codes — redeem inside Activity → Gifts.</p>
        ${list.map((c) => `
          <div class="ledger-row" style="align-items:center">
            <div>
              <strong class="text-sm text-gold">${TP.Fmt.esc(c.code)}</strong>
              <div class="text-xs text-muted">${TP.Fmt.esc(c.desc)} · ₹${c.amount}</div>
            </div>
            ${c.redeemed
              ? '<span class="badge badge-green">Used</span>'
              : `<button type="button" class="btn btn-primary btn-sm" data-cp-code="${TP.Fmt.esc(c.code)}">Copy</button>`}
          </div>
        `).join('')}
      `,
      foot: `<button type="button" class="btn btn-orange w-full" id="cpGoGifts">Open Gifts Screen</button>`,
      onMount(d, close) {
        d.querySelectorAll('[data-cp-code]').forEach((b) => {
          b.addEventListener('click', () => copyText(b.dataset.cpCode, 'Code copied'));
        });
        d.querySelector('#cpGoGifts').addEventListener('click', () => {
          close();
          TP.App.go('activity/gifts');
        });
      }
    });
  }

  function openLanguageDialog(onDone) {
    const cur = TP.API.getLanguage();
    TP.UI.openDialog({
      title: 'Language',
      body: ['English', 'Hinglish'].map((lang) => `
        <button type="button" class="list-tile w-full" data-lang="${lang}" style="margin-bottom:8px">
          <span class="tile-icon">${lang === 'English' ? 'EN' : 'HI'}</span>
          <span class="tile-text"><strong>${lang}</strong><span>${lang === cur ? 'Currently selected' : 'Tap to select'}</span></span>
          ${lang === cur ? '<span class="badge badge-green">Active</span>' : ''}
        </button>
      `).join(''),
      onMount(d, close) {
        d.querySelectorAll('[data-lang]').forEach((btn) => {
          btn.addEventListener('click', () => {
            TP.API.setLanguage(btn.dataset.lang);
            TP.UI.toast(`Language set to ${btn.dataset.lang}`, 'success');
            close();
            if (onDone) onDone();
          });
        });
      }
    });
  }

  function openFeedbackDialog() {
    TP.UI.openDialog({
      title: 'Send Feedback',
      body: `
        <p class="text-xs text-muted mb-2">Saved locally in your demo session so you can record feature notes.</p>
        <div class="field">
          <label class="field-label" for="fbMsg">Your message</label>
          <div class="input-wrap" style="height:auto;padding:8px">
            <textarea id="fbMsg" rows="4" placeholder="Write feedback or game suggestion..." style="width:100%;background:transparent;border:0;color:#f2f4f7;font:inherit;resize:vertical;outline:none"></textarea>
          </div>
        </div>
      `,
      foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="fbCancel">Cancel</button><button type="button" class="btn btn-primary" style="flex:1.4" id="fbSend">Submit</button>`,
      onMount(d, close) {
        d.querySelector('#fbCancel').addEventListener('click', close);
        d.querySelector('#fbSend').addEventListener('click', () => {
          try {
            TP.API.submitFeedback(d.querySelector('#fbMsg').value);
            TP.UI.toast('Feedback saved locally. Thanks!', 'success');
            close();
          } catch (err) {
            TP.UI.toast(err.message, 'error');
          }
        });
      }
    });
  }

  function openHelpDialog() {
    TP.UI.openDialog({
      title: 'Help desk',
      body: `
        <p class="text-sm mb-2">Tiranga Play runs in <strong>virtual demo coin mode</strong> for entertainment and UI testing.</p>
        <div class="ledger-row"><span>Engine Mode</span><strong class="text-gold">${TP.API.isLive ? 'Live Server + DB' : 'Local Demo Sync'}</strong></div>
        <div class="ledger-row"><span>Games Active</span><strong>12 Playable Games</strong></div>
        <div class="ledger-row"><span>Real Money</span><strong class="text-green">Disabled (Virtual Only)</strong></div>
        <p class="text-xs text-muted mt-2">Need more coins? Tap Add coins to credit instant virtual demo coins anytime. Zero real UPI, bank, or crypto transfers exist in this app.</p>
      `
    });
  }

  function openGuideDialog() {
    TP.UI.openDialog({
      title: 'Guide',
      body: `
        <div class="card mb-2" style="padding:10px;background:#0e1116">
          <strong class="text-sm text-gold">Win Go (30s · 1m · 3m · 5m)</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Pick Green (1,3,7,9 = 2×), Red (2,4,6,8 = 2×), Violet (0,5 = 4.5×), Big (5–9 = 2×), Small (0–4 = 2×), or exact Number 0–9 (9×). Betting locks at 5s before draw.</p>
        </div>
        <div class="card mb-2" style="padding:10px;background:#0e1116">
          <strong class="text-sm" style="color:#ff9b93">Crash &amp; Arcade Games</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Aviator, Lucky Jet, Rocket Queen, Mines, Plinko, Limbo, Dice, Chicken Road 2, Roll Dog Roll &amp; Trade Chart all run on virtual demo coins.</p>
        </div>
        <div class="card" style="padding:10px;background:#0e1116">
          <strong class="text-sm text-green">VIP · Vault · Rebate</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Every ₹1 bet earns 1 EXP toward VIP1–VIP5, unlocking higher demo top-up bonus, Vault daily rate, and live Activity/Promotion rebate.</p>
        </div>
      `
    });
  }

  function openAboutDialog() {
    TP.UI.openDialog({
      title: 'About Tiranga Play',
      body: `
        <p class="text-sm mb-2"><strong>Tiranga Play Demo Shell</strong></p>
        <p class="text-xs text-muted">A mobile-first gaming UI prototype featuring continuous Win Go timers, live crash games, arcade games, Activity rewards, Promotion rebates, Vault transfers, and unified history logs.</p>
        <div class="ledger-row mt-2"><span>Currency</span><strong class="text-gold">Virtual Demo Coins</strong></div>
        <div class="ledger-row"><span>Storage</span><strong>${TP.API.isLive ? 'Backend API' : 'Browser localStorage'}</strong></div>
        <p class="text-xs text-muted mt-2">Non-redeemable entertainment prototype. No real-money deposits, withdrawals, UPI, Paytm, or crypto gateways are included.</p>
      `
    });
  }

  // ---------- 1. Account Hub (Redesigned Matte Obsidian) ----------
  function renderHub(root) {
    const u = TP.API.getUser();
    const safe = TP.API.getSafeInfo();
    const vipLv = u.vip || 1;
    const lang = TP.API.getLanguage();
    const notifs = TP.API.getNotifications();
    const unusedCoupons = TP.API.getCoupons().filter((c) => !c.redeemed).length;
    const avatarSrc = TP.API.getAvatar ? TP.API.getAvatar() : 'assets/avatars/av_01.jpg';
    const lastLogin = u.lastLogin || TP.Fmt.dateTime();

    root.innerHTML = `
      <div class="ac-u">
        <header class="ac-top">
          <h1 class="ac-title">Account</h1>
          <div class="ac-top-right">
            <span class="ac-demo-pill">DEMO</span>
            <button type="button" class="ac-bell-btn" id="acNotifBtn" aria-label="Notifications, ${notifs.length} unread">
              ${svgIcon(ICONS.bell, 20, 1.8)}
              ${notifs.length ? `<span class="ac-bell-badge">${notifs.length}</span>` : ''}
            </button>
          </div>
        </header>

        <div class="ac-main">
          <section class="ac-prof" aria-label="Profile">
            <button type="button" class="ac-av-btn" data-go="account/avatar" aria-label="Change avatar">
              <img class="ac-av-img" src="${TP.Fmt.esc(avatarSrc)}" alt="Profile avatar">
              <span class="ac-av-edit" aria-hidden="true">${svgIcon(ICONS.edit, 12, 2.2)}</span>
            </button>
            <div class="ac-prof-mid">
              <div class="ac-prof-name-row">
                <span class="ac-prof-name">${TP.Fmt.esc(u.name)}</span>
                <button type="button" class="ac-vip-chip" data-go="account/vip" aria-label="Open VIP tier">VIP ${vipLv}</button>
              </div>
              <span class="ac-prof-uid" id="acUidLine">UID ${TP.Fmt.esc(u.uid)}</span>
              <span class="ac-prof-login">Last login ${TP.Fmt.esc(lastLogin)}</span>
            </div>
            <button type="button" class="ac-copy-ico" id="acCopyUidBtn" aria-label="Copy UID">
              ${svgIcon(ICONS.copy, 20, 1.8)}
            </button>
          </section>

          <section class="ac-bal2" aria-label="Demo balance">
            <div class="ac-bal2-head">
              <span class="ac-bal2-lbl">Demo balance</span>
              <button type="button" class="ac-ref-btn" id="acRefreshBal" aria-label="Refresh balance">
                ${svgIcon(ICONS.refresh, 20, 1.8)}
              </button>
            </div>
            <div class="ac-bal2-val">
              <span class="ac-bal2-num" id="acTotalBal">${fmtCoins(u.balance)}</span>
              <span class="ac-bal2-unit">coins</span>
            </div>
            <div class="ac-bal2-sub">Practice coins only. No cash value.</div>
            <div class="ac-bal2-btns">
              <button type="button" class="ac-btn-amber" data-go="account/deposit">Add coins</button>
              <button type="button" class="ac-btn-outline" data-go="account/wallet">Wallet details</button>
            </div>
            <button type="button" class="ac-vault-row" data-go="account/safe">
              ${svgIcon(ICONS.vault, 22, 1.8)}
              <span class="ac-vault-mid">
                <strong>Vault · ${fmtCoins(safe.safeBalance)} coins</strong>
                <span>${TP.Fmt.esc(safe.dailyRatePct)} daily demo rate</span>
              </span>
              <span style="color:#a9b3c1;display:flex">${svgIcon(ICONS.chevR, 18, 2)}</span>
            </button>
          </section>

          <section class="ac-sec">
            <h2 class="ac-sec-lbl">History</h2>
            <div class="ac-hist4">
              <button type="button" class="ac-hist4-btn" data-go="account/history/games">
                ${svgIcon(ICONS.dice, 24, 1.8)}<span>Games</span>
              </button>
              <button type="button" class="ac-hist4-btn" data-go="account/history/all">
                ${svgIcon(ICONS.swap, 24, 1.8)}<span>All</span>
              </button>
              <button type="button" class="ac-hist4-btn" data-go="account/history/topups">
                ${svgIcon(ICONS.plusCircle, 24, 1.8)}<span>Top-ups</span>
              </button>
              <button type="button" class="ac-hist4-btn" data-go="account/history/vault">
                ${svgIcon(ICONS.vault, 24, 1.8)}<span>Vault</span>
              </button>
            </div>
          </section>

          <section class="ac-list-card" aria-label="Rewards and preferences">
            <button type="button" class="ac-list-row" data-go="activity/gifts">
              ${svgIcon(ICONS.gift, 22, 1.8)}
              <span class="ac-list-label">Gifts</span>
              <span style="color:#a9b3c1;display:flex">${svgIcon(ICONS.chevR, 18, 2)}</span>
            </button>
            <button type="button" class="ac-list-row" id="acCouponsBtn">
              ${svgIcon(ICONS.coupon, 22, 1.8)}
              <span class="ac-list-label">Top-up coupons</span>
              <span class="ac-list-val">${unusedCoupons > 0 ? `${unusedCoupons} ready` : ''}</span>
              <span style="color:#a9b3c1;display:flex">${svgIcon(ICONS.chevR, 18, 2)}</span>
            </button>
            <button type="button" class="ac-list-row" data-go="account/stats">
              ${svgIcon(ICONS.chart, 22, 1.8)}
              <span class="ac-list-label">Game statistics</span>
              <span style="color:#a9b3c1;display:flex">${svgIcon(ICONS.chevR, 18, 2)}</span>
            </button>
            <button type="button" class="ac-list-row" id="acLangBtn">
              ${svgIcon(ICONS.globe, 22, 1.8)}
              <span class="ac-list-label">Language</span>
              <span class="ac-list-val">${TP.Fmt.esc(lang)}</span>
              <span style="color:#a9b3c1;display:flex">${svgIcon(ICONS.chevR, 18, 2)}</span>
            </button>
          </section>

          <section class="ac-sec">
            <h2 class="ac-sec-lbl">Help and settings</h2>
            <div class="ac-help-grid">
              <button type="button" class="ac-help-btn" id="acHelpBtn">
                ${svgIcon(ICONS.headset, 24, 1.8)}<span>Help desk</span>
              </button>
              <button type="button" class="ac-help-btn" id="acGuideBtn">
                ${svgIcon(ICONS.book, 24, 1.8)}<span>Guide</span>
              </button>
              <button type="button" class="ac-help-btn" id="acAnnounceBtn">
                ${svgIcon(ICONS.horn, 24, 1.8)}<span>Updates</span>
              </button>
              <button type="button" class="ac-help-btn" id="acFeedbackBtn">
                ${svgIcon(ICONS.edit, 24, 1.8)}<span>Feedback</span>
              </button>
              <button type="button" class="ac-help-btn" data-go="account/settings">
                ${svgIcon(ICONS.sliders, 24, 1.8)}<span>Settings</span>
              </button>
              <button type="button" class="ac-help-btn" id="acAboutBtn">
                ${svgIcon(ICONS.info, 24, 1.8)}<span>About</span>
              </button>
            </div>
          </section>

          <button type="button" class="ac-logout2" id="acLogoutBtn">
            ${svgIcon(ICONS.logout, 20, 1.8)}
            Log out
          </button>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#acCopyUidBtn').addEventListener('click', () => {
      TP.Sound.tap();
      const uidLine = root.querySelector('#acUidLine');
      copyText(u.uid, 'UID copied', () => {
        if (!uidLine) return;
        uidLine.textContent = 'UID copied';
        uidLine.classList.add('copied');
        setTimeout(() => {
          uidLine.textContent = `UID ${u.uid}`;
          uidLine.classList.remove('copied');
        }, 1600);
      });
    });
    root.querySelector('#acRefreshBal').addEventListener('click', async () => {
      await TP.API.refreshUser().catch(() => {});
      TP.Sound.tap();
      TP.UI.toast('Balance refreshed', 'info');
      renderHub(root);
    });
    root.querySelector('#acNotifBtn').addEventListener('click', openNotificationsDialog);
    root.querySelector('#acCouponsBtn').addEventListener('click', openCouponsDialog);
    root.querySelector('#acLangBtn').addEventListener('click', () => openLanguageDialog(() => renderHub(root)));
    root.querySelector('#acFeedbackBtn').addEventListener('click', openFeedbackDialog);
    root.querySelector('#acAnnounceBtn').addEventListener('click', TP.UI.openInfoDialog);
    root.querySelector('#acHelpBtn').addEventListener('click', openHelpDialog);
    root.querySelector('#acGuideBtn').addEventListener('click', openGuideDialog);
    root.querySelector('#acAboutBtn').addEventListener('click', openAboutDialog);
    root.querySelector('#acLogoutBtn').addEventListener('click', () => {
      TP.API.logout();
      TP.App.go('login');
    });
  }

  // ---------- 2. Unified History Screen (matching inner_9955a3c5.html) ----------
  function buildUnifiedHistoryItems() {
    const txs = TP.API.getTransactions() || [];
    const items = [];
    txs.forEach((t) => {
      const amt = Number(t.amount) || 0;
      let cat = 'all';
      let icon = ICONS.star;
      let amber = true;
      let subLabel = 'Demo reward';
      if (t.type === 'bet' || t.type === 'win' || t.type === 'refund') {
        cat = 'games';
        icon = ICONS.dice;
        amber = false;
        subLabel = t.type === 'win' ? 'Game win' : t.type === 'refund' ? 'Refund' : 'Game entry';
      } else if (t.type === 'deposit') {
        cat = 'topups';
        icon = ICONS.plus;
        amber = false;
        subLabel = 'Demo top-up';
      } else if (t.type === 'withdraw' || t.type === 'safe') {
        cat = 'vault';
        icon = ICONS.vault;
        amber = false;
        subLabel = 'Vault';
      }
      items.push({
        id: t.id || `${t.ts}-${amt}`,
        cat,
        title: t.label || subLabel,
        sub: `${subLabel} · ${TP.Fmt.dateTime(t.ts)}`,
        amount: amt,
        icon,
        amber,
        ts: t.ts || 0
      });
    });
    return items.sort((a, b) => b.ts - a.ts);
  }

  function renderUnifiedHistory(root, initialFilter) {
    const allowed = ['all', 'games', 'topups', 'vault'];
    if (initialFilter && allowed.includes(initialFilter)) {
      histFilter = initialFilter;
    } else if (!allowed.includes(histFilter)) {
      histFilter = 'all';
    }
    const allItems = buildUnifiedHistoryItems();
    const list = allItems.filter((x) => histFilter === 'all' || x.cat === histFilter);
    const chips = [
      ['all', 'All'],
      ['games', 'Games'],
      ['topups', 'Top-ups'],
      ['vault', 'Vault']
    ];

    root.innerHTML = `
      <div class="ac-u">
        <header class="ac-h-top">
          <button type="button" class="ac-back-circle" data-go="account" aria-label="Back to Account">
            ${svgIcon(ICONS.chevL, 22, 2)}
          </button>
          <h1 class="ac-h-title">History</h1>
        </header>

        <div class="ac-main">
          <div class="ac-h-chips" role="group" aria-label="Filter history">
            ${chips.map(([id, label]) => `
              <button type="button" class="ac-h-chip ${histFilter === id ? 'active' : ''}" data-hf="${id}" aria-pressed="${histFilter === id}">${label}</button>
            `).join('')}
          </div>

          <div class="ac-h-cap">${list.length} ${list.length === 1 ? 'entry' : 'entries'} · Live demo log</div>

          ${list.length ? `
            <div class="ac-h-card">
              ${list.map((item) => {
                const pos = item.amount >= 0;
                const amtStr = `${pos ? '+' : '−'}${fmtCoins(Math.abs(item.amount))}`;
                return `
                  <div class="ac-h-row">
                    <div class="ac-h-ico ${item.amber ? 'amber' : ''}">${svgIcon(item.icon, 20, 1.8)}</div>
                    <div class="ac-h-mid">
                      <strong>${TP.Fmt.esc(item.title)}</strong>
                      <span>${TP.Fmt.esc(item.sub)}</span>
                    </div>
                    <span class="ac-h-amt ${pos ? 'pos' : ''}">${amtStr}</span>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="ac-h-empty">
              <strong>No ${histFilter === 'all' ? 'history' : histFilter === 'topups' ? 'top-up' : histFilter} entries yet</strong>
              Play any game, add demo coins, or move coins into Vault to populate your log.
            </div>
          `}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-hf]').forEach((b) => {
      b.addEventListener('click', () => {
        TP.Sound.tap();
        histFilter = b.dataset.hf;
        renderUnifiedHistory(root, histFilter);
      });
    });
  }

  // ---------- 3. VIP Screen ----------
  function renderVip(root) {
    const u = TP.API.getUser();
    const vip = TP.API.getVipInfo();
    if (!selectedVipLv || selectedVipLv < 1 || selectedVipLv > vip.tiers.length) {
      selectedVipLv = vip.currentLevel;
    }
    const sel = vip.tiers.find((t) => t.level === selectedVipLv) || vip.tiers[0];

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'VIP', back: 'account' })}

        <section class="ac-profile">
          <div class="ac-initials" style="width:52px;height:52px"><img class="ac-av-img" src="${TP.Fmt.esc(TP.API.getAvatar ? TP.API.getAvatar() : 'assets/avatars/av_01.jpg')}" alt="Avatar"></div>
          <div class="ac-pinfo">
            <span class="ac-vip-chip">VIP ${vip.currentLevel}</span>
            <div class="ac-name" style="margin-top:4px">${TP.Fmt.esc(u.name)}</div>
          </div>
        </section>

        <div class="vip-kpis">
          <div class="vip-kpi"><strong>${vip.exp.toLocaleString('en-IN')} EXP</strong><span>My experience</span></div>
          <div class="vip-kpi"><strong style="color:#f2f4f7">${vip.payoutDays} <small style="font-size:12px;color:#a9b3c1">Days</small></strong><span>Payout time</span></div>
        </div>

        <div class="vip-note">VIP level demo rewards are settled on the 1st of every month · Bet ₹1 = 1 EXP</div>

        <div class="vip-carousel" id="vipCarousel">
          ${vip.tiers.map((t) => `
            <div class="vip-card v${t.level} ${t.level === sel.level ? 'selected' : ''}" data-vip-lv="${t.level}" role="button" tabindex="0">
              <div class="vip-card-top">
                <div class="vip-card-title"><span>VIP ${t.level}</span></div>
                <span class="vip-card-badge">${t.unlocked ? 'Achieved' : 'Locked'}</span>
              </div>
              <div class="vip-card-sub">
                ${t.unlocked
                  ? `VIP ${t.level} ${t.name} tier · Level maintenance`
                  : `Upgrading to VIP ${t.level} requires ${t.remaining.toLocaleString('en-IN')} EXP`}
              </div>
              <div class="vip-bar"><div class="vip-bar-fill" style="width:${t.pct}%"></div></div>
              <div class="vip-bar-meta">
                <span>${Math.min(vip.exp, t.level === 1 ? t.maintExp : t.minExp).toLocaleString('en-IN')}/${(t.level === 1 ? t.maintExp : t.minExp).toLocaleString('en-IN')}</span>
                <span>${t.pct}% ${t.unlocked ? 'Completed' : 'Progress'}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <section class="vip-benefits-list">
          <div class="flex items-center justify-between mb-2">
            <strong style="font-size:14px">VIP ${sel.level} Benefits</strong>
            <span class="badge ${sel.unlocked ? 'badge-green' : 'badge-orange'}">${sel.name}</span>
          </div>
          <div class="vip-brow">
            <span class="vip-bico">🎁</span>
            <div class="vip-bmid"><strong>Level up rewards</strong><span>Each account can only receive 1 time</span></div>
            <span class="vip-btag">₹${sel.levelReward}</span>
          </div>
          <div class="vip-brow">
            <span class="vip-bico">⭐</span>
            <div class="vip-bmid"><strong>Top-Up Reward</strong><span>Extra virtual bonus on Instant Top-Up</span></div>
            <span class="vip-btag">${sel.depositBonusPct}%</span>
          </div>
          <div class="vip-brow">
            <span class="vip-bico">🔐</span>
            <div class="vip-bmid"><strong>Vault Rate</strong><span>Daily demo interest rate in Vault</span></div>
            <span class="vip-btag">${sel.safeRate}%</span>
          </div>
          <div class="vip-brow">
            <span class="vip-bico">🪙</span>
            <div class="vip-bmid"><strong>Rebate rate</strong><span>Linked live to Activity &amp; Promotion</span></div>
            <span class="vip-btag">${sel.rebatePct}</span>
          </div>
        </section>

        <div class="sec-head mt-3">
          <div class="sec-title"><span class="sec-bar"></span><span>My benefits</span></div>
        </div>
        <div class="vip-my-cards">
          <div class="vip-mcard">
            <div class="vip-mcard-art">🎁</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Level up ₹${sel.levelReward}</strong>
                <span>VIP ${sel.level} one-time reward</span>
              </div>
              <button type="button" class="btn ${sel.canClaim ? 'btn-orange' : 'btn-ghost'} btn-sm w-full" id="vipClaimBtn" ${sel.canClaim ? '' : 'disabled'}>
                ${sel.claimed ? 'Received' : sel.canClaim ? `Claim ₹${sel.levelReward}` : 'Locked'}
              </button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art">⭐</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Top-Up +${sel.depositBonusPct}%</strong>
                <span>Virtual demo bonus</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm w-full" data-go="account/deposit">Add coins</button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art">🔐</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Vault ${sel.safeRate}%/day</strong>
                <span>Demo interest vault</span>
              </div>
              <button type="button" class="btn btn-ghost btn-sm w-full" data-go="account/safe">Open Vault</button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art">🪙</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Rebate ${sel.rebatePct}</strong>
                <span>Claim from turnover</span>
              </div>
              <button type="button" class="btn btn-ghost btn-sm w-full" data-go="activity/rebate">View Rebate</button>
            </div>
          </div>
        </div>

        <div class="sec-head mt-3">
          <div class="sec-title"><span class="sec-bar"></span><span>Experience Bonus</span></div>
          <span class="text-xs text-muted">${vip.expLog.length} bets</span>
        </div>
        ${vip.expLog.length ? vip.expLog.map((e) => `
          <div class="ac-rec-card" style="margin-top:8px">
            <div class="flex items-center justify-between gap-2">
              <div>
                <strong style="color:#ffb547;font-size:13px">Experience Bonus</strong>
                <div class="text-xs text-muted">${TP.Fmt.esc(e.game)} · ${TP.Fmt.dateTime(e.ts)}</div>
              </div>
              <strong class="text-green tabular text-sm">+${e.exp} EXP</strong>
            </div>
          </div>
        `).join('') : emptyState('Place a game bet to earn EXP (Bet ₹1 = 1 EXP).')}
      </div>
    `;

    TP.UI.bindTopBar(root);
    const activeCard = root.querySelector(`.vip-card[data-vip-lv="${sel.level}"]`);
    if (activeCard && activeCard.scrollIntoView) {
      activeCard.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
    }
    root.querySelectorAll('[data-vip-lv]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedVipLv = Number(card.dataset.vipLv);
        TP.Sound.tap();
        renderVip(root);
      });
    });
    const claimBtn = root.querySelector('#vipClaimBtn');
    if (claimBtn && sel.canClaim) {
      claimBtn.addEventListener('click', () => {
        try {
          const amt = TP.API.claimVipLevelReward(sel.level);
          TP.Sound.win();
          TP.UI.toast(`Claimed VIP${sel.level} reward (+${TP.Fmt.money(amt)})!`, 'success');
          renderVip(root);
        } catch (err) {
          TP.UI.toast(err.message, 'error');
        }
      });
    }
  }

  // ---------- 4. Deposit / Top-Up (Currently Disabled) ----------
  function renderDeposit(root) {
    const u = TP.API.getUser();
    const vip = TP.API.getVipInfo();
    const depositsEnabled = TP_CONFIG.DEPOSITS_ENABLED !== false;
    const modes = [
      { id: 'instant', icon: '⚡', label: 'Instant', bonusPct: vip.currentTier.depositBonusPct },
      { id: 'quick', icon: '🎮', label: 'Quick Top-Up', bonusPct: 0 },
      { id: 'bonus', icon: '🎁', label: 'Bonus Pack', bonusPct: 5 }
    ];
    const activeMode = modes.find((m) => m.id === depMethod) || modes[0];
    const presets = [100, 300, 500, 700, 1000, 2000, 3000, 5000];
    const hist = TP.API.getDepositHistory();
    const previewBonus = Math.round(depAmount * (activeMode.bonusPct / 100) * 100) / 100;

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Deposit', back: 'account' })}

        <section class="dep-bal-card">
          <div class="text-xs text-muted">Available Balance</div>
          <div class="flex items-center gap-2" style="margin-top:4px">
            <strong style="font-size:28px;font-weight:800" class="tabular">${fmtCoins(u.balance)} <small style="font-size:14px;color:#ffb547;font-weight:600">coins</small></strong>
            <button type="button" class="icon-btn" id="depRefresh" aria-label="Refresh" style="width:30px;height:30px;font-size:14px;margin-left:auto">↻</button>
          </div>
          <div class="text-xs text-muted" style="margin-top:6px">${depositsEnabled ? 'Virtual coins only · No cash value' : 'Deposits are currently paused'}</div>
        </section>

        ${!depositsEnabled ? `
          <section class="card mt-3" style="border-color:rgba(255,181,71,0.38);background:#1b1a18">
            <strong class="text-sm" style="color:#ffb547">Deposits Currently Disabled</strong>
            <p class="text-xs text-muted" style="margin:6px 0 0;line-height:1.5">Adding coins or deposits is turned off right now. No free coins can be added here.</p>
          </section>
        ` : ''}

        <div class="dep-methods" style="${depositsEnabled ? '' : 'opacity:0.5;pointer-events:none'}">
          ${modes.map((m) => `
            <button type="button" class="dep-meth-btn ${m.id === activeMode.id ? 'active' : ''}" data-dep-m="${m.id}" ${depositsEnabled ? '' : 'disabled'}>
              ${m.bonusPct > 0 ? `<span class="dep-bonus-tag">+${m.bonusPct}%</span>` : ''}
              <span style="font-size:20px">${m.icon}</span>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>

        <section class="card mt-3" style="${depositsEnabled ? '' : 'opacity:0.5;pointer-events:none'}">
          <strong class="text-sm">Deposit amount</strong>
          <div class="dep-presets">
            ${presets.map((p) => `
              <button type="button" class="dep-chip ${Number(depAmount) === p ? 'active' : ''}" data-dep-p="${p}" ${depositsEnabled ? '' : 'disabled'}>
                ₹${p >= 1000 ? `${p / 1000}K` : p}
              </button>
            `).join('')}
          </div>
          <div class="input-wrap mt-3">
            <span class="input-prefix">₹</span>
            <input type="number" id="depInput" value="${depAmount}" min="10" max="50000" placeholder="100 - 50000" ${depositsEnabled ? '' : 'disabled'}>
            <button type="button" id="depClear" class="text-muted" style="padding:0 10px;font-size:16px" aria-label="Clear" ${depositsEnabled ? '' : 'disabled'}>×</button>
          </div>
        </section>

        <div class="dep-sticky-bar">
          <div>
            <div class="text-xs text-muted">Status</div>
            <strong class="text-sm tabular text-gold" id="depPreviewTxt">${depositsEnabled ? `${TP.Fmt.money(depAmount)}${previewBonus > 0 ? ` + ${TP.Fmt.money(previewBonus)}` : ''}` : 'Deposits paused'}</strong>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="depSubmit" ${depositsEnabled ? '' : 'disabled'}>${depositsEnabled ? 'Add Coins' : 'Unavailable'}</button>
        </div>

        <div class="sec-head mt-3">
          <div class="sec-title"><span class="sec-bar"></span><span>Deposit history</span></div>
          <span class="text-xs text-muted">${hist.length} records</span>
        </div>
        ${hist.length ? hist.map((h) => `
          <div class="ac-rec-card">
            <div class="ac-rec-head">
              <span class="ac-rec-badge green">Top-Up</span>
              <strong class="text-green text-xs">Completed</strong>
            </div>
            <div class="ac-rec-row"><span>Amount</span><strong class="text-gold">${TP.Fmt.money(h.amount)}</strong></div>
            ${h.bonus > 0 ? `<div class="ac-rec-row"><span>Demo Bonus</span><strong class="text-green">+${TP.Fmt.money(h.bonus)}</strong></div>` : ''}
            <div class="ac-rec-row"><span>Mode</span><strong>${TP.Fmt.esc(h.method)}</strong></div>
            <div class="ac-rec-row"><span>Time</span><strong>${TP.Fmt.dateTime(h.ts)}</strong></div>
            <div class="ac-rec-row"><span>Order number</span><strong>${TP.Fmt.esc(h.orderNo)}<button type="button" class="ac-copy-btn" data-copy="${TP.Fmt.esc(h.orderNo)}" data-copy-label="Order copied">Copy</button></strong></div>
          </div>
        `).join('') : emptyState('No virtual top-up history yet.')}
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindCopy(root);
    root.querySelector('#depRefresh').addEventListener('click', () => renderDeposit(root));
    root.querySelectorAll('[data-dep-m]').forEach((btn) => {
      btn.addEventListener('click', () => {
        depMethod = btn.dataset.depM;
        TP.Sound.tap();
        renderDeposit(root);
      });
    });
    root.querySelectorAll('[data-dep-p]').forEach((btn) => {
      btn.addEventListener('click', () => {
        depAmount = Number(btn.dataset.depP);
        TP.Sound.tap();
        renderDeposit(root);
      });
    });
    const inp = root.querySelector('#depInput');
    const prevTxt = root.querySelector('#depPreviewTxt');
    inp.addEventListener('input', () => {
      const v = Math.max(0, Number(inp.value) || 0);
      depAmount = v;
      const bn = Math.round(v * (activeMode.bonusPct / 100) * 100) / 100;
      prevTxt.textContent = `${TP.Fmt.money(v)}${bn > 0 ? ` + ${TP.Fmt.money(bn)}` : ''}`;
      root.querySelectorAll('.dep-chip').forEach((c) => c.classList.toggle('active', Number(c.dataset.depP) === v));
    });
    root.querySelector('#depClear').addEventListener('click', () => {
      depAmount = 0;
      inp.value = '';
      prevTxt.textContent = TP.Fmt.money(0);
      inp.focus();
    });
    root.querySelector('#depSubmit').addEventListener('click', async () => {
      const btn = root.querySelector('#depSubmit');
      btn.disabled = true;
      try {
        const res = await TP.API.addDemoCoins(depAmount, activeMode.label, {
          method: activeMode.label,
          bonusPct: activeMode.bonusPct
        });
        TP.Sound.coin();
        const extra = res && res.bonus > 0 ? ` (+${TP.Fmt.money(res.bonus)} bonus)` : '';
        TP.UI.toast(`Added ${TP.Fmt.money(depAmount)} demo coins${extra}!`, 'success');
        renderDeposit(root);
      } catch (err) {
        TP.UI.toast(err.message || 'Top-up failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ---------- 5. Demo Vault / Withdraw History ----------
  function renderWithdraw(root) {
    const u = TP.API.getUser();
    const all = TP.API.getVaultHistory();
    const list = all.filter((r) => {
      if (vaultFilter === 'vault' && !r.dest.toLowerCase().includes('vault')) return false;
      if (vaultFilter === 'saved' && !r.dest.toLowerCase().includes('saved')) return false;
      if (vaultDate && toDateInput(r.ts) !== vaultDate) return false;
      return true;
    });

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Demo Vault Log', back: 'account' })}

        <section class="card">
          <div class="flex items-center justify-between mb-2">
            <strong class="text-sm">Move Coins to Demo Vault</strong>
            <span class="text-xs text-muted">Avail: <strong class="text-gold">${TP.Fmt.money(u.balance)}</strong></span>
          </div>
          <div class="flex gap-2">
            <div class="input-wrap" style="flex:1">
              <span class="input-prefix">₹</span>
              <input type="number" id="vlAmt" value="100" min="10">
            </div>
            <select id="vlDest" style="background:#0e1116;border:1px solid #3a4352;border-radius:10px;color:#f2f4f7;padding:0 10px;font:inherit;font-size:12px">
              <option value="Demo Vault">Demo Vault</option>
              <option value="Saved Coins">Saved Coins</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-block mt-2" id="vlSubmit">Move to Vault (Demo)</button>
          <p class="text-xs text-muted" style="margin:6px 0 0">Virtual transfer log only — no real bank, UPI, or cash-out gateway.</p>
        </section>

        <div class="ac-filter-chips mt-3">
          ${[
            ['all', 'All'],
            ['vault', 'Demo Vault'],
            ['saved', 'Saved Coins']
          ].map(([k, lbl]) => `
            <button type="button" class="ac-fchip ${vaultFilter === k ? 'active' : ''}" data-vf="${k}">${lbl}</button>
          `).join('')}
        </div>

        <div class="flex gap-2 mb-2">
          <input type="date" id="vlDate" value="${vaultDate}" aria-label="Filter by date" style="flex:1;height:40px;background:#171c24;border:1px solid #2a313d;border-radius:10px;color:#f2f4f7;padding:0 10px;font:inherit;font-size:12px">
          ${vaultDate ? `<button type="button" class="btn btn-ghost btn-sm" id="vlDateClear">Clear</button>` : ''}
        </div>

        ${list.length ? list.map((r) => `
          <div class="ac-rec-card">
            <div class="ac-rec-head">
              <span class="ac-rec-badge blue">Vault Transfer</span>
              <strong class="text-green text-xs">Completed</strong>
            </div>
            <div class="ac-rec-row"><span>Balance</span><strong class="text-gold">${TP.Fmt.money(r.amount)}</strong></div>
            <div class="ac-rec-row"><span>Type</span><strong>${TP.Fmt.esc(r.dest)}</strong></div>
            <div class="ac-rec-row"><span>Time</span><strong>${TP.Fmt.dateTime(r.ts)}</strong></div>
            <div class="ac-rec-row"><span>Order number</span><strong style="font-size:10.5px">${TP.Fmt.esc(r.orderNo)}<button type="button" class="ac-copy-btn" data-copy="${TP.Fmt.esc(r.orderNo)}" data-copy-label="Order copied">Copy</button></strong></div>
            <div class="ac-rec-row"><span>Ref</span><strong>${TP.Fmt.esc(r.ref)}</strong></div>
          </div>
        `).join('') : emptyState('No Demo Vault transfer records found.')}
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindCopy(root);
    root.querySelectorAll('[data-vf]').forEach((b) => {
      b.addEventListener('click', () => { vaultFilter = b.dataset.vf; renderWithdraw(root); });
    });
    root.querySelector('#vlDate').addEventListener('change', (e) => { vaultDate = e.target.value; renderWithdraw(root); });
    const clr = root.querySelector('#vlDateClear');
    if (clr) clr.addEventListener('click', () => { vaultDate = ''; renderWithdraw(root); });
    root.querySelector('#vlSubmit').addEventListener('click', async () => {
      const btn = root.querySelector('#vlSubmit');
      btn.disabled = true;
      try {
        const amt = Number(root.querySelector('#vlAmt').value) || 0;
        const dest = root.querySelector('#vlDest').value;
        await TP.API.moveDemoVault(amt, dest);
        TP.Sound.coin();
        TP.UI.toast(`Moved ${TP.Fmt.money(amt)} to ${dest}!`, 'success');
        renderWithdraw(root);
      } catch (err) {
        TP.UI.toast(err.message || 'Transfer failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ---------- 6. Transaction History ----------
  function renderTransactions(root) {
    const all = TP.API.getTransactions();
    const list = all.filter((t) => {
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      if (txDate && toDateInput(t.ts) !== txDate) return false;
      return true;
    });

    const typeOptions = [
      ['all', 'All Types'],
      ['bet', 'Bets'],
      ['win', 'Wins'],
      ['bonus', 'Bonuses'],
      ['deposit', 'Top-Ups'],
      ['withdraw', 'Vault Logs'],
      ['safe', 'Safe Transfers'],
      ['refund', 'Refunds']
    ];

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Transactions', back: 'account' })}

        <div class="flex gap-2 mb-2">
          <select id="txTypeSel" aria-label="Filter transaction type" style="flex:1;height:40px;background:#171c24;border:1px solid #2a313d;border-radius:10px;color:#f2f4f7;padding:0 10px;font:inherit;font-size:12px">
            ${typeOptions.map(([v, lbl]) => `<option value="${v}" ${txTypeFilter === v ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
          <input type="date" id="txDateInp" value="${txDate}" aria-label="Filter date" style="flex:1;height:40px;background:#171c24;border:1px solid #2a313d;border-radius:10px;color:#f2f4f7;padding:0 10px;font:inherit;font-size:12px">
        </div>
        ${txDate ? `<button type="button" class="btn btn-ghost btn-sm mb-2" id="txDateClear">Clear Date Filter</button>` : ''}

        ${list.length ? list.map((t) => `
          <div class="ac-rec-card">
            <div style="font-size:13.5px;font-weight:700;color:#f2f4f7;margin-bottom:8px">${TP.Fmt.esc(t.label)}</div>
            <div style="background:#0e1116;border:1px solid #2a313d;border-radius:10px;padding:8px 10px">
              <div class="ac-rec-row"><span>Detail</span><strong style="text-transform:capitalize">${TP.Fmt.esc(t.type)}</strong></div>
              <div class="ac-rec-row"><span>Time</span><strong>${TP.Fmt.dateTime(t.ts)}</strong></div>
              <div class="ac-rec-row"><span>Balance</span><strong class="${t.amount >= 0 ? 'text-green' : 'text-red'}">${t.amount >= 0 ? '+' : ''}${TP.Fmt.money(t.amount)}</strong></div>
              <div class="ac-rec-row"><span>After</span><strong class="text-gold">${TP.Fmt.money(t.balanceAfter)}</strong></div>
            </div>
          </div>
        `).join('') : emptyState('No matching transactions found.')}
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#txTypeSel').addEventListener('change', (e) => { txTypeFilter = e.target.value; renderTransactions(root); });
    root.querySelector('#txDateInp').addEventListener('change', (e) => { txDate = e.target.value; renderTransactions(root); });
    const clr = root.querySelector('#txDateClear');
    if (clr) clr.addEventListener('click', () => { txDate = ''; renderTransactions(root); });
  }

  // ---------- 7. Demo Vault / Safe ----------
  function renderSafe(root) {
    const s = TP.API.getSafeInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Vault', back: 'account' })}

        <section class="ac-bal-card">
          <div class="flex items-center justify-between">
            <span class="ac-bal-label">Vault Balance (VIP ${s.vipLevel})</span>
            <span class="ac-safe-amt">${s.dailyRatePct}/day</span>
          </div>
          <div class="ac-bal-num" style="margin:8px 0">${fmtCoins(s.safeBalance)} <small style="font-size:14px;color:#ffb547;font-weight:600">coins</small></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
            <div style="background:#0e1116;border:1px solid #2a313d;border-radius:10px;padding:9px">
              <div class="text-xs text-muted">Accrued (Demo)</div>
              <strong class="text-gold tabular text-sm">₹${s.accruedExact.toFixed(4)}</strong>
            </div>
            <div style="background:#0e1116;border:1px solid #2a313d;border-radius:10px;padding:9px">
              <div class="text-xs text-muted">Est. Daily Income</div>
              <strong class="text-green tabular text-sm">${TP.Fmt.money(s.perDay)}</strong>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-sm w-full mt-3" id="sfClaim" ${s.accrued >= 0.01 ? '' : 'disabled'}>
            ${s.accrued >= 0.01 ? `Claim ${TP.Fmt.money(s.accrued)} Interest` : 'Min ₹0.01 to Claim Interest'}
          </button>
        </section>

        <section class="card mt-3">
          <div class="flex items-center justify-between mb-2">
            <strong class="text-sm">Transfer Between Main &amp; Vault</strong>
            <span class="text-xs text-muted">Main: <strong class="text-gold">${fmtCoins(s.mainBalance)}</strong></span>
          </div>
          <div class="input-wrap">
            <span class="input-prefix">₹</span>
            <input type="number" id="sfAmt" value="100" min="10">
          </div>
          <div class="flex gap-2 mt-2">
            ${[100, 250, 500].map((v) => `<button type="button" class="ac-fchip" data-sf-q="${v}">₹${v}</button>`).join('')}
          </div>
          <div class="flex gap-2 mt-3">
            <button type="button" class="btn btn-primary" style="flex:1" id="sfIn">Move In</button>
            <button type="button" class="btn btn-ghost" style="flex:1" id="sfOut">Move Out</button>
          </div>
          <p class="text-xs text-muted" style="margin:8px 0 0">Total demo interest earned: <strong>${TP.Fmt.money(s.totalEarned)}</strong> · Calculated every minute on virtual Vault balance.</p>
        </section>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-sf-q]').forEach((b) => {
      b.addEventListener('click', () => { root.querySelector('#sfAmt').value = b.dataset.sfQ; });
    });
    root.querySelector('#sfIn').addEventListener('click', () => {
      try {
        TP.API.safeTransferIn(Number(root.querySelector('#sfAmt').value) || 0);
        TP.Sound.coin();
        TP.UI.toast('Moved into Vault!', 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
    root.querySelector('#sfOut').addEventListener('click', () => {
      try {
        TP.API.safeTransferOut(Number(root.querySelector('#sfAmt').value) || 0);
        TP.Sound.coin();
        TP.UI.toast('Moved back to Main Balance!', 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
    root.querySelector('#sfClaim').addEventListener('click', () => {
      try {
        const amt = TP.API.claimSafeInterest();
        TP.Sound.win();
        TP.UI.toast(`Claimed ${TP.Fmt.money(amt)} Vault demo interest!`, 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
  }

  // ---------- 8. Wallet Overview ----------
  function renderWallet(root) {
    const s = TP.API.getSafeInfo();
    const total = Math.round((s.mainBalance + s.safeBalance) * 100) / 100;
    const mainPct = total > 0 ? Math.round((s.mainBalance / total) * 100) : 100;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Wallet details', back: 'account' })}
        <section class="dep-bal-card text-center">
          <div class="text-xs text-muted">Total Demo Balance</div>
          <div style="font-size:32px;font-weight:800;margin:6px 0" class="tabular">${fmtCoins(total)} <small style="font-size:15px;color:#ffb547;font-weight:600">coins</small></div>
          <div class="vip-bar"><div class="vip-bar-fill" style="width:${mainPct}%"></div></div>
          <div class="vip-bar-meta"><span>Main: ${mainPct}%</span><span>Vault: ${100 - mainPct}%</span></div>
        </section>
        <div class="ac-hist-grid">
          <div class="card text-center"><div class="text-xs text-muted">Main Play Wallet</div><strong class="text-gold tabular" style="font-size:18px;display:block;margin-top:4px">${fmtCoins(s.mainBalance)}</strong></div>
          <div class="card text-center"><div class="text-xs text-muted">Demo Vault</div><strong class="text-green tabular" style="font-size:18px;display:block;margin-top:4px">${fmtCoins(s.safeBalance)}</strong></div>
        </div>
        <div class="ac-quick4 mt-3 card" style="padding:14px 10px">
          <button type="button" class="ac-qbtn" data-go="account/deposit"><span class="ac-qico">${svgIcon(ICONS.plus, 20, 2)}</span><span>Add coins</span></button>
          <button type="button" class="ac-qbtn" data-go="account/withdraw"><span class="ac-qico">${svgIcon(ICONS.swap, 20, 1.8)}</span><span>Vault Log</span></button>
          <button type="button" class="ac-qbtn" data-go="account/safe"><span class="ac-qico">${svgIcon(ICONS.vault, 20, 1.8)}</span><span>Vault</span></button>
          <button type="button" class="ac-qbtn" data-go="account/history/all"><span class="ac-qico">${svgIcon(ICONS.chart, 20, 1.8)}</span><span>History</span></button>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
  }

  // ---------- 9. Game Statistics ----------
  function renderStats(root) {
    const stats = TP.API.getGameStats();
    const cur = stats[statsTab] || stats.all;
    const winRate = cur.wins + cur.losses > 0 ? Math.round((cur.wins / (cur.wins + cur.losses)) * 100) : 0;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Game statistics', back: 'account' })}
        <div class="ac-filter-chips">
          ${[['all', 'All Games'], ['wingo', 'Win Go'], ['aviator', 'Aviator']].map(([k, lbl]) => `
            <button type="button" class="ac-fchip ${statsTab === k ? 'active' : ''}" data-st="${k}">${lbl}</button>
          `).join('')}
        </div>
        <section class="ac-bal-card text-center">
          <div class="ac-bal-label">Total Betting Turnover</div>
          <div class="ac-bal-num" style="margin:6px 0">${TP.Fmt.money(cur.turnover)}</div>
          <div class="text-xs text-muted">Net P&amp;L: <strong class="${cur.netPnl >= 0 ? 'text-green' : 'text-red'}">${cur.netPnl >= 0 ? '+' : ''}${TP.Fmt.money(cur.netPnl)}</strong></div>
        </section>
        <div class="ac-hist-grid">
          <div class="card text-center"><div class="text-xs text-muted">Total Bets</div><strong style="font-size:19px">${cur.totalBets}</strong></div>
          <div class="card text-center"><div class="text-xs text-muted">Win Rate</div><strong class="text-gold" style="font-size:19px">${winRate}%</strong></div>
          <div class="card text-center"><div class="text-xs text-muted">Wins</div><strong class="text-green" style="font-size:19px">${cur.wins}</strong></div>
          <div class="card text-center"><div class="text-xs text-muted">Losses</div><strong class="text-red" style="font-size:19px">${cur.losses}</strong></div>
        </div>
        <section class="card mt-3">
          <div class="ledger-row"><span>Total Payout</span><strong class="text-green">${TP.Fmt.money(cur.totalPayout)}</strong></div>
          <div class="ledger-row"><span>Pending Bets</span><strong class="text-gold">${cur.pending}</strong></div>
          <div class="ledger-row" style="margin-bottom:0"><span>Win Go / Aviator</span><strong>${stats.wingo.totalBets} / ${stats.aviator.totalBets}</strong></div>
        </section>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-st]').forEach((b) => {
      b.addEventListener('click', () => { statsTab = b.dataset.st; renderStats(root); });
    });
  }

  // ---------- 10. Settings ----------
  function renderSettings(root) {
    const u = TP.API.getUser();
    const soundOn = TP.API.getSound();
    const lang = TP.API.getLanguage();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Settings', back: 'account' })}
        <section class="card">
          <div class="field">
            <label class="field-label" for="stName">Player Nickname</label>
            <div class="flex gap-2">
              <div class="input-wrap" style="flex:1"><input type="text" id="stName" value="${TP.Fmt.esc(u.name)}" maxlength="20"></div>
              <button type="button" class="btn btn-primary btn-sm" id="stSaveName">Save</button>
            </div>
          </div>
          <div class="ledger-row"><span>UID</span><strong class="text-gold">${TP.Fmt.esc(u.uid)}</strong></div>
          <div class="ledger-row" style="margin-bottom:0"><span>Engine Mode</span><span class="badge ${TP.API.isLive ? 'badge-green' : 'badge-orange'}">${TP.API.isLive ? 'LIVE SERVER' : 'LOCAL DEMO'}</span></div>
        </section>

        <section class="ac-menu-panel">
          <button type="button" class="ac-mrow" id="stSoundBtn"><span class="ac-mico">🔊</span><span>Sound Effects</span><span class="ac-mval">${soundOn ? 'On' : 'Muted'}</span><span class="ac-mchev">›</span></button>
          <button type="button" class="ac-mrow" id="stLangBtn"><span class="ac-mico">🌐</span><span>Language</span><span class="ac-mval">${TP.Fmt.esc(lang)}</span><span class="ac-mchev">›</span></button>
        </section>

        <button type="button" class="btn btn-red btn-block mt-3" id="stResetBtn">Reset Demo Balance &amp; Progress</button>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#stSaveName').addEventListener('click', () => {
      try {
        TP.API.updateProfileName(root.querySelector('#stName').value);
        TP.UI.toast('Nickname updated!', 'success');
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
    root.querySelector('#stSoundBtn').addEventListener('click', () => {
      TP.API.setSound(!soundOn);
      renderSettings(root);
    });
    root.querySelector('#stLangBtn').addEventListener('click', () => openLanguageDialog(() => renderSettings(root)));
    root.querySelector('#stResetBtn').addEventListener('click', () => {
      TP.UI.openDialog({
        title: 'Reset Account Progress?',
        body: '<p class="text-sm text-muted">This resets your balance back to ₹0.00, Vault balance to ₹0.00, and clears local bets/VIP rewards.</p>',
        foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="rsCancel">Cancel</button><button type="button" class="btn btn-red" style="flex:1.2" id="rsConfirm">Reset Now</button>`,
        onMount(d, close) {
          d.querySelector('#rsCancel').addEventListener('click', close);
          d.querySelector('#rsConfirm').addEventListener('click', () => {
            TP.API.resetDemoAccount();
            selectedVipLv = 1;
            TP.UI.toast('Account reset to ₹0.00', 'info');
            close();
            renderSettings(root);
          });
        }
      });
    });
  }

  // ---------- 11. Change Avatar Screen ----------
  const AVATAR_LIST = Array.from({ length: 18 }, (_, i) => `assets/avatars/av_${String(i + 1).padStart(2, '0')}.jpg`);

  function renderAvatarPicker(root) {
    const current = TP.API.getAvatar ? TP.API.getAvatar() : AVATAR_LIST[0];
    root.innerHTML = `
      <div class="ac-u">
        <header class="ac-h-top">
          <button type="button" class="ac-back-circle" data-go="account" aria-label="Back to Account">
            ${svgIcon(ICONS.chevL, 22, 2)}
          </button>
          <h1 class="ac-h-title">Change avatar</h1>
        </header>

        <div class="ac-main">
          <div class="ac-h-cap">Tap any portrait to update your profile avatar instantly.</div>
          <div class="ac-av-grid">
            ${AVATAR_LIST.map((src, i) => {
              const active = src === current;
              return `
                <button type="button" class="ac-av-tile ${active ? 'active' : ''}" data-av-src="${src}" aria-label="Avatar ${i + 1}" aria-pressed="${active}">
                  <img src="${src}" alt="Avatar ${i + 1}" loading="lazy">
                  ${active ? `<span class="ac-av-check" aria-hidden="true">${svgIcon('<path d="m5 12 4.5 4.5L19 7"/>', 14, 3)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-av-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.avSrc;
        if (TP.API.setAvatar) TP.API.setAvatar(src);
        TP.Sound.tap();
        TP.UI.toast('Avatar updated!', 'success');
        renderAvatarPicker(root);
      });
    });
  }

  function render(root, sub) {
    const raw = String(sub || '').toLowerCase();
    const parts = raw.split('/').filter(Boolean);
    const s = parts[0] || '';
    if (s === 'avatar') return renderAvatarPicker(root);
    if (s === 'vip') return renderVip(root);
    if (s === 'deposit') return renderDeposit(root);
    if (s === 'withdraw') return renderWithdraw(root);
    if (s === 'transactions') return renderTransactions(root);
    if (s === 'safe') return renderSafe(root);
    if (s === 'wallet') return renderWallet(root);
    if (s === 'history') return renderUnifiedHistory(root, parts[1] || 'all');
    if (s === 'stats') return renderStats(root);
    if (s === 'settings') return renderSettings(root);
    return renderHub(root);
  }

  return { render };
})();
