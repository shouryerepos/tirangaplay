/* =====================================================================
   TirangaPlay · Activity Screen — Live Working Edition (Obsidian Black)
   All cards have real actions: Claim, Deposit, Play, Claim All,
   filterable History (All / Rebate / Bonus), and Bonus rules sheet.
   ===================================================================== */
window.TP = window.TP || {};

TP.ActivityUI = (function () {
  const ICONS = {
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    coins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="9" r="6"/><circle cx="15" cy="15" r="6"/></svg>',
    percent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6l7-3z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13"/></svg>',
    medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="14" r="6"/><path d="M9 9L6 3h12l-3 6"/></svg>'
  };

  let activeTab = 'tasks'; // 'tasks' | 'history'
  let histFilter = 'all';  // 'all' | 'rebate' | 'bonus'
  let missionTab = 'daily';

  function formatTodayHeading() {
    return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }

  function formatClock(ts) {
    const d = new Date(ts || Date.now());
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function openRulesSheet(ov) {
    TP.UI.openSheet({
      title: 'Bonus Rules',
      body: `
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.5;color:#cbd5e1">
          <p><strong>Deposit Bonus:</strong> ${ov.cfg.depositBonusPct}% extra demo coins on every deposit, capped at ₹${ov.cfg.depositBonusCap} per deposit.</p>
          <p><strong>Betting Rebate:</strong> ${ov.cfg.rebatePct}% of valid play turnover, credited directly to your main demo balance.</p>
          <p><strong>Loss Back:</strong> Get ₹${ov.cfg.lossBackAmount} once per day when daily net loss reaches ₹${ov.cfg.lossBackThreshold.toLocaleString('en-IN')} with ₹${ov.cfg.lossBackTurnoverReq.toLocaleString('en-IN')} turnover.</p>
          <p><strong>Daily Deposit:</strong> Deposit ₹${ov.cfg.dailyDepositTarget} today to claim ₹${ov.cfg.dailyDepositReward} daily streak reward.</p>
          <p style="color:#a9b3c1;font-size:12px">All balances, bonuses, and rebates are virtual non-redeemable demo coins only.</p>
        </div>
      `
    });
  }

  function renderHub(root) {
    const ov = TP.API.getRewardsOverview();
    const u = TP.API.getUser();
    const t = ov.tasks;
    const hist = ov.history || [];

    const tasksList = [
      {
        id: 'db',
        title: 'Deposit bonus',
        desc: `${t.depositBonus.pctRate}% extra on every deposit (max ₹${t.depositBonus.cap})`,
        reward: t.depositBonus.reward > 0 ? TP.Fmt.money(t.depositBonus.reward) : `Max ₹${t.depositBonus.cap}`,
        icon: ICONS.coins,
        done: false,
        canClaim: t.depositBonus.canClaim,
        chip: t.depositBonus.canClaim ? 'Ready to claim' : 'Add coins to unlock',
        goLabel: 'Add Coins',
        goHash: 'account/deposit',
        claimFn: () => TP.API.claimDepositBonus()
      },
      {
        id: 'rb',
        title: 'Betting rebate',
        desc: `${ov.cfg.rebatePct}% of turnover (${TP.Fmt.money(t.rebate.pendingTurnover)} pending), added to main balance`,
        reward: TP.Fmt.money(t.rebate.reward),
        icon: ICONS.percent,
        done: false,
        canClaim: t.rebate.canClaim,
        barPct: t.rebate.pct,
        chip: t.rebate.canClaim ? 'Ready to claim' : 'Play to earn more',
        goLabel: 'Play Games',
        goHash: 'home',
        claimFn: () => TP.API.claimRebate()
      },
      {
        id: 'lb',
        title: 'Loss back',
        desc: `₹${t.lossBack.reward} back on ₹${t.lossBack.threshold.toLocaleString('en-IN')} net loss (${TP.Fmt.money(t.lossBack.netLoss)} today)`,
        reward: `₹${t.lossBack.reward}`,
        icon: t.lossBack.claimed ? ICONS.check : ICONS.shield,
        done: t.lossBack.claimed,
        canClaim: t.lossBack.canClaim,
        barPct: t.lossBack.pct,
        chip: t.lossBack.canClaim ? 'Eligible now' : 'Daily safety net',
        goLabel: t.lossBack.canClaim ? '' : 'Play',
        goHash: 'home',
        status: t.lossBack.claimed ? 'Claimed today' : '',
        claimFn: () => TP.API.claimLossBack()
      },
      {
        id: 'dd',
        title: 'Daily deposit',
        desc: `Deposit ₹${t.dailyDeposit.target} today (${TP.Fmt.money(t.dailyDeposit.todayDep)} / ₹${t.dailyDeposit.target})`,
        reward: `₹${t.dailyDeposit.reward}`,
        icon: t.dailyDeposit.claimed ? ICONS.check : ICONS.calendar,
        done: t.dailyDeposit.claimed,
        canClaim: t.dailyDeposit.canClaim,
        streak: t.dailyDeposit.streak,
        chip: t.dailyDeposit.canClaim ? 'Streak ready' : `Day ${Math.min(7, t.dailyDeposit.streak + 1)} of 7`,
        goLabel: 'Add Coins',
        goHash: 'account/deposit',
        status: t.dailyDeposit.claimed ? `Day ${Math.max(1, t.dailyDeposit.streak)} of 7 claimed` : '',
        claimFn: () => TP.API.claimDailyDeposit()
      }
    ];

    const openTasks = tasksList.filter((x) => !x.done);
    const doneTasks = tasksList.filter((x) => x.done);
    const claimableAmt = Math.round((
      (t.depositBonus.canClaim ? t.depositBonus.reward : 0) +
      (t.rebate.canClaim ? t.rebate.reward : 0) +
      (t.lossBack.canClaim ? t.lossBack.reward : 0) +
      (t.dailyDeposit.canClaim ? t.dailyDeposit.reward : 0)
    ) * 100) / 100;

    const filteredHist = hist.filter((c) => {
      if (histFilter === 'rebate') return c.kind === 'rebate';
      if (histFilter === 'bonus') return c.kind !== 'rebate';
      return true;
    });
    const histTotal = Math.round(filteredHist.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
    const totalBonus = Math.round(hist.filter((r) => r.kind !== 'rebate').reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;

    const renderTaskCard = (x) => {
      const daysHtml = typeof x.streak === 'number'
        ? `<div class="au-days" aria-label="Day ${x.streak} of 7">${Array.from({ length: 7 }).map((_, i) => `<i class="${i < x.streak ? 'on' : ''}"></i>`).join('')}</div>`
        : '';
      const barHtml = typeof x.barPct === 'number'
        ? `<div class="au-bar" style="--done:${x.barPct}%"><i></i></div>`
        : '';
      const footHtml = x.done
        ? `<div class="au-status">${TP.Fmt.esc(x.status || 'Claimed today')}</div>`
        : (x.canClaim
          ? `<div class="au-foot"><span class="au-chip">${TP.Fmt.esc(x.chip)}</span><button type="button" class="au-claim-btn" data-claim-id="${x.id}">Claim</button></div>`
          : `<div class="au-foot"><span class="au-chip">${TP.Fmt.esc(x.chip)}</span>${x.goLabel ? `<button type="button" class="au-go-btn" data-go="${x.goHash}">${TP.Fmt.esc(x.goLabel)}</button>` : ''}</div>`);

      return `
        <article class="au-task${x.done ? ' done' : ''}">
          <div class="au-ico">${x.icon}</div>
          <div class="au-tbody">
            <div class="au-thead">
              <h3>${TP.Fmt.esc(x.title)}</h3>
              <strong class="au-reward">${x.reward}</strong>
            </div>
            <p>${TP.Fmt.esc(x.desc)}</p>
            ${daysHtml}
            ${barHtml}
            ${footHtml}
          </div>
        </article>
      `;
    };

    root.innerHTML = `
      <div class="act-u">
        <header class="au-topbar">
          <button type="button" class="au-back" id="auBackBtn" aria-label="Back">${ICONS.back}</button>
          <h1>Activity</h1>
          <div class="au-wallet"><span class="au-demo">DEMO</span><b data-bal>${TP.Fmt.money(u.balance)}</b></div>
        </header>

        <main class="au-main">
          <section class="au-summary" aria-label="Rewards summary">
            <div class="au-summary-top">
              <div>
                <div class="au-label">CLAIMABLE NOW</div>
                <div class="au-amount" id="auClaimAmt">${TP.Fmt.money(claimableAmt)}</div>
              </div>
              <button type="button" class="au-claim-all" id="auClaimAll" ${claimableAmt >= 0.01 ? '' : 'disabled'}>Claim all</button>
            </div>
            <div class="au-stats">
              <div class="au-stat"><span>Rebate earned</span><b class="green">${TP.Fmt.money(ov.rebateEarned)}</b></div>
              <div class="au-stat"><span>Bonus earned</span><b class="gold">${TP.Fmt.money(totalBonus)}</b></div>
            </div>
          </section>

          <div class="au-tabs" role="tablist">
            <button type="button" data-au-panel="tasks" aria-pressed="${activeTab === 'tasks'}">Reward tasks</button>
            <button type="button" data-au-panel="history" aria-pressed="${activeTab === 'history'}">History (<span>${hist.length}</span>)</button>
          </div>

          <section class="au-panel" id="auTasksPanel" ${activeTab === 'tasks' ? '' : 'hidden'}>
            <div class="au-sec-head">
              <h2>OPEN</h2>
              <button type="button" class="au-link" id="auRulesBtn">Bonus rules</button>
            </div>
            ${openTasks.length ? openTasks.map(renderTaskCard).join('') : '<div class="rw-card text-center text-xs text-muted">All daily tasks completed!</div>'}

            ${doneTasks.length ? `<h2 class="sub">DONE TODAY</h2>${doneTasks.map(renderTaskCard).join('')}` : ''}

            <div class="au-slinks">
              <button type="button" class="au-slink" data-go="activity/gifts">${ICONS.gift}<span>Gift Code</span></button>
              <button type="button" class="au-slink" data-go="activity/attendance">${ICONS.calendar}<span>Check-In</span></button>
              <button type="button" class="au-slink" data-go="activity/award">${ICONS.medal}<span>Missions</span></button>
            </div>
          </section>

          <section class="au-panel" id="auHistoryPanel" ${activeTab === 'history' ? '' : 'hidden'}>
            <div class="au-hchips">
              ${[['all', 'All'], ['rebate', 'Rebate'], ['bonus', 'Bonus']].map(([k, lbl]) => `
                <button type="button" class="au-hchip${histFilter === k ? ' active' : ''}" data-au-hf="${k}">${lbl}</button>
              `).join('')}
            </div>
            <div class="au-sec-head">
              <h2>${formatTodayHeading()}</h2>
              <b class="au-total">Total <span>${TP.Fmt.money(histTotal)}</span></b>
            </div>
            ${filteredHist.length ? `
              <ul class="au-history">
                ${filteredHist.slice(0, 35).map((c) => `
                  <li>
                    <div class="what">
                      <strong>${TP.Fmt.esc(c.label)}</strong>
                      <small>${formatClock(c.ts)}${c.kind === 'rebate' ? ' · Main balance' : ' · Demo reward'}</small>
                    </div>
                    <b class="${c.kind === 'rebate' ? 'rebate' : ''}">${c.amount > 0 ? `+${TP.Fmt.money(c.amount)}` : '₹0.00'}</b>
                  </li>
                `).join('')}
              </ul>
            ` : '<div class="rw-card text-center text-xs text-muted">No matching claims yet. Complete a task above to earn demo rewards.</div>'}
          </section>
        </main>
      </div>
    `;

    root.querySelector('#auBackBtn').addEventListener('click', () => { location.hash = '#home'; });
    root.querySelector('#auRulesBtn').addEventListener('click', () => openRulesSheet(ov));

    root.querySelectorAll('[data-au-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.auPanel;
        root.querySelectorAll('[data-au-panel]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.auPanel === activeTab));
        });
        root.querySelector('#auTasksPanel').hidden = activeTab !== 'tasks';
        root.querySelector('#auHistoryPanel').hidden = activeTab !== 'history';
      });
    });

    root.querySelectorAll('[data-au-hf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        histFilter = btn.dataset.auHf;
        renderHub(root);
      });
    });

    root.querySelectorAll('[data-claim-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = tasksList.find((x) => x.id === btn.dataset.claimId);
        if (!item) return;
        try {
          const res = item.claimFn();
          TP.Sound.coin();
          TP.UI.showToast(`Claimed ${TP.Fmt.money(typeof res === 'object' ? res.amount : res)}!`, 'success');
          renderHub(root);
        } catch (err) {
          TP.UI.showToast(err.message || 'Not eligible yet.', 'error');
        }
      });
    });

    const claimAllBtn = root.querySelector('#auClaimAll');
    if (claimAllBtn) {
      claimAllBtn.addEventListener('click', () => {
        let totalClaimed = 0;
        let count = 0;
        for (const item of tasksList) {
          if (!item.canClaim) continue;
          try {
            const res = item.claimFn();
            totalClaimed += Number(typeof res === 'object' ? res.amount : res) || 0;
            count++;
          } catch { /* */ }
        }
        if (count > 0) {
          TP.Sound.coin();
          TP.UI.showToast(`Claimed ${count} reward${count === 1 ? '' : 's'} (${TP.Fmt.money(totalClaimed)})!`, 'success');
          renderHub(root);
        } else {
          TP.UI.showToast('No rewards ready to claim.', 'info');
        }
      });
    }

    TP.UI.bindTopBar(root);
  }

  // ---------- Sub-screens (Missions / Gift Codes / Check-In) ----------
  function renderAward(root) {
    const data = TP.API.getActivityMissions();
    const list = missionTab === 'daily' ? data.daily : data.weekly;
    root.innerHTML = `
      <div class="screen rw-sub-screen">
        ${TP.UI.topBar({ title: 'Missions', back: 'activity' })}
        <div class="act-seg" role="tablist">
          <button type="button" class="${missionTab === 'daily' ? 'active' : ''}" data-mt="daily">Daily</button>
          <button type="button" class="${missionTab === 'weekly' ? 'active' : ''}" data-mt="weekly">Weekly</button>
        </div>
        <div class="rw-tasks">
          ${list.map((m) => `
            <div class="rw-row">
              <div class="rw-ico">${ICONS.medal}</div>
              <div class="rw-body">
                <div class="rw-title">${TP.Fmt.esc(m.title)}</div>
                <div class="rw-sub">${TP.Fmt.money(m.progress)} / ${TP.Fmt.money(m.target)} volume</div>
                <div class="rw-prog"><i class="${m.canClaim || m.claimed ? 'done' : ''}" style="width:${Math.min(100, Math.round((m.progress / m.target) * 100))}%"></i></div>
              </div>
              <div class="rw-right">
                <span class="rw-reward">₹${m.reward}</span>
                <button type="button" class="rw-claim${m.canClaim ? ' ready' : ''}" data-mclaim="${m.id}" ${m.canClaim ? '' : 'disabled'}>${m.claimed ? 'Done' : 'Claim'}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-mt]').forEach((b) => b.addEventListener('click', () => { missionTab = b.dataset.mt; renderAward(root); }));
    root.querySelectorAll('[data-mclaim]').forEach((b) => b.addEventListener('click', () => {
      try {
        const r = TP.API.claimMission(b.dataset.mclaim);
        TP.Sound.coin();
        TP.UI.showToast(`Claimed ₹${r}!`, 'success');
        renderAward(root);
      } catch (e) { TP.UI.showToast(e.message, 'error'); }
    }));
  }

  function renderGifts(root) {
    const hist = TP.API.getGiftHistory();
    root.innerHTML = `
      <div class="screen rw-sub-screen">
        ${TP.UI.topBar({ title: 'Gift Codes', back: 'activity' })}
        <section class="rw-card">
          <div class="rw-title" style="margin-bottom:8px">Redeem Demo Code</div>
          <input type="text" class="gift-code-input" id="gfInput" placeholder="WELCOME500 / WINGO100 / TIRANGA50" autocomplete="off">
          <button type="button" class="btn btn-primary btn-block mt-2" id="gfSubmit" style="min-height:44px">Redeem Code</button>
        </section>
        <div class="rw-sec-label"><span>History</span><span>${hist.length}</span></div>
        <section class="rw-card">
          <div class="rw-hist-list">
            ${hist.length ? hist.map((g) => `
              <div class="rw-hist-row">
                <div><strong>${TP.Fmt.esc(g.code)}</strong><small>${TP.Fmt.dateTime(g.ts)}</small></div>
                <span class="rw-hist-amt main">+${TP.Fmt.money(g.amount)}</span>
              </div>
            `).join('') : '<div class="text-xs text-muted text-center" style="padding:12px 0">No gift codes redeemed yet.</div>'}
          </div>
        </section>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#gfSubmit').addEventListener('click', () => {
      try {
        const res = TP.API.redeemCode(root.querySelector('#gfInput').value);
        TP.Sound.coin();
        TP.UI.showToast(`Redeemed ₹${res.amount}!`, 'success');
        renderGifts(root);
      } catch (e) { TP.UI.showToast(e.message, 'error'); }
    });
  }

  function renderAttendance(root) {
    const info = TP.API.getAttendanceInfo();
    root.innerHTML = `
      <div class="screen rw-sub-screen">
        ${TP.UI.topBar({ title: 'Daily Check-In', back: 'activity' })}
        <section class="rw-card">
          <div class="rw-sum-label">Consecutive Streak</div>
          <div class="rw-sum-num">${info.streak} day${info.streak === 1 ? '' : 's'}</div>
        </section>
        <div class="att-grid mt-2">
          ${info.tiers.map((t, i) => `
            <div class="att-card${t.active ? ' active' : ''}${t.done ? ' done' : ''}${i === 6 ? ' wide' : ''}">
              <span class="att-day">Day ${t.day}</span>
              <span class="att-amt">₹${t.reward}</span>
            </div>
          `).join('')}
        </div>
        <button type="button" class="btn btn-primary btn-block mt-3" id="attClaimBtn" style="min-height:46px" ${info.claimedToday ? 'disabled' : ''}>
          ${info.claimedToday ? 'Checked in today' : `Claim Day ${info.dayNumber} (₹${info.nextReward})`}
        </button>
      </div>
    `;
    TP.UI.bindTopBar(root);
    const btn = root.querySelector('#attClaimBtn');
    if (btn) btn.addEventListener('click', () => {
      try {
        const amt = TP.API.claimDailyCheckIn();
        TP.Sound.coin();
        TP.UI.showToast(`Checked in! +₹${amt}`, 'success');
        renderAttendance(root);
      } catch (e) { TP.UI.showToast(e.message, 'error'); }
    });
  }

  function render(root, sub) {
    const s = String(sub || '').toLowerCase();
    if (s === 'award') return renderAward(root);
    if (s === 'gifts') return renderGifts(root);
    if (s === 'attendance') return renderAttendance(root);
    return renderHub(root);
  }

  return { render };
})();
