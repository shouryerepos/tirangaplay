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

  const MAIL_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v.4l-8 5.2-8-5.2V6Zm0 2.8V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.8l-7.45 4.84a1 1 0 0 1-1.1 0L4 8.8Z"/></svg>`;
  const SHIELD_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5.5v5.6c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9V5.5L12 2Zm-1 14.2-3.3-3.3 1.4-1.4 1.9 1.9 4.6-4.6 1.4 1.4-6 6Z"/></svg>`;
  const LOCK_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Zm2 9.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/></svg>`;
  const INVITE_ICO = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4ZM8 12a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm8 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4ZM8 14c-2.33 0-6 1.17-6 3.5V20h4v-2c0-1.5.75-2.75 2-3.7Z"/></svg>`;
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

  function openPrivacyDialog() {
    TP.UI.openDialog({
      title: 'Privacy Agreement (Demo)',
      body: `<p class="text-sm text-muted">Tiranga Play runs strictly with virtual, non-redeemable demo coins. Email authentication uses Clerk Email OTP when configured with <code>CLERK_PUBLISHABLE_KEY</code> and an httpOnly session cookie from <code>tirangaplay-api</code>. No phone numbers or real-money payment details are collected.</p>`
    });
  }

  function renderLogin(root) {
    clearAuthTimer();
    let step = 1;
    let savedEmail = '';
    let clerkSignInAttempt = null;

    function draw() {
      root.innerHTML = `
        <div class="auth-screen">
          <div class="auth-topbar">
            <button type="button" class="icon-btn" id="authBackBtn" aria-label="Back">${BACK_SVG}</button>
            <div class="auth-wordmark"><span>7</span>iranga</div>
            <span style="width:36px"></span>
          </div>

          <h1 class="auth-hero-title">Log in</h1>
          <p class="auth-hero-sub">${step === 1
            ? 'Enter your email address to receive a 6-digit verification code (Email OTP only).'
            : `Enter the 6-digit OTP code sent to <strong style="color:#fff">${TP.Fmt.esc(savedEmail)}</strong>.`}</p>

          <div class="auth-tab-bar">${MAIL_ICO}<span>Email OTP</span></div>

          ${step === 1 ? `
            <form id="loginEmailForm" novalidate>
              <label class="auth-label" for="lgEmail">${MAIL_ICO}<span>Mail</span></label>
              <div class="auth-input-wrap">
                <input type="email" id="lgEmail" placeholder="please input your email" value="${TP.Fmt.esc(savedEmail)}" autocomplete="email" required>
              </div>
              <button type="submit" class="auth-primary-btn" id="lgContinueBtn">Continue</button>
              <button type="button" class="auth-outline-btn" data-go="register">Don't have an account? <strong>Register</strong></button>
            </form>
          ` : `
            <form id="loginOtpForm" novalidate>
              <label class="auth-label">${SHIELD_ICO}<span>6-Digit Verification Code</span></label>
              <div class="auth-otp-row" id="lgOtpRow">
                ${[0, 1, 2, 3, 4, 5].map((i) => `<input type="text" inputmode="numeric" maxlength="1" class="auth-otp-box" data-otp-i="${i}" aria-label="Digit ${i + 1}">`).join('')}
              </div>
              <div class="auth-resend-row">
                <button type="button" class="auth-link-btn" id="lgChangeEmail">Change email</button>
                <button type="button" class="auth-link-btn" id="lgResendBtn" data-orig-label="Resend code">Resend code</button>
              </div>
              <button type="submit" class="auth-primary-btn" id="lgVerifyBtn">Verify & Log in</button>
              <button type="button" class="auth-outline-btn" data-go="register">Don't have an account? <strong>Register</strong></button>
            </form>
          `}

          <div class="auth-clerk-note">
            ${hasClerk()
              ? 'Secured by Clerk Email OTP + httpOnly session cookie.'
              : 'Demo preview mode — use OTP code <strong style="color:#fff">123456</strong>. Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live Clerk Email OTP.'}
          </div>
        </div>
      `;

      TP.UI.bindTopBar(root);
      root.querySelector('#authBackBtn').addEventListener('click', () => {
        if (step === 2) { step = 1; draw(); }
        else TP.UI.toast('Log in with your email to open Tiranga Play.', 'info');
      });

      if (step === 1) {
        root.querySelector('#loginEmailForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const email = (root.querySelector('#lgEmail').value || '').trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            TP.UI.toast('Please enter a valid email address.', 'error');
            return;
          }
          const btn = root.querySelector('#lgContinueBtn');
          btn.disabled = true;
          savedEmail = email;
          try {
            if (hasClerk()) {
              const clerk = await loadClerk();
              if (clerk && clerk.client) {
                const si = await clerk.client.signIn.create({ identifier: email });
                const factor = si.supportedFirstFactors && si.supportedFirstFactors.find((f) => f.strategy === 'email_code');
                if (!factor) throw new Error('Email OTP factor is not enabled in Clerk.');
                await si.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
                clerkSignInAttempt = si;
              }
            }
            step = 2;
            draw();
            TP.UI.toast(hasClerk() ? `OTP sent to ${email}` : 'Demo OTP ready: enter 123456', 'info');
          } catch (err) {
            TP.UI.toast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Could not send OTP.', 'error');
          } finally {
            if (btn) btn.disabled = false;
          }
        });
      } else {
        const boxes = [...root.querySelectorAll('.auth-otp-box')];
        if (boxes[0]) boxes[0].focus();
        boxes.forEach((box, idx) => {
          box.addEventListener('input', () => {
            box.value = box.value.replace(/\D/g, '').slice(0, 1);
            if (box.value && boxes[idx + 1]) boxes[idx + 1].focus();
          });
          box.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !box.value && boxes[idx - 1]) boxes[idx - 1].focus();
          });
          box.addEventListener('paste', (e) => {
            const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
            if (digits) {
              e.preventDefault();
              digits.split('').forEach((ch, j) => { if (boxes[j]) boxes[j].value = ch; });
              if (boxes[Math.min(5, digits.length - 1)]) boxes[Math.min(5, digits.length - 1)].focus();
            }
          });
        });

        const resendBtn = root.querySelector('#lgResendBtn');
        startResendCountdown(resendBtn, 60);
        resendBtn.addEventListener('click', async () => {
          try {
            if (clerkSignInAttempt) {
              const factor = clerkSignInAttempt.supportedFirstFactors.find((f) => f.strategy === 'email_code');
              if (factor) await clerkSignInAttempt.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
            }
            startResendCountdown(resendBtn, 60);
            TP.UI.toast(hasClerk() ? 'Verification code resent!' : 'Demo OTP code: 123456', 'info');
          } catch (err) {
            TP.UI.toast(err.message || 'Failed to resend code.', 'error');
          }
        });

        root.querySelector('#lgChangeEmail').addEventListener('click', () => {
          clearAuthTimer();
          step = 1;
          draw();
        });

        root.querySelector('#loginOtpForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const code = boxes.map((b) => b.value).join('');
          if (code.length !== 6) {
            TP.UI.toast('Enter all 6 digits of your verification code.', 'error');
            return;
          }
          const btn = root.querySelector('#lgVerifyBtn');
          btn.disabled = true;
          try {
            let clerkJwt = null;
            if (hasClerk() && clerkSignInAttempt) {
              const res = await clerkSignInAttempt.attemptFirstFactor({ strategy: 'email_code', code });
              if (res.status !== 'complete') throw new Error('Verification incomplete.');
              const clerk = await loadClerk();
              await clerk.setActive({ session: res.createdSessionId });
              clerkJwt = await clerk.session.getToken();
            } else if (code !== '123456') {
              throw new Error('Demo OTP code is 123456.');
            }
            clearAuthTimer();
            await TP.API.loginEmail(savedEmail, clerkJwt ? { clerkJwt } : undefined);
            TP.Sound.coin();
            TP.UI.toast('Welcome to Tiranga Play!', 'success');
            go('home');
          } catch (err) {
            TP.UI.toast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Invalid OTP code.', 'error');
          } finally {
            if (btn) btn.disabled = false;
          }
        });
      }
    }

    draw();
  }

  function renderRegister(root) {
    clearAuthTimer();
    let clerkSignUpAttempt = null;
    let otpSent = false;

    root.innerHTML = `
      <div class="auth-screen">
        <div class="auth-topbar">
          <button type="button" class="icon-btn" data-go="login" aria-label="Back to login">${BACK_SVG}</button>
          <div class="auth-wordmark"><span>7</span>iranga</div>
          <span style="width:36px"></span>
        </div>

        <h1 class="auth-hero-title">Register</h1>
        <p class="auth-hero-sub">Create your account with email verification (OTP only, no phone required).</p>

        <form id="regForm" novalidate>
          <label class="auth-label" for="rgEmail">${MAIL_ICO}<span>Mail</span></label>
          <div class="auth-input-wrap">
            <input type="email" id="rgEmail" placeholder="please input your email" autocomplete="email" required>
          </div>

          <label class="auth-label" for="rgOtp">${SHIELD_ICO}<span>Verification Code</span></label>
          <div class="auth-input-wrap">
            <input type="text" id="rgOtp" inputmode="numeric" maxlength="6" placeholder="Please enter the confirmation code">
            <button type="button" class="auth-send-btn" id="rgSendBtn" data-orig-label="Send">Send</button>
          </div>

          <label class="auth-label" for="rgPass">${LOCK_ICO}<span>Set password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rgPass" placeholder="Set password" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rgPass" aria-label="Show password">👁</button>
          </div>

          <label class="auth-label" for="rgConfirm">${LOCK_ICO}<span>Confirm password</span></label>
          <div class="auth-input-wrap">
            <input type="password" id="rgConfirm" placeholder="Confirm password" autocomplete="new-password">
            <button type="button" class="auth-eye-btn" data-eye="rgConfirm" aria-label="Show password">👁</button>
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
          <button type="button" class="auth-outline-btn" data-go="login">I have an account <strong>Login</strong></button>
        </form>

        <div class="auth-clerk-note">
          ${hasClerk()
            ? 'Email verification powered by Clerk OTP.'
            : 'Demo preview mode — tap Send, then enter <strong style="color:#fff">123456</strong>. Add <code>CLERK_PUBLISHABLE_KEY</code> in <code>js/config.js</code> for live emails.'}
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    root.querySelector('#rgPrivacyLink').addEventListener('click', (e) => {
      e.preventDefault();
      openPrivacyDialog();
    });
    root.querySelectorAll('[data-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = root.querySelector(`#${btn.dataset.eye}`);
        if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
      });
    });

    const sendBtn = root.querySelector('#rgSendBtn');
    sendBtn.addEventListener('click', async () => {
      const email = (root.querySelector('#rgEmail').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        TP.UI.toast('Enter a valid email first.', 'error');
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
        TP.UI.toast(hasClerk() ? `OTP sent to ${email}` : 'Demo OTP ready: enter 123456', 'info');
      } catch (err) {
        sendBtn.disabled = false;
        TP.UI.toast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Could not send OTP.', 'error');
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

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return TP.UI.toast('Please enter a valid email.', 'error');
      if (!otpSent && hasClerk()) return TP.UI.toast('Tap Send to receive your email OTP first.', 'error');
      if (code.length !== 6) return TP.UI.toast('Enter the 6-digit verification code.', 'error');
      if (pass.length < 6) return TP.UI.toast('Password must be at least 6 characters.', 'error');
      if (pass !== conf) return TP.UI.toast('Passwords do not match.', 'error');
      if (!agreed) return TP.UI.toast('Please accept the Privacy Agreement.', 'error');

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
        TP.UI.toast('Account created! Welcome to Tiranga Play.', 'success');
        go('home');
      } catch (err) {
        TP.UI.toast((err.errors && err.errors[0] && err.errors[0].message) || err.message || 'Registration failed.', 'error');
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
          <img src="assets/banner-wingo.jpg" alt="Win Go, Aviator and Lucky Jet banner">
          <div class="home-hero-copy">
            <h1>WIN GO · AVIATOR<br>& LUCKY JET</h1>
            <p>Auto-synced 30s–5m draws & dual crash flights on virtual demo coins.</p>
            <div class="flex gap-2" style="flex-wrap:wrap">
              <button type="button" class="btn btn-orange btn-sm" data-go="wingo/30">Win Go</button>
              <button type="button" class="btn btn-red btn-sm" data-go="aviator">Aviator</button>
              <button type="button" class="btn btn-purple btn-sm" data-go="luckyjet">Lucky Jet</button>
            </div>
          </div>
        </section>

        <div class="notice-bar">
          <span aria-hidden="true" style="color:var(--orange)">📢</span>
          <div class="notice-marquee"><span class="notice-track">${TP.Fmt.esc(TP.API.getTicker())}</span></div>
          <button type="button" class="notice-detail" id="homeDetailBtn">Detail</button>
        </div>

        <div class="sec-head">
          <div class="sec-title"><span class="sec-bar"></span><span>Featured Games</span></div>
          <span class="badge badge-orange">3 Live</span>
        </div>

        <section class="home-games-3">
          <div class="home-gcard">
            <button type="button" class="home-gcard-art" data-go="wingo/30" aria-label="Open Win Go">
              <img src="assets/wingo-card.jpg" alt="Win Go">
              <span class="home-gcard-tag">4 MODES</span>
            </button>
            <div class="home-gcard-foot">
              <div class="home-gcard-title"><span>Win Go</span><span class="text-gold text-xs">9×</span></div>
              <div class="home-gcard-modes">
                ${TP_CONFIG.MODES.map((m) => `
                  <button type="button" class="wm-pill" data-go="wingo/${m.id}">
                    <span>${m.short}</span>
                    <span data-hm-t="${m.id}">--:--</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="home-gcard av">
            <button type="button" class="home-gcard-art" data-go="aviator" aria-label="Open Aviator">
              <img src="assets/aviator-card.jpg" alt="Aviator">
              <span class="home-gcard-tag red">CRASH</span>
            </button>
            <div class="home-gcard-foot">
              <div class="home-gcard-title"><span>Aviator</span><span class="text-red text-xs">1000×</span></div>
              <div class="text-xs text-muted">Last: <strong class="text-gold tabular">${TP.AviatorUI.getLatestMult().toFixed(2)}×</strong> · Dual Bet</div>
              <button type="button" class="btn btn-red btn-sm w-full" data-go="aviator">Play Aviator</button>
            </div>
          </div>

          <div class="home-gcard lj">
            <button type="button" class="home-gcard-art" data-go="luckyjet" aria-label="Open Lucky Jet">
              <img src="assets/lucky-jet-card.png" alt="Lucky Jet">
              <span class="home-gcard-tag purple">SPACE</span>
            </button>
            <div class="home-gcard-foot">
              <div class="home-gcard-title"><span>Lucky Jet</span><span style="color:#c084fc" class="text-xs">1000×</span></div>
              <div class="text-xs text-muted">Last: <strong style="color:#d8b4fe" class="tabular">${TP.LuckyJetUI ? TP.LuckyJetUI.getLatestMult().toFixed(2) : '1.00'}×</strong> · Auto Flight</div>
              <button type="button" class="btn btn-purple btn-sm w-full" data-go="luckyjet">Play Lucky Jet</button>
            </div>
          </div>
        </section>

        <div class="home-stats">
          <div class="hstat"><strong class="text-green">2× / 4.5×</strong><span>Colour / Violet</span></div>
          <div class="hstat"><strong class="text-gold">97% RTP</strong><span>Crash Curve</span></div>
          <div class="hstat"><strong class="text-orange">3 Games</strong><span>Live 24/7</span></div>
        </div>

        <div class="sec-head">
          <div class="sec-title"><span class="sec-bar"></span><span>Quick Links</span></div>
        </div>
        <div class="feature-list">
          <button type="button" class="list-tile" data-go="wingo/30"><span class="tile-icon">⏱</span><span class="tile-text"><strong>Win Go · 4 Timers</strong><span>30sec · 1Min · 3Min · 5Min + Chart & Bet Slip</span></span></button>
          <button type="button" class="list-tile" data-go="aviator"><span class="tile-icon red">✈️</span><span class="tile-text"><strong>Aviator · Moon & Clouds</strong><span>Dual bet panels, Autobet, Autowithdrawal & Top</span></span></button>
          <button type="button" class="list-tile" data-go="luckyjet"><span class="tile-icon" style="background:linear-gradient(135deg,#a855f7,#6d28d9)">🚀</span><span class="tile-text"><strong>Lucky Jet · Space Crash</strong><span>Purple space cockpit, jetpack hero & own history</span></span></button>
          <button type="button" class="list-tile" data-go="activity"><span class="tile-icon green">🎁</span><span class="tile-text"><strong>Activity & Rebate</strong><span>Daily missions, real-time rebate, Gifts & Wheel</span></span></button>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#homeDetailBtn').addEventListener('click', TP.UI.openInfoDialog);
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

  function render() {
    const route = parseHash();
    const isAuth = route === 'login' || route === 'register';
    homeMounted = false;
    clearAuthTimer();
    TP.WinGoUI.unmount();
    if (TP.AviatorUI) TP.AviatorUI.unmount();
    if (TP.LuckyJetUI) TP.LuckyJetUI.unmount();

    nav.hidden = isAuth;
    const isCrashWide = route === 'aviator' || route === 'luckyjet';
    const isWinGo = route === 'wingo' || route.startsWith('wingo/');
    const shell = document.getElementById('appShell');
    if (shell) {
      shell.classList.toggle('wide-aviator', isCrashWide);
      shell.classList.toggle('narrow-wingo', isWinGo);
    }
    document.body.classList.toggle('route-aviator', isCrashWide);
    document.body.classList.toggle('route-wingo', isWinGo);

    const navKey = isWinGo || isCrashWide
      ? 'wingo'
      : route.startsWith('activity')
        ? 'activity'
        : route.startsWith('account')
          ? 'account'
          : route;
    nav.querySelectorAll('[data-nav]').forEach((el) => {
      if (el.dataset.nav === navKey) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    if (route === 'login') renderLogin(outlet);
    else if (route === 'register') renderRegister(outlet);
    else if (route === 'home') renderHome(outlet);
    else if (isWinGo) {
      const m = Number(route.split('/')[1]) || 30;
      TP.WinGoUI.render(outlet, m);
    } else if (route === 'aviator') {
      TP.AviatorUI.render(outlet);
    } else if (route === 'luckyjet') {
      TP.LuckyJetUI.render(outlet);
    } else if (route === 'activity' || route.startsWith('activity/')) {
      TP.ActivityUI.render(outlet, route.split('/')[1] || '');
    } else if (route === 'promotion') renderPromotion(outlet);
    else if (route === 'account' || route.startsWith('account/')) {
      TP.AccountUI.render(outlet, route.split('/')[1] || '');
    } else renderHome(outlet);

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
