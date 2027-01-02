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

  // Keep the native modal open through pointerup. Otherwise Android can
  // retarget the synthesized click to the control beneath the backdrop.
  for (const dialog of document.querySelectorAll('dialog[data-light-dismiss]')) {
    const outside = event => {
      const r = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < r.left || event.clientX >= r.right ||
        event.clientY < r.top || event.clientY >= r.bottom);
    };
    let backdropPress = false;
    dialog.addEventListener('pointerdown', event => {
      backdropPress = event.isPrimary && event.button === 0 && outside(event);
    });
    dialog.addEventListener('pointercancel', () => { backdropPress = false; });
    dialog.addEventListener('close', () => { backdropPress = false; });
    dialog.addEventListener('click', event => {
      const dismiss = backdropPress && outside(event);
      backdropPress = false;
      if (!dismiss) return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
    }, true);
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
    const syncLbl = TP.API.isLive ? 'LIVE' : '';
    return `<button type="button" class="bal-pill" data-go="account" aria-label="Account balance ${TP.Fmt.money(balance)}">${showMode && syncLbl ? `<span class="bal-mode ${syncCls}" title="Connected to live backend server">${syncLbl}</span>` : ''}<span class="balance">₹</span><span data-bal>${TP.Fmt.money(balance)}</span></button>`;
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
        <div class="ledger-row"><span>Engine Mode</span><span class="badge ${TP.API.isLive ? 'badge-green' : 'badge-blue'}">${TP.API.isLive ? 'Live Server + DB' : 'Wall-Clock Sync'}</span></div>
        <div class="ledger-row"><span>Round Timers</span><strong class="text-gold">30s · 1m · 3m · 5m</strong></div>
        <div class="ledger-row"><span>Draw Commit</span><strong class="text-green">3s before reveal</strong></div>
        <p class="text-xs text-muted mt-2">All server draws use fair HMAC-SHA256 randomness.</p>
      `
    });
  }

  function openDepositScreen() {
    TP.App.go('account/deposit');
  }

  function openVaultDialog() {
    TP.App.go('account/withdraw');
  }

  return { LOGO_SVG, toast, showToast, openSheet, closeSheet, haptic, animateBalance, openDialog, balPillHTML, topBar, bindTopBar, openInfoDialog, openDepositScreen, openVaultDialog };
})();

TP.App = (function () {
  const outlet = document.getElementById('screenOutlet');
  const nav = document.getElementById('bottomNav');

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
          trySrc(idx + 1);
        };
        s.onerror = () => trySrc(idx + 1);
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
      title: 'Privacy Agreement',
      body: `<p class="text-sm text-muted">Email sign-in, OTP verification, and password reset use Clerk when <code>CLERK_PUBLISHABLE_KEY</code> is configured, with an httpOnly session cookie from <code>tirangaplay-api</code>.</p>`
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

        <div class="auth-info-strip">
          ${hasClerk()
            ? 'Secured by Clerk Email Auth &amp; OTP reset.'
            : 'Preview mode: use any 6+ char password · Reset OTP <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live Clerk auth.'}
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
          if (res.status !== 'complete') throw new Error('Additional verification required in Clerk.');
          await clerk.setActive({ session: res.createdSessionId });
          clerkJwt = await clerk.session.getToken();
        }
        await TP.API.loginEmail(email, clerkJwt ? { clerkJwt } : undefined);
        TP.Sound.balance();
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

        <div class="auth-info-strip">
          ${hasClerk()
            ? 'Email verification powered by Clerk OTP.'
            : 'Preview mode: tap Send, then enter OTP <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live emails.'}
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
          const password = root.querySelector('#rgPass').value || '';
          const username = makeUsername(email);
          const payload = { emailAddress: email, username };
          if (password.length >= 8) payload.password = password;
          const su = await clerk.client.signUp.create(payload);
          await su.prepareEmailAddressVerification({ strategy: 'email_code' });
          clerkSignUpAttempt = su;
          clerkSignUpAttempt._tpUsername = username;
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        const msg = hasClerk() ? `OTP sent to ${email}. Check Inbox & Spam.` : 'Preview OTP ready: enter 123456';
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

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return TP.UI.showToast('Please enter a valid email.', 'error');
      if (!otpSent && hasClerk()) return TP.UI.showToast('Tap Send to receive your email OTP first.', 'error');
      if (code.length !== 6) return TP.UI.showToast('Enter the 6-digit verification code.', 'error');
      if (hasClerk() && pass.length < 8) return TP.UI.showToast('Password must be at least 8 characters.', 'error');
      if (!hasClerk() && pass.length < 6) return TP.UI.showToast('Password must be at least 6 characters.', 'error');
      if (pass !== conf) return TP.UI.showToast('Passwords do not match.', 'error');
      if (!agreed) return TP.UI.showToast('Please accept the Privacy Agreement.', 'error');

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
          clerkJwt = await clerk.session.getToken();
        } else if (code !== '123456') {
          throw new Error('Preview OTP code is 123456.');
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

        <div class="auth-info-strip">
          ${hasClerk()
            ? 'Password reset OTP delivered by TirangaPlay via Clerk.'
            : 'Preview mode: tap Send OTP, then enter <strong>123456</strong>.<br>Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live reset emails.'}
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
          clerkResetAttempt = await clerk.client.signIn.create({
            strategy: 'reset_password_email_code',
            identifier: email
          });
        }
        otpSent = true;
        startResendCountdown(sendBtn, 60);
        const msg = hasClerk() ? `Reset OTP sent to ${email}. Check Inbox & Spam.` : 'Preview reset OTP ready: 123456';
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

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return TP.UI.showToast('Please enter a valid email.', 'error');
      if (!otpSent && hasClerk()) return TP.UI.showToast('Tap Send OTP first.', 'error');
      if (code.length !== 6) return TP.UI.showToast('Enter the 6-digit OTP code.', 'error');
      if (hasClerk() && pass.length < 8) return TP.UI.showToast('New password must be at least 8 characters.', 'error');
      if (!hasClerk() && pass.length < 6) return TP.UI.showToast('New password must be at least 6 characters.', 'error');
      if (pass !== conf) return TP.UI.showToast('Passwords do not match.', 'error');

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
            const clerkJwt = await clerk.session.getToken();
            await TP.API.loginEmail(email, { clerkJwt });
            clearAuthTimer();
            TP.Sound.win();
            TP.UI.showToast('Password updated! Welcome back.', 'success');
            go('home');
            return;
          }
        } else if (code !== '123456') {
          throw new Error('Preview reset OTP is 123456.');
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

  const FLAG_SVG = `<svg viewBox="0 0 26 17" width="26" height="17" aria-hidden="true">
    <rect width="26" height="5.67" y="0" fill="#ff9933"/>
    <rect width="26" height="5.67" y="5.66" fill="#ffffff"/>
    <rect width="26" height="5.67" y="11.33" fill="#138808"/>
    <circle cx="13" cy="8.5" r="2.1" fill="none" stroke="#000080" stroke-width="0.55"/>
    <circle cx="13" cy="8.5" r="0.55" fill="#000080"/>
  </svg>`;

  const extraGames = [
    ['penalty', 'Penalty', 'ladder', '#5be5a8'],
    ['climb', 'Gem Tower', 'ladder', '#50e8da'],
    ['flip', 'Coin Flip', 'wheel', '#ffbe52'],
    ['race', 'Speed Clash', 'crash', '#5fbdff'],
    ['drop', 'Plinko Rush', 'wheel', '#b599ff'],
    ['orbit', 'Astronaut', 'crash', '#ff3961'],
    ['spin', 'Double', 'wheel', '#ff956c']
  ].map(([slug, name, family, accent]) => ({
    slug, name, accent, family, badge: TP.FAMILIES[family].label,
    art: 'assets/arcade/' + slug + '.webp?v=studio2',
    href: '#games/' + slug
  }));
  const HOME_GAMES = [...(TP.GAMES || []), ...extraGames];
  const gameHost = 'https://tirangaplay-arcade.thakur8888475.workers.dev';
  window.addEventListener('message', event => {
    const frame = document.getElementById('gameView');
    if (frame && event.origin === gameHost && event.source === frame.contentWindow && event.data === 'home') go('home');
  });
  let currentRouteKey = '';
  const scrollPosByRoute = {};
  const rowOffsets = new Map();
  let stripObserver;
  let family = 'all';
  let query = '';

  function renderHome(root) {
    const esc = TP.Fmt.esc;
    const families = ['all', ...new Set(HOME_GAMES.map(g => g.family))];
    const label = key => key === 'all' ? 'All games' : TP.FAMILIES[key]?.label || key;
    root.innerHTML = `
      <div class="screen lobby">
        <header class="topbar">
          <div class="brand">Tiranga<i>Play</i></div>
          <span class="flag" aria-label="India">${FLAG_SVG}</span>
          ${TP.UI.balPillHTML(TP.API.getUser().balance, true)}
          <button type="button" class="info-trigger" aria-label="Game information">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/></svg>
          </button>
        </header>
        <div class="catalog-tools">
          <label class="catalog-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input type="search" maxlength="60" autocomplete="off" placeholder="Search games" aria-label="Search games">
          </label>
          <div class="catalog-filters" role="group" aria-label="Game categories">
            ${families.map(key => `<button type="button" data-filter="${key}">${esc(label(key))}</button>`).join('')}
          </div>
        </div>
        <div class="catalog-title"><h1></h1><span role="status"></span></div>
        <div class="catalog-grid"></div>
        <div class="catalog-empty" hidden>
          <strong>No games found</strong>
          <button type="button">Clear search and filters</button>
        </div>
      </div>`;
    TP.UI.bindTopBar(root);
    const page = root.querySelector('.lobby');
    const search = page.querySelector('input');
    const filters = page.querySelector('.catalog-filters');
    const grid = page.querySelector('.catalog-grid');
    const empty = page.querySelector('.catalog-empty');
    const normalize = value => value.toLowerCase().replace(/\s+/g, '');
    const poster = (g,i) => `
        <a class="poster" href="${g.href}" data-home-game="${g.slug}" style="--accent:${g.accent}">
          ${g.art ? `<img alt="" src="${g.art}" loading="${i < 6 ? 'eager' : 'lazy'}">` : ''}
          <small>${esc(g.badge)}</small>
          <strong>${esc(g.name)}</strong>
        </a>`;
    const rowUpdates = new WeakMap();
    stripObserver = new ResizeObserver(entries => {
      entries.forEach(({target}) => rowUpdates.get(target)?.());
    });
    function update() {
      stripObserver.disconnect();
      const q = normalize(query);
      const games = HOME_GAMES.filter(g => (family === 'all' || family === g.family)
        && (!q || [g.name, g.slug, g.badge].some(s => normalize(s).includes(q))));
      filters.querySelectorAll('button').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.filter === family));
      });
      page.querySelector('h1').textContent = q ? 'Search results' : label(family);
      page.querySelector('[role=status]').textContent = games.length + (games.length === 1 ? ' game' : ' games');
      empty.hidden = games.length > 0;
      const grouped = family === 'all' && !q;
      page.querySelector('.catalog-title').classList.toggle('sr-only', grouped);
      grid.classList.toggle('catalog-grid', !grouped);
      grid.classList.toggle('catalog-rows', grouped);
      if (!grouped) {
        grid.innerHTML = games.map(poster).join('');
        return;
      }
      const groups = new Map();
      games.forEach((game, index) => {
        if (!groups.has(game.family)) groups.set(game.family, []);
        groups.get(game.family).push(poster(game, index));
      });
      const order = ['crash', 'ladder', 'slots', 'mines', 'wheel', 'lottery'];
      grid.innerHTML = [...new Set([...order, ...groups.keys()])].filter(key => groups.has(key)).map(key => {
        const title = esc(TP.FAMILIES[key]?.title || label(key));
        return `<section class="game-group" aria-label="${title}">
          <div class="group-head">
            <h2><button type="button" data-group="${key}">${title}<span aria-hidden="true">›</span></button></h2>
            <button type="button" data-step="-1" aria-label="Previous ${title}">‹</button>
            <button type="button" data-step="1" aria-label="Next ${title}">›</button>
          </div>
          <div class="game-strip" data-strip="${key}">${groups.get(key).join('')}</div>
        </section>`;
      }).join('');
      grid.querySelectorAll('.game-strip').forEach(strip => {
        const key = strip.dataset.strip;
        const [prev, next] = strip.previousElementSibling.querySelectorAll('[data-step]');
        function sync() {
          const end = strip.scrollWidth - strip.clientWidth;
          prev.hidden = next.hidden = end <= 1;
          prev.disabled = strip.scrollLeft <= 1;
          next.disabled = strip.scrollLeft >= end - 1;
          rowOffsets.set(key, strip.scrollLeft);
        }
        strip.scrollLeft = rowOffsets.get(key) || 0;
        strip.addEventListener('scroll', sync, {passive:true});
        rowUpdates.set(strip, sync);
        stripObserver.observe(strip);
        sync();
      });
    }
    function alignFilter() {
      const active = filters.querySelector('[aria-pressed=true]');
      filters.scrollLeft = active.offsetLeft - (filters.clientWidth - active.offsetWidth) / 2;
    }
    page.querySelector('.info-trigger').addEventListener('click', () => TP.UI.openInfoDialog());
    grid.addEventListener('click', e => {
      const group = e.target.closest('[data-group]');
      if (group) {
        const tab = [...filters.children].find(el => el.dataset.filter === group.dataset.group);
        tab.click();
        tab.focus({preventScroll:true});
        return;
      }
      const arrow = e.target.closest('[data-step]');
      if (arrow) {
        const strip = arrow.closest('.game-group').querySelector('.game-strip');
        strip.scrollBy({left:Number(arrow.dataset.step) * strip.clientWidth, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
      }
      if (e.target.closest('a')) { TP.UI.haptic(); TP.Sound.tap(); }
    });
    search.value = query;
    search.addEventListener('input', () => {
      query = search.value;
      update();
    });
    filters.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      family = button.dataset.filter;
      update();
      alignFilter();
      window.scrollTo(0, 0);
    });
    empty.querySelector('button').addEventListener('click', () => {
      family = 'all';
      search.value = query = '';
      update();
      alignFilter();
      search.focus();
    });
    update();
    alignFilter();
  }

  function renderPromotion(root) {
    const u = TP.API.getUser();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Promotion', back: 'home', rightBadge: true })}
        <div class="card text-center" style="background:linear-gradient(135deg,#2045b5,#6139d8)">
          <div class="text-xs" style="opacity:0.85">Invite Code</div>
          <div style="font-size:26px;font-weight:900;margin:6px 0;color:var(--gold)">${TP.Fmt.esc(u.inviteCode)}</div>
          <button type="button" class="btn btn-orange btn-sm" id="prCopy" style="min-height:44px;padding:0 18px">Copy Invite Code</button>
        </div>
        <div class="card mt-3">
          <strong class="text-sm">Referral Rebate Rates</strong>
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
    stripObserver?.disconnect();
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
    if (TP.Engines) TP.Engines.unmount();

    const embedded = extraGames.find(g => g.href === '#' + route);
    nav.hidden = isAuth || !!embedded;
    document.getElementById('gameView')?.remove();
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
    document.body.classList.toggle('route-aviator', isCrashWide);
    document.body.classList.toggle('route-wingo', isWinGo);

    const navKey = isCrashWide || isArcade ? "home" : isWinGo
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
    else if (embedded) {
      outlet.replaceChildren();
      document.title = embedded.name + ' — TirangaPlay';
      const frame = document.createElement('iframe');
      frame.id = 'gameView';
      frame.title = embedded.name;
      frame.src = gameHost + '/#' + embedded.slug;
      frame.allow = 'fullscreen';
      frame.style.cssText = 'position:fixed;inset:0;margin:auto;width:100%;height:100%;border:0;background:#101115;z-index:5000';
      document.body.append(frame);
    }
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
    } else if (route === 'activity' || route.startsWith('activity/')) {
      TP.ActivityUI.render(outlet, route.split('/')[1] || '');
    } else if (route === 'promotion') {
      if (TP.PromotionUI) TP.PromotionUI.render(outlet);
      else renderPromotion(outlet);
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
