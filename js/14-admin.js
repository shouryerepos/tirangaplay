/* =====================================================================
   PART 7 — 14-admin.js · Full Admin Console
   Per-game card (live period, countdown, forced-result input matching
   result shape, Draw now, auto-random toggle, payoutMap inputs, min/max
   stake, on/off), Global RTP override, User credit/debit/block,
   Recharge approve, Withdrawal approve, Results log w/ edit,
   Announcement ticker, Maintenance mode.
   ===================================================================== */
window.TP = window.TP || {};

TP.Admin = (function () {
  let tab = 'games';
  let filterCat = 'lottery';
  let searchQ = '';

  function render(root) {
    const st = TP.Store.get();
    const pendingRc = st.recharges.filter((r) => r.status === 'pending').length;
    const pendingWd = st.withdrawals.filter((w) => w.status === 'pending').length;

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Admin Console', back: 'home' })}

        <div class="admin-kpi-grid">
          <div class="admin-kpi"><span>Total Games</span><strong>100 (${TP.Catalog.GAMES.filter((g) => TP.Store.effectiveGame(g.id).enabled).length} ON)</strong></div>
          <div class="admin-kpi"><span>Forced Queue</span><strong class="text-orange">${Object.keys(st.admin.forcedResults).length} active</strong></div>
          <div class="admin-kpi"><span>Pending Recharges</span><strong class="text-green">${pendingRc}</strong></div>
          <div class="admin-kpi"><span>Pending Withdraws</span><strong class="text-red">${pendingWd}</strong></div>
        </div>

        <div class="seg-tabs mb-3">
          ${[['games', 'Games'], ['global', 'Global'], ['users', 'Users'], ['money', `Queue (${pendingRc + pendingWd})`], ['logs', 'Logs']].map(([k, lbl]) => `
            <button type="button" class="seg-tab ${tab === k ? 'active' : ''}" data-atab="${k}" style="padding:0 8px;font-size:11.5px">${lbl}</button>
          `).join('')}
        </div>

        <div id="adminPane"></div>
      </div>
    `;

    TP.UI.bindShellChrome(root);
    root.querySelectorAll('[data-atab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.atab; render(root); }));

    const pane = root.querySelector('#adminPane');
    if (tab === 'games') renderGamesPane(pane);
    else if (tab === 'global') renderGlobalPane(pane);
    else if (tab === 'users') renderUsersPane(pane);
    else if (tab === 'money') renderMoneyPane(pane);
    else renderLogsPane(pane);
  }

  function renderGamesPane(pane) {
    const list = TP.Catalog.GAMES.filter((g) => {
      const catOk = filterCat === 'all' || g.cat === filterCat;
      const qOk = !searchQ || g.name.toLowerCase().includes(searchQ) || String(g.id) === searchQ;
      return catOk && qOk;
    }).slice(0, 30);

    pane.innerHTML = `
      <div class="search-row">
        <div class="input-wrap"><input type="search" id="admSearch" placeholder="Search game or #id (1-100)" value="${TP.Fmt.esc(searchQ)}"></div>
      </div>
      <div class="pill-scroll mb-2">
        ${['all', 'lottery', 'original', 'casino', 'slots', 'fishing', 'rummy', 'sports'].map((c) => `<button type="button" class="filter-pill ${filterCat === c ? 'active' : ''}" data-acat="${c}">${c.toUpperCase()}</button>`).join('')}
      </div>
      ${list.map((base) => {
        const g = TP.Store.effectiveGame(base.id);
        const rnd = TP.Engine.activeRound(g.id);
        const forced = TP.Engine.peekForced(g.id);
        const hint = TP.Catalog.resultShapeHint(g);
        return `
          <div class="admin-game-card ${g.enabled ? '' : 'off'}" data-agcard="${g.id}">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <img src="${g.img}" alt="" style="width:32px;height:32px;border-radius:6px;object-fit:cover">
                <div>
                  <strong class="text-sm">#${g.id} ${TP.Fmt.esc(g.name)}</strong>
                  <div class="text-xs text-muted tabular">Period ${rnd.period.slice(-6)} · <span data-atimer="${g.id}">${g.roundSec > 0 ? `${rnd.secondsLeft}s` : 'Instant'}</span></div>
                </div>
              </div>
              <label class="flex items-center gap-1 text-xs">
                <span>ON</span>
                <input type="checkbox" class="tp-switch" data-aon="${g.id}" ${g.enabled ? 'checked' : ''}>
              </label>
            </div>

            <div class="admin-game-grid">
              <div><label class="text-xs text-muted">Min Stake</label><input type="number" class="admin-mini-input" data-amin="${g.id}" value="${g.minStake}"></div>
              <div><label class="text-xs text-muted">Max Stake</label><input type="number" class="admin-mini-input" data-amax="${g.id}" value="${g.maxStake}"></div>
              <div><label class="text-xs text-muted">RTP %</label><input type="number" step="0.1" class="admin-mini-input" data-artp="${g.id}" value="${g.rtp}"></div>
              <div class="flex items-center justify-between" style="padding-top:14px">
                <span class="text-xs text-muted">Auto-random</span>
                <input type="checkbox" class="tp-switch" data-aauto="${g.id}" ${g.autoRandom ? 'checked' : ''}>
              </div>
            </div>

            <div class="mt-2">
              <label class="text-xs text-muted">Force Result JSON ${forced ? `<span class="badge badge-orange">LOCKED</span>` : ''}</label>
              <input type="text" class="admin-mini-input" style="font-family:monospace" data-aforce="${g.id}" value='${forced ? JSON.stringify(forced) : ''}' placeholder='${hint}'>
            </div>

            <div class="mt-2">
              <label class="text-xs text-muted">payoutMap JSON</label>
              <textarea class="admin-json-input" data-apay="${g.id}">${JSON.stringify(g.payoutMap)}</textarea>
            </div>

            <div class="flex gap-2 mt-2">
              <button type="button" class="btn btn-xs btn-orange" style="flex:1" data-asaveforce="${g.id}">Force Next</button>
              <button type="button" class="btn btn-xs btn-primary" style="flex:1" data-adraw="${g.id}">Draw Now</button>
              <button type="button" class="btn btn-xs btn-green" style="flex:1" data-asavecfg="${g.id}">Save Cfg</button>
            </div>
          </div>
        `;
      }).join('')}
    `;

    pane.querySelector('#admSearch').addEventListener('input', (e) => { searchQ = e.target.value.trim().toLowerCase(); renderGamesPane(pane); });
    pane.querySelectorAll('[data-acat]').forEach((b) => b.addEventListener('click', () => { filterCat = b.dataset.acat; renderGamesPane(pane); }));

    pane.querySelectorAll('[data-aon]').forEach((el) => el.addEventListener('change', () => {
      TP.Store.setGameOverride(Number(el.dataset.aon), { enabled: el.checked });
      TP.UI.toast(`Game #${el.dataset.aon} ${el.checked ? 'enabled' : 'disabled'}`, 'info');
      renderGamesPane(pane);
    }));
    pane.querySelectorAll('[data-aauto]').forEach((el) => el.addEventListener('change', () => {
      TP.Store.setGameOverride(Number(el.dataset.aauto), { autoRandom: el.checked });
      TP.UI.toast(`Auto-random ${el.checked ? 'ON' : 'OFF'} for #${el.dataset.aauto}`, 'info');
    }));
    pane.querySelectorAll('[data-asaveforce]').forEach((btn) => btn.addEventListener('click', () => {
      const gid = Number(btn.dataset.asaveforce);
      const raw = pane.querySelector(`[data-aforce="${gid}"]`).value.trim();
      const st = TP.Store.get();
      if (!raw) { delete st.admin.forcedResults[gid]; TP.Store.save(); TP.UI.toast(`Cleared force for #${gid}`, 'info'); return renderGamesPane(pane); }
      try {
        st.admin.forcedResults[gid] = JSON.parse(raw);
        TP.Store.save();
        TP.UI.toast(`Forced #${gid} next result!`, 'warning');
        renderGamesPane(pane);
      } catch { TP.UI.toast('Invalid JSON for forced result.', 'error'); }
    }));
    pane.querySelectorAll('[data-adraw]').forEach((btn) => btn.addEventListener('click', () => {
      const gid = Number(btn.dataset.adraw);
      const sum = TP.Engine.closeRound(gid);
      TP.UI.toast(`Drew #${gid}: ${JSON.stringify(sum.round.result).slice(0, 40)}`, 'success');
      renderGamesPane(pane);
    }));
    pane.querySelectorAll('[data-asavecfg]').forEach((btn) => btn.addEventListener('click', () => {
      const gid = Number(btn.dataset.asavecfg);
      try {
        const minStake = Number(pane.querySelector(`[data-amin="${gid}"]`).value) || 10;
        const maxStake = Number(pane.querySelector(`[data-amax="${gid}"]`).value) || 10000;
        const rtp = Number(pane.querySelector(`[data-artp="${gid}"]`).value) || 96;
        const payoutMap = JSON.parse(pane.querySelector(`[data-apay="${gid}"]`).value);
        TP.Store.setGameOverride(gid, { minStake, maxStake, rtp, payoutMap });
        TP.UI.toast(`Saved config for #${gid}`, 'success');
      } catch { TP.UI.toast('Invalid payoutMap JSON.', 'error'); }
    }));
  }

  function renderGlobalPane(pane) {
    const ad = TP.Store.get().admin;
    pane.innerHTML = `
      <div class="card">
        <div class="field">
          <label class="field-label">Global RTP Override (94–97, blank = per-game default)</label>
          <div class="input-wrap"><input type="number" step="0.1" id="admGlobRtp" value="${ad.globalRtp !== null ? ad.globalRtp : ''}" placeholder="Default"></div>
        </div>
        <div class="field">
          <label class="field-label">Announcement Ticker Text</label>
          <div class="input-wrap"><input type="text" id="admTicker" value="${TP.Fmt.esc(ad.ticker)}"></div>
        </div>
        <div class="flex items-center justify-between py-2 mt-2">
          <div><strong class="text-sm">Maintenance Mode</strong><div class="text-xs text-muted">Locks user screens behind overlay</div></div>
          <input type="checkbox" class="tp-switch" id="admMaint" ${ad.maintenance ? 'checked' : ''}>
        </div>
        <button type="button" class="btn btn-primary btn-block mt-3" id="admSaveGlob">Save Global Settings</button>
        <button type="button" class="btn btn-ghost btn-block mt-2" id="admResetAll" style="color:#ff9c94;border-color:rgba(240,68,56,0.5)">Reset All Local Demo Data</button>
      </div>
    `;
    pane.querySelector('#admSaveGlob').addEventListener('click', () => {
      const rVal = pane.querySelector('#admGlobRtp').value.trim();
      ad.globalRtp = rVal === '' ? null : Math.max(85, Math.min(99, Number(rVal)));
      ad.ticker = pane.querySelector('#admTicker').value.trim() || ad.ticker;
      ad.maintenance = pane.querySelector('#admMaint').checked;
      TP.Store.save();
      document.getElementById('maintOverlay').hidden = !ad.maintenance;
      TP.UI.toast('Global settings saved!', 'success');
    });
    pane.querySelector('#admResetAll').addEventListener('click', () => {
      TP.Store.resetAll();
      TP.UI.syncBalance();
      TP.UI.toast('All demo data reset.', 'info');
      TP.App.go('login');
    });
  }

  function renderUsersPane(pane) {
    const users = TP.Store.get().users;
    pane.innerHTML = users.map((u) => `
      <div class="admin-user-row">
        <div class="flex items-center justify-between">
          <div><strong>${TP.Fmt.esc(u.name)}</strong> <span class="badge ${u.blocked ? 'badge-red' : 'badge-green'}">${u.blocked ? 'BLOCKED' : 'ACTIVE'}</span><div class="text-xs text-muted">UID ${u.uid} · ${u.phone}</div></div>
          <strong class="text-gold tabular">${TP.Fmt.money(u.balance)}</strong>
        </div>
        <div class="flex gap-2 mt-2">
          <button type="button" class="btn btn-xs btn-green" style="flex:1" data-ucred="${u.id}">+₹500</button>
          <button type="button" class="btn btn-xs btn-orange" style="flex:1" data-udeb="${u.id}">-₹100</button>
          <button type="button" class="btn btn-xs ${u.blocked ? 'btn-blue' : 'btn-red'}" style="flex:1" data-ublk="${u.id}">${u.blocked ? 'Unblock' : 'Block'}</button>
        </div>
      </div>
    `).join('');
    pane.querySelectorAll('[data-ucred]').forEach((b) => b.addEventListener('click', () => { TP.Store.credit(500, 'Admin Credit', 'admin', b.dataset.ucred); TP.UI.syncBalance(); renderUsersPane(pane); TP.UI.toast('+₹500 credited', 'success'); }));
    pane.querySelectorAll('[data-udeb]').forEach((b) => b.addEventListener('click', () => { const r = TP.Store.debit(100, 'Admin Debit', 'admin', b.dataset.udeb); if (!r.ok) return TP.UI.toast(r.msg, 'error'); TP.UI.syncBalance(); renderUsersPane(pane); TP.UI.toast('-₹100 debited', 'info'); }));
    pane.querySelectorAll('[data-ublk]').forEach((b) => b.addEventListener('click', () => { const u = TP.Store.getUser(b.dataset.ublk); u.blocked = !u.blocked; TP.Store.save(); renderUsersPane(pane); TP.UI.toast(`${u.name} ${u.blocked ? 'blocked' : 'unblocked'}`, 'warning'); }));
  }

  function renderMoneyPane(pane) {
    const st = TP.Store.get();
    pane.innerHTML = `
      <h3 class="text-sm font-bold mb-2">Recharge Requests</h3>
      ${st.recharges.map((r) => `
        <div class="ledger-row">
          <div><strong class="text-sm">${TP.Fmt.money(r.amount)}</strong> <span class="badge ${r.status === 'approved' ? 'badge-green' : r.status === 'rejected' ? 'badge-red' : 'badge-orange'}">${r.status}</span><div class="text-xs text-muted">${r.method} · ${r.ref}</div></div>
          ${r.status === 'pending' ? `<div class="flex gap-1"><button type="button" class="btn btn-xs btn-green" data-rcok="${r.id}">Approve</button><button type="button" class="btn btn-xs btn-red" data-rcno="${r.id}">Reject</button></div>` : ''}
        </div>
      `).join('')}
      <h3 class="text-sm font-bold mt-3 mb-2">Withdrawal Requests</h3>
      ${st.withdrawals.map((w) => `
        <div class="ledger-row">
          <div><strong class="text-sm">${TP.Fmt.money(w.amount)}</strong> <span class="badge ${w.status === 'approved' ? 'badge-green' : w.status === 'rejected' ? 'badge-red' : 'badge-orange'}">${w.status}</span><div class="text-xs text-muted">${w.dest}</div></div>
          ${w.status === 'pending' ? `<div class="flex gap-1"><button type="button" class="btn btn-xs btn-green" data-wdok="${w.id}">Approve</button><button type="button" class="btn btn-xs btn-red" data-wdno="${w.id}">Reject</button></div>` : ''}
        </div>
      `).join('')}
    `;
    pane.querySelectorAll('[data-rcok]').forEach((b) => b.addEventListener('click', () => { TP.Store.approveRecharge(b.dataset.rcok); TP.UI.syncBalance(); renderMoneyPane(pane); TP.UI.toast('Recharge approved & credited', 'success'); }));
    pane.querySelectorAll('[data-rcno]').forEach((b) => b.addEventListener('click', () => { TP.Store.rejectRecharge(b.dataset.rcno); renderMoneyPane(pane); }));
    pane.querySelectorAll('[data-wdok]').forEach((b) => b.addEventListener('click', () => { TP.Store.approveWithdraw(b.dataset.wdok); renderMoneyPane(pane); TP.UI.toast('Withdrawal approved', 'success'); }));
    pane.querySelectorAll('[data-wdno]').forEach((b) => b.addEventListener('click', () => { TP.Store.rejectWithdraw(b.dataset.wdno); TP.UI.syncBalance(); renderMoneyPane(pane); TP.UI.toast('Rejected & refunded', 'info'); }));
  }

  function renderLogsPane(pane) {
    const rounds = TP.Store.get().rounds.slice(0, 30);
    if (!rounds.length) { pane.innerHTML = `<div class="card text-center text-muted">No closed rounds yet. Play any game or click Draw Now.</div>`; return; }
    pane.innerHTML = rounds.map((r) => `
      <div class="admin-user-row">
        <div class="flex items-center justify-between text-xs mb-1">
          <strong>#${r.gameId} · ${r.period.slice(-6)}</strong>
          <span class="badge ${r.forced ? 'badge-orange' : 'badge-blue'}">${r.forced ? 'FORCED' : 'RNG'}</span>
        </div>
        <input type="text" class="admin-mini-input" style="font-family:monospace" data-lres="${r.id}" value='${TP.Fmt.esc(JSON.stringify(r.result))}'>
        <button type="button" class="btn btn-xs btn-blue mt-1 w-full" data-lsave="${r.id}">Save Edited Result</button>
      </div>
    `).join('');
    pane.querySelectorAll('[data-lsave]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.lsave;
      const rec = TP.Store.get().rounds.find((x) => x.id === id);
      try { rec.result = JSON.parse(pane.querySelector(`[data-lres="${id}"]`).value); rec.forced = true; TP.Store.save(); TP.UI.toast('Result log updated!', 'success'); renderLogsPane(pane); }
      catch { TP.UI.toast('Invalid JSON', 'error'); }
    }));
  }

  return { render };
})();
