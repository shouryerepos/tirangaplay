/* =====================================================================
   Tiranga Play · Win Go — App Shell, Shared UI, Screens & Router
   Single-game lobby using user-uploaded assets/wingo-card.jpg!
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

  // Light-dismiss pointerdown/pointerup fallback for browsers without <dialog closedby>
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const d of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOut = false;
      d.addEventListener('pointerdown', (e) => { pressedOut = outside(e, d); });
      d.addEventListener('pointerup', (e) => { if (pressedOut && outside(e, d)) d.close(); });
    }
  }

  const LOGO_SVG = `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="10" fill="#0d193f" stroke="rgba(255,255,255,0.2)"/>
    <circle cx="18" cy="18" r="10.5" fill="none" stroke="#ff8c24" stroke-width="3.2"/>
    <circle cx="18" cy="18" r="5" fill="#12c173"/>
    <circle cx="18" cy="18" r="2" fill="#fff"/>
  </svg>`;

  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = `tp-toast ${kind || 'info'}`;
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span>${TP.Fmt.esc(msg)}</span><button type="button" aria-label="Close" style="color:#fff;font-size:15px">×</button>`;
    while (toastRegion.children.length >= 3) toastRegion.firstElementChild.remove();
    toastRegion.appendChild(el);
    try { if (!toastRegion.matches(':popover-open')) toastRegion.showPopover(); } catch { /* fallback */ }
    if (live) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 15); }
    const rm = () => {
      el.remove();
      if (!toastRegion.children.length) {
        try { if (toastRegion.matches(':popover-open')) toastRegion.hidePopover(); } catch { /* */ }
      }
    };
    el.querySelector('button').addEventListener('click', rm);
    setTimeout(rm, 2800);
  }

  function openDialog({ title, body, foot, onMount }) {
    dlgTitle.textContent = title || 'Tiranga Play';
    dlgBody.innerHTML = body || '';
    if (foot) { dlgFoot.innerHTML = foot; dlgFoot.hidden = false; } else { dlgFoot.innerHTML = ''; dlgFoot.hidden = true; }
    if (dlg.open) dlg.close();
    dlg.showModal();
    if (onMount) onMount(dlg, () => dlg.close());
  }

  function topBar({ title, back, rightBadge }) {
    const user = TP.API.getUser();
    const syncCls = TP.API.isLive ? 'live' : '';
    const syncLbl = TP.API.isLive ? 'LIVE' : 'DEMO';
    const left = back
      ? `<button type="button" class="icon-btn" data-go="${back}" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg></button><strong style="font-size:15.5px;white-space:nowrap">${TP.Fmt.esc(title)}</strong>`
      : `<div class="wordmark">${LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>`;
    return `
      <header class="top-bar">
        <div class="tb-left">${left}</div>
        <div class="tb-right">
          ${rightBadge ? `<span class="sync-badge ${syncCls}" title="${TP.API.isLive ? 'Connected to live backend server' : 'Continuous wall-clock demo sync'}">${syncLbl}</span>` : ''}
          <button type="button" class="bal-pill" data-go="account"><span class="coin">₹</span><span data-bal>${TP.Fmt.money(user.balance)}</span></button>
        </div>
      </header>
    `;
  }

  function bindTopBar(root) {
    root.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        TP.Sound.tap();
        TP.App.go(el.dataset.go);
      });
    });
  }

  function openInfoDialog() {
    openDialog({
      title: 'Announcements & Sync Info',
      body: `
        <p class="text-sm mb-2">${TP.Fmt.esc(TP.API.getTicker())}</p>
        <div class="ledger-row"><span>Engine Mode</span><span class="badge ${TP.API.isLive ? 'badge-green' : 'badge-blue'}">${TP.API.isLive ? 'Live Server + DB' : 'Wall-Clock Demo'}</span></div>
        <div class="ledger-row"><span>Round Timers</span><strong class="text-gold">30s · 1m · 3m · 5m</strong></div>
        <div class="ledger-row"><span>Draw Commit</span><strong class="text-green">3s before reveal</strong></div>
        <p class="text-xs text-muted mt-2">Balls drop automatically on every UTC clock boundary without stopping. Results are computed randomly and revealed only when the countdown hits 00:00. Virtual demo coins only — no real-money payments.</p>
      `
    });
  }

  function openAddCoinsDialog() {
    openDialog({
      title: 'Add Virtual Coins (Demo)',
      body: `
        <p class="text-xs text-muted mb-2">Virtual, non-redeemable demo coins only. No real money or payment required.</p>
        <div class="field"><label class="field-label" for="acAmt">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="acAmt" value="500" min="10" max="50000" autofocus></div></div>
        <div class="field"><label class="field-label" for="acNote">Note (optional)</label><div class="input-wrap"><input type="text" id="acNote" placeholder="Demo top-up"></div></div>
      `,
      foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="acCancel">Cancel</button><button type="button" class="btn btn-green" style="flex:1.4" id="acSubmit">Add Coins</button>`,
      onMount(d, close) {
        d.querySelector('#acCancel').addEventListener('click', close);
        d.querySelector('#acSubmit').addEventListener('click', async () => {
          const btn = d.querySelector('#acSubmit');
          btn.disabled = true;
          try {
            const amt = Number(d.querySelector('#acAmt').value) || 0;
            const note = (d.querySelector('#acNote').value || '').trim();
            await TP.API.addDemoCoins(amt, note);
            TP.Sound.coin();
            toast(`Added ${TP.Fmt.money(amt)} virtual coins!`, 'success');
            close();
          } catch (err) {
            toast(err.message || 'Failed to add coins.', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      }
    });
  }

  function openVaultDialog() {
    openDialog({
      title: 'Demo Vault Transfer',
      body: `
        <p class="text-xs text-muted mb-2">Available virtual balance: <strong class="text-gold">${TP.Fmt.money(TP.API.getUser().balance)}</strong></p>
        <p class="text-xs text-muted mb-2">Moves virtual coins out of play balance into your local log (non-redeemable demo only).</p>
        <div class="field"><label class="field-label" for="dvAmt">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="dvAmt" value="100" min="10" autofocus></div></div>
        <div class="field"><label class="field-label" for="dvLbl">Label</label><div class="input-wrap"><input type="text" id="dvLbl" value="Demo Vault"></div></div>
      `,
      foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="dvCancel">Cancel</button><button type="button" class="btn btn-orange" style="flex:1.4" id="dvSubmit">Move to Vault</button>`,
      onMount(d, close) {
        d.querySelector('#dvCancel').addEventListener('click', close);
        d.querySelector('#dvSubmit').addEventListener('click', async () => {
          const btn = d.querySelector('#dvSubmit');
          btn.disabled = true;
          try {
            const amt = Number(d.querySelector('#dvAmt').value) || 0;
            const lbl = (d.querySelector('#dvLbl').value || '').trim() || 'Demo Vault';
            await TP.API.moveDemoVault(amt, lbl);
            toast(`Moved ${TP.Fmt.money(amt)} to Demo Vault!`, 'success');
            close();
          } catch (err) {
            toast(err.message || 'Transfer failed.', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      }
    });
  }

  return { LOGO_SVG, toast, openDialog, topBar, bindTopBar, openInfoDialog, openAddCoinsDialog, openVaultDialog };
})();

TP.App = (function () {
  const outlet = document.getElementById('screenOutlet');
  const nav = document.getElementById('bottomNav');
  let homeMounted = false;

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '').trim();
    const logged = TP.API.isLoggedIn();
    if (!logged && raw !== 'register') return 'login';
    if (raw === 'admin') {
      try { history.replaceState(null, '', logged ? '#home' : '#login'); } catch { /* */ }
      return logged ? 'home' : 'login';
    }
    return raw || (logged ? 'home' : 'login');
  }

  function renderLogin(root) {
    root.innerHTML = `
      <div class="screen no-nav">
        <div class="card mt-3" style="background:linear-gradient(155deg,#1d3580,#271f66);padding:22px 16px">
          <div class="wordmark">${TP.UI.LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>
          <h1 style="font-size:24px;font-weight:900;margin:12px 0 4px">Win Go Live</h1>
          <p class="text-sm text-muted" style="margin:0">Automatic 30s, 1m, 3m & 5m colour prediction rounds with virtual starting balance.</p>
        </div>
        <form class="card mt-3" id="loginForm">
          <div class="field"><label class="field-label" for="lgPhone">Mobile Number</label><div class="input-wrap"><span class="input-prefix">+91</span><input type="text" id="lgPhone" value="9876543210" autocomplete="tel"></div></div>
          <div class="field"><label class="field-label" for="lgPass">Password</label><div class="input-wrap"><input type="password" id="lgPass" value="123456" autocomplete="current-password"></div></div>
          <button type="submit" class="btn btn-primary btn-block" id="lgSubmit">Log In</button>
          <button type="button" class="btn btn-ghost btn-block mt-2" data-go="register">Create Account</button>
        </form>
        <div class="home-stats">
          <div class="hstat"><strong class="text-gold">1</strong><span>Game · Win Go</span></div>
          <div class="hstat"><strong class="text-green">4 Modes</strong><span>30s to 5m</span></div>
          <div class="hstat"><strong class="text-orange">₹500</strong><span>Virtual Start</span></div>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = root.querySelector('#lgSubmit');
      btn.disabled = true;
      try {
        await TP.API.login(root.querySelector('#lgPhone').value, root.querySelector('#lgPass').value);
        TP.Sound.coin();
        TP.UI.toast('Welcome to Win Go!', 'success');
        go('home');
      } catch (err) {
        TP.UI.toast(err.message || 'Login failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function renderRegister(root) {
    root.innerHTML = `
      <div class="screen no-nav">
        <div class="card mt-3" style="background:linear-gradient(155deg,#1d3580,#271f66);padding:20px 16px">
          <div class="wordmark">${TP.UI.LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>
          <h1 style="font-size:21px;font-weight:900;margin:10px 0 0">Create Demo Account</h1>
        </div>
        <form class="card mt-3" id="regForm">
          <div class="field"><label class="field-label" for="rgPhone">Phone</label><div class="input-wrap"><span class="input-prefix">+91</span><input type="text" id="rgPhone" value="9811223344"></div></div>
          <div class="field"><label class="field-label" for="rgName">Nickname</label><div class="input-wrap"><input type="text" id="rgName" placeholder="e.g. AARAV"></div></div>
          <div class="field"><label class="field-label" for="rgPass">Password</label><div class="input-wrap"><input type="password" id="rgPass" value="123456"></div></div>
          <button type="submit" class="btn btn-orange btn-block" id="rgSubmit">Register & Open Lobby</button>
          <button type="button" class="btn btn-ghost btn-block mt-2" data-go="login">Back to Login</button>
        </form>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#regForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = root.querySelector('#rgSubmit');
      btn.disabled = true;
      try {
        await TP.API.register({
          phone: root.querySelector('#rgPhone').value,
          name: root.querySelector('#rgName').value,
          password: root.querySelector('#rgPass').value
        });
        TP.Sound.win();
        go('home');
      } catch (err) {
        TP.UI.toast(err.message || 'Registration failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function renderHome(root) {
    homeMounted = true;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ rightBadge: true })}

        <section class="home-hero">
          <img src="assets/banner-wingo.jpg" alt="Win Go banner">
          <div class="home-hero-copy">
            <h1>WIN GO<br>LIVE ROUNDS</h1>
            <p>Auto-synced 30s, 1m, 3m & 5m rounds. Continuous draw engine.</p>
            <button type="button" class="btn btn-orange btn-sm" data-go="wingo/30">Play Win Go</button>
          </div>
        </section>

        <div class="notice-bar">
          <span aria-hidden="true" style="color:var(--orange)">📢</span>
          <div class="notice-marquee"><span class="notice-track">${TP.Fmt.esc(TP.API.getTicker())}</span></div>
          <button type="button" class="notice-detail" id="homeDetailBtn">Detail</button>
        </div>

        <div class="sec-head">
          <div class="sec-title"><span class="sec-bar"></span><span>Featured Game</span></div>
          <span class="badge badge-orange">4 Modes Inside</span>
        </div>

        <section class="wingo-showcase">
          <button type="button" class="wingo-art-btn" data-go="wingo/30" aria-label="Open Win Go">
            <img src="assets/wingo-card.jpg" alt="Win Go">
            <span class="wingo-art-tag">HOT</span>
          </button>
          <div class="wingo-show-info">
            <div>
              <h2>Win Go</h2>
              <div class="text-xs text-muted mt-1">Green/Red 2× · Violet 4.5× · Exact 9×</div>
              <div class="home-last5" id="homeLast5"></div>
            </div>
            <div class="wingo-mode-pills">
              ${TP_CONFIG.MODES.map((m) => `
                <button type="button" class="wm-pill" data-go="wingo/${m.id}">
                  <span>${m.short}</span>
                  <span data-hm-t="${m.id}">--:--</span>
                </button>
              `).join('')}
            </div>
          </div>
        </section>

        <div class="home-stats">
          <div class="hstat"><strong class="text-green">2× / 4.5×</strong><span>Colour / Violet</span></div>
          <div class="hstat"><strong class="text-gold">9×</strong><span>Exact Number</span></div>
          <div class="hstat"><strong class="text-orange">24/7</strong><span>Auto Draw</span></div>
        </div>

        <div class="sec-head">
          <div class="sec-title"><span class="sec-bar"></span><span>Included Features</span></div>
        </div>
        <div class="feature-list">
          <button type="button" class="list-tile" data-go="wingo/30"><span class="tile-icon">⏱</span><span class="tile-text"><strong>4 Continuous Timers</strong><span>30sec · 1Min · 3Min · 5Min synced automatically</span></span></button>
          <button type="button" class="list-tile" data-go="wingo/30"><span class="tile-icon green">📈</span><span class="tile-text"><strong>Game History & Trend Chart</strong><span>Paginated results + last-100 stats & SVG trend line</span></span></button>
          <button type="button" class="list-tile" data-go="wingo/30"><span class="tile-icon violet">🧾</span><span class="tile-text"><strong>My History & Bet Slip</strong><span>Unit × Quantity × X1–X100 bottom sheet + full Detail</span></span></button>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#homeDetailBtn').addEventListener('click', TP.UI.openInfoDialog);
    try {
      const snap = await TP.API.getState(30);
      const l5 = root.querySelector('#homeLast5');
      if (l5 && snap.last5) l5.innerHTML = snap.last5.map((r) => TP.WinGoUI.ballHTML(r.number, 'sm')).join('');
    } catch { /* ignore */ }
  }

  function renderActivity(root) {
    const act = TP.API.getActivity();
    const today = TP.Fmt.dateStamp();
    const claimed = act.lastCheckIn === today;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Activity', back: 'home', rightBadge: true })}
        <div class="card">
          <div class="flex items-center justify-between gap-2">
            <div><strong class="text-sm">Daily Check-In Bonus</strong><div class="text-xs text-muted">Streak: ${act.checkIns.length} day(s)</div></div>
            <button type="button" class="btn btn-orange btn-sm" id="actClaim" ${claimed ? 'disabled' : ''}>${claimed ? 'Claimed' : 'Claim +₹25'}</button>
          </div>
        </div>
        <div class="card">
          <strong class="text-sm">Redeem Demo Gift Code</strong>
          <div class="text-xs text-muted mb-2">TIRANGA50 · WINGO100 · WELCOME500</div>
          <div class="flex gap-2">
            <div class="input-wrap" style="flex:1"><input type="text" id="actCode" placeholder="Enter code" style="text-transform:uppercase"></div>
            <button type="button" class="btn btn-primary btn-sm" style="height:42px" id="actRedeem">Redeem</button>
          </div>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#actClaim').addEventListener('click', () => {
      try {
        TP.API.claimDailyCheckIn();
        TP.Sound.win();
        TP.UI.toast('+₹25 virtual bonus claimed!', 'success');
        renderActivity(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    });
    root.querySelector('#actRedeem').addEventListener('click', () => {
      try {
        const res = TP.API.redeemCode(root.querySelector('#actCode').value);
        TP.Sound.win();
        TP.UI.toast(`+${TP.Fmt.money(res.amount)} added!`, 'success');
        renderActivity(root);
      } catch (err) { TP.UI.toast(err.message, 'error'); }
    });
  }

  function renderPromotion(root) {
    const u = TP.API.getUser();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Promotion', back: 'home', rightBadge: true })}
        <div class="card text-center" style="background:linear-gradient(135deg,#2045b5,#6139d8)">
          <div class="text-xs" style="opacity:0.85">Demo Invite Code</div>
          <div style="font-size:26px;font-weight:900;margin:6px 0;color:var(--gold)">${TP.Fmt.esc(u.inviteCode)}</div>
          <button type="button" class="btn btn-orange btn-sm" id="prCopy">Copy Invite Code</button>
        </div>
        <div class="card mt-3">
          <strong class="text-sm">Virtual Rebate Preview</strong>
          <div class="ledger-row mt-2"><span>Tier 1 · Direct</span><strong class="text-green">0.85%</strong></div>
          <div class="ledger-row"><span>Tier 2 · Sub</span><strong class="text-green">0.45%</strong></div>
          <div class="ledger-row" style="margin-bottom:0"><span>Tier 3 · Team</span><strong class="text-green">0.25%</strong></div>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#prCopy').addEventListener('click', () => {
      try { navigator.clipboard.writeText(u.inviteCode); } catch { /* */ }
      TP.UI.toast('Invite code copied!', 'success');
    });
  }

  function renderAccount(root) {
    const u = TP.API.getUser();
    const txs = TP.API.getTransactions();
    const soundOn = TP.API.getSound();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Account', back: 'home', rightBadge: true })}
        <div class="card flex items-center gap-3">
          <img src="assets/avatar-user.jpg" alt="Player avatar" style="width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid var(--orange)">
          <div>
            <strong>${TP.Fmt.esc(u.name)} <span class="badge badge-blue">VIP${u.vip || 1}</span></strong>
            <div class="text-xs text-muted">UID ${TP.Fmt.esc(u.uid)} · ${TP.Fmt.esc(u.phone)}</div>
            <div class="text-gold font-black tabular" style="font-size:20px" data-bal>${TP.Fmt.money(u.balance)}</div>
          </div>
        </div>
        <div class="acct-grid">
          <button type="button" class="btn btn-green" id="acAdd">Add Coins</button>
          <button type="button" class="btn btn-orange" id="acVault">Demo Vault</button>
        </div>
        <div class="mt-3">
          <button type="button" class="list-tile" data-go="wingo/30"><span class="tile-icon">🎯</span><span class="tile-text"><strong>Play Win Go</strong><span>30s · 1m · 3m · 5m live rounds</span></span></button>
          <button type="button" class="list-tile" id="acTxs"><span class="tile-icon green">₹</span><span class="tile-text"><strong>Transactions</strong><span>${txs.length} entries</span></span></button>
          <button type="button" class="list-tile" id="acRules"><span class="tile-icon orange">ℹ</span><span class="tile-text"><strong>Rules & Sync Status</strong><span>${TP.API.isLive ? 'Live Render + Neon Server' : 'Continuous Wall-Clock Demo'}</span></span></button>
          <button type="button" class="list-tile" id="acSound"><span class="tile-icon violet">🔊</span><span class="tile-text"><strong>Sound Effects</strong><span>${soundOn ? 'Enabled' : 'Muted'}</span></span></button>
          <button type="button" class="list-tile" id="acLogout"><span class="tile-icon red">↪</span><span class="tile-text"><strong>Log Out</strong><span>Return to login</span></span></button>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#acAdd').addEventListener('click', TP.UI.openAddCoinsDialog);
    root.querySelector('#acVault').addEventListener('click', TP.UI.openVaultDialog);
    root.querySelector('#acRules').addEventListener('click', TP.WinGoUI.openRulesModal);
    root.querySelector('#acTxs').addEventListener('click', () => {
      TP.UI.openDialog({
        title: 'Transactions',
        body: txs.slice(0, 40).map((t) => `
          <div class="ledger-row">
            <div><strong class="text-sm">${TP.Fmt.esc(t.label)}</strong><div class="text-xs text-muted">${TP.Fmt.dateTime(t.ts)}</div></div>
            <strong class="${t.amount >= 0 ? 'text-green' : 'text-red'} tabular">${t.amount >= 0 ? '+' : ''}${TP.Fmt.money(t.amount)}</strong>
          </div>
        `).join('') || '<div class="text-muted text-center">No transactions yet.</div>'
      });
    });
    root.querySelector('#acSound').addEventListener('click', () => {
      TP.API.setSound(!soundOn);
      renderAccount(root);
    });
    root.querySelector('#acLogout').addEventListener('click', () => {
      TP.API.logout();
      go('login');
    });
  }

  function render() {
    const route = parseHash();
    const isAuth = route === 'login' || route === 'register';
    homeMounted = false;
    TP.WinGoUI.unmount();

    nav.hidden = isAuth;
    const navKey = route.startsWith('wingo') ? 'wingo' : route;
    nav.querySelectorAll('[data-nav]').forEach((el) => {
      if (el.dataset.nav === navKey) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    if (route === 'login') renderLogin(outlet);
    else if (route === 'register') renderRegister(outlet);
    else if (route === 'home') renderHome(outlet);
    else if (route === 'wingo' || route.startsWith('wingo/')) {
      const m = Number(route.split('/')[1]) || 30;
      TP.WinGoUI.render(outlet, m);
    } else if (route === 'activity') renderActivity(outlet);
    else if (route === 'promotion') renderPromotion(outlet);
    else if (route === 'account') renderAccount(outlet);
    else renderHome(outlet);

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function go(route) {
    const next = `#${route}`;
    if (location.hash !== next) location.hash = next;
    else render();
  }

  function init() {
    TP.WinGoUI.init();
    document.getElementById('navPlayWingo').addEventListener('click', () => { TP.Sound.tap(); go('wingo/30'); });
    window.addEventListener('hashchange', render);
    TP.API.onTick((snaps) => {
      if (homeMounted) {
        for (const m of TP_CONFIG.MODES) {
          const el = outlet.querySelector(`[data-hm-t="${m.id}"]`);
          if (el && snaps[m.id]) el.textContent = TP.Fmt.formatShortClock(snaps[m.id].secondsLeft);
        }
      }
    });
    TP.API.startSync();
    if (!location.hash) location.hash = `#${parseHash()}`;
    else render();
  }

  return { init, go, render };
})();

document.addEventListener('DOMContentLoaded', () => TP.App.init());
