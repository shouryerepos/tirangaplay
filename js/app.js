/* =====================================================================
   TirangaPlay — App Shell, Shared UI, Auth & Serial Lobby Router
   Win Go (30s–5m), Aviator & Lucky Jet with text-free tile art.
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

  const uxToast = document.getElementById('uxToast');
  const uxScrim = document.getElementById('uxScrim');
  const uxSheet = document.getElementById('uxSheet');
  const uxSheetTitle = document.getElementById('uxSheetTitle');
  const uxSheetBody = document.getElementById('uxSheetBody');
  let uxToastTimer = null;
  let sheetHideTimer = null;
  let balAnimRaf = null;
  let lastAnimatedBal = null;

  function haptic() {
    try {
      if (navigator.vibrate) navigator.vibrate(10);
    } catch { /* ignore */ }
  }

  function showToast(msg, kind) {
    if (uxToast) {
      uxToast.textContent = String(msg || '');
      uxToast.className = `toast show ${kind || ''}`.trim();
      if (uxToastTimer) clearTimeout(uxToastTimer);
      uxToastTimer = setTimeout(() => {
        uxToast.classList.remove('show');
      }, 1600);
    }
    if (live) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 15); }
  }

  function toast(msg, kind) {
    showToast(msg, kind);
  }

  function closeSheet(immediate) {
    if (sheetHideTimer) { clearTimeout(sheetHideTimer); sheetHideTimer = null; }
    if (uxSheet) uxSheet.classList.remove('open');
    if (uxScrim) uxScrim.classList.remove('open');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (immediate || reduced) {
      if (uxSheet) uxSheet.hidden = true;
      if (uxScrim) uxScrim.hidden = true;
    } else {
      sheetHideTimer = setTimeout(() => {
        if (uxSheet && !uxSheet.classList.contains('open')) uxSheet.hidden = true;
        if (uxScrim && !uxScrim.classList.contains('open')) uxScrim.hidden = true;
        sheetHideTimer = null;
      }, 220);
    }
  }

  function openSheet({ title, body, onMount }) {
    if (!uxSheet || !uxScrim) return;
    if (sheetHideTimer) { clearTimeout(sheetHideTimer); sheetHideTimer = null; }
    uxSheetTitle.textContent = title || 'TirangaPlay';
    uxSheetBody.innerHTML = body || '';
    uxScrim.hidden = false;
    uxSheet.hidden = false;
    void uxSheet.offsetHeight;
    uxScrim.classList.add('open');
    uxSheet.classList.add('open');
    if (onMount) onMount(uxSheet, () => closeSheet(false));
  }

  if (uxScrim) uxScrim.addEventListener('click', () => closeSheet(false));
  const uxSheetClose = document.getElementById('uxSheetClose');
  if (uxSheetClose) uxSheetClose.addEventListener('click', () => closeSheet(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && uxSheet && uxSheet.classList.contains('open')) closeSheet(false);
  });

  function animateBalance(nextBal) {
    const target = Number(nextBal) || 0;
    const els = document.querySelectorAll('[data-bal]');
    if (!els.length) { lastAnimatedBal = target; return; }
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lastAnimatedBal === null || reduced || Math.abs(target - lastAnimatedBal) < 0.01) {
      lastAnimatedBal = target;
      const txt = TP.Fmt.money(target);
      els.forEach((el) => { el.textContent = txt; });
      return;
    }
    if (balAnimRaf) cancelAnimationFrame(balAnimRaf);
    const startVal = lastAnimatedBal;
    const diff = target - startVal;
    const t0 = performance.now();
    const dur = 300;
    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = startVal + diff * eased;
      const txt = TP.Fmt.money(cur);
      document.querySelectorAll('[data-bal]').forEach((el) => { el.textContent = txt; });
      if (p < 1) {
        balAnimRaf = requestAnimationFrame(step);
      } else {
        lastAnimatedBal = target;
        balAnimRaf = null;
      }
    }
    balAnimRaf = requestAnimationFrame(step);
  }

  function openDialog({ title, body, foot, onMount }) {
    dlgTitle.textContent = title || 'TirangaPlay';
    dlgBody.innerHTML = body || '';
    if (foot) { dlgFoot.innerHTML = foot; dlgFoot.hidden = false; } else { dlgFoot.innerHTML = ''; dlgFoot.hidden = true; }
    if (dlg.open) dlg.close();
    dlg.showModal();
    if (onMount) onMount(dlg, () => dlg.close());
  }

  function balPillHTML(balance, showMode) {
    const syncCls = TP.API.isLive ? 'live' : '';
    const syncLbl = TP.API.isLive ? 'LIVE' : 'DEMO';
    return `<button type="button" class="bal-pill" data-go="account" aria-label="Account balance ${TP.Fmt.money(balance)}">${showMode ? `<span class="bal-mode ${syncCls}" title="${TP.API.isLive ? 'Connected to live backend server' : 'Continuous wall-clock demo sync'}">${syncLbl}</span>` : ''}<span class="coin">₹</span><span data-bal>${TP.Fmt.money(balance)}</span></button>`;
  }

  function topBar({ title, back, rightBadge }) {
    const user = TP.API.getUser();
    lastAnimatedBal = Number(user.balance) || 0;
    const left = back
      ? `<button type="button" class="icon-btn" data-go="${back}" aria-label="Back" style="min-width:44px;min-height:44px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg></button><strong style="font-size:15.5px;white-space:nowrap">${TP.Fmt.esc(title)}</strong>`
      : `<div class="wordmark">${LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>`;
    return `
      <header class="top-bar">
        <div class="tb-left">${left}</div>
        <div class="tb-right">
          ${balPillHTML(user.balance, rightBadge !== false)}
        </div>
      </header>
    `;
  }

  function bindTopBar(root) {
    root.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        haptic();
        TP.Sound.tap();
        TP.App.go(el.dataset.go);
      });
    });
  }

  function openInfoDialog() {
    openSheet({
      title: 'Announcements & Sync Info',
      body: `
        <p class="text-sm mb-2">${TP.Fmt.esc(TP.API.getTicker())}</p>
        <div class="ledger-row"><span>Engine Mode</span><span class="badge ${TP.API.isLive ? 'badge-green' : 'badge-blue'}">${TP.API.isLive ? 'Live Server + DB' : 'Wall-Clock Demo'}</span></div>
        <div class="ledger-row"><span>Round Timers</span><strong class="text-gold">30s · 1m · 3m · 5m</strong></div>
        <div class="ledger-row"><span>Draw Commit</span><strong class="text-green">3s before reveal</strong></div>
        <p class="text-xs text-muted mt-2">Virtual demo coins only — no real-money payments. All server draws use fair HMAC-SHA256 randomness.</p>
      `
    });
  }

  function openAddCoinsDialog() {
    openDialog({
      title: 'Add Virtual Coins (Demo)',
      body: `
        <p class="text-xs text-muted mb-2">Virtual, non-redeemable demo coins only. No real money or payment required.</p>
        <div class="field"><label class="field-label" for="acAmt">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="acAmt" inputmode="numeric" pattern="[0-9]*" value="500" min="10" max="50000" autofocus></div></div>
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
            showToast(`Added ${TP.Fmt.money(amt)} virtual coins!`, 'success');
            close();
          } catch (err) {
            showToast(err.message || 'Failed to add coins.', 'error');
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
        <div class="field"><label class="field-label" for="dvAmt">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="dvAmt" inputmode="numeric" pattern="[0-9]*" value="100" min="10" autofocus></div></div>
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
            showToast(`Moved ${TP.Fmt.money(amt)} to Demo Vault!`, 'success');
            close();
          } catch (err) {
            showToast(err.message || 'Transfer failed.', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      }
    });
  }

  return { LOGO_SVG, toast, showToast, openSheet, closeSheet, haptic, animateBalance, openDialog, balPillHTML, topBar, bindTopBar, openInfoDialog, openAddCoinsDialog, openVaultDialog };
})();

TP.App = (function () {
  const outlet = document.getElementById('screenOutlet');
  const nav = document.getElementById('bottomNav');
  let homeMounted = false;

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '').trim();
    const logged = TP.API.isLoggedIn();
    if (!logged && raw !== 'register' && raw !== 'reset') return 'login';
    if (raw === 'admin') {
      try { history.replaceState(null, '', logged ? '#home' : '#login'); } catch { /* */ }
      return logged ? 'home' : 'login';
    }
    return raw || (logged ? 'home' : 'login');
  }

  const MAIL_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v.4l-8 5.2-8-5.2V6Zm0 2.8V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.8l-7.45 4.84a1 1 0 0 1-1.1 0L4 8.8Z"/></svg>`;
  const SHIELD_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5.5v5.6c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9V5.5L12 2Zm-1 14.2-3.3-3.3 1.4-1.4 1.9 1.9 4.6-4.6 1.4 1.4-6 6Z"/></svg>`;
  const LOCK_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Zm2 9.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/></svg>`;
  const INVITE_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4ZM8 12a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm8 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4ZM8 14c-2.33 0-6 1.17-6 3.5V20h4v-2c0-1.5.75-2.75 2-3.7Z"/></svg>`;
  const EYE_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const BACK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" width="22" height="22"><path d="m15 18-6-6 6-6"/></svg>`;

  let clerkReadyPromise = null;
  let activeResendTimer = null;

  function clearAuthTimer() {
    if (activeResendTimer) { clearInterval(activeResendTimer); activeResendTimer = null; }
  }

  function hasClerk() {
    return Boolean(TP_CONFIG.CLERK_PUBLISHABLE_KEY && TP_CONFIG.CLERK_PUBLISHABLE_KEY.trim());
  }

  function loadClerk() {
    if (!hasClerk()) return Promise.resolve(null);
    if (window.Clerk && window.Clerk.loaded) return Promise.resolve(window.Clerk);
    if (clerkReadyPromise) return clerkReadyPromise;
    clerkReadyPromise = new Promise((resolve) => {
      const existing = document.querySelector('script[data-clerk-sdk]');
      const initClerk = async () => {
        try {
          if (window.Clerk) {
            await window.Clerk.load();
            return resolve(window.Clerk);
          }
        } catch { /* fallback to null */ }
        resolve(null);
      };
      if (existing) { existing.addEventListener('load', initClerk); return; }
      const s = document.createElement('script');
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.dataset.clerkSdk = '1';
      s.dataset.clerkPublishableKey = TP_CONFIG.CLERK_PUBLISHABLE_KEY.trim();
      s.src = 'https://cdn.jsdelivr.net/npm/@clerk/clerk-js@latest/dist/clerk.browser.js';
      s.onload = initClerk;
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
    return clerkReadyPromise;
  }

  function startResendCountdown(btn, seconds) {
    clearAuthTimer();
    let left = seconds || 60;
    btn.disabled = true;
    btn.textContent = `${left}s`;
    activeResendTimer = setInterval(() => {
      left--;
      if (!document.body.contains(btn)) { clearAuthTimer(); return; }
      if (left <= 0) {
        clearAuthTimer();
        btn.disabled = false;
        btn.textContent = btn.dataset.origLabel || 'Send';
      } else {
        btn.textContent = `${left}s`;
      }
    }, 1000);
  }

  function bindEyeToggles(root) {
    root.querySelectorAll('[data-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = root.querySelector(`#${btn.dataset.eye}`);
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    });
  }

  function openPrivacyDialog() {
    TP.UI.openDialog({
      title: 'Privacy Agreement (Demo)',
      body: `<p class="text-sm text-muted">TirangaPlay runs strictly with virtual, non-redeemable demo coins. Email sign-in, OTP verification, and password reset use Clerk when <code>CLERK_PUBLISHABLE_KEY</code> is configured, with an httpOnly session cookie from <code>tirangaplay-api</code>. No phone numbers or real-money payment details are collected.</p>`
    });
  }

  function renderLogin(root) {
    clearAuthTimer();
    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-topbar">
          <button type="button" class="icon-btn" id="authBackBtn" aria-label="Back">${BACK_SVG}</button>
          <div class="auth-brand">Tiranga<i>Play</i></div>
          <span style="width:34px"></span>
        </div>

        <h1 class="auth-hero-title">Log in</h1>
        <p class="auth-hero-sub">Sign in with your email and password to continue.</p>

        <form id="loginForm" novalidate>
          <label class="auth-label" for="lgEmail">${MAIL_ICO}<span>Email</span></label>
          <div class="auth-input-wrap">
            <input type="email" id="lgEmail" placeholder="Enter your email" autocomplete="email" required>
          </div>

          <label class="auth-label" for="lgPass">${LOCK_ICO}<span>Password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="lgPass" placeholder="Enter your password" autocomplete="current-password" required>
            <button type="button" class="auth-eye-btn" data-eye="lgPass" aria-label="Show password">${EYE_ICO}</button>
          </div>

          <div class="auth-forgot-row">
            <button type="button" class="auth-link-btn" data-go="reset">Forgot password?</button>
          </div>

          <button type="submit" class="auth-primary-btn" id="lgSubmitBtn">Log in</button>
          <button type="button" class="auth-outline-btn" data-go="register">Don't have an account? <strong>Register</strong></button>
        </form>

        <div class="auth-demo-strip">
          ${hasClerk()
            ? 'Secured by Clerk Email Auth &amp; OTP reset.<br>Virtual demo coins only — no real money.'
            : 'Demo mode: use any 6+ char password · Reset OTP <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live Clerk auth.'}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindEyeToggles(root);
    root.querySelector('#authBackBtn').addEventListener('click', () => {
      TP.UI.showToast('Log in with your email to open TirangaPlay.', 'info');
    });

    root.querySelector('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#lgEmail').value || '').trim().toLowerCase();
      const password = root.querySelector('#lgPass').value || '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        TP.UI.showToast('Please enter a valid email address.', 'error');
        return;
      }
      if (password.length < 6) {
        TP.UI.showToast('Password must be at least 6 characters.', 'error');
        return;
      }
      const btn = root.querySelector('#lgSubmitBtn');
      btn.disabled = true;
      try {
        let clerkJwt = null;
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (clerk && clerk.client) {
            const res = await clerk.client.signIn.create({ identifier: email, password });
            if (res.status !== 'complete') throw new Error('Additional verification required in Clerk.');
            await clerk.setActive({ session: res.createdSessionId });
            clerkJwt = await clerk.session.getToken();
          }
        }
        await TP.API.loginEmail(email, clerkJwt ? { clerkJwt } : undefined);
        TP.Sound.coin();
        TP.UI.showToast('Welcome to TirangaPlay!', 'success');
        go('home');
      } catch (err) {
        TP.UI.showToast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Invalid email or password.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function renderRegister(root) {
    clearAuthTimer();
    let clerkSignUpAttempt = null;
    let otpSent = false;

    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-topbar">
          <button type="button" class="icon-btn" data-go="login" aria-label="Back to login">${BACK_SVG}</button>
          <div class="auth-brand">Tiranga<i>Play</i></div>
          <span style="width:34px"></span>
        </div>

        <h1 class="auth-hero-title">Register</h1>
        <p class="auth-hero-sub">Create your account with email verification OTP and password.</p>

        <form id="regForm" novalidate>
          <label class="auth-label" for="rgEmail">${MAIL_ICO}<span>Email</span></label>
          <div class="auth-input-wrap">
            <input type="email" id="rgEmail" placeholder="Enter your email" autocomplete="email" required>
          </div>

          <label class="auth-label" for="rgOtp">${SHIELD_ICO}<span>Verification Code</span></label>
          <div class="auth-input-wrap">
            <input type="text" id="rgOtp" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="Enter 6-digit OTP">
            <button type="button" class="auth-send-btn" id="rgSendBtn" data-orig-label="Send">Send</button>
          </div>

          <label class="auth-label" for="rgPass">${LOCK_ICO}<span>Set password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rgPass" placeholder="Set password (min 6 chars)" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rgPass" aria-label="Show password">${EYE_ICO}</button>
          </div>

          <label class="auth-label" for="rgConfirm">${LOCK_ICO}<span>Confirm password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rgConfirm" placeholder="Confirm password" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rgConfirm" aria-label="Show password">${EYE_ICO}</button>
          </div>

          <label class="auth-label" for="rgInvite">${INVITE_ICO}<span>Invite code</span></label>
          <div class="auth-input-wrap">
            <input type="text" id="rgInvite" placeholder="Optional">
          </div>

          <label class="auth-agree">
            <input type="checkbox" id="rgAgree" checked>
            <span>I have read and agree <em id="rgPrivacyLink" role="button" tabindex="0">【Privacy Agreement】</em></span>
          </label>

          <button type="submit" class="auth-primary-btn" id="rgSubmit">Register</button>
          <button type="button" class="auth-outline-btn" data-go="login">I have an account <strong>Log in</strong></button>
        </form>

        <div class="auth-demo-strip">
          ${hasClerk()
            ? 'Email verification powered by Clerk OTP.<br>Virtual demo coins only — no real money.'
            : 'Demo mode: tap Send, then enter OTP <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live emails.'}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindEyeToggles(root);
    root.querySelector('#rgPrivacyLink').addEventListener('click', (e) => {
      e.preventDefault();
      openPrivacyDialog();
    });

    const sendBtn = root.querySelector('#rgSendBtn');
    sendBtn.addEventListener('click', async () => {
      const email = (root.querySelector('#rgEmail').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        TP.UI.showToast('Enter a valid email first.', 'error');
        return;
      }
      sendBtn.disabled = true;
      try {
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (clerk && clerk.client) {
            const password = root.querySelector('#rgPass').value || undefined;
            const su = await clerk.client.signUp.create({ emailAddress: email, ...(password ? { password } : {}) });
            await su.prepareEmailAddressVerification({ strategy: 'email_code' });
            clerkSignUpAttempt = su;
          }
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        TP.UI.showToast(hasClerk() ? `OTP sent to ${email}` : 'Demo OTP ready: enter 123456', 'info');
      } catch (err) {
        sendBtn.disabled = false;
        TP.UI.showToast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Could not send OTP.', 'error');
      }
    });

    root.querySelector('#regForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#rgEmail').value || '').trim().toLowerCase();
      const code = (root.querySelector('#rgOtp').value || '').trim();
      const pass = root.querySelector('#rgPass').value || '';
      const conf = root.querySelector('#rgConfirm').value || '';
      const inviteCode = (root.querySelector('#rgInvite').value || '').trim();
      const agreed = root.querySelector('#rgAgree').checked;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return TP.UI.showToast('Please enter a valid email.', 'error');
      if (!otpSent && hasClerk()) return TP.UI.showToast('Tap Send to receive your email OTP first.', 'error');
      if (code.length !== 6) return TP.UI.showToast('Enter the 6-digit verification code.', 'error');
      if (pass.length < 6) return TP.UI.showToast('Password must be at least 6 characters.', 'error');
      if (pass !== conf) return TP.UI.showToast('Passwords do not match.', 'error');
      if (!agreed) return TP.UI.showToast('Please accept the Privacy Agreement.', 'error');

      const btn = root.querySelector('#rgSubmit');
      btn.disabled = true;
      try {
        let clerkJwt = null;
        if (hasClerk() && clerkSignUpAttempt) {
          const res = await clerkSignUpAttempt.attemptEmailAddressVerification({ code });
          if (res.status !== 'complete') throw new Error('Email verification incomplete.');
          const clerk = await loadClerk();
          await clerk.setActive({ session: res.createdSessionId });
          clerkJwt = await clerk.session.getToken();
        } else if (code !== '123456') {
          throw new Error('Demo OTP code is 123456.');
        }
        clearAuthTimer();
        await TP.API.registerEmail({ email, inviteCode, clerkJwt });
        TP.Sound.win();
        TP.UI.showToast('Account created! Welcome to TirangaPlay.', 'success');
        go('home');
      } catch (err) {
        TP.UI.showToast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Registration failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function renderReset(root) {
    clearAuthTimer();
    let clerkResetAttempt = null;
    let otpSent = false;

    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-topbar">
          <button type="button" class="icon-btn" data-go="login" aria-label="Back to login">${BACK_SVG}</button>
          <div class="auth-brand">Tiranga<i>Play</i></div>
          <span style="width:34px"></span>
        </div>

        <h1 class="auth-hero-title">Reset password</h1>
        <p class="auth-hero-sub">Verify your email with a 6-digit OTP, then set a new password.</p>

        <form id="resetForm" novalidate>
          <label class="auth-label" for="rsEmail">${MAIL_ICO}<span>Email</span></label>
          <div class="auth-input-wrap">
            <input type="email" id="rsEmail" placeholder="Enter your email" autocomplete="email" required>
          </div>

          <label class="auth-label" for="rsOtp">${SHIELD_ICO}<span>Verification Code</span></label>
          <div class="auth-input-wrap">
            <input type="text" id="rsOtp" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="Enter 6-digit OTP">
            <button type="button" class="auth-send-btn" id="rsSendBtn" data-orig-label="Send OTP">Send OTP</button>
          </div>

          <label class="auth-label" for="rsPass">${LOCK_ICO}<span>New password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rsPass" placeholder="New password (min 6 chars)" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rsPass" aria-label="Show password">${EYE_ICO}</button>
          </div>

          <label class="auth-label" for="rsConfirm">${LOCK_ICO}<span>Confirm new password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rsConfirm" placeholder="Confirm new password" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rsConfirm" aria-label="Show password">${EYE_ICO}</button>
          </div>

          <button type="submit" class="auth-primary-btn" id="rsSubmit">Reset Password</button>
          <button type="button" class="auth-outline-btn" data-go="login">Back to <strong>Log in</strong></button>
        </form>

        <div class="auth-demo-strip">
          ${hasClerk()
            ? 'Password reset OTP delivered by Clerk.<br>Virtual demo coins only — no real money.'
            : 'Demo mode: tap Send OTP, then enter <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live reset emails.'}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindEyeToggles(root);

    const sendBtn = root.querySelector('#rsSendBtn');
    sendBtn.addEventListener('click', async () => {
      const email = (root.querySelector('#rsEmail').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        TP.UI.showToast('Enter a valid email first.', 'error');
        return;
      }
      sendBtn.disabled = true;
      try {
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (clerk && clerk.client) {
            clerkResetAttempt = await clerk.client.signIn.create({
              strategy: 'reset_password_email_code',
              identifier: email
            });
          }
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        TP.UI.showToast(hasClerk() ? `Reset OTP sent to ${email}` : 'Demo reset OTP ready: 123456', 'info');
      } catch (err) {
        sendBtn.disabled = false;
        TP.UI.showToast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Could not send reset OTP.', 'error');
      }
    });

    root.querySelector('#resetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#rsEmail').value || '').trim().toLowerCase();
      const code = (root.querySelector('#rsOtp').value || '').trim();
      const pass = root.querySelector('#rsPass').value || '';
      const conf = root.querySelector('#rsConfirm').value || '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return TP.UI.showToast('Please enter a valid email.', 'error');
      if (!otpSent && hasClerk()) return TP.UI.showToast('Tap Send OTP first.', 'error');
      if (code.length !== 6) return TP.UI.showToast('Enter the 6-digit OTP code.', 'error');
      if (pass.length < 6) return TP.UI.showToast('New password must be at least 6 characters.', 'error');
      if (pass !== conf) return TP.UI.showToast('Passwords do not match.', 'error');

      const btn = root.querySelector('#rsSubmit');
      btn.disabled = true;
      try {
        if (hasClerk() && clerkResetAttempt) {
          let res = await clerkResetAttempt.attemptFirstFactor({
            strategy: 'reset_password_email_code',
            code,
            password: pass
          });
          if (res.status === 'needs_new_password') {
            res = await clerkResetAttempt.resetPassword({ password: pass });
          }
          if (res.status !== 'complete') throw new Error('Could not complete password reset.');
          const clerk = await loadClerk();
          if (res.createdSessionId && clerk) {
            await clerk.setActive({ session: res.createdSessionId });
            const clerkJwt = await clerk.session.getToken();
            await TP.API.loginEmail(email, { clerkJwt });
            clearAuthTimer();
            TP.Sound.win();
            TP.UI.showToast('Password updated! Welcome back.', 'success');
            go('home');
            return;
          }
        } else if (code !== '123456') {
          throw new Error('Demo reset OTP is 123456.');
        }
        clearAuthTimer();
        TP.UI.showToast('Password reset complete! Please log in.', 'success');
        go('login');
      } catch (err) {
        TP.UI.showToast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Password reset failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  const PAGE_LOAD_SALT = Math.floor(Math.random() * 1000000);
  function seededPlayingCount(id) {
    let h = 2166136261 ^ PAGE_LOAD_SALT;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 200 + ((h >>> 0) % 791); // 200..990
  }

  const HOME_GAMES = [
    { id: 'wingo', title: 'WINGO', badge: 'Lottery', img: 'assets/wingo-art.jpg', alt: 'Win Go', href: '#wingo/30', cat: 'lottery', playing: seededPlayingCount('wingo'), rtp: '97.52%' },
    { id: 'aviator', title: 'AVIATOR', badge: 'Crash', img: 'assets/aviator-art.jpg', alt: 'Aviator', href: '#aviator', cat: 'crash', playing: seededPlayingCount('aviator'), rtp: '96.85%' },
    { id: 'luckyjet', title: 'LUCKY JET', badge: 'Crash', img: 'assets/luckyjet-art.jpg?v=20261231b', alt: 'Lucky Jet', href: '#luckyjet', cat: 'crash', playing: seededPlayingCount('luckyjet'), rtp: '97.00%' },
    { id: 'mines', title: 'MINES', badge: 'Original', img: 'assets/mines-art.jpg?v=20261231b', alt: 'Mines', href: '#mines', cat: 'originals', playing: seededPlayingCount('mines'), rtp: '96.28%' },
    { id: 'plinko', title: 'PLINKO', badge: 'Original', img: 'assets/plinko-art.jpg', alt: 'Plinko', href: '#plinko', cat: 'originals', playing: seededPlayingCount('plinko'), rtp: '99.00%' },
    { id: 'limbo', title: 'LIMBO', badge: 'Crash', img: 'assets/limbo-art.jpg', alt: 'Limbo', href: '#limbo', cat: 'crash', playing: seededPlayingCount('limbo'), rtp: '97.33%' }
  ];

  const FLAG_SVG = `<svg viewBox="0 0 26 17" width="26" height="17" aria-hidden="true">
    <rect width="26" height="5.67" y="0" fill="#ff9933"/>
    <rect width="26" height="5.67" y="5.66" fill="#ffffff"/>
    <rect width="26" height="5.67" y="11.33" fill="#138808"/>
    <circle cx="13" cy="8.5" r="2.1" fill="none" stroke="#000080" stroke-width="0.55"/>
    <circle cx="13" cy="8.5" r="0.55" fill="#000080"/>
  </svg>`;

  let activeHomeTab = 'popular';
  let homeSkeletonTimer = null;
  let currentRouteKey = '';
  const scrollPosByRoute = {};

  function skeletonCardsHTML() {
    return Array.from({ length: 6 }).map(() => `
      <div class="gcard-wrap" aria-hidden="true">
        <div class="skeleton"></div>
        <div class="skeleton-row" style="width:72%"></div>
        <div class="skeleton-row" style="width:100%;height:20px;margin-top:4px;border-radius:5px"></div>
      </div>
    `).join('');
  }

  function filteredGames(cat) {
    if (cat === 'popular') return HOME_GAMES;
    if (cat === 'casino') return HOME_GAMES.filter((g) => g.cat === 'crash' || g.cat === 'originals');
    return HOME_GAMES.filter((g) => g.cat === cat);
  }

  function gameCardsHTML(list, spanSingle) {
    if (!list.length) {
      return `
        <div class="home-empty">
          <strong>Coming soon</strong>
          <span>More titles are being added here. Play Win Go, Aviator, Lucky Jet, Mines, Plinko &amp; Limbo now!</span>
          <button type="button" class="btn btn-primary btn-sm mt-3" id="homeBackPopular">View Popular</button>
        </div>
      `;
    }
    const useSpan3 = Boolean(spanSingle && list.length === 1);
    return list.map((g) => `
      <div class="gcard-wrap${useSpan3 ? ' span3' : ''}">
        <a class="gcard${useSpan3 ? ' span3' : ''}" href="${g.href}" data-home-game="${g.id}">
          <img src="${g.img}" alt="${TP.Fmt.esc(g.alt)}">
          <span class="gbadge">${TP.Fmt.esc(g.badge)}</span>
          <span class="gtitle">${TP.Fmt.esc(g.title)}</span>
        </a>
        <span class="gplay"><i></i>${g.playing} playing</span>
        <span class="grtp"><b>RTP</b><b>${g.rtp}</b></span>
      </div>
    `).join('');
  }

  function homeSectionHTML({ key, title, list, jumpTab, horizontal, spanSingle }) {
    const actionAttr = jumpTab ? `data-jump-tab="${jumpTab}"` : `data-open-filter="1"`;
    const isSpan3 = Boolean(spanSingle && list.length === 1);
    const showArrows = horizontal && !isSpan3 && list.length > 3;
    const gridCls = horizontal && !isSpan3 ? 'grid-row' : 'grid';
    return `
      <div class="home-sec-wrap" data-sec="${key}">
        <section class="sec">
          <h2><span class="bar"></span>${TP.Fmt.esc(title)}</h2>
          <div class="sec-actions">
            <button type="button" class="all" ${actionAttr}>All ${list.length} ›</button>
            ${showArrows ? `
              <button type="button" class="sec-arr" data-slide-prev="${key}" aria-label="Scroll ${TP.Fmt.esc(title)} left">‹</button>
              <button type="button" class="sec-arr" data-slide-next="${key}" aria-label="Scroll ${TP.Fmt.esc(title)} right">›</button>
            ` : ''}
          </div>
        </section>
        <div class="${gridCls}" id="secRow_${key}">${gameCardsHTML(list, isSpan3)}</div>
      </div>
    `;
  }

  function renderHomeSections(root, cat) {
    const host = root.querySelector('#homeSectionsHost');
    if (!host) return;

    if (homeSkeletonTimer) { clearTimeout(homeSkeletonTimer); homeSkeletonTimer = null; }
    host.innerHTML = `
      <section class="sec">
        <h2><span class="bar"></span>${cat === 'popular' ? 'Popular' : cat === 'casino' ? 'Originals & Crash' : (cat.charAt(0).toUpperCase() + cat.slice(1))}</h2>
      </section>
      <div class="grid-row">${skeletonCardsHTML()}</div>
    `;

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    homeSkeletonTimer = setTimeout(() => {
      if (!homeMounted || !root.contains(host)) return;
      if (cat === 'popular') {
        host.innerHTML = [
          homeSectionHTML({ key: 'popular', title: 'Popular', list: HOME_GAMES, jumpTab: '', horizontal: true }),
          homeSectionHTML({ key: 'lottery', title: 'Lottery', list: filteredGames('lottery'), jumpTab: 'lottery', horizontal: false, spanSingle: true }),
          homeSectionHTML({ key: 'crash', title: 'Crash Games', list: HOME_GAMES.filter((g) => g.cat === 'crash'), jumpTab: 'casino', horizontal: true }),
          homeSectionHTML({ key: 'originals', title: 'Originals', list: HOME_GAMES.filter((g) => g.cat === 'originals'), jumpTab: 'casino', horizontal: true })
        ].join('');
      } else {
        const labels = { lottery: 'Lottery', casino: 'Originals & Crash', slots: 'Slots' };
        host.innerHTML = homeSectionHTML({
          key: cat,
          title: labels[cat] || 'Popular',
          list: filteredGames(cat),
          jumpTab: '',
          horizontal: false,
          spanSingle: cat === 'lottery'
        });
      }

      host.querySelectorAll('[data-home-game]').forEach((a) => {
        a.addEventListener('click', () => {
          TP.UI.haptic();
          TP.Sound.tap();
        });
      });
      host.querySelectorAll('[data-jump-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          TP.UI.haptic();
          TP.Sound.tap();
          activeHomeTab = btn.dataset.jumpTab;
          root.querySelectorAll('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.hcat === activeHomeTab));
          renderHomeSections(root, activeHomeTab);
        });
      });
      host.querySelectorAll('[data-open-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          TP.UI.haptic();
          openHomeFilterSheet();
        });
      });
      const slideBy = (key, dir) => {
        const row = host.querySelector(`#secRow_${key}`);
        if (!row) return;
        const step = Math.max(240, row.clientWidth);
        row.scrollBy({ left: dir * step, behavior: reduced ? 'auto' : 'smooth' });
      };
      host.querySelectorAll('[data-slide-prev]').forEach((btn) => {
        btn.addEventListener('click', () => { TP.UI.haptic(); slideBy(btn.dataset.slidePrev, -1); });
      });
      host.querySelectorAll('[data-slide-next]').forEach((btn) => {
        btn.addEventListener('click', () => { TP.UI.haptic(); slideBy(btn.dataset.slideNext, 1); });
      });
      const backPop = host.querySelector('#homeBackPopular');
      if (backPop) {
        backPop.addEventListener('click', () => {
          activeHomeTab = 'popular';
          root.querySelectorAll('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.hcat === 'popular'));
          renderHomeSections(root, 'popular');
        });
      }
    }, reduced ? 0 : 400);
  }

  function openHomeMenuSheet() {
    TP.UI.openSheet({
      title: 'TirangaPlay Menu',
      body: `
        <button type="button" class="sheet-item" data-sgo="wingo/30"><span>Win Go (30s–5m)</span><span class="text-gold">9×</span></button>
        <button type="button" class="sheet-item" data-sgo="aviator"><span>Aviator Crash</span><span class="text-green">96.85% RTP</span></button>
        <button type="button" class="sheet-item" data-sgo="luckyjet"><span>Lucky Jet Crash</span><span style="color:#c084fc">97.00% RTP</span></button>
        <button type="button" class="sheet-item" data-sgo="mines"><span>Mines (5×5)</span><span class="text-gold">96.28% RTP</span></button>
        <button type="button" class="sheet-item" data-sgo="plinko"><span>Plinko Pyramid</span><span class="text-green">99.00% RTP</span></button>
        <button type="button" class="sheet-item" data-sgo="limbo"><span>Limbo Multiplier</span><span style="color:#60a5fa">97.33% RTP</span></button>
        <button type="button" class="sheet-item" data-sgo="activity"><span>Activity &amp; Rebate</span><span>›</span></button>
        <button type="button" class="sheet-item" data-sgo="account"><span>Account &amp; Wallet</span><span>›</span></button>
      `,
      onMount(el, close) {
        el.querySelectorAll('[data-sgo]').forEach((btn) => {
          btn.addEventListener('click', () => {
            TP.UI.haptic();
            close();
            go(btn.dataset.sgo);
          });
        });
      }
    });
  }

  function openHomeFilterSheet() {
    TP.UI.openSheet({
      title: 'Game Categories',
      body: [
        ['popular', 'Popular Games', HOME_GAMES.length],
        ['lottery', 'Lottery (Win Go)', filteredGames('lottery').length],
        ['casino', 'Originals & Crash', filteredGames('casino').length],
        ['slots', 'Slots (Coming soon)', 0]
      ].map(([k, lbl, cnt]) => `
        <button type="button" class="sheet-item" data-fcat="${k}"><span>${lbl}</span><span class="badge badge-blue">${cnt}</span></button>
      `).join(''),
      onMount(el, close) {
        el.querySelectorAll('[data-fcat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            TP.UI.haptic();
            activeHomeTab = btn.dataset.fcat;
            outlet.querySelectorAll('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.hcat === activeHomeTab));
            renderHomeSections(outlet, activeHomeTab);
            close();
          });
        });
      }
    });
  }

  async function renderHome(root) {
    homeMounted = true;
    const user = TP.API.getUser();
    root.innerHTML = `
      <div class="screen">
        <header class="topbar">
          <div class="brand">Tiranga<i>Play</i></div>
          <div class="flag" aria-label="India">${FLAG_SVG}</div>
          ${TP.UI.balPillHTML(user.balance, true)}
          <button type="button" class="collapse" id="homeCollapseBtn" aria-label="Menu">≡</button>
        </header>

        <nav class="tabs" role="tablist" aria-label="Game categories">
          <button type="button" role="tab" class="tab ${activeHomeTab === 'popular' ? 'active' : ''}" data-hcat="popular"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/></svg><span>Popular</span></button>
          <button type="button" role="tab" class="tab ${activeHomeTab === 'lottery' ? 'active' : ''}" data-hcat="lottery"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 10v4M17 10v4"/></svg><span>Lottery</span></button>
          <button type="button" role="tab" class="tab ${activeHomeTab === 'casino' ? 'active' : ''}" data-hcat="casino"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/></svg><span>Casino</span></button>
          <button type="button" role="tab" class="tab ${activeHomeTab === 'slots' ? 'active' : ''}" data-hcat="slots"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14M6 12h1M11.5 12h1M17 12h1"/></svg><span>Slots</span></button>
        </nav>

        <div class="ticker">
          <span class="spk" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg></span>
          <div class="run">
            <p>TirangaPlay · Demo coins only</p>
            <p>Win Go · Mines · Plinko · Limbo</p>
          </div>
          <button type="button" class="detail" id="homeDetailBtn">Detail</button>
        </div>

        <div id="homeSectionsHost"></div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#homeCollapseBtn').addEventListener('click', () => { TP.UI.haptic(); openHomeMenuSheet(); });
    root.querySelector('#homeDetailBtn').addEventListener('click', () => { TP.UI.haptic(); TP.UI.openInfoDialog(); });
    root.querySelectorAll('.tabs .tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        TP.UI.haptic();
        TP.Sound.tap();
        activeHomeTab = btn.dataset.hcat;
        root.querySelectorAll('.tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.hcat === activeHomeTab));
        renderHomeSections(root, activeHomeTab);
      });
    });

    renderHomeSections(root, activeHomeTab);
  }

  function renderPromotion(root) {
    const u = TP.API.getUser();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Promotion', back: 'home', rightBadge: true })}
        <div class="card text-center" style="background:linear-gradient(135deg,#2045b5,#6139d8)">
          <div class="text-xs" style="opacity:0.85">Demo Invite Code</div>
          <div style="font-size:26px;font-weight:900;margin:6px 0;color:var(--gold)">${TP.Fmt.esc(u.inviteCode)}</div>
          <button type="button" class="btn btn-orange btn-sm" id="prCopy" style="min-height:44px;padding:0 18px">Copy Invite Code</button>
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
      TP.UI.haptic();
      try { navigator.clipboard.writeText(u.inviteCode); } catch { /* */ }
      TP.UI.showToast('Invite code copied!', 'success');
    });
  }

  function titleForRoute(route) {
    if (route === 'login') return 'Log in — TirangaPlay';
    if (route === 'register') return 'Register — TirangaPlay';
    if (route === 'reset') return 'Reset Password — TirangaPlay';
    if (route === 'home') return 'TirangaPlay — Popular Games';
    if (route.startsWith('wingo')) return 'Win Go — TirangaPlay';
    if (route === 'aviator') return 'Aviator — TirangaPlay';
    if (route === 'luckyjet') return 'Lucky Jet — TirangaPlay';
    if (route === 'mines') return 'Mines — TirangaPlay';
    if (route === 'plinko') return 'Plinko — TirangaPlay';
    if (route === 'limbo') return 'Limbo — TirangaPlay';
    if (route.startsWith('activity')) return 'Activity — TirangaPlay';
    if (route === 'promotion') return 'Promotion — TirangaPlay';
    if (route.startsWith('account')) return 'Account — TirangaPlay';
    return 'TirangaPlay';
  }

  function render() {
    if (currentRouteKey) {
      scrollPosByRoute[currentRouteKey] = window.scrollY || 0;
    }
    const route = parseHash();
    const isAuth = route === 'login' || route === 'register' || route === 'reset';
    homeMounted = false;
    if (homeSkeletonTimer) { clearTimeout(homeSkeletonTimer); homeSkeletonTimer = null; }
    clearAuthTimer();
    TP.UI.closeSheet(true);
    TP.WinGoUI.unmount();
    if (TP.AviatorUI) TP.AviatorUI.unmount();
    if (TP.LuckyJetUI) TP.LuckyJetUI.unmount();
    if (TP.MinesUI) TP.MinesUI.unmount();
    if (TP.PlinkoUI) TP.PlinkoUI.unmount();
    if (TP.LimboUI) TP.LimboUI.unmount();

    nav.hidden = isAuth;
    const isCrashWide = route === 'aviator' || route === 'luckyjet';
    const isArcade = route === 'mines' || route === 'plinko' || route === 'limbo';
    const isWinGo = route === 'wingo' || route.startsWith('wingo/');
    const shell = document.getElementById('appShell');
    if (shell) {
      shell.classList.toggle('wide-aviator', isCrashWide);
      shell.classList.toggle('wide-arcade', isArcade);
      shell.classList.toggle('narrow-wingo', isWinGo);
    }
    document.body.classList.toggle('route-auth', isAuth);
    document.body.classList.toggle('route-aviator', isCrashWide);
    document.body.classList.toggle('route-wingo', isWinGo);

    const navKey = isWinGo || isCrashWide || isArcade
      ? 'wingo'
      : route.startsWith('activity')
        ? 'activity'
        : route.startsWith('account')
          ? 'account'
          : route;
    nav.querySelectorAll('[data-nav]').forEach((el) => {
      const active = el.dataset.nav === navKey;
      el.classList.toggle('active', active);
      if (active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    document.title = titleForRoute(route);

    outlet.classList.remove('fade');
    void outlet.offsetWidth;
    outlet.classList.add('fade');

    if (route === 'login') renderLogin(outlet);
    else if (route === 'register') renderRegister(outlet);
    else if (route === 'reset') renderReset(outlet);
    else if (route === 'home') renderHome(outlet);
    else if (isWinGo) {
      const m = Number(route.split('/')[1]) || 30;
      TP.WinGoUI.render(outlet, m);
    } else if (route === 'aviator') {
      TP.AviatorUI.render(outlet);
    } else if (route === 'luckyjet') {
      TP.LuckyJetUI.render(outlet);
    } else if (route === 'mines') {
      TP.MinesUI.render(outlet);
    } else if (route === 'plinko') {
      TP.PlinkoUI.render(outlet);
    } else if (route === 'limbo') {
      TP.LimboUI.render(outlet);
    } else if (route === 'activity' || route.startsWith('activity/')) {
      TP.ActivityUI.render(outlet, route.split('/')[1] || '');
    } else if (route === 'promotion') renderPromotion(outlet);
    else if (route === 'account' || route.startsWith('account/')) {
      TP.AccountUI.render(outlet, route.split('/')[1] || '');
    } else renderHome(outlet);

    const restoreY = scrollPosByRoute[route] || 0;
    currentRouteKey = route;
    requestAnimationFrame(() => window.scrollTo({ top: restoreY, behavior: 'instant' }));
  }

  function go(route) {
    const next = `#${route}`;
    if (location.hash !== next) location.hash = next;
    else render();
  }

  function init() {
    TP.WinGoUI.init();
    document.getElementById('navPlayWingo').addEventListener('click', () => {
      TP.UI.haptic();
      TP.Sound.tap();
      go('wingo/30');
    });
    nav.querySelectorAll('a[data-nav]').forEach((el) => {
      el.addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); });
    });
    window.addEventListener('hashchange', render);
    TP.API.onWallet((bal) => TP.UI.animateBalance(bal));
    TP.API.startSync();
    if (!location.hash) location.hash = `#${parseHash()}`;
    else render();
  }

  return { init, go, render };
})();

document.addEventListener('DOMContentLoaded', () => TP.App.init());
