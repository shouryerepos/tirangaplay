/* =====================================================================
   Tiranga Play — Account Hub, VIP Carousel, Safe, Virtual Top-Up,
   Demo Vault Log, Transaction History, Game History, Stats & Settings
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

  function copyText(text, label) {
    const val = String(text || '');
    const done = () => TP.UI.toast(`${label || 'Copied'}: ${val}`, 'success');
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
    return `<div class="card text-center text-muted text-sm" style="padding:28px 14px">${TP.Fmt.esc(text)}</div>`;
  }

  function openNotificationsDialog() {
    const list = TP.API.getNotifications();
    TP.UI.openDialog({
      title: 'Notifications',
      body: list.map((n) => `
        <div style="padding:10px 0;border-bottom:1px solid rgba(154,174,224,0.14)">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-sm">${TP.Fmt.esc(n.title)}</strong>
          </div>
          <p class="text-xs text-muted" style="margin:4px 0">${TP.Fmt.esc(n.body)}</p>
          <span class="text-xs" style="color:#6d84ba">${TP.Fmt.dateTime(n.ts)}</span>
        </div>
      `).join('')
    });
  }

  function openCouponsDialog() {
    const list = TP.API.getCoupons();
    TP.UI.openDialog({
      title: 'My Top-Up Coupons',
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
          <span class="tile-icon">${lang === 'English' ? '🌐' : '🇮🇳'}</span>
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
            <textarea id="fbMsg" rows="4" placeholder="Write feedback or game suggestion..." style="width:100%;background:transparent;border:0;color:#fff;font:inherit;resize:vertical;outline:none"></textarea>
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
      title: 'Help Desk (Demo)',
      body: `
        <p class="text-sm mb-2">Tiranga Play runs in <strong>virtual demo coin mode</strong> for entertainment and UI testing.</p>
        <div class="ledger-row"><span>Engine Mode</span><strong class="text-gold">${TP.API.isLive ? 'Live Server + Neon DB' : 'Local Wall-Clock Demo'}</strong></div>
        <div class="ledger-row"><span>Games Active</span><strong>Win Go (4 modes) & Aviator</strong></div>
        <div class="ledger-row"><span>Real Money</span><strong class="text-green">Disabled (Virtual Only)</strong></div>
        <p class="text-xs text-muted mt-2">Need more coins? Open Top-Up and add instant virtual demo coins anytime. Zero real UPI, bank, or crypto transfers exist in this app.</p>
      `
    });
  }

  function openGuideDialog() {
    TP.UI.openDialog({
      title: "Beginner's Guide",
      body: `
        <div class="card mb-2" style="padding:10px;background:rgba(10,18,44,0.5)">
          <strong class="text-sm text-gold">Win Go (30s · 1m · 3m · 5m)</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Pick Green (1,3,7,9 = 2×), Red (2,4,6,8 = 2×), Violet (0,5 = 4.5×), Big (5–9 = 2×), Small (0–4 = 2×), or exact Number 0–9 (9×). Betting locks at 5s before draw.</p>
        </div>
        <div class="card mb-2" style="padding:10px;background:rgba(10,18,44,0.5)">
          <strong class="text-sm text-red">Aviator (Auto Flight)</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Place 1 or 2 bets before takeoff. Cash out before the plane flies away to lock your multiplier. Supports Auto Play & Auto Cash Out.</p>
        </div>
        <div class="card" style="padding:10px;background:rgba(10,18,44,0.5)">
          <strong class="text-sm text-green">VIP · Safe · Rebate</strong>
          <p class="text-xs text-muted" style="margin:4px 0 0">Every ₹1 bet earns 1 EXP toward VIP1–VIP5, unlocking higher virtual Top-Up bonus (3–5%), Safe daily rate (0.1–0.25%), and Betting Rebate (0.1–0.5%).</p>
        </div>
      `
    });
  }

  function openAboutDialog() {
    TP.UI.openDialog({
      title: 'About Tiranga Play',
      body: `
        <p class="text-sm mb-2"><strong>Tiranga Play Demo Shell</strong></p>
        <p class="text-xs text-muted">A mobile-first gaming UI prototype featuring continuous Win Go timers, live Aviator crash flights, Activity missions, VIP progression, Safe vault, and local history logs.</p>
        <div class="ledger-row mt-2"><span>Currency</span><strong class="text-gold">Virtual Demo Coins (₹)</strong></div>
        <div class="ledger-row"><span>Storage</span><strong>${TP.API.isLive ? 'Neon PostgreSQL + Render' : 'Browser localStorage'}</strong></div>
        <p class="text-xs text-muted mt-2">Non-redeemable entertainment prototype. No real-money deposits, withdrawals, UPI, Paytm, or crypto gateways are included.</p>
      `
    });
  }

  // ---------- 1. Account Hub ----------
  function renderHub(root) {
    const u = TP.API.getUser();
    const safe = TP.API.getSafeInfo();
    const totalBal = Math.round((u.balance + safe.safeBalance) * 100) / 100;
    const vipLv = u.vip || 1;
    const lang = TP.API.getLanguage();
    const txCount = TP.API.getTransactions().length;

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Account', back: 'home', rightBadge: true })}

        <section class="ac-profile">
          <img class="ac-avatar" src="assets/avatar-user.jpg" alt="Player avatar">
          <div class="ac-pinfo">
            <div class="ac-name-row">
              <span class="ac-name">${TP.Fmt.esc(u.name)}</span>
              <button type="button" class="ac-vip-pill v${vipLv}" data-go="account/vip" aria-label="Open VIP">★ VIP${vipLv}</button>
            </div>
            <button type="button" class="ac-uid-pill" data-copy="${TP.Fmt.esc(u.uid)}" data-copy-label="UID copied">
              UID | ${TP.Fmt.esc(u.uid)} <span aria-hidden="true">⧉</span>
            </button>
            <div class="ac-last-login">Last login: ${TP.Fmt.esc(u.lastLogin || TP.Fmt.dateTime())}</div>
          </div>
        </section>

        <section class="ac-bal-card">
          <div class="ac-bal-label">Total balance</div>
          <div class="ac-bal-row">
            <span class="ac-bal-num" id="acTotalBal">${TP.Fmt.money(totalBal)}</span>
            <button type="button" class="icon-btn" id="acRefreshBal" aria-label="Refresh balance" style="width:30px;height:30px;font-size:15px">↻</button>
          </div>
          ${safe.safeBalance > 0 ? `<div class="text-xs text-muted" style="margin:-8px 0 12px">Main: <strong class="text-gold">${TP.Fmt.money(u.balance)}</strong> · Safe: <strong class="text-green">${TP.Fmt.money(safe.safeBalance)}</strong></div>` : ''}
          <div class="ac-quick4">
            <button type="button" class="ac-qbtn" data-go="account/wallet"><span class="ac-qico wallet">👛</span><span>Wallet</span></button>
            <button type="button" class="ac-qbtn" data-go="account/deposit"><span class="ac-qico dep">💰</span><span>Add Coins</span></button>
            <button type="button" class="ac-qbtn" data-go="account/withdraw"><span class="ac-qico wd">${TP.API.getWageringInfo().unlocked ? '🏦' : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ffc247" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'}</span><span>${TP.API.getWageringInfo().unlocked ? 'Demo Vault' : 'Locked'}</span></button>
            <button type="button" class="ac-qbtn" data-go="account/vip"><span class="ac-qico vip">💎</span><span>VIP</span></button>
          </div>
        </section>

        <button type="button" class="ac-safe-card" data-go="account/safe">
          <span class="ac-safe-ico" aria-hidden="true">🔐</span>
          <span class="ac-safe-mid">
            <span class="ac-safe-top">
              <strong style="font-size:14px;color:#fff">Safe</strong>
              <span class="ac-safe-amt">${TP.Fmt.money(safe.safeBalance)}</span>
            </span>
            <span class="ac-safe-sub" style="display:block">Daily demo rate is ${safe.dailyRatePct}, income calculated every 1 minute.</span>
          </span>
          <span class="ac-mchev" aria-hidden="true">›</span>
        </button>

        <section class="ac-hist-grid">
          <button type="button" class="ac-hcard" data-go="account/history">
            <span class="ac-hico blue">📋</span>
            <span><strong>Game History</strong><span>My game history</span></span>
          </button>
          <button type="button" class="ac-hcard" data-go="account/transactions">
            <span class="ac-hico green">🧾</span>
            <span><strong>Transaction</strong><span>${txCount} entries</span></span>
          </button>
          <button type="button" class="ac-hcard" data-go="account/deposit">
            <span class="ac-hico red">📥</span>
            <span><strong>Top-Up Log</strong><span>My demo top-ups</span></span>
          </button>
          <button type="button" class="ac-hcard" data-go="account/withdraw">
            <span class="ac-hico amber">📤</span>
            <span><strong>Vault Log</strong><span>My vault transfers</span></span>
          </button>
        </section>

        <section class="ac-menu-panel">
          <button type="button" class="ac-mrow" id="acNotifBtn"><span class="ac-mico">✉️</span><span>Notification</span><span class="ac-mval">3</span><span class="ac-mchev">›</span></button>
          <button type="button" class="ac-mrow" data-go="activity/gifts"><span class="ac-mico">🎁</span><span>Gifts</span><span class="ac-mchev" style="margin-left:auto">›</span></button>
          <button type="button" class="ac-mrow" id="acCouponsBtn"><span class="ac-mico">🎟️</span><span>My Top-Up Coupons</span><span class="ac-mchev" style="margin-left:auto">›</span></button>
          <button type="button" class="ac-mrow" data-go="account/stats"><span class="ac-mico">📊</span><span>Game statistics</span><span class="ac-mchev" style="margin-left:auto">›</span></button>
          <button type="button" class="ac-mrow" id="acLangBtn"><span class="ac-mico">🌐</span><span>Language</span><span class="ac-mval">${TP.Fmt.esc(lang)}</span><span class="ac-mchev">›</span></button>
        </section>

        <section class="ac-service-panel">
          <h3>Service center</h3>
          <div class="ac-svc-grid">
            <button type="button" class="ac-svc-btn" data-go="account/settings"><span>⚙️</span><span>Settings</span></button>
            <button type="button" class="ac-svc-btn" id="acFeedbackBtn"><span>📝</span><span>Feedback</span></button>
            <button type="button" class="ac-svc-btn" id="acAnnounceBtn"><span>📢</span><span>Announcement</span></button>
            <button type="button" class="ac-svc-btn" id="acHelpBtn"><span>🎧</span><span>Help Desk</span></button>
            <button type="button" class="ac-svc-btn" id="acGuideBtn"><span>📘</span><span>Beginner's Guide</span></button>
            <button type="button" class="ac-svc-btn" id="acAboutBtn"><span>🧊</span><span>About us</span></button>
          </div>
        </section>

        <button type="button" class="ac-logout-btn" id="acLogoutBtn">⏻ Log out</button>
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindCopy(root);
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

  // ---------- 2. VIP Screen ----------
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
          <img class="ac-avatar" src="assets/avatar-user.jpg" alt="Player avatar" style="width:54px;height:54px">
          <div class="ac-pinfo">
            <span class="ac-vip-pill v${vip.currentLevel}">★ VIP${vip.currentLevel}</span>
            <div class="ac-name mt-1" style="margin-top:4px">${TP.Fmt.esc(u.name)}</div>
          </div>
        </section>

        <div class="vip-kpis">
          <div class="vip-kpi"><strong>${vip.exp.toLocaleString('en-IN')} EXP</strong><span>My experience</span></div>
          <div class="vip-kpi"><strong style="color:#fff">${vip.payoutDays} <small style="font-size:12px;color:var(--muted)">Days</small></strong><span>Payout time</span></div>
        </div>

        <div class="vip-note">VIP level demo rewards are settled on the 1st of every month · Bet ₹1 = 1 EXP</div>

        <div class="vip-carousel" id="vipCarousel">
          ${vip.tiers.map((t) => `
            <div class="vip-card v${t.level} ${t.level === sel.level ? 'selected' : ''}" data-vip-lv="${t.level}" role="button" tabindex="0">
              <div class="vip-card-top">
                <div class="vip-card-title"><span>♛ VIP${t.level}</span></div>
                <span class="vip-card-badge">${t.unlocked ? '✓ Achieved' : '🔒 Not open yet'}</span>
              </div>
              <div class="vip-card-sub">
                ${t.unlocked
                  ? `Dear VIP${t.level} ${t.name} player · Level maintenance`
                  : `Upgrading VIP${t.level} requires ${t.remaining.toLocaleString('en-IN')} EXP`}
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
            <strong style="font-size:14px">💎 VIP${sel.level} Benefits level</strong>
            <span class="badge ${sel.unlocked ? 'badge-green' : 'badge-blue'}">${sel.name}</span>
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
            <div class="vip-bmid"><strong>Safe Rate</strong><span>Daily demo interest rate in Safe</span></div>
            <span class="vip-btag">${sel.safeRate}%</span>
          </div>
          <div class="vip-brow">
            <span class="vip-bico">🪙</span>
            <div class="vip-bmid"><strong>Rebate rate</strong><span>Linked live to Activity Betting Rebate</span></div>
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
                <span>VIP${sel.level} one-time reward</span>
              </div>
              <button type="button" class="btn ${sel.canClaim ? 'btn-orange' : 'btn-ghost'} btn-sm w-full" id="vipClaimBtn" ${sel.canClaim ? '' : 'disabled'}>
                ${sel.claimed ? 'Received' : sel.canClaim ? `Claim ₹${sel.levelReward}` : 'Locked'}
              </button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art" style="background:linear-gradient(135deg,#f59e0b,#ea580c)">⭐</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Top-Up +${sel.depositBonusPct}%</strong>
                <span>Virtual demo bonus</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm w-full" data-go="account/deposit">Add Coins</button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art" style="background:linear-gradient(135deg,#10b981,#047857)">🔐</div>
            <div class="vip-mcard-body">
              <div>
                <strong>Safe ${sel.safeRate}%/day</strong>
                <span>Demo interest vault</span>
              </div>
              <button type="button" class="btn btn-green btn-sm w-full" data-go="account/safe">Open Safe</button>
            </div>
          </div>
          <div class="vip-mcard">
            <div class="vip-mcard-art" style="background:linear-gradient(135deg,#8b5cf6,#4c1d95)">🪙</div>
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
                <strong style="color:#5893ff;font-size:13px">Experience Bonus</strong>
                <div class="text-xs text-muted">${TP.Fmt.esc(e.game)} · ${TP.Fmt.dateTime(e.ts)}</div>
              </div>
              <strong class="text-green tabular text-sm">+${e.exp} EXP</strong>
            </div>
          </div>
        `).join('') : emptyState('Place a Win Go or Aviator bet to earn EXP (Bet ₹1 = 1 EXP).')}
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

  // ---------- 3. Virtual Top-Up (Deposit) ----------
  function renderDeposit(root) {
    const u = TP.API.getUser();
    const vip = TP.API.getVipInfo();
    const modes = [
      { id: 'instant', icon: '⚡', label: 'Instant', bonusPct: vip.currentTier.depositBonusPct },
      { id: 'quick', icon: '🎮', label: 'Quick Demo', bonusPct: 0 },
      { id: 'bonus', icon: '🎁', label: 'Bonus Pack', bonusPct: 5 }
    ];
    const activeMode = modes.find((m) => m.id === depMethod) || modes[0];
    const presets = [100, 300, 500, 700, 1000, 2000, 3000, 5000];
    const hist = TP.API.getDepositHistory();
    const previewBonus = Math.round(depAmount * (activeMode.bonusPct / 100) * 100) / 100;

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Virtual Top-Up', back: 'account' })}

        <section class="dep-bal-card">
          <div class="text-xs" style="opacity:0.88">👛 Virtual Main Balance</div>
          <div class="flex items-center gap-2 mt-1" style="margin-top:4px">
            <strong style="font-size:25px;font-weight:900" class="tabular">${TP.Fmt.money(u.balance)}</strong>
            <button type="button" class="icon-btn" id="depRefresh" aria-label="Refresh" style="width:28px;height:28px;font-size:14px">↻</button>
          </div>
          <div class="text-xs" style="opacity:0.8;margin-top:8px">DEMO COINS ONLY · **** ****</div>
        </section>

        <div class="dep-methods">
          ${modes.map((m) => `
            <button type="button" class="dep-meth-btn ${m.id === activeMode.id ? 'active' : ''}" data-dep-m="${m.id}">
              ${m.bonusPct > 0 ? `<span class="dep-bonus-tag">+${m.bonusPct}%</span>` : ''}
              <span style="font-size:22px">${m.icon}</span>
              <span>${m.label}</span>
            </button>
          `).join('')}
        </div>

        <div class="card mt-3 flex items-center justify-between" style="padding:10px 12px">
          <div class="flex items-center gap-2">
            <span style="font-size:18px">✨</span>
            <div>
              <div class="text-xs text-muted">Top-Up Mode</div>
              <strong class="text-sm">${activeMode.label}${activeMode.bonusPct > 0 ? ` (+${activeMode.bonusPct}% bonus)` : ''}</strong>
            </div>
          </div>
          <span class="badge badge-blue">✓ Auto-credit</span>
        </div>

        <section class="card mt-3">
          <strong class="text-sm">💳 Top-Up amount (Virtual)</strong>
          <div class="dep-presets">
            ${presets.map((p) => `
              <button type="button" class="dep-chip ${Number(depAmount) === p ? 'active' : ''}" data-dep-p="${p}">
                ₹${p >= 1000 ? `${p / 1000}K` : p}
              </button>
            `).join('')}
          </div>
          <div class="input-wrap mt-3">
            <span class="input-prefix">₹</span>
            <input type="number" id="depInput" value="${depAmount}" min="10" max="50000" placeholder="₹100.00 - ₹50,000.00">
            <button type="button" id="depClear" class="text-muted" style="padding:0 8px;font-size:16px" aria-label="Clear">×</button>
          </div>
        </section>

        <div class="dep-sticky-bar">
          <div>
            <div class="text-xs text-muted">Mode · ${activeMode.label}</div>
            <strong class="text-sm tabular text-gold" id="depPreviewTxt">${TP.Fmt.money(depAmount)}${previewBonus > 0 ? ` + ${TP.Fmt.money(previewBonus)}` : ''}</strong>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="depSubmit">Add Demo Coins</button>
        </div>

        <section class="card mt-3">
          <strong class="text-sm">📘 Demo Instructions</strong>
          <ul class="text-xs text-muted" style="margin:8px 0 0;padding-left:16px;line-height:1.6">
            <li>Coins added here are 100% virtual and non-redeemable.</li>
            <li>No real money, UPI, Paytm, bank card, or crypto transfer is used.</li>
            <li>Instant mode applies your VIP${vip.currentLevel} bonus (+${vip.currentTier.depositBonusPct}%).</li>
            <li>Your first virtual top-up also unlocks the 30% First Gift in Activity.</li>
          </ul>
        </section>

        <div class="sec-head mt-3">
          <div class="sec-title"><span class="sec-bar"></span><span>Top-Up history</span></div>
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

  // ---------- 4. Demo Vault / Withdraw History ----------
  function renderWithdraw(root) {
    const u = TP.API.getUser();
    const wag = TP.API.getWageringInfo();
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
          ${!wag.unlocked ? `
            <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(255,194,71,.08);border:1px solid rgba(255,194,71,.28);color:#ffc247;font-size:11.5px;margin-bottom:8px">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
              <span>Withdrawal unlocks at 5× deposit turnover (${TP.Fmt.money(wag.turnover)} / ${TP.Fmt.money(wag.required)} · ${wag.pct}%)</span>
            </div>
          ` : ''}
          <div class="flex gap-2">
            <div class="input-wrap" style="flex:1">
              <span class="input-prefix">₹</span>
              <input type="number" id="vlAmt" value="100" min="10">
            </div>
            <select id="vlDest" style="background:var(--bg-deep);border:1px solid var(--line-strong);border-radius:10px;color:#fff;padding:0 10px;font:inherit;font-size:12px">
              <option value="Demo Vault">Demo Vault</option>
              <option value="Saved Coins">Saved Coins</option>
            </select>
          </div>
          <button type="button" class="btn btn-orange btn-block mt-2" id="vlSubmit" style="display:flex;align-items:center;justify-content:center;gap:6px">
            ${wag.unlocked ? '' : '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'}
            <span>${wag.unlocked ? 'Move to Vault (Demo)' : 'Locked · Complete 5× Turnover'}</span>
          </button>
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
          <input type="date" id="vlDate" value="${vaultDate}" aria-label="Filter by date" style="flex:1;height:38px;background:var(--bg-card);border:1px solid var(--line);border-radius:10px;color:#fff;padding:0 10px;font:inherit;font-size:12px">
          ${vaultDate ? `<button type="button" class="btn btn-ghost btn-sm" id="vlDateClear">Clear</button>` : ''}
        </div>

        ${list.length ? list.map((r) => `
          <div class="ac-rec-card">
            <div class="ac-rec-head">
              <span class="ac-rec-badge red">Vault Transfer</span>
              <strong class="text-green text-xs">Completed</strong>
            </div>
            <div class="ac-rec-row"><span>Balance</span><strong class="text-gold">${TP.Fmt.money(r.amount)}</strong></div>
            <div class="ac-rec-row"><span>Type</span><strong>${TP.Fmt.esc(r.dest)}</strong></div>
            <div class="ac-rec-row"><span>Time</span><strong>${TP.Fmt.dateTime(r.ts)}</strong></div>
            <div class="ac-rec-row"><span>Order number</span><strong style="font-size:10.5px">${TP.Fmt.esc(r.orderNo)}<button type="button" class="ac-copy-btn" data-copy="${TP.Fmt.esc(r.orderNo)}" data-copy-label="Order copied">Copy</button></strong></div>
            <div class="ac-rec-row"><span>Ref</span><strong>${TP.Fmt.esc(r.ref)}</strong></div>
            <div class="ac-rec-row"><span>Remarks</span><strong>${TP.Fmt.esc(r.remarks || 'Demo virtual transfer')}</strong></div>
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

  // ---------- 5. Transaction History ----------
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
        ${TP.UI.topBar({ title: 'Transaction history', back: 'account' })}

        <div class="flex gap-2 mb-2">
          <select id="txTypeSel" aria-label="Filter transaction type" style="flex:1;height:38px;background:var(--bg-card);border:1px solid var(--line);border-radius:10px;color:#fff;padding:0 10px;font:inherit;font-size:12px">
            ${typeOptions.map(([v, lbl]) => `<option value="${v}" ${txTypeFilter === v ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
          <input type="date" id="txDateInp" value="${txDate}" aria-label="Filter date" style="flex:1;height:38px;background:var(--bg-card);border:1px solid var(--line);border-radius:10px;color:#fff;padding:0 10px;font:inherit;font-size:12px">
        </div>
        ${txDate ? `<button type="button" class="btn btn-ghost btn-sm mb-2" id="txDateClear">Clear Date Filter</button>` : ''}

        ${list.length ? list.map((t) => `
          <div class="ac-rec-card">
            <div style="font-size:13.5px;font-weight:800;color:#fff;margin-bottom:8px">${TP.Fmt.esc(t.label)}</div>
            <div style="background:rgba(10,18,44,0.45);border:1px solid rgba(154,174,224,0.12);border-radius:10px;padding:8px 10px">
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

  // ---------- 6. Demo Safe ----------
  function renderSafe(root) {
    const s = TP.API.getSafeInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Demo Safe', back: 'account' })}

        <section class="ac-bal-card" style="background:linear-gradient(145deg,#334155,#1e293b);border-color:rgba(255,197,77,0.45)">
          <div class="flex items-center justify-between">
            <span class="ac-bal-label">🔐 Safe Balance (VIP${s.vipLevel})</span>
            <span class="ac-safe-amt">${s.dailyRatePct}/day</span>
          </div>
          <div class="ac-bal-num mt-2" style="margin:6px 0">${TP.Fmt.money(s.safeBalance)}</div>
          <div class="grid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
            <div style="background:rgba(0,0,0,0.22);border-radius:10px;padding:8px">
              <div class="text-xs text-muted">Accrued (Demo)</div>
              <strong class="text-gold tabular text-sm">₹${s.accruedExact.toFixed(4)}</strong>
            </div>
            <div style="background:rgba(0,0,0,0.22);border-radius:10px;padding:8px">
              <div class="text-xs text-muted">Est. Daily Income</div>
              <strong class="text-green tabular text-sm">${TP.Fmt.money(s.perDay)}</strong>
            </div>
          </div>
          <button type="button" class="btn btn-orange btn-sm w-full mt-3" id="sfClaim" ${s.accrued >= 0.01 ? '' : 'disabled'}>
            ${s.accrued >= 0.01 ? `Claim ${TP.Fmt.money(s.accrued)} Interest` : 'Min ₹0.01 to Claim Interest'}
          </button>
        </section>

        <section class="card mt-3">
          <div class="flex items-center justify-between mb-2">
            <strong class="text-sm">Transfer Between Main & Safe</strong>
            <span class="text-xs text-muted">Main: <strong class="text-gold">${TP.Fmt.money(s.mainBalance)}</strong></span>
          </div>
          <div class="input-wrap">
            <span class="input-prefix">₹</span>
            <input type="number" id="sfAmt" value="100" min="10">
          </div>
          <div class="flex gap-2 mt-2">
            ${[100, 250, 500].map((v) => `<button type="button" class="ac-fchip" data-sf-q="${v}">₹${v}</button>`).join('')}
          </div>
          <div class="flex gap-2 mt-3">
            <button type="button" class="btn btn-green" style="flex:1" id="sfIn">Transfer In</button>
            <button type="button" class="btn btn-ghost" style="flex:1" id="sfOut">Transfer Out</button>
          </div>
          <p class="text-xs text-muted" style="margin:8px 0 0">Total demo interest earned: <strong>${TP.Fmt.money(s.totalEarned)}</strong> · Calculated every minute on virtual Safe balance.</p>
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
        TP.UI.toast('Transferred to Safe!', 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
    root.querySelector('#sfOut').addEventListener('click', () => {
      try {
        TP.API.safeTransferOut(Number(root.querySelector('#sfAmt').value) || 0);
        TP.Sound.coin();
        TP.UI.toast('Transferred back to Main Balance!', 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
    root.querySelector('#sfClaim').addEventListener('click', () => {
      try {
        const amt = TP.API.claimSafeInterest();
        TP.Sound.win();
        TP.UI.toast(`Claimed ${TP.Fmt.money(amt)} Safe demo interest!`, 'success');
        renderSafe(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
  }

  // ---------- 7. Wallet Overview ----------
  function renderWallet(root) {
    const s = TP.API.getSafeInfo();
    const total = Math.round((s.mainBalance + s.safeBalance) * 100) / 100;
    const mainPct = total > 0 ? Math.round((s.mainBalance / total) * 100) : 100;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Wallet', back: 'account' })}
        <section class="dep-bal-card text-center">
          <div class="text-xs" style="opacity:0.85">Total Virtual Balance</div>
          <div style="font-size:28px;font-weight:900;margin:6px 0" class="tabular">${TP.Fmt.money(total)}</div>
          <div class="vip-bar"><div class="vip-bar-fill" style="width:${mainPct}%"></div></div>
          <div class="vip-bar-meta"><span>Main: ${mainPct}%</span><span>Safe: ${100 - mainPct}%</span></div>
        </section>
        <div class="ac-hist-grid">
          <div class="card text-center"><div class="text-xs text-muted">Main Play Wallet</div><strong class="text-gold tabular" style="font-size:18px;display:block;margin-top:4px">${TP.Fmt.money(s.mainBalance)}</strong></div>
          <div class="card text-center"><div class="text-xs text-muted">Demo Safe</div><strong class="text-green tabular" style="font-size:18px;display:block;margin-top:4px">${TP.Fmt.money(s.safeBalance)}</strong></div>
        </div>
        <div class="ac-quick4 mt-3 card" style="padding:14px 10px">
          <button type="button" class="ac-qbtn" data-go="account/deposit"><span class="ac-qico dep">💰</span><span>Add Coins</span></button>
          <button type="button" class="ac-qbtn" data-go="account/withdraw"><span class="ac-qico wd">${TP.API.getWageringInfo().unlocked ? '🏦' : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ffc247" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'}</span><span>${TP.API.getWageringInfo().unlocked ? 'Demo Vault' : 'Locked'}</span></button>
          <button type="button" class="ac-qbtn" data-go="account/safe"><span class="ac-qico vip">🔐</span><span>Safe</span></button>
          <button type="button" class="ac-qbtn" data-go="account/transactions"><span class="ac-qico wallet">🧾</span><span>Records</span></button>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
  }

  // ---------- 8. Unified Game History ----------
  function renderGameHistory(root) {
    const all = TP.API.getUnifiedGameHistory();
    const list = all.filter((x) => histFilter === 'all' || x.game === histFilter);
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Game History', back: 'account' })}
        <div class="ac-filter-chips">
          ${[['all', 'All'], ['wingo', 'Win Go'], ['aviator', 'Aviator']].map(([k, lbl]) => `
            <button type="button" class="ac-fchip ${histFilter === k ? 'active' : ''}" data-hf="${k}">${lbl}</button>
          `).join('')}
        </div>
        ${list.length ? list.map((g) => `
          <div class="ac-rec-card">
            <div class="ac-rec-head">
              <span class="ac-rec-badge ${g.game === 'wingo' ? 'blue' : 'red'}">${TP.Fmt.esc(g.title)}</span>
              <strong class="text-xs ${g.status === 'win' ? 'text-green' : g.status === 'loss' ? 'text-red' : 'text-gold'}" style="text-transform:uppercase">${g.status}</strong>
            </div>
            <div class="ac-rec-row"><span>Selection</span><strong>${TP.Fmt.esc(g.detail)}</strong></div>
            <div class="ac-rec-row"><span>Stake</span><strong>${TP.Fmt.money(g.stake)}</strong></div>
            <div class="ac-rec-row"><span>Payout</span><strong class="${g.payout > 0 ? 'text-green' : 'text-muted'}">${g.payout > 0 ? `+${TP.Fmt.money(g.payout)}` : TP.Fmt.money(0)}</strong></div>
            <div class="ac-rec-row"><span>Outcome</span><strong>${TP.Fmt.esc(g.resultText)}</strong></div>
            <div class="ac-rec-row"><span>Time</span><strong>${TP.Fmt.dateTime(g.ts)}</strong></div>
          </div>
        `).join('') : emptyState('No Win Go or Aviator rounds played yet.')}
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-hf]').forEach((b) => {
      b.addEventListener('click', () => { histFilter = b.dataset.hf; renderGameHistory(root); });
    });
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
          <div class="ac-bal-num mt-1" style="margin:6px 0">${TP.Fmt.money(cur.turnover)}</div>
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
          <div class="ledger-row" style="margin-bottom:0"><span>Engine Mode</span><span class="badge ${TP.API.isLive ? 'badge-green' : 'badge-blue'}">${TP.API.isLive ? 'LIVE SERVER' : 'LOCAL DEMO'}</span></div>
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
        title: 'Reset Demo Account?',
        body: '<p class="text-sm text-muted">This resets your virtual balance back to ₹500.00, Safe balance to ₹0.00, and clears local demo bets/VIP rewards.</p>',
        foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="rsCancel">Cancel</button><button type="button" class="btn btn-red" style="flex:1.2" id="rsConfirm">Reset Now</button>`,
        onMount(d, close) {
          d.querySelector('#rsCancel').addEventListener('click', close);
          d.querySelector('#rsConfirm').addEventListener('click', () => {
            TP.API.resetDemoAccount();
            selectedVipLv = 1;
            TP.UI.toast('Demo account reset to ₹500.00', 'info');
            close();
            renderSettings(root);
          });
        }
      });
    });
  }

  function render(root, sub) {
    const s = String(sub || '').toLowerCase();
    if (s === 'vip') return renderVip(root);
    if (s === 'deposit') return renderDeposit(root);
    if (s === 'withdraw') return renderWithdraw(root);
    if (s === 'transactions') return renderTransactions(root);
    if (s === 'safe') return renderSafe(root);
    if (s === 'wallet') return renderWallet(root);
    if (s === 'history') return renderGameHistory(root);
    if (s === 'stats') return renderStats(root);
    if (s === 'settings') return renderSettings(root);
    return renderHub(root);
  }

  return { render };
})();
