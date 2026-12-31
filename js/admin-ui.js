/* =====================================================================
   TirangaPlay — Admin Panel UI (#admin)
   Strictly talks to server-authoritative /api/admin/* endpoints.
   Never grants client-side admin privileges or overrides fair RNG seeds.
   ===================================================================== */
window.TP = window.TP || {};

TP.AdminUI = (function () {
  let activeTab = 'rounds';

  function req(path, opts) {
    if (TP.Http && typeof TP.Http.api === 'function') {
      return TP.Http.api(path, opts);
    }
    const base = String((window.TP_CONFIG && window.TP_CONFIG.API_BASE) || '').replace(/\/+$/, '');
    if (!base) return Promise.reject(new Error('Backend API URL is not configured yet.'));
    return fetch(`${base}${path}`, {
      credentials: 'include',
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(opts && opts.headers) }
    }).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    });
  }

  function esc(v) {
    return (TP.Fmt && TP.Fmt.esc ? TP.Fmt.esc(v) : String(v ?? ''));
  }

  function renderTabs() {
    const tabs = [
      ['rounds', 'Rounds'],
      ['games', 'Games'],
      ['users', 'Users'],
      ['audit', 'Audit']
    ];
    return `
      <div class="adm-tabs" role="tablist">
        ${tabs.map(([k, label]) => `<button type="button" class="adm-tab ${activeTab === k ? 'active' : ''}" data-adm-tab="${k}">${label}</button>`).join('')}
      </div>
    `;
  }

  async function loadTabBody(bodyEl, statusEl) {
    statusEl.hidden = true;
    bodyEl.innerHTML = `<div class="adm-card"><div class="adm-meta">Loading ${esc(activeTab)}…</div></div>`;
    try {
      if (activeTab === 'rounds') {
        const data = await req('/api/admin/rounds');
        const rows = Array.isArray(data.rounds) ? data.rounds : [];
        bodyEl.innerHTML = rows.length
          ? rows.map((r) => `
              <div class="adm-card">
                <div class="adm-row">
                  <strong>${esc(r.slug || '')} · ${esc(r.period)}</strong>
                  <span>${r.closed ? 'Settled' : 'Open'}</span>
                </div>
                <div class="adm-meta">Seed hash: ${esc(r.seedHash || '—')}</div>
                <div class="adm-meta">Close: ${esc(r.closeAt || '')}</div>
                <div class="adm-actions">
                  ${r.closed
                    ? `<span class="adm-meta">Result: ${esc(JSON.stringify(r.result || {}))}</span>`
                    : `<button type="button" class="adm-btn primary" data-draw-now="${esc(r.id)}">Draw now (fair seed)</button>`}
                </div>
              </div>
            `).join('')
          : `<div class="adm-card"><div class="adm-meta">No rounds found.</div></div>`;
        bodyEl.querySelectorAll('[data-draw-now]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            try {
              await req(`/api/admin/rounds/${btn.dataset.drawNow}/draw-now`, { method: 'POST' });
              if (TP.UI) TP.UI.showToast('Round settled via commit-reveal seed.', 'success');
              loadTabBody(bodyEl, statusEl);
            } catch (err) {
              statusEl.hidden = false;
              statusEl.className = 'adm-banner err';
              statusEl.textContent = err.message || 'Draw failed.';
              btn.disabled = false;
            }
          });
        });
      } else if (activeTab === 'games') {
        const data = await req('/api/admin/games');
        const games = Array.isArray(data.games) ? data.games : [];
        bodyEl.innerHTML = games.length
          ? games.map((g) => {
              const cfg = g.config || {};
              return `
                <div class="adm-card" data-game-card="${esc(g.id)}">
                  <div class="adm-row">
                    <strong>${esc(g.slug)}</strong>
                    <button type="button" class="adm-btn ${g.enabled ? 'primary' : 'danger'}" data-toggle-game="${esc(g.id)}" data-enabled="${g.enabled ? '1' : '0'}">${g.enabled ? 'Enabled' : 'Disabled'}</button>
                  </div>
                  <div class="adm-form-grid">
                    <label class="adm-meta">Min stake<input class="adm-input" type="number" data-min="${esc(g.id)}" value="${esc(cfg.minStake ?? 10)}"></label>
                    <label class="adm-meta">Max stake<input class="adm-input" type="number" data-max="${esc(g.id)}" value="${esc(cfg.maxStake ?? 10000)}"></label>
                  </div>
                  <div class="adm-actions">
                    <button type="button" class="adm-btn" data-save-game="${esc(g.id)}">Save config</button>
                  </div>
                </div>
              `;
            }).join('')
          : `<div class="adm-card"><div class="adm-meta">No games configured.</div></div>`;
        bodyEl.querySelectorAll('[data-toggle-game]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.toggleGame;
            const nextEnabled = btn.dataset.enabled !== '1';
            btn.disabled = true;
            try {
              await req(`/api/admin/games/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ enabled: nextEnabled })
              });
              loadTabBody(bodyEl, statusEl);
            } catch (err) {
              statusEl.hidden = false;
              statusEl.className = 'adm-banner err';
              statusEl.textContent = err.message || 'Update failed.';
              btn.disabled = false;
            }
          });
        });
        bodyEl.querySelectorAll('[data-save-game]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.saveGame;
            const minStake = Number(bodyEl.querySelector(`[data-min="${id}"]`).value);
            const maxStake = Number(bodyEl.querySelector(`[data-max="${id}"]`).value);
            btn.disabled = true;
            try {
              await req(`/api/admin/games/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ minStake, maxStake })
              });
              if (TP.UI) TP.UI.showToast('Game config updated.', 'success');
              loadTabBody(bodyEl, statusEl);
            } catch (err) {
              statusEl.hidden = false;
              statusEl.className = 'adm-banner err';
              statusEl.textContent = err.message || 'Config update failed.';
              btn.disabled = false;
            }
          });
        });
      } else if (activeTab === 'users') {
        const data = await req('/api/admin/users');
        const users = Array.isArray(data.users) ? data.users : [];
        bodyEl.innerHTML = users.length
          ? users.map((u) => `
              <div class="adm-card">
                <div class="adm-row">
                  <strong>${esc(u.email)}</strong>
                  <span>${esc(u.role)} · ${esc(u.status)}</span>
                </div>
                <div class="adm-meta">Balance: ₹${Number(u.balance || 0).toFixed(2)}</div>
                <div class="adm-form-grid">
                  <input class="adm-input" type="number" min="1" step="1" placeholder="Amount" data-amt="${esc(u.id)}">
                  <input class="adm-input" type="text" placeholder="Reason (min 3 chars)" data-rsn="${esc(u.id)}">
                </div>
                <div class="adm-actions">
                  <button type="button" class="adm-btn primary" data-credit="${esc(u.id)}">Credit</button>
                  <button type="button" class="adm-btn" data-debit="${esc(u.id)}">Debit</button>
                  <button type="button" class="adm-btn danger" data-status="${esc(u.id)}" data-next="${u.status === 'blocked' ? 'active' : 'blocked'}">${u.status === 'blocked' ? 'Unblock' : 'Block'}</button>
                </div>
              </div>
            `).join('')
          : `<div class="adm-card"><div class="adm-meta">No users found.</div></div>`;
        const bindAdj = (attr, kind) => {
          bodyEl.querySelectorAll(`[${attr}]`).forEach((btn) => {
            btn.addEventListener('click', async () => {
              const id = btn.getAttribute(attr);
              const amount = Number(bodyEl.querySelector(`[data-amt="${id}"]`).value);
              const reason = String(bodyEl.querySelector(`[data-rsn="${id}"]`).value || '').trim();
              btn.disabled = true;
              try {
                await req(`/api/admin/users/${id}/${kind}`, {
                  method: 'POST',
                  body: JSON.stringify({ amount, reason })
                });
                loadTabBody(bodyEl, statusEl);
              } catch (err) {
                statusEl.hidden = false;
                statusEl.className = 'adm-banner err';
                statusEl.textContent = err.message || 'Adjustment failed.';
                btn.disabled = false;
              }
            });
          });
        };
        bindAdj('data-credit', 'credit');
        bindAdj('data-debit', 'debit');
        bodyEl.querySelectorAll('[data-status]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.status;
            const status = btn.dataset.next;
            btn.disabled = true;
            try {
              await req(`/api/admin/users/${id}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status, reason: `Admin set ${status}` })
              });
              loadTabBody(bodyEl, statusEl);
            } catch (err) {
              statusEl.hidden = false;
              statusEl.className = 'adm-banner err';
              statusEl.textContent = err.message || 'Status update failed.';
              btn.disabled = false;
            }
          });
        });
      } else {
        const data = await req('/api/admin/audit-logs');
        const logs = Array.isArray(data.logs) ? data.logs : [];
        bodyEl.innerHTML = logs.length
          ? logs.map((l) => `
              <div class="adm-card">
                <div class="adm-row"><strong>${esc(l.action)}</strong><span class="adm-meta">${esc(l.target_type)}</span></div>
                <div class="adm-meta">${esc(l.target_id)} · ${esc(l.created_at)}</div>
                <div class="adm-meta">${esc(JSON.stringify(l.details || {}))}</div>
              </div>
            `).join('')
          : `<div class="adm-card"><div class="adm-meta">No audit entries yet.</div></div>`;
      }
    } catch (err) {
      statusEl.hidden = false;
      statusEl.className = 'adm-banner err';
      statusEl.textContent = err.message || 'Admin API unavailable (requires backend URL and DB admin role).';
      bodyEl.innerHTML = `<div class="adm-card"><div class="adm-meta">Connect <code>API_BASE</code> / <code>VITE_API_URL</code> and sign in as a server-verified admin account.</div></div>`;
    }
  }

  function render(root) {
    root.innerHTML = `
      <div class="adm-screen">
        <div class="adm-head">
          <button type="button" class="icon-btn" id="admBack" aria-label="Back">‹</button>
          <h1>Admin Console</h1>
          <span class="adm-pill">Server-gated</span>
        </div>
        <div class="adm-banner" id="admStatus" hidden></div>
        ${renderTabs()}
        <div id="admBody"></div>
      </div>
    `;
    const bodyEl = root.querySelector('#admBody');
    const statusEl = root.querySelector('#admStatus');
    root.querySelector('#admBack').addEventListener('click', () => { location.hash = '#account'; });
    root.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.admTab;
        root.querySelectorAll('[data-adm-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        loadTabBody(bodyEl, statusEl);
      });
    });
    loadTabBody(bodyEl, statusEl);
  }

  return { render };
})();
