/* =====================================================================
   TirangaPlay · Promotion Screen — Live Working Obsidian Black Edition
   Live rebate claim bar wired directly to TP.API, real invite code,
   3-level rebate chain, searchable My team, collapsible daily History,
   Share/Copy, and How rebate works bottom sheet.
   ===================================================================== */
window.TP = window.TP || {};

TP.PromotionUI = (function () {
  const TIERS = [
    { name: 'Direct', who: 'Friends you invite', rate: 0.85 },
    { name: 'Sub', who: 'People they invite', rate: 0.45 },
    { name: 'Team', who: 'One level further', rate: 0.25 }
  ];
  const SAMPLE_MEMBERS = [
    ['10482', 1, '30 Dec'],
    ['10735', 1, '30 Dec'],
    ['11194', 2, '30 Dec'],
    ['11602', 2, '29 Dec'],
    ['11947', 3, '29 Dec']
  ];
  const SAMPLE_HISTORY = [
    ['30 Dec', 300, 200, 100],
    ['29 Dec', 400, 200, 100],
    ['28 Dec', 200, 100, 0]
  ];

  let activeTab = 'rebate';
  let teamLevel = 0;

  const rs = (n) => `₹${Number(n).toFixed(2)}`;
  const calcDayPay = (d) => TIERS.reduce((sum, t, i) => sum + (d[i + 1] * t.rate) / 100, 0);

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    }
  }

  function render(root) {
    const u = TP.API.getUser();
    const rb = TP.API.getRebateInfo();
    const code = u.inviteCode || (`TP${String(u.uid || '2026').slice(-6)}`);
    const baseRebate = SAMPLE_HISTORY.reduce((s, d) => s + calcDayPay(d), 0);
    const totalRebate = Math.round((baseRebate + rb.totalRebate) * 100) / 100;
    const lastPayout = rb.history && rb.history.length ? rb.history[0].amount : (SAMPLE_HISTORY.length ? calcDayPay(SAMPLE_HISTORY[0]) : 0);

    root.innerHTML = `
      <div class="pm-u">
        <header class="pm-head">
          <button type="button" class="pm-back" id="pmBackBtn" aria-label="Back">‹</button>
          <h1>Promotion</h1>
          <div class="pm-bal"><small>Demo</small><span data-bal>${TP.Fmt.money(u.balance)}</span></div>
        </header>

        <div class="pm-ticket">
          <div class="pm-top">
            <p>Your demo invite code</p>
            <div class="pm-code" id="pmCode">${TP.Fmt.esc(code)}</div>
          </div>
          <div class="pm-tear"></div>
          <div class="pm-actions">
            <button type="button" class="pm-primary" id="pmShareBtn">Share invite link</button>
            <button type="button" class="pm-secondary" id="pmCopyBtn">Copy code</button>
          </div>
        </div>

        <div class="pm-stats">
          <div><b class="pm-money">${rs(totalRebate)}</b><span>Total rebate</span></div>
          <div><b class="pm-money">${rs(lastPayout)}</b><span>Last payout</span></div>
          <div><b>${SAMPLE_MEMBERS.length}</b><span>Team members</span></div>
        </div>

        <div class="pm-claim-bar">
          <div>
            <strong>${rb.claimable >= 0.01 ? `${rs(rb.claimable)} Ready` : '₹0.00 Claimable'}</strong>
            <small>Live turnover rebate (${rb.ratePct})</small>
          </div>
          <button type="button" class="pm-claim-mini" id="pmClaimRbBtn" ${rb.claimable >= 0.01 ? '' : 'disabled'}>Claim Rebate</button>
        </div>

        <div class="pm-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="${activeTab === 'rebate'}" data-pm-tab="rebate">Rebate</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'team'}" data-pm-tab="team">My team</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'history'}" data-pm-tab="history">History</button>
        </div>

        <section class="pm-sec" id="pmRebateSec" ${activeTab === 'rebate' ? '' : 'hidden'}>
          <ol class="pm-chain">
            ${TIERS.map((t, i) => `
              <li>
                <div class="pm-node">${i + 1}</div>
                <div class="pm-grow"><b>${t.name}</b><span>${t.who}</span></div>
                <div class="pm-rate"><b class="pm-money">${t.rate}%</b><span>${rs(t.rate * 10)} per ₹1,000</span></div>
              </li>
            `).join('')}
          </ol>
          <button type="button" class="pm-secondary pm-wide" id="pmHowBtn">How rebate works</button>
        </section>

        <section class="pm-sec" id="pmTeamSec" ${activeTab === 'team' ? '' : 'hidden'}>
          <input class="pm-search" id="pmSearch" type="search" inputmode="numeric" placeholder="Search by member ID" aria-label="Search by member ID">
          <div class="pm-chips" id="pmChips"></div>
          <div id="pmMembers"></div>
        </section>

        <section class="pm-sec" id="pmHistorySec" ${activeTab === 'history' ? '' : 'hidden'}>
          ${rb.history && rb.history.length ? rb.history.slice(0, 6).map((h) => `
            <div class="pm-row">
              <div class="pm-node" style="color:#7ee2a8;border-color:#21463a">₹</div>
              <div class="pm-grow"><b>Live rebate (${h.ratePct})</b><span>${TP.Fmt.dateTime(h.ts)}</span></div>
              <div class="pm-rate"><b class="pm-money">+${rs(h.amount)}</b></div>
            </div>
          `).join('') : ''}
          ${SAMPLE_HISTORY.map((d) => `
            <details class="pm-day">
              <summary><b>${d[0]}</b><b class="pm-money">+${rs(calcDayPay(d))}</b></summary>
              <ul>
                ${TIERS.map((t, i) => `<li>${t.name}: ₹${d[i + 1]} × ${t.rate}% = ${rs((d[i + 1] * t.rate) / 100)}</li>`).join('')}
              </ul>
            </details>
          `).join('')}
        </section>

        <p class="pm-note">Demo only. Virtual coins, no real money.</p>
      </div>
    `;

    const drawTeam = () => {
      const q = (root.querySelector('#pmSearch').value || '').trim();
      root.querySelector('#pmChips').innerHTML = ['All', ...TIERS.map((t) => t.name)]
        .map((name, i) => `<button type="button" data-pm-lvl="${i}" aria-pressed="${i === teamLevel}">${name}</button>`).join('');
      const filtered = SAMPLE_MEMBERS.filter((m) => (!teamLevel || m[1] === teamLevel) && m[0].includes(q));
      root.querySelector('#pmMembers').innerHTML = filtered.length
        ? filtered.map((m) => `
            <div class="pm-row">
              <div class="pm-node">${m[1]}</div>
              <div class="pm-grow"><b>ID ${m[0]}</b><span>${TIERS[m[1] - 1].name}, joined ${m[2]}</span></div>
            </div>
          `).join('')
        : '<p class="pm-empty">No member found. Clear the search or choose All.</p>';
    };
    drawTeam();

    root.querySelector('#pmBackBtn').addEventListener('click', () => { location.hash = '#home'; });
    root.querySelector('#pmSearch').addEventListener('input', drawTeam);
    root.querySelector('#pmChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pm-lvl]');
      if (!btn) return;
      teamLevel = Number(btn.dataset.pmLvl) || 0;
      drawTeam();
    });

    root.querySelectorAll('[data-pm-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.pmTab;
        root.querySelectorAll('[data-pm-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
        root.querySelector('#pmRebateSec').hidden = activeTab !== 'rebate';
        root.querySelector('#pmTeamSec').hidden = activeTab !== 'team';
        root.querySelector('#pmHistorySec').hidden = activeTab !== 'history';
      });
    });

    const rbBtn = root.querySelector('#pmClaimRbBtn');
    if (rbBtn) {
      rbBtn.addEventListener('click', () => {
        try {
          const amt = TP.API.claimRebate();
          TP.Sound.coin();
          TP.UI.showToast(`Claimed ${rs(amt)} live rebate!`, 'success');
          render(root);
        } catch (err) {
          TP.UI.showToast(err.message || 'Play more rounds to claim.', 'error');
        }
      });
    }

    root.querySelector('#pmCopyBtn').addEventListener('click', async () => {
      const btn = root.querySelector('#pmCopyBtn');
      const ok = await copyText(code);
      if (!ok) { TP.UI.showToast('Copy failed. Long-press the code.', 'error'); return; }
      btn.textContent = 'Copied ✓';
      TP.UI.showToast('Invite code copied!', 'success');
      setTimeout(() => { if (btn) btn.textContent = 'Copy code'; }, 1800);
    });

    root.querySelector('#pmShareBtn').addEventListener('click', async () => {
      const url = `${location.href.split(/[?#]/)[0]}?ref=${encodeURIComponent(code)}`;
      try {
        await navigator.share({ title: 'TirangaPlay Demo', text: `Try TirangaPlay demo (virtual coins only). Code: ${code}`, url });
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        const ok = await copyText(url);
        TP.UI.showToast(ok ? 'Invite link copied!' : 'Sharing not available here', ok ? 'success' : 'error');
      }
    });

    root.querySelector('#pmHowBtn').addEventListener('click', () => {
      TP.UI.openSheet({
        title: 'How rebate works',
        body: `
          <ol style="padding:4px 0 6px 20px;line-height:1.6;font-size:13.5px;color:#cbd5e1">
            <li>Anyone who joins with your code is your <strong>Direct</strong> member.</li>
            <li>People they invite are your <strong>Sub</strong> members. The level after that is your <strong>Team</strong>.</li>
            <li>You get a virtual share of each level’s demo bets at the rate shown.</li>
            <li>Claim live turnover rebates directly above or check the <strong>History</strong> tab for daily payouts.</li>
          </ol>
        `
      });
    });
  }

  return { render };
})();
