/* =====================================================================
   PART 8a — 15-screens.js · Login, Register, Home, All-N Grid,
   Game Launcher, Activity, Promotion, Account
   ===================================================================== */
window.TP = window.TP || {};

TP.Screens = (function () {
  let homeTab = 'popular';
  let bannerIdx = 0;
  let bannerTimer = null;
  let gameCleanup = null;

  function stopTimers() {
    if (bannerTimer) { clearInterval(bannerTimer); bannerTimer = null; }
    if (typeof gameCleanup === 'function') { try { gameCleanup(); } catch { /* */ } gameCleanup = null; }
  }

  function bindGameCards(root) {
    root.querySelectorAll('[data-open-game]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = Number(card.dataset.openGame);
        const g = TP.Store.effectiveGame(id);
        if (!g || !g.enabled) return TP.UI.toast(`${g ? g.name : 'Game'} is currently unavailable.`, 'warning');
        TP.Sound.tap();
        TP.App.go(`game/${id}`);
      });
    });
  }

  function openInfoDialog() {
    const st = TP.Store.get();
    TP.UI.openDialog({
      title: 'Announcements & Info',
      body: `
        <p class="text-sm mb-2">${TP.Fmt.esc(st.admin.ticker)}</p>
        <div class="ledger-row"><span class="text-sm"><strong>Win Go</strong></span><span class="badge badge-blue">4 Modes Inside</span></div>
        <div class="ledger-row"><span class="text-sm"><strong>Aviator & Crash</strong></span><span class="badge badge-green">Auto Cash Out</span></div>
        <div class="ledger-row"><span class="text-sm"><strong>Total Library</strong></span><span class="badge badge-orange">100 Games</span></div>
        <p class="text-xs text-muted mt-2">Entertainment prototype using virtual, non-redeemable demo coins in browser localStorage. No real-money payments are supported.</p>
      `
    });
  }

  function openRechargeDialog() {
    TP.UI.openDialog({
      title: 'Add Demo Coins (Virtual)',
      body: `
        <p class="text-xs text-muted mb-2">Virtual demo coins only — non-redeemable, no real money or payment required.</p>
        <div class="field"><label class="field-label">Virtual Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="rcAmt" value="500" min="10" max="50000"></div></div>
        <div class="field"><label class="field-label">Note (optional)</label><div class="input-wrap"><input type="text" id="rcNote" placeholder="Demo top-up"></div></div>
      `,
      foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="rcCancel">Cancel</button><button type="button" class="btn btn-green" style="flex:1.4" id="rcInstant">Add Virtual Coins</button>`,
      onMount(d, close) {
        d.querySelector('#rcCancel').addEventListener('click', close);
        d.querySelector('#rcInstant').addEventListener('click', () => {
          const amt = Number(d.querySelector('#rcAmt').value) || 0;
          if (amt < 10) return TP.UI.toast('Minimum ₹10 demo coins', 'error');
          const note = (d.querySelector('#rcNote').value || '').trim();
          TP.Store.credit(amt, note ? `Demo Top-Up (${note})` : 'Virtual Demo Top-Up', 'deposit');
          TP.UI.syncBalance(); TP.Sound.coin(); TP.UI.toast(`Added ${TP.Fmt.money(amt)} virtual coins!`, 'success'); close();
        });
      }
    });
  }

  function openWithdrawDialog() {
    TP.UI.openDialog({
      title: 'Demo Vault Transfer (Virtual)',
      body: `
        <p class="text-xs text-muted mb-2">Virtual balance: <strong class="text-gold">${TP.Fmt.money(TP.Store.getUser().balance)}</strong></p>
        <p class="text-xs text-muted mb-2">Demo only — moves virtual coins out of your play balance into your local log. Non-redeemable.</p>
        <div class="field"><label class="field-label">Amount (₹)</label><div class="input-wrap"><span class="input-prefix">₹</span><input type="number" id="wdAmt" value="200" min="10"></div></div>
        <div class="field"><label class="field-label">Label (optional)</label><div class="input-wrap"><input type="text" id="wdDest" value="Demo Vault"></div></div>
      `,
      foot: `<button type="button" class="btn btn-ghost" style="flex:1" id="wdCancel">Cancel</button><button type="button" class="btn btn-orange" style="flex:1.4" id="wdSubmit">Move to Vault</button>`,
      onMount(d, close) {
        d.querySelector('#wdCancel').addEventListener('click', close);
        d.querySelector('#wdSubmit').addEventListener('click', () => {
          const r = TP.Store.requestWithdraw(d.querySelector('#wdAmt').value, (d.querySelector('#wdDest').value || '').trim() || 'Demo Vault');
          if (!r.ok) return TP.UI.toast(r.msg, 'error');
          TP.UI.syncBalance(); TP.UI.toast('Virtual coins moved to Demo Vault log!', 'success'); close();
        });
      }
    });
  }

  // ---------- 1. LOGIN & REGISTER ----------
  function renderLogin(root) {
    stopTimers();
    root.innerHTML = `
      <div class="screen no-nav">
        <div class="card mt-3" style="background:linear-gradient(155deg,#1d3580,#2a1f6e);padding:20px 16px">
          <div class="wordmark">${TP.UI.LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>
          <h1 style="font-size:22px;font-weight:900;margin-top:12px">100 Playable Games. One Engine.</h1>
          <p class="text-sm text-muted mt-1">Sign in with any phone & password to open the lobby (₹500 virtual starting balance).</p>
        </div>
        <form class="card mt-3" id="loginForm">
          <div class="field"><label class="field-label">Mobile Number</label><div class="input-wrap"><span class="input-prefix">+91</span><input type="text" id="lgPhone" value="9876543210"></div></div>
          <div class="field"><label class="field-label">Password</label><div class="input-wrap"><input type="password" id="lgPass" value="123456"></div></div>
          <button type="submit" class="btn btn-primary btn-block">Log In</button>
          <button type="button" class="btn btn-ghost btn-block mt-2" data-nav-go="register">Create Account</button>
        </form>
        <div class="acct-grid" style="grid-template-columns:repeat(3,1fr)">
          <div class="card text-center"><strong class="text-gold">100</strong><div class="text-xs text-muted">Games</div></div>
          <div class="card text-center"><strong class="text-green">₹500</strong><div class="text-xs text-muted">Start Bal</div></div>
          <div class="card text-center"><strong class="text-orange">Demo</strong><div class="text-xs text-muted">Virtual</div></div>
        </div>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    root.querySelector('#loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      TP.Store.login(root.querySelector('#lgPhone').value);
      TP.Sound.coin(); TP.UI.toast('Welcome to Tiranga Play!', 'success');
      TP.App.go('home');
    });
  }

  function renderRegister(root) {
    stopTimers();
    root.innerHTML = `
      <div class="screen no-nav">
        <div class="card mt-3" style="background:linear-gradient(155deg,#1d3580,#2a1f6e);padding:18px 16px">
          <div class="wordmark">${TP.UI.LOGO_SVG}<span>Tiranga<span class="wm-accent">Play</span></span></div>
          <h1 style="font-size:20px;font-weight:900;margin-top:10px">Register Demo Account</h1>
        </div>
        <form class="card mt-3" id="regForm">
          <div class="field"><label class="field-label">Phone</label><div class="input-wrap"><span class="input-prefix">+91</span><input type="text" id="rgPhone" value="9811223344"></div></div>
          <div class="field"><label class="field-label">Nickname</label><div class="input-wrap"><input type="text" id="rgName" placeholder="e.g. AARAV"></div></div>
          <div class="field"><label class="field-label">Password</label><div class="input-wrap"><input type="password" id="rgPass" value="123456"></div></div>
          <button type="submit" class="btn btn-orange btn-block">Register & Open Lobby</button>
          <button type="button" class="btn btn-ghost btn-block mt-2" data-nav-go="login">Back to Login</button>
        </form>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    root.querySelector('#regForm').addEventListener('submit', (e) => {
      e.preventDefault();
      TP.Store.register({ phone: root.querySelector('#rgPhone').value, name: root.querySelector('#rgName').value });
      TP.Sound.win(); TP.App.go('home');
    });
  }

  // ---------- 2. HOME ----------
  const BANNERS = [
    { img: 'assets/banner-bonus.jpg', title: 'FIRST DEPOSIT BONUS', pfx: 'GET UP TO', big: '₹800', sfx: 'EXTRA', sub: '100 playable demo games on one shared engine.', cta: 'ADD DEMO COINS', act: 'deposit' },
    { img: 'assets/banner-wingo.jpg', title: 'WIN GO 4 MODES LIVE', pfx: 'EXACT NUMBER', big: '9×', sfx: 'WIN', sub: '30s · 1m · 3m · 5m · K3 Triple 207×.', cta: 'PLAY NOW', act: 'game/1' },
    { img: 'assets/banner-invite.jpg', title: 'PLAY ALL 100 GAMES', pfx: 'FULL', big: '100', sfx: 'GAMES', sub: 'Lottery, Original, Casino, Slots, Fishing & Sports.', cta: 'EXPLORE ALL', act: 'all/all' }
  ];

  function renderHome(root) {
    stopTimers();
    const st = TP.Store.get();
    const tabGames = TP.Catalog.byHomeTab(homeTab).slice(0, 6);
    const secs = [
      ['Lottery', 'lottery', TP.Catalog.byCat('lottery').slice(0, 3), TP.Catalog.byCat('lottery').length],
      ['Original', 'original', TP.Catalog.byCat('original').slice(0, 3), TP.Catalog.byCat('original').length],
      ['Casino', 'casino', TP.Catalog.byCat('casino').slice(0, 3), TP.Catalog.byCat('casino').length],
      ['Slots', 'slots', TP.Catalog.byCat('slots').slice(0, 3), TP.Catalog.byCat('slots').length],
      ['Fishing', 'fishing', TP.Catalog.byCat('fishing').slice(0, 3), TP.Catalog.byCat('fishing').length],
      ['Rummy & Cards', 'rummy', TP.Catalog.byCat('rummy').slice(0, 3), TP.Catalog.byCat('rummy').length],
      ['Sports', 'sports', TP.Catalog.byCat('sports').slice(0, 3), TP.Catalog.byCat('sports').length]
    ];

    const wins = [
      ['Mem***0JC', '5D', '17.64', '#3d7bff', 'OJ'],
      ['Mem***OOU', 'Win Go', '392.00', '#8b5cf6', 'OO'],
      ['Mem***QZR', 'K3', '207.00', '#12b76a', 'QZ'],
      ['Mem***YQY', 'Aviator', '94.08', '#f04438', 'YQ']
    ];

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({})}

        <section class="hero-carousel">
          <div class="hero-slides" id="heroSlides" style="transform:translateX(-${bannerIdx * 100}%)">
            ${BANNERS.map((b) => `
              <div class="hero-slide">
                <img src="${b.img}" alt="${b.title}">
                <div class="hero-content">
                  <div class="hero-title">${b.title}</div>
                  <div class="hero-offer"><span class="pfx">${b.pfx}</span><span class="big">${b.big}</span><span class="sfx">${b.sfx}</span></div>
                  <div class="hero-sub">${b.sub}</div>
                  <button type="button" class="hero-cta" ${b.act === 'deposit' ? 'data-open-rc' : `data-nav-go="${b.act}"`}>${b.cta}</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="hero-dots">${BANNERS.map((_, i) => `<button type="button" class="hero-dot ${i === bannerIdx ? 'active' : ''}" data-dot="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
        </section>

        <div class="notice-bar">
          <span style="color:var(--orange)">📢</span>
          <div class="notice-marquee"><span class="notice-track">${TP.Fmt.esc(st.admin.ticker)}</span></div>
          <button type="button" class="notice-detail" id="noticeDetailBtn">Detail</button>
        </div>

        <div class="cat-tabs" role="tablist">
          ${[['popular', 'Popular'], ['lottery', 'Lottery'], ['casino', 'Casino'], ['slots', 'Slots']].map(([id, lbl]) => `
            <button type="button" role="tab" class="cat-tab" data-htab="${id}" aria-selected="${homeTab === id}">${TP.UI.ICONS[id]}<span>${lbl}</span></button>
          `).join('')}
        </div>

        ${TP.UI.secHead(homeTab.charAt(0).toUpperCase() + homeTab.slice(1), TP.Catalog.byHomeTab(homeTab).length, `all/${homeTab}`)}
        <div class="game-grid">${tabGames.map(TP.UI.gameCard).join('')}</div>

        ${secs.map(([title, key, list, total]) => `
          ${TP.UI.secHead(title, total, `all/${key}`)}
          <div class="game-grid">${list.map(TP.UI.gameCard).join('')}</div>
        `).join('')}

        ${TP.UI.secHead('Winning information', 100, 'all/popular')}
        <div class="win-feed">
          ${wins.map(([n, g, a, c, i]) => `
            <div class="win-row">
              <div class="win-avatar" style="background:${c}">${i}</div>
              <strong class="text-sm">${n}</strong>
              <span class="win-game-chip">${g}</span>
              <div class="win-amt"><strong>Receive ₹${a}</strong><span>Winning amount</span></div>
            </div>
          `).join('')}
        </div>

        ${TP.UI.secHead("Today's earnings chart")}
        <div class="podium">
          <div class="podium-col r2"><div class="podium-av">KY</div><div class="text-xs font-bold">Mem***KYA</div><div class="text-xs">₹4,29,200</div></div>
          <div class="podium-col r1"><div class="podium-av">LD</div><div class="text-xs font-bold">LEG***DHU</div><div class="text-xs">₹6,07,600</div></div>
          <div class="podium-col r3"><div class="podium-av">AY</div><div class="text-xs font-bold">Mem***AYY</div><div class="text-xs">₹2,71,900</div></div>
        </div>
      </div>
    `;

    TP.UI.bindShellChrome(root);
    bindGameCards(root);
    root.querySelectorAll('[data-open-rc]').forEach((b) => b.addEventListener('click', openRechargeDialog));
    root.querySelector('#noticeDetailBtn')?.addEventListener('click', openInfoDialog);
    root.querySelectorAll('[data-htab]').forEach((t) => t.addEventListener('click', () => { homeTab = t.dataset.htab; TP.Sound.tap(); renderHome(root); }));
    const setDot = (idx) => {
      bannerIdx = (idx + BANNERS.length) % BANNERS.length;
      const sl = root.querySelector('#heroSlides');
      if (sl) sl.style.transform = `translateX(-${bannerIdx * 100}%)`;
      root.querySelectorAll('[data-dot]').forEach((d, i) => d.classList.toggle('active', i === bannerIdx));
    };
    root.querySelectorAll('[data-dot]').forEach((d) => d.addEventListener('click', () => setDot(Number(d.dataset.dot))));
    bannerTimer = setInterval(() => { if (location.hash === '#home') setDot(bannerIdx + 1); }, 4500);
  }

  // ---------- 3. ALL-N CATEGORY GRID (ALL 100 GAMES, 4 Win Go modes grouped under 1 button) ----------
  function renderAll(root, cat) {
    stopTimers();
    let curCat = cat || 'all';
    let q = '';
    const draw = () => {
      const list = TP.Catalog.GAMES.filter((g) => {
        if (g.hideInGrid) return false;
        const okCat = curCat === 'all' || (curCat === 'popular' ? g.popular : g.cat === curCat);
        const okQ = !q || g.name.toLowerCase().includes(q) || String(g.id) === q;
        return okCat && okQ;
      });
      root.innerHTML = `
        <div class="screen">
          ${TP.UI.topBar({ title: `${curCat.toUpperCase()} (${list.length})`, back: 'home' })}
          <div class="search-row"><div class="input-wrap"><input type="search" id="allSearch" placeholder="Search games..." value="${TP.Fmt.esc(q)}"></div></div>
          <div class="pill-scroll mb-2">
            ${['all', 'popular', 'lottery', 'original', 'casino', 'slots', 'fishing', 'rummy', 'sports'].map((c) => `<button type="button" class="filter-pill ${curCat === c ? 'active' : ''}" data-alcat="${c}">${c === 'all' ? 'All Games' : c.toUpperCase()}</button>`).join('')}
          </div>
          <div class="game-grid">${list.map(TP.UI.gameCard).join('') || '<div class="card text-muted text-center" style="grid-column:1/-1">No matching games.</div>'}</div>
        </div>
      `;
      TP.UI.bindShellChrome(root);
      bindGameCards(root);
      root.querySelector('#allSearch').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
      root.querySelectorAll('[data-alcat]').forEach((b) => b.addEventListener('click', () => { curCat = b.dataset.alcat; draw(); }));
    };
    draw();
  }

  // ---------- 4. GAME LAUNCHER ----------
  function renderGame(root, gameId) {
    stopTimers();
    const game = TP.Store.effectiveGame(gameId);
    if (!game) return renderHome(root);
    const title = game.engine === 'wingo' ? 'Win Go' : `#${game.id} ${game.name}`;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title, back: 'home' })}
        <div id="gameMount"></div>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    const mount = root.querySelector('#gameMount');
    const fn = TP.Games[game.engine];
    if (fn) {
      gameCleanup = fn(mount, game) || null;
    } else {
      mount.innerHTML = `<div class="card text-center text-muted">Engine "${game.engine}" unavailable.</div>`;
    }
  }

  // ---------- 5. ACTIVITY ----------
  function renderActivity(root) {
    stopTimers();
    const st = TP.Store.get();
    const today = TP.Fmt.dateStamp();
    const checked = st.activity.lastCheckIn === today;
    const codes = { TIRANGA50: 50, BONUS100: 100, WELCOME500: 500 };

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Activity', back: 'home' })}
        <div class="card">
          <div class="flex items-center justify-between">
            <div><strong class="text-sm">Daily Check-In Bonus</strong><div class="text-xs text-muted">Streak: ${st.activity.checkIns.length} days</div></div>
            <button type="button" class="btn btn-orange btn-sm" id="actCheck" ${checked ? 'disabled' : ''}>${checked ? 'Claimed' : 'Claim +₹25'}</button>
          </div>
        </div>
        <div class="card">
          <strong class="text-sm">Redeem Gift Code</strong>
          <div class="text-xs text-muted mb-2">TIRANGA50 · BONUS100 · WELCOME500</div>
          <div class="flex gap-2">
            <div class="input-wrap" style="flex:1"><input type="text" id="actCode" placeholder="Enter code" style="text-transform:uppercase"></div>
            <button type="button" class="btn btn-primary" id="actRedeem">Redeem</button>
          </div>
        </div>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    root.querySelector('#actCheck').addEventListener('click', () => {
      st.activity.lastCheckIn = today; st.activity.checkIns.push(today);
      TP.Store.credit(25, 'Daily Check-In Bonus', 'bonus');
      TP.UI.syncBalance(); TP.Sound.win(); TP.UI.toast('+₹25 claimed!', 'success'); renderActivity(root);
    });
    root.querySelector('#actRedeem').addEventListener('click', () => {
      const c = root.querySelector('#actCode').value.trim().toUpperCase();
      if (!codes[c]) return TP.UI.toast('Invalid code', 'error');
      if (st.activity.redeemedCodes.includes(c)) return TP.UI.toast('Already redeemed', 'warning');
      st.activity.redeemedCodes.push(c);
      TP.Store.credit(codes[c], `Gift Code ${c}`, 'bonus');
      TP.UI.syncBalance(); TP.Sound.win(); TP.UI.toast(`+${TP.Fmt.money(codes[c])} added!`, 'success'); renderActivity(root);
    });
  }

  // ---------- 6. PROMOTION ----------
  function renderPromotion(root) {
    stopTimers();
    const u = TP.Store.getUser();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Promotion', back: 'home' })}
        <div class="card text-center" style="background:linear-gradient(135deg,#2045b5,#6139d8)">
          <div class="text-xs text-muted">Yesterday's Commission (Demo)</div>
          <div style="font-size:28px;font-weight:900;margin-top:4px">₹342.80</div>
          <div class="text-xs mt-2">Invite Code: <strong class="text-gold">${u.inviteCode}</strong></div>
          <button type="button" class="btn btn-orange btn-sm mt-2" id="prCopy">Copy Code</button>
        </div>
        <div class="card mt-3" style="padding:0;overflow:hidden">
          <table class="data-table"><thead><tr><th>Tier</th><th>Level</th><th>Rebate</th></tr></thead>
            <tbody><tr><td>L1</td><td>Direct</td><td class="text-green">0.85%</td></tr><tr><td>L2</td><td>Sub</td><td class="text-green">0.45%</td></tr><tr><td>L3</td><td>Team</td><td class="text-green">0.25%</td></tr></tbody>
          </table>
        </div>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    root.querySelector('#prCopy').addEventListener('click', () => {
      try { navigator.clipboard.writeText(u.inviteCode); } catch { /* */ }
      TP.UI.toast('Invite code copied!', 'success');
    });
  }

  // ---------- 7. ACCOUNT ----------
  function renderAccount(root) {
    stopTimers();
    const st = TP.Store.get();
    const u = TP.Store.getUser();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Account', back: 'home' })}
        <div class="card flex items-center gap-3">
          <img src="assets/avatar-user.jpg" alt="Avatar" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid var(--orange)">
          <div>
            <strong>${TP.Fmt.esc(u.name)} <span class="badge badge-blue">VIP${u.vip}</span></strong>
            <div class="text-xs text-muted">UID ${u.uid} · ${u.phone}</div>
            <div class="text-gold font-black tabular" style="font-size:18px" data-bal>${TP.Fmt.money(u.balance)}</div>
          </div>
        </div>
        <div class="acct-grid">
          <button type="button" class="btn btn-green" id="acDep">Add Coins</button>
          <button type="button" class="btn btn-orange" id="acWd">Demo Vault</button>
        </div>
        <div class="mt-3">
          <button type="button" class="list-tile" id="acBets"><span class="tile-icon">🎲</span><span class="tile-text"><strong>My Bets</strong><span>${st.bets.length} records</span></span>${TP.UI.ICONS.chev}</button>
          <button type="button" class="list-tile" id="acTxs"><span class="tile-icon green">₹</span><span class="tile-text"><strong>Transactions</strong><span>${st.transactions.length} entries</span></span>${TP.UI.ICONS.chev}</button>
          <button type="button" class="list-tile" id="acInfo"><span class="tile-icon orange">ℹ</span><span class="tile-text"><strong>Game Info & Rules</strong><span>100 demo games · Virtual coins only</span></span>${TP.UI.ICONS.chev}</button>
          <button type="button" class="list-tile" id="acSound"><span class="tile-icon violet">🔊</span><span class="tile-text"><strong>Sound Effects</strong><span>${st.settings.sound ? 'Enabled' : 'Muted'}</span></span></button>
          <button type="button" class="list-tile" id="acLogout"><span class="tile-icon red">↪</span><span class="tile-text"><strong>Log Out</strong><span>Return to login</span></span></button>
        </div>
      </div>
    `;
    TP.UI.bindShellChrome(root);
    root.querySelector('#acDep').addEventListener('click', openRechargeDialog);
    root.querySelector('#acWd').addEventListener('click', openWithdrawDialog);
    root.querySelector('#acInfo').addEventListener('click', openInfoDialog);
    root.querySelector('#acBets').addEventListener('click', () => TP.UI.openDialog({
      title: 'Bet History',
      body: st.bets.slice(0, 40).map((b) => `<div class="ledger-row"><div><strong class="text-sm">#${b.gameId} ${b.type}: ${b.selection}</strong><div class="text-xs text-muted">Stake ${TP.Fmt.money(b.stake)}</div></div><span class="badge ${b.status === 'win' ? 'badge-green' : b.status === 'loss' ? 'badge-red' : 'badge-blue'}">${b.status === 'win' ? `+₹${b.payout}` : b.status}</span></div>`).join('') || '<div class="text-muted text-center">No bets yet.</div>'
    }));
    root.querySelector('#acTxs').addEventListener('click', () => TP.UI.openDialog({
      title: 'Transactions',
      body: st.transactions.slice(0, 40).map((t) => `<div class="ledger-row"><div><strong class="text-sm">${TP.Fmt.esc(t.label)}</strong><div class="text-xs text-muted">${TP.Fmt.time(t.ts)}</div></div><strong class="${t.amount >= 0 ? 'text-green' : 'text-red'}">${t.amount >= 0 ? '+' : ''}${TP.Fmt.money(t.amount)}</strong></div>`).join('')
    }));
    root.querySelector('#acSound').addEventListener('click', () => { st.settings.sound = !st.settings.sound; TP.Store.save(); renderAccount(root); });
    root.querySelector('#acLogout').addEventListener('click', () => { TP.Store.logout(); TP.App.go('login'); });
  }

  return { renderLogin, renderRegister, renderHome, renderAll, renderGame, renderActivity, renderPromotion, renderAccount, stopTimers };
})();
