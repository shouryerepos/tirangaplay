/* =====================================================================
   TirangaPlay · Promotion & 3-Level Referral Screen
   Connected to TP.API referral endpoints (Cloudflare D1 when API_BASE is set).
   Shows unique invite code, shareable ?ref= link, inline Apply invite code box,
   real 3-level team counts (Direct / Sub / Team), searchable members & live rebate.
   ===================================================================== */
window.TP = window.TP || {};

TP.PromotionUI = (function () {
  const TIERS = [
    { name: 'Direct', who: 'Friends you invite', rate: 0.85 },
    { name: 'Sub', who: 'People they invite', rate: 0.45 },
    { name: 'Team', who: 'One level further', rate: 0.25 }
  ];
  let activeTab = 'rebate';
  let teamLevel = 0;

  const rs = (n) => `₹${Number(n).toFixed(2)}`;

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
    const code = u.inviteCode || (`TP${String(u.uid || '584192').slice(-6)}`);
    const members = Array.isArray(u.referrals) ? u.referrals : [];
    const counts = {
      direct: members.filter((m) => Number(m.level) === 1).length,
      sub: members.filter((m) => Number(m.level) === 2).length,
      team: members.filter((m) => Number(m.level) === 3).length
    };
    const rebateHist = Array.isArray(rb.history) ? rb.history : [];
    const totalRebate = Math.round((Number(rb.totalRebate) || 0) * 100) / 100;
    const lastPayout = rebateHist.length ? Number(rebateHist[0].amount) || 0 : 0;

    root.innerHTML = `
      <div class="pm-u">
        <header class="pm-head">
          <button type="button" class="pm-back" id="pmBackBtn" aria-label="Back">‹</button>
          <h1>Promotion</h1>
          <div class="pm-bal"><span data-bal>${TP.Fmt.money(u.balance)}</span></div>
        </header>

        <div class="pm-ticket">
          <div class="pm-top">
            <p>Your invite code</p>
            <div class="pm-code" id="pmCode">${TP.Fmt.esc(code)}</div>
          </div>
          <div class="pm-tear"></div>
          <div class="pm-actions">
            <button type="button" class="pm-primary" id="pmShareBtn">Share invite link</button>
            <button type="button" class="pm-secondary" id="pmCopyBtn">Copy code</button>
          </div>
        </div>

        <div class="pm-stats">
          <div><b class="pm-money" id="pmTotalRb">${rs(totalRebate)}</b><span>Total rebate</span></div>
          <div><b class="pm-money">${rs(lastPayout)}</b><span>Last payout</span></div>
          <div><b id="pmTeamCount">${members.length}</b><span>Team members</span></div>
        </div>

        ${!u.referredBy ? `
          <div class="pm-claim-bar" style="gap:8px;align-items:center">
            <input id="pmRefInput" type="text" maxlength="20" placeholder="Enter friend's invite code" aria-label="Invite code" style="flex:1;min-width:0;height:38px;padding:0 11px;border-radius:10px;border:1px solid #3a4352;background:#0e1116;color:#f2f4f7;font:inherit;font-size:13px;text-transform:uppercase">
            <button type="button" class="pm-claim-mini" id="pmApplyRefBtn">Apply</button>
          </div>
        ` : `
          <div class="pm-claim-bar">
            <div>
              <strong style="color:#7ee2a8">Referred by ${TP.Fmt.esc(u.referredBy)}</strong>
              <small>Referral code linked to your account</small>
            </div>
            <span style="font-size:11px;font-weight:700;color:#7ee2a8;padding:4px 8px;border:1px solid rgba(126,226,168,0.35);border-radius:8px">Linked</span>
          </div>
        `}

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
                <div class="pm-grow"><b>${t.name}</b><span>${t.who} · <strong id="pmLvl${i + 1}Cnt">${i === 0 ? counts.direct : i === 1 ? counts.sub : counts.team}</strong> joined</span></div>
                <div class="pm-rate"><b class="pm-money">${t.rate}%</b><span>${rs(t.rate * 10)} per ₹1,000</span></div>
              </li>
            `).join('')}
          </ol>
          <button type="button" class="pm-secondary pm-wide" id="pmHowBtn">How referral works</button>
        </section>

        <section class="pm-sec" id="pmTeamSec" ${activeTab === 'team' ? '' : 'hidden'}>
          <input class="pm-search" id="pmSearch" type="search" placeholder="Search by member ID" aria-label="Search by member ID">
          <div class="pm-chips" id="pmChips"></div>
          <div id="pmMembers"></div>
        </section>

        <section class="pm-sec" id="pmHistorySec" ${activeTab === 'history' ? '' : 'hidden'}>
          ${rebateHist.length ? rebateHist.slice(0, 20).map((h) => `
            <div class="pm-row">
              <div class="pm-node" style="color:#7ee2a8;border-color:#21463a">₹</div>
              <div class="pm-grow"><b>Live rebate (${TP.Fmt.esc(h.ratePct || rb.ratePct)})</b><span>${TP.Fmt.dateTime(h.ts)}</span></div>
              <div class="pm-rate"><b class="pm-money">+${rs(h.amount)}</b></div>
            </div>
          `).join('') : '<p class="pm-empty">No rebate payouts yet. Share your invite link or play to earn turnover rebate.</p>'}
        </section>

        <p class="pm-note">Virtual coins only — no real-money payments.</p>
      </div>
    `;

    let liveMembers = members.slice();
    const drawTeam = () => {
      const q = (root.querySelector('#pmSearch').value || '').trim().toUpperCase();
      root.querySelector('#pmChips').innerHTML = ['All', ...TIERS.map((t) => t.name)]
        .map((name, i) => `<button type="button" data-pm-lvl="${i}" aria-pressed="${i === teamLevel}">${name}</button>`).join('');
      const filtered = liveMembers.filter((m) => (!teamLevel || Number(m.level) === teamLevel) && String(m.id || '').toUpperCase().includes(q));
      root.querySelector('#pmMembers').innerHTML = filtered.length
        ? filtered.map((m) => `
            <div class="pm-row">
              <div class="pm-node">${Number(m.level) || 1}</div>
              <div class="pm-grow"><b>ID ${TP.Fmt.esc(String(m.id || ''))}</b><span>${TIERS[(Number(m.level) || 1) - 1]?.name || 'Direct'}, joined ${TP.Fmt.esc(String(m.joined || ''))}</span></div>
            </div>
          `).join('')
        : (liveMembers.length
            ? '<p class="pm-empty">No member found. Clear the search or choose All.</p>'
            : '<p class="pm-empty">No team members yet. Share your invite code so friends can join your team.</p>');
    };
    drawTeam();

    // Sync live 3-level referral tree from Cloudflare D1 when API_BASE is active
    if (TP.API.getReferralInfo) {
      TP.API.getReferralInfo().then((info) => {
        if (!info || !document.body.contains(root)) return;
        const codeEl = root.querySelector('#pmCode');
        const cntEl = root.querySelector('#pmTeamCount');
        if (codeEl && info.inviteCode) codeEl.textContent = info.inviteCode;
        if (cntEl) cntEl.textContent = String(info.totalMembers || 0);
        const l1 = root.querySelector('#pmLvl1Cnt');
        const l2 = root.querySelector('#pmLvl2Cnt');
        const l3 = root.querySelector('#pmLvl3Cnt');
        if (l1) l1.textContent = String((info.counts && info.counts.direct) || 0);
        if (l2) l2.textContent = String((info.counts && info.counts.sub) || 0);
        if (l3) l3.textContent = String((info.counts && info.counts.team) || 0);
        liveMembers = Array.isArray(info.members) ? info.members : [];
        drawTeam();
      }).catch(() => { /* keep cached */ });
    }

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

    const applyBtn = root.querySelector('#pmApplyRefBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', async () => {
        const inp = root.querySelector('#pmRefInput');
        const val = (inp && inp.value || '').trim().toUpperCase();
        applyBtn.disabled = true;
        try {
          await TP.API.applyReferralCode(val);
          TP.Sound.coin();
          TP.UI.showToast(`Invite code ${val} linked!`, 'success');
          render(root);
        } catch (err) {
          TP.UI.showToast(err.message || 'Could not apply invite code.', 'error');
          applyBtn.disabled = false;
        }
      });
    }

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
      const liveCode = (root.querySelector('#pmCode')?.textContent || code).trim();
      const ok = await copyText(liveCode);
      if (!ok) { TP.UI.showToast('Copy failed. Long-press the code.', 'error'); return; }
      btn.textContent = 'Copied ✓';
      TP.UI.showToast('Invite code copied!', 'success');
      setTimeout(() => { if (btn) btn.textContent = 'Copy code'; }, 1800);
    });

    root.querySelector('#pmShareBtn').addEventListener('click', async () => {
      const liveCode = (root.querySelector('#pmCode')?.textContent || code).trim();
      const url = `${location.href.split(/[?#]/)[0]}?ref=${encodeURIComponent(liveCode)}#register`;
      try {
        await navigator.share({ title: 'TirangaPlay', text: `Join TirangaPlay with my invite code: ${liveCode}`, url });
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        const ok = await copyText(url);
        TP.UI.showToast(ok ? 'Invite link copied!' : 'Sharing not available here', ok ? 'success' : 'error');
      }
    });

    root.querySelector('#pmHowBtn').addEventListener('click', () => {
      TP.UI.openSheet({
        title: 'How referral works',
        body: `
          <ol style="padding:4px 0 6px 20px;line-height:1.6;font-size:13.5px;color:#cbd5e1">
            <li>Share your unique invite link (auto-fills your code on Register).</li>
            <li>Anyone who registers with your code joins your <strong>Direct (Level 1)</strong> team.</li>
            <li>Friends they invite join as <strong>Sub (Level 2)</strong>, and one level deeper as <strong>Team (Level 3)</strong>.</li>
            <li>Your live 3-level tree updates directly from Cloudflare D1 once connected.</li>
          </ol>
        `
      });
    });
  }

  return { render };
})();
