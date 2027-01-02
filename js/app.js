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
    if (TP_CONFIG.DEPOSITS_ENABLED === false) {
      openDialog({
        title: 'Deposits Paused',
        body: '<p class="text-sm text-muted">Deposits and free coin top-ups are currently disabled.</p>',
        foot: '<button type="button" class="btn btn-primary w-full" id="acClose">OK</button>',
        onMount(d, close) {
          d.querySelector('#acClose').addEventListener('click', close);
        }
      });
      return;
    }
    openDialog({
      title: 'Add Coins',
      body: `
        <p class="text-xs text-muted mb-2">Virtual, non-redeemable coins only. No real money or payment required.</p>
        <div class="field"><label class="field-label" for="acAmt">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="acAmt" inputmode="numeric" pattern="[0-9]*" value="100" min="10" max="50000" autofocus></div></div>
        <div class="field"><label class="field-label" for="acNote">Note (optional)</label><div class="input-wrap"><input type="text" id="acNote" placeholder="Top-up"></div></div>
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
            showToast(`Added ${TP.Fmt.money(amt)} coins!`, 'success');
            close();
          } catch (err) {
            showToast(err.message || 'Deposits are currently paused.', 'error');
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

  function getClerkDomain() {
    try {
      const pk = (TP_CONFIG.CLERK_PUBLISHABLE_KEY || '').trim();
      const b64 = pk.replace(/^pk_(test|live)_/, '');
      if (!b64) return '';
      return atob(b64).replace(/\$$/, '');
    } catch {
      return '';
    }
  }

  function loadClerk() {
    if (!hasClerk()) return Promise.resolve(null);
    if (window.Clerk && window.Clerk.loaded) return Promise.resolve(window.Clerk);
    if (clerkReadyPromise) return clerkReadyPromise;
    const pk = TP_CONFIG.CLERK_PUBLISHABLE_KEY.trim();
    const domain = getClerkDomain();
    const sources = [
      'https://cdn.jsdelivr.net/npm/@clerk/clerk-js@6/dist/clerk.browser.js',
      domain ? `https://${domain}/npm/@clerk/clerk-js@6.50.6/dist/clerk.browser.js` : ''
    ].filter(Boolean);

    clerkReadyPromise = new Promise((resolve) => {
      const trySrc = (idx) => {
        if (idx >= sources.length) {
          clerkReadyPromise = null;
          return resolve(null);
        }
        const s = document.createElement('script');
        s.async = true;
        s.crossOrigin = 'anonymous';
        s.dataset.clerkSdk = '1';
        s.dataset.clerkPublishableKey = pk;
        s.src = sources[idx];
        s.onload = async () => {
          try {
            if (window.Clerk) {
              await window.Clerk.load();
              return resolve(window.Clerk);
            }
          } catch { /* try next */ }
          if (s.parentNode) s.parentNode.removeChild(s);
          trySrc(idx + 1);
        };
        s.onerror = () => {
          if (s.parentNode) s.parentNode.removeChild(s);
          trySrc(idx + 1);
        };
        document.head.appendChild(s);
      };
      trySrc(0);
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
          <div id="lgStatus" style="font-size:11.5px;margin:2px 2px 10px;min-height:16px;color:#a9b3c1;"></div>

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
    const lgStatus = root.querySelector('#lgStatus');
    const setLgMsg = (msg, kind) => {
      if (!lgStatus) return;
      lgStatus.textContent = msg || '';
      lgStatus.style.color = kind === 'err' ? '#ff9b93' : kind === 'ok' ? '#7ee2a8' : '#a9b3c1';
    };

    root.querySelector('#authBackBtn').addEventListener('click', () => {
      TP.UI.showToast('Log in with your email to open TirangaPlay.', 'info');
    });

    root.querySelector('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#lgEmail').value || '').trim().toLowerCase();
      const password = root.querySelector('#lgPass').value || '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setLgMsg('Please enter a valid email address.', 'err');
        TP.UI.showToast('Please enter a valid email address.', 'error');
        return;
      }
      if (password.length < 6) {
        setLgMsg('Password must be at least 6 characters.', 'err');
        TP.UI.showToast('Password must be at least 6 characters.', 'error');
        return;
      }
      const btn = root.querySelector('#lgSubmitBtn');
      btn.disabled = true;
      setLgMsg(hasClerk() ? 'Signing in…' : '');
      try {
        let clerkJwt = null;
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (!clerk || !clerk.client) {
            throw new Error('Could not load Clerk login. Please check your connection and try again.');
          }
          if (clerk.session) {
            try { await clerk.signOut(); } catch { /* ignore */ }
          }
          let res;
          try {
            res = await clerk.client.signIn.create({ identifier: email, password });
          } catch (firstErr) {
            const code = firstErr && firstErr.errors && firstErr.errors[0] && firstErr.errors[0].code;
            if (code === 'session_exists') {
              await clerk.signOut().catch(() => {});
              res = await clerk.client.signIn.create({ identifier: email, password });
            } else {
              throw firstErr;
            }
          }
          if (res.status !== 'complete') {
            if (res.status === 'needs_client_trust' || res.status === 'needs_second_factor') {
              throw new Error('Additional email/device verification is required in Clerk.');
            }
            throw new Error('Additional verification required in Clerk.');
          }
          await clerk.setActive({ session: res.createdSessionId });
          clerkJwt = clerk.session ? await clerk.session.getToken() : null;
        }
        await TP.API.loginEmail(email, clerkJwt ? { clerkJwt } : undefined);
        TP.Sound.coin();
        TP.UI.showToast('Welcome to TirangaPlay!', 'success');
        go('home');
      } catch (err) {
        const msg = (err.errors && err.errors[0] && (err.errors[0].longMessage || err.errors[0].message)) || err.message || 'Invalid email or password.';
        setLgMsg(msg, 'err');
        TP.UI.showToast(msg, 'error');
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
            <input type="password" id="rgPass" placeholder="Set password (min 8 chars)" autocomplete="new-password">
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

    const pendingRef = (() => {
      try {
        const fromUrl = new URLSearchParams(location.search).get('ref');
        if (fromUrl) {
          const clean = fromUrl.trim().toUpperCase().slice(0, 20);
          localStorage.setItem('tp_pending_ref', clean);
          return clean;
        }
        return (localStorage.getItem('tp_pending_ref') || '').trim().toUpperCase();
      } catch { return ''; }
    })();
    const rgInvEl = root.querySelector('#rgInvite');
    if (rgInvEl && pendingRef && !rgInvEl.value) rgInvEl.value = pendingRef;

    const makeUsername = (email) => {
      const base = String(email || 'player').split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'player';
      const rand = Math.floor(1000 + Math.random() * 9000);
      return `${base}${rand}`;
    };

    const otpInputWrap = root.querySelector('#rgOtp').closest('.auth-input-wrap');
    const otpStatus = document.createElement('div');
    otpStatus.id = 'rgOtpStatus';
    otpStatus.style.cssText = 'font-size:11.5px;margin:4px 2px 8px;min-height:16px;color:#a9b3c1;';
    otpInputWrap.insertAdjacentElement('afterend', otpStatus);
    const setOtpMsg = (msg, kind) => {
      otpStatus.textContent = msg || '';
      otpStatus.style.color = kind === 'err' ? '#ff9b93' : kind === 'ok' ? '#7ee2a8' : '#a9b3c1';
    };

    const sendBtn = root.querySelector('#rgSendBtn');
    sendBtn.addEventListener('click', async () => {
      const email = (root.querySelector('#rgEmail').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setOtpMsg('Enter a valid email address first.', 'err');
        TP.UI.showToast('Enter a valid email first.', 'error');
        return;
      }
      sendBtn.disabled = true;
      setOtpMsg('Sending 6-digit OTP to your email…');
      try {
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (!clerk || !clerk.client) {
            throw new Error('Could not load Clerk OTP service. Please check your connection.');
          }
          if (clerk.session) {
            try { await clerk.signOut(); } catch { /* ignore */ }
          }
          if (
            clerkSignUpAttempt &&
            clerkSignUpAttempt._tpEmail === email &&
            clerkSignUpAttempt.status === 'missing_requirements'
          ) {
            await clerkSignUpAttempt.prepareEmailAddressVerification({ strategy: 'email_code' });
          } else {
            const password = root.querySelector('#rgPass').value || '';
            const username = makeUsername(email);
            const payload = { emailAddress: email, username };
            if (password.length >= 8) payload.password = password;
            let su;
            try {
              su = await clerk.client.signUp.create(payload);
            } catch (firstErr) {
              const code = firstErr && firstErr.errors && firstErr.errors[0] && firstErr.errors[0].code;
              if (code === 'session_exists') {
                await clerk.signOut().catch(() => {});
                su = await clerk.client.signUp.create(payload);
              } else {
                throw firstErr;
              }
            }
            await su.prepareEmailAddressVerification({ strategy: 'email_code' });
            clerkSignUpAttempt = su;
            clerkSignUpAttempt._tpUsername = username;
            clerkSignUpAttempt._tpEmail = email;
          }
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        const msg = hasClerk() ? `OTP sent to ${email}. Check Inbox & Spam.` : 'Demo OTP ready: enter 123456';
        setOtpMsg(msg, 'ok');
        TP.UI.showToast(msg, 'info');
      } catch (err) {
        sendBtn.disabled = false;
        const msg = (err.errors && err.errors[0] && (err.errors[0].longMessage || err.errors[0].message)) || err.message || 'Could not send OTP.';
        setOtpMsg(msg, 'err');
        TP.UI.showToast(msg, 'error');
      }
    });

    root.querySelector('#regForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#rgEmail').value || '').trim().toLowerCase();
      const code = (root.querySelector('#rgOtp').value || '').trim();
      const pass = root.querySelector('#rgPass').value || '';
      const conf = root.querySelector('#rgConfirm').value || '';
      const inviteCode = (root.querySelector('#rgInvite').value || '').trim().toUpperCase();
      const agreed = root.querySelector('#rgAgree').checked;

      const failVal = (m) => { setOtpMsg(m, 'err'); TP.UI.showToast(m, 'error'); };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failVal('Please enter a valid email.');
      if (!otpSent && hasClerk()) return failVal('Tap Send to receive your email OTP first.');
      if (hasClerk() && (!clerkSignUpAttempt || clerkSignUpAttempt._tpEmail !== email)) return failVal('Tap Send to receive an OTP for this email address.');
      if (code.length !== 6) return failVal('Enter the 6-digit verification code.');
      if (hasClerk() && pass.length < 8) return failVal('Password must be at least 8 characters.');
      if (!hasClerk() && pass.length < 6) return failVal('Password must be at least 6 characters.');
      if (pass !== conf) return failVal('Passwords do not match.');
      if (!agreed) return failVal('Please accept the Privacy Agreement.');

      const btn = root.querySelector('#rgSubmit');
      btn.disabled = true;
      try {
        let clerkJwt = null;
        if (hasClerk()) {
          if (!clerkSignUpAttempt) throw new Error('Tap Send to get your email verification OTP first.');
          const username = clerkSignUpAttempt._tpUsername || makeUsername(email);
          let res = await clerkSignUpAttempt.attemptEmailAddressVerification({ code });
          if (res.status === 'missing_requirements') {
            const patch = {};
            if (Array.isArray(res.missingFields) && res.missingFields.includes('password')) patch.password = pass;
            if (Array.isArray(res.missingFields) && res.missingFields.includes('username')) patch.username = username;
            if (Object.keys(patch).length) {
              res = await clerkSignUpAttempt.update(patch);
            }
          }
          if (res.status !== 'complete') {
            const missing = Array.isArray(res.missingFields) && res.missingFields.length ? ` (Missing: ${res.missingFields.join(', ')})` : '';
            throw new Error(`Email verification incomplete${missing}.`);
          }
          const clerk = await loadClerk();
          await clerk.setActive({ session: res.createdSessionId });
          clerkJwt = clerk.session ? await clerk.session.getToken() : null;
        } else if (code !== '123456') {
          throw new Error('Demo OTP code is 123456.');
        }
        clearAuthTimer();
        await TP.API.registerEmail({ email, inviteCode, clerkJwt });
        try { localStorage.removeItem('tp_pending_ref'); } catch { /* ignore */ }
        TP.Sound.win();
        TP.UI.showToast('Account created! Welcome to TirangaPlay.', 'success');
        go('home');
      } catch (err) {
        const msg = (err.errors && err.errors[0] && (err.errors[0].longMessage || err.errors[0].message)) || err.message || 'Registration failed.';
        setOtpMsg(msg, 'err');
        TP.UI.showToast(msg, 'error');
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
            <input type="password" id="rsPass" placeholder="New password (min 8 chars)" autocomplete="new-password">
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
            ? 'Password reset OTP delivered by TirangaPlay via Clerk.<br>Virtual demo coins only — no real money.'
            : 'Demo mode: tap Send OTP, then enter <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live reset emails.'}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    bindEyeToggles(root);

    const rsOtpWrap = root.querySelector('#rsOtp').closest('.auth-input-wrap');
    const rsOtpStatus = document.createElement('div');
    rsOtpStatus.id = 'rsOtpStatus';
    rsOtpStatus.style.cssText = 'font-size:11.5px;margin:4px 2px 8px;min-height:16px;color:#a9b3c1;';
    rsOtpWrap.insertAdjacentElement('afterend', rsOtpStatus);
    const setRsMsg = (msg, kind) => {
      rsOtpStatus.textContent = msg || '';
      rsOtpStatus.style.color = kind === 'err' ? '#ff9b93' : kind === 'ok' ? '#7ee2a8' : '#a9b3c1';
    };

    const sendBtn = root.querySelector('#rsSendBtn');
    sendBtn.addEventListener('click', async () => {
      const email = (root.querySelector('#rsEmail').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setRsMsg('Enter a valid email address first.', 'err');
        TP.UI.showToast('Enter a valid email first.', 'error');
        return;
      }
      sendBtn.disabled = true;
      setRsMsg('Sending reset OTP to your email…');
      try {
        if (hasClerk()) {
          const clerk = await loadClerk();
          if (!clerk || !clerk.client) {
            throw new Error('Could not load Clerk OTP service. Please check your connection.');
          }
          if (clerk.session) {
            try { await clerk.signOut(); } catch { /* ignore */ }
          }
          try {
            clerkResetAttempt = await clerk.client.signIn.create({
              strategy: 'reset_password_email_code',
              identifier: email
            });
          } catch (firstErr) {
            const code = firstErr && firstErr.errors && firstErr.errors[0] && firstErr.errors[0].code;
            if (code === 'session_exists') {
              await clerk.signOut().catch(() => {});
              clerkResetAttempt = await clerk.client.signIn.create({
                strategy: 'reset_password_email_code',
                identifier: email
              });
            } else {
              throw firstErr;
            }
          }
          clerkResetAttempt._tpEmail = email;
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        const msg = hasClerk() ? `Reset OTP sent to ${email}. Check Inbox & Spam.` : 'Demo reset OTP ready: 123456';
        setRsMsg(msg, 'ok');
        TP.UI.showToast(msg, 'info');
      } catch (err) {
        sendBtn.disabled = false;
        const msg = (err.errors && err.errors[0] && (err.errors[0].longMessage || err.errors[0].message)) || err.message || 'Could not send reset OTP.';
        setRsMsg(msg, 'err');
        TP.UI.showToast(msg, 'error');
      }
    });

    root.querySelector('#resetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (root.querySelector('#rsEmail').value || '').trim().toLowerCase();
      const code = (root.querySelector('#rsOtp').value || '').trim();
      const pass = root.querySelector('#rsPass').value || '';
      const conf = root.querySelector('#rsConfirm').value || '';

      const failVal = (m) => { setRsMsg(m, 'err'); TP.UI.showToast(m, 'error'); };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failVal('Please enter a valid email.');
      if (!otpSent && hasClerk()) return failVal('Tap Send OTP first.');
      if (hasClerk() && (!clerkResetAttempt || clerkResetAttempt._tpEmail !== email)) return failVal('Tap Send OTP for this email address first.');
      if (code.length !== 6) return failVal('Enter the 6-digit OTP code.');
      if (hasClerk() && pass.length < 8) return failVal('New password must be at least 8 characters.');
      if (!hasClerk() && pass.length < 6) return failVal('New password must be at least 6 characters.');
      if (pass !== conf) return failVal('Passwords do not match.');

      const btn = root.querySelector('#rsSubmit');
      btn.disabled = true;
      try {
        if (hasClerk()) {
          if (!clerkResetAttempt) throw new Error('Tap Send OTP first.');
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
            const clerkJwt = clerk.session ? await clerk.session.getToken() : null;
            await TP.API.loginEmail(email, clerkJwt ? { clerkJwt } : undefined);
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
        const msg = (err.errors && err.errors[0] && (err.errors[0].longMessage || err.errors[0].message)) || err.message || 'Password reset failed.';
        setRsMsg(msg, 'err');
        TP.UI.showToast(msg, 'error');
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

  const HOME_GAMES = (TP.GAMES || []).map((g) => ({
    ...g,
    id: g.slug,
    title: g.name.toUpperCase(),
    alt: g.name,
    playing: seededPlayingCount(g.slug)
  }));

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

  const CHEV_R_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const CHEV_L_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

  function skeletonCardsHTML() {
    return Array.from({ length: 4 }).map(() => `
      <div class="gcard-wrap" aria-hidden="true">
        <div class="skeleton"></div>
        <div class="skeleton-row" style="width:65%"></div>
      </div>
    `).join('');
  }

  function filteredGames(cat) {
    if (cat === 'popular') return HOME_GAMES;
    if (cat === 'lottery') return HOME_GAMES.filter((g) => g.family === 'lottery');
    if (cat === 'casino') return HOME_GAMES.filter((g) => g.family === 'table' || g.family === 'crash' || g.family === 'mines' || g.family === 'ladder');
    if (cat === 'slots') return HOME_GAMES.filter((g) => g.family === 'slots' || g.family === 'wheel');
    if (TP.FAMILIES && TP.FAMILIES[cat]) return HOME_GAMES.filter((g) => g.family === cat);
    return HOME_GAMES;
  }

  function gameCardsHTML(list) {
    if (!list.length) {
      return `
        <div class="home-empty">
          <strong>No games yet</strong>
          <span>Check Popular to view all available postered games.</span>
          <button type="button" class="btn btn-primary btn-sm mt-3" id="homeBackPopular">View Popular</button>
        </div>
      `;
    }
    return list.map((g) => {
      const artInner = g.art
        ? `<img src="${g.art}" alt="${TP.Fmt.esc(g.alt)}" loading="lazy">`
        : `<div class="gcard-emblem"><div class="gcard-emblem-ring">${TP.getGameIconSVG(g.icon)}</div></div>`;
      return `
        <div class="gcard-wrap" style="--fam:${g.accent || '#3d7bff'}">
          <a class="gcard card-1w" href="${g.href}" data-home-game="${g.slug}">
            ${artInner}
            <span class="prov">${TP.Fmt.esc(g.badge)}</span>
            <span class="name">${TP.Fmt.esc(g.title)}</span>
          </a>
          <span class="meta"><i></i><b>${g.playing}</b> playing</span>
        </div>
      `;
    }).join('');
  }

  function homeSectionHTML({ key, title, accent, list, allTarget, horizontal }) {
    const showArrows = horizontal && list.length > 3;
    const containerCls = horizontal ? 'row' : 'grid';
    return `
      <div class="home-sec-wrap" data-sec="${key}" style="--fam:${accent || '#3d7bff'}">
        <section class="sec">
          <button type="button" class="sec-title-btn" data-jump-tab="${allTarget || key}">
            <span>${TP.Fmt.esc(title)}</span>${CHEV_R_SVG}
          </button>
          ${showArrows ? `
            <div class="sec-actions">
              <button type="button" class="sec-arr" data-slide-prev="${key}" aria-label="Scroll ${TP.Fmt.esc(title)} left">${CHEV_L_SVG}</button>
              <button type="button" class="sec-arr" data-slide-next="${key}" aria-label="Scroll ${TP.Fmt.esc(title)} right">${CHEV_R_SVG}</button>
            </div>
          ` : (!horizontal ? `<button type="button" class="sec-back-pill" data-jump-tab="popular">All ${HOME_GAMES.length}</button>` : '')}
        </section>
        <div class="${containerCls}" id="secRow_${key}">${gameCardsHTML(list)}</div>
      </div>
    `;
  }

  function renderHomeSections(root, cat) {
    const host = root.querySelector('#homeSectionsHost');
    if (!host) return;

    if (homeSkeletonTimer) { clearTimeout(homeSkeletonTimer); homeSkeletonTimer = null; }
    host.innerHTML = `
      <section class="sec">
        <span class="sec-title-btn" style="opacity:.6">Loading games…</span>
      </section>
      <div class="row">${skeletonCardsHTML()}</div>
    `;

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    homeSkeletonTimer = setTimeout(() => {
      if (!homeMounted || !root.contains(host)) return;
      if (cat === 'popular') {
        const fams = ['crash', 'ladder', 'slots', 'mines', 'wheel', 'lottery', 'table'];
        host.innerHTML = fams.map((fk) => {
          const fm = TP.FAMILIES[fk];
          if (!fm) return '';
          const list = HOME_GAMES.filter((g) => g.family === fk);
          if (!list.length) return '';
          return homeSectionHTML({ key: fk, title: fm.title, accent: fm.accent, list, allTarget: fk, horizontal: true });
        }).join('');
      } else if (TP.FAMILIES && TP.FAMILIES[cat]) {
        const fm = TP.FAMILIES[cat];
        host.innerHTML = homeSectionHTML({ key: cat, title: fm.title, accent: fm.accent, list: filteredGames(cat), allTarget: 'popular', horizontal: false });
      } else {
        const labels = { lottery: 'Lottery', casino: 'Crash · Ladder · Mines', slots: 'Slots & Wheel' };
        host.innerHTML = homeSectionHTML({
          key: cat,
          title: labels[cat] || `All ${HOME_GAMES.length} Games`,
          accent: cat === 'slots' ? '#f59e0b' : cat === 'casino' ? '#ff8a1f' : '#3d7bff',
          list: filteredGames(cat),
          allTarget: 'popular',
          horizontal: false
        });
      }

      host.querySelectorAll('[data-home-game]').forEach((a) => {
        a.addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); });
      });
      host.querySelectorAll('[data-jump-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          TP.UI.haptic();
          TP.Sound.tap();
          activeHomeTab = btn.dataset.jumpTab;
          root.querySelectorAll('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.hcat === activeHomeTab));
          renderHomeSections(root, activeHomeTab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
      const slideBy = (key, dir) => {
        const row = host.querySelector(`#secRow_${key}`);
        if (!row) return;
        row.scrollBy({ left: dir * 240, behavior: reduced ? 'auto' : 'smooth' });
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
    }, reduced ? 0 : 280);
  }

  function openHomeMenuSheet() {
    const famEntries = [['popular', `All Games`, HOME_GAMES.length]];
    ['crash', 'ladder', 'slots', 'mines', 'wheel', 'lottery', 'table'].forEach((fk) => {
      const cnt = HOME_GAMES.filter((g) => g.family === fk).length;
      if (cnt > 0 && TP.FAMILIES[fk]) famEntries.push([fk, TP.FAMILIES[fk].title, cnt]);
    });
    TP.UI.openSheet({
      title: `TirangaPlay — ${HOME_GAMES.length} Games`,
      body: famEntries.map(([k, lbl, cnt]) => `
        <button type="button" class="sheet-item" data-fcat="${k}"><span>${lbl}</span><span class="badge badge-blue">${cnt}</span></button>
      `).join(''),
      onMount(el, close) {
        el.querySelectorAll('[data-fcat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            TP.UI.haptic();
            activeHomeTab = btn.dataset.fcat;
            close();
            if (parseHash() !== 'home') go('home');
            else renderHomeSections(outlet, activeHomeTab);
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
          <button type="button" role="tab" class="tab ${activeHomeTab === 'slots' ? 'active' : ''}" data-hcat="slots"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h2v3H9zM13 9h2v3h-2zM9 15h6"/></svg><span>Slots</span></button>
        </nav>

        <div class="ticker">
          <span class="spk" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg></span>
          <div class="run">
            <p>Chicken Road 2 · Roll Dog Roll · Rocket Queen</p>
            <p>Aviator · Lucky Jet · Mines · Plinko · Limbo · Win Go</p>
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
    if (route === 'home') return `TirangaPlay — ${HOME_GAMES.length} Games`;
    if (route.startsWith('play/')) {
      const g = TP.getGameBySlug(route.split('/')[1]);
      return g ? `${g.name} — TirangaPlay` : 'TirangaPlay';
    }
    if (route.startsWith('wingo')) return 'Win Go — TirangaPlay';
    if (route === 'aviator') return 'Aviator — TirangaPlay';
    if (route === 'luckyjet') return 'Lucky Jet — TirangaPlay';
    if (route === 'rocketqueen') return 'Rocket Queen — TirangaPlay';
    if (route === 'chickenroad2') return 'Chicken Road 2 — TirangaPlay';
    if (route === 'rolldogroll') return 'Roll Dog Roll — TirangaPlay';
    if (route === 'dice') return 'Dice — TirangaPlay';
    if (route === 'trade') return 'Trade Chart — TirangaPlay';
    if (route === 'mines') return 'Mines — TirangaPlay';
    if (route === 'plinko') return 'Plinko — TirangaPlay';
    if (route === 'limbo') return 'Limbo — TirangaPlay';
    if (route === 'double') return 'DOUBLE — TirangaPlay';
    if (route.startsWith('activity')) return 'Rewards — TirangaPlay';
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
    const isDouble = route === 'double';
    homeMounted = false;
    if (homeSkeletonTimer) { clearTimeout(homeSkeletonTimer); homeSkeletonTimer = null; }
    clearAuthTimer();
    TP.UI.closeSheet(true);
    TP.WinGoUI.unmount();
    if (TP.AviatorUI) TP.AviatorUI.unmount();
    if (TP.LuckyJetUI) TP.LuckyJetUI.unmount();
    if (TP.RocketQueenUI) TP.RocketQueenUI.unmount();
    if (TP.ChickenRoad2UI) TP.ChickenRoad2UI.unmount();
    if (TP.RollDogRollUI) TP.RollDogRollUI.unmount();
    if (TP.DiceUI) TP.DiceUI.unmount();
    if (TP.TradeUI) TP.TradeUI.unmount();
    if (TP.MinesUI) TP.MinesUI.unmount();
    if (TP.PlinkoUI) TP.PlinkoUI.unmount();
    if (TP.LimboUI) TP.LimboUI.unmount();
    if (TP.DoubleUI) TP.DoubleUI.unmount();
    if (TP.Engines) TP.Engines.unmount();

    nav.hidden = isAuth || isDouble;
    const isCrashWide = route === 'aviator' || route === 'luckyjet' || route === 'rocketqueen';
    const isArcade = route === 'mines' || route === 'plinko' || route === 'limbo' || route === 'dice' || route === 'trade' || route === 'chickenroad2' || route === 'rolldogroll' || route.startsWith('play/');
    const isWinGo = route === 'wingo' || route.startsWith('wingo/');
    const shell = document.getElementById('appShell');
    if (shell) {
      shell.classList.toggle('wide-aviator', isCrashWide);
      shell.classList.toggle('wide-arcade', isArcade);
      shell.classList.toggle('narrow-wingo', isWinGo);
    }
    document.body.classList.toggle('route-auth', isAuth);
    document.body.classList.toggle('route-double', isDouble);
    document.body.classList.toggle('route-aviator', isCrashWide);
    document.body.classList.toggle('route-wingo', isWinGo);

    const navKey = isWinGo || isCrashWide || isArcade || isDouble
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
    else if (route.startsWith('play/')) {
      TP.Engines.render(outlet, route.split('/')[1]);
    } else if (isWinGo) {
      const m = Number(route.split('/')[1]) || 30;
      TP.WinGoUI.render(outlet, m);
    } else if (route === 'aviator') {
      TP.AviatorUI.render(outlet);
    } else if (route === 'luckyjet') {
      TP.LuckyJetUI.render(outlet);
    } else if (route === 'rocketqueen') {
      TP.RocketQueenUI.render(outlet);
    } else if (route === 'chickenroad2') {
      TP.ChickenRoad2UI.render(outlet);
    } else if (route === 'rolldogroll') {
      TP.RollDogRollUI.render(outlet);
    } else if (route === 'dice') {
      TP.DiceUI.render(outlet);
    } else if (route === 'trade') {
      TP.TradeUI.render(outlet);
    } else if (route === 'mines') {
      TP.MinesUI.render(outlet);
    } else if (route === 'plinko') {
      TP.PlinkoUI.render(outlet);
    } else if (route === 'limbo') {
      TP.LimboUI.render(outlet);
    } else if (route === 'double') {
      if (TP.DoubleUI) TP.DoubleUI.render(outlet);
      else renderHome(outlet);
    } else if (route === 'activity' || route.startsWith('activity/')) {
      TP.ActivityUI.render(outlet, route.split('/')[1] || '');
    } else if (route === 'promotion') {
      if (TP.PromotionUI) TP.PromotionUI.render(outlet);
      else renderPromotion(outlet);
    } else if (route === 'admin') {
      if (TP.AdminUI) TP.AdminUI.render(outlet);
      else renderHome(outlet);
    } else if (route === 'account' || route.startsWith('account/')) {
      TP.AccountUI.render(outlet, route.split('/').slice(1).join('/') || '');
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
