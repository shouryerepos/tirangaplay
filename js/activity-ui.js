/* =====================================================================
   TirangaPlay · Rewards (Activity) Screen — Clean Navy Row Layout
   Zero emoji, zero cartoon art, zero poster tiles.
   Line SVG icons (20px, 1.6px stroke) + Neutral Rows + 5x Wagering Bar
   + Self-contained conic-gradient Wheel (X500 weight 0 decorative slice).
   ===================================================================== */
window.TP = window.TP || {};

TP.ActivityUI = (function () {
  const ICONS = {
    medal: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="6"/><path d="M9 9L6 3h12l-3 6"/><path d="M12 11v6M9.5 14h5"/></svg>',
    coins: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="5"/><path d="M14.5 9.5a5 5 0 1 1-5 5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    percent: '<svg viewBox="0 0 24 24"><path d="M19 5L5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><path d="M16 7a3 3 0 1 1 0 6M22 20a5.5 5.5 0 0 0-4-5.2"/></svg>',
    wheel: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13"/><path d="M12 8C10 5 7 5 7 7s3 1 5 1zm0 0c2-3 5-3 5-1s-3 1-5 1z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  };

  let missionTab = 'daily';

  // ---------- Self-Contained Wheel Controller (exact user spec) ----------
  function mountWheel(root, onAfterSpin) {
    const cfg = TP.API.getRewardConfig();
    const w = cfg.spinWeights || {};
    const SEGMENTS = [
      { label: 'X0', weight: Number(w.X0 ?? 25) },
      { label: 'X1', weight: Number(w.X1 ?? 30) },
      { label: 'X2', weight: Number(w.X2 ?? 20) },
      { label: 'X3', weight: Number(w.X3 ?? 12) },
      { label: 'X5', weight: Number(w.X5 ?? 7) },
      { label: 'X500', weight: 0 }, // decorative slice, never lands
      { label: 'X10', weight: Number(w.X10 ?? 4) },
      { label: 'X20', weight: Number(w.X20 ?? 1.5) },
      { label: 'X50', weight: Number(w.X50 ?? 0.4) }
    ];
    const BASE = Number(cfg.spinBase || 470);
    const N = SEGMENTS.length;
    const STEP = 360 / N;

    const wheel = root.querySelector('#wheel');
    const labels = root.querySelector('#wheelLabels');
    const btn = root.querySelector('#spinBtn');
    const countEl = root.querySelector('#spinCount');
    const badgeEl = root.querySelector('#rwSpinBadge');
    const out = root.querySelector('#wheelResult');
    if (!wheel || !labels || !btn) return;

    const stops = SEGMENTS.map((s, i) => {
      const fill = s.label === 'X500' ? '#3a2a10' : (i % 2 ? '#26326b' : '#1f2a52');
      return `${fill} ${i * STEP}deg ${(i + 1) * STEP}deg`;
    }).join(',');
    wheel.style.background = `conic-gradient(${stops})`;
    labels.innerHTML = '';

    SEGMENTS.forEach((s, i) => {
      const a = i * STEP + STEP / 2;
      const b = document.createElement('b');
      b.textContent = s.label;
      b.style.transform = `rotate(${a}deg) translateY(-102px) rotate(${-a}deg) translate(-50%,-50%)`;
      labels.appendChild(b);
    });

    const loadState = () => {
      try {
        return JSON.parse(localStorage.getItem('wheelState') || '{"spins":0,"firstDone":false}');
      } catch {
        return { spins: 0, firstDone: false };
      }
    };
    const state = loadState();
    let rotation = Number(localStorage.getItem('wheelRotation') || 0);
    wheel.style.transform = `rotate(${rotation}deg)`;

    const save = () => {
      try { localStorage.setItem('wheelState', JSON.stringify(state)); } catch { /* */ }
    };
    const renderCount = () => {
      if (countEl) countEl.textContent = String(state.spins);
      if (badgeEl) badgeEl.textContent = `${state.spins} spin${state.spins === 1 ? '' : 's'}`;
      btn.disabled = state.spins < 1;
    };
    renderCount();

    // Default server-sync hook: credits bonus balance (locked until 5x wagering)
    window.onSpinResult = (amount, mult) => {
      TP.API.recordWheelSpin(amount, mult);
      if (onAfterSpin) onAfterSpin(amount, mult);
    };
    window.grantSpin = (n = 1) => { state.spins += Number(n) || 1; save(); renderCount(); };
    window.setSpins = (n) => { state.spins = Math.max(0, Number(n) || 0); save(); renderCount(); };

    function pick() {
      if (!state.firstDone) return 1; // forced X1 on first ever spin
      const pool = SEGMENTS.filter((s) => s.weight > 0);
      const total = pool.reduce((a, s) => a + s.weight, 0);
      let r = Math.random() * total;
      for (const s of pool) {
        r -= s.weight;
        if (r <= 0) return SEGMENTS.indexOf(s);
      }
      return 1;
    }

    btn.addEventListener('click', () => {
      if (state.spins < 1 || btn.disabled) return;
      state.spins -= 1;
      save();
      renderCount();
      btn.disabled = true;
      if (out) out.textContent = '';

      const idx = pick();
      const centre = idx * STEP + STEP / 2;
      const jitter = (Math.random() * 2 - 1) * (STEP * 0.28);
      const curMod = ((rotation % 360) + 360) % 360;
      const want = ((360 - centre) - curMod + 360) % 360;
      rotation += 360 * 5 + want + jitter;
      wheel.style.transform = `rotate(${rotation}deg)`;
      TP.Sound.tap();

      setTimeout(() => {
        const seg = SEGMENTS[idx];
        const mult = Number(seg.label.slice(1));
        const amount = mult === 0 ? 0 : Math.round(mult * BASE + (Math.random() * 20 - 10));
        if (out) {
          out.className = 'wheelResult' + (amount ? '' : ' zero');
          out.textContent = amount ? `You won ₹${amount} (bonus locked)` : 'No luck this time';
        }
        state.firstDone = true;
        save();
        try { localStorage.setItem('wheelRotation', String(rotation)); } catch { /* */ }
        if (amount > 0) TP.Sound.cashout();
        if (window.onSpinResult) window.onSpinResult(amount, mult);
        btn.disabled = state.spins < 1;
      }, 4100);
    });
  }

  // ---------- 1. Main REWARDS Hub ----------
  function renderHub(root) {
    const ov = TP.API.getRewardsOverview();
    const wag = ov.wagering;
    const t = ov.tasks;
    const streakDots = Array.from({ length: 7 }).map((_, i) => `<i class="${i < t.dailyDeposit.streak ? 'on' : ''}"></i>`).join('');

    root.innerHTML = `
      <div class="screen rw-screen">
        ${TP.UI.topBar({ title: 'Rewards', back: 'home', rightBadge: true })}

        <section class="rw-card">
          <div class="rw-sum-label">Claimable now</div>
          <div class="rw-sum-num" id="rwClaimable">${TP.Fmt.money(ov.claimableNow)}</div>
          <div class="rw-stat-chips">
            <div class="rw-chip"><span>Rebate earned</span><strong class="green">${TP.Fmt.money(ov.rebateEarned)}</strong></div>
            <div class="rw-chip"><span>Bonus locked</span><strong class="gold">${TP.Fmt.money(ov.bonusLocked)}</strong></div>
            <div class="rw-chip"><span>Wagering</span><strong>${wag.pct}%</strong></div>
          </div>
        </section>

        <section class="rw-card">
          <div class="rw-wag-head">
            <span>${TP.Fmt.money(wag.turnover)} / ${TP.Fmt.money(wag.required)}</span>
            <span class="rw-wag-status${wag.unlocked ? ' open' : ''}">${wag.unlocked ? 'Unlocked' : `${ICONS.lock} Locked`}</span>
          </div>
          <div class="rw-wag-bar"><div class="rw-wag-fill${wag.unlocked ? ' open' : ''}" style="width:${wag.pct}%"></div></div>
          <div class="rw-wag-cap">Withdrawal unlocks at ${wag.mult}x deposit turnover</div>
        </section>

        <div class="rw-sec-label"><span>Reward Tasks</span><span>Bonus rules</span></div>
        <div class="rw-tasks">
          <div class="rw-row">
            <div class="rw-ico">${ICONS.medal}</div>
            <div class="rw-body">
              <div class="rw-title">Loss back</div>
              <div class="rw-sub">₹${t.lossBack.reward} back on ₹${t.lossBack.threshold.toLocaleString('en-IN')} net loss · daily, needs ₹${t.lossBack.turnoverReq.toLocaleString('en-IN')} turnover</div>
              <div class="rw-prog"><i class="${t.lossBack.canClaim || t.lossBack.claimed ? 'done' : ''}" style="width:${t.lossBack.pct}%"></i></div>
            </div>
            <div class="rw-right">
              <span class="rw-reward">₹${t.lossBack.reward}</span>
              <button type="button" class="rw-claim${t.lossBack.canClaim ? ' ready' : ''}" id="rwClaimLB" ${t.lossBack.canClaim ? '' : 'disabled'}>${t.lossBack.claimed ? 'Done' : 'Claim'}</button>
            </div>
          </div>

          <div class="rw-row">
            <div class="rw-ico">${ICONS.calendar}</div>
            <div class="rw-body">
              <div class="rw-title">Daily deposit</div>
              <div class="rw-sub">Deposit ₹${t.dailyDeposit.target}, get ₹${t.dailyDeposit.reward} daily</div>
              <div class="rw-streak" aria-label="${t.dailyDeposit.streak} of 7 days">${streakDots}</div>
            </div>
            <div class="rw-right">
              <span class="rw-reward">₹${t.dailyDeposit.reward}</span>
              <button type="button" class="rw-claim${t.dailyDeposit.canClaim ? ' ready' : ''}" id="rwClaimDD" ${t.dailyDeposit.canClaim ? '' : 'disabled'}>${t.dailyDeposit.claimed ? 'Done' : 'Claim'}</button>
            </div>
          </div>

          <div class="rw-row">
            <div class="rw-ico">${ICONS.coins}</div>
            <div class="rw-body">
              <div class="rw-title">Deposit bonus</div>
              <div class="rw-sub">${t.depositBonus.pctRate}% extra on every deposit, max ₹${t.depositBonus.cap}</div>
              <div class="rw-prog"><i class="${t.depositBonus.canClaim ? 'done' : ''}" style="width:${t.depositBonus.pct}%"></i></div>
            </div>
            <div class="rw-right">
              <span class="rw-reward">${t.depositBonus.reward > 0 ? TP.Fmt.money(t.depositBonus.reward) : `Max ₹${t.depositBonus.cap}`}</span>
              <button type="button" class="rw-claim${t.depositBonus.canClaim ? ' ready' : ''}" id="rwClaimDB" ${t.depositBonus.canClaim ? '' : 'disabled'}>Claim</button>
            </div>
          </div>

          <div class="rw-row">
            <div class="rw-ico">${ICONS.percent}</div>
            <div class="rw-body">
              <div class="rw-title">Betting rebate</div>
              <div class="rw-sub">${ov.cfg.rebatePct}% of turnover, auto-credited to main balance</div>
              <div class="rw-prog"><i class="${t.rebate.canClaim ? 'done' : ''}" style="width:${t.rebate.pct}%"></i></div>
            </div>
            <div class="rw-right">
              <span class="rw-reward">${TP.Fmt.money(t.rebate.reward)}</span>
              <button type="button" class="rw-claim${t.rebate.canClaim ? ' ready' : ''}" id="rwClaimRB" ${t.rebate.canClaim ? '' : 'disabled'}>Claim</button>
            </div>
          </div>

          <div class="rw-row">
            <div class="rw-ico">${ICONS.users}</div>
            <div class="rw-body">
              <div class="rw-title">Invite wheel</div>
              <div class="rw-sub">Invite ${t.inviteWheel.inviteTarget} friends and deposit ₹${t.inviteWheel.minDeposit} (${t.inviteWheel.inviteCount}/${t.inviteWheel.inviteTarget})</div>
              <div class="rw-prog"><i class="${t.inviteWheel.canClaim ? 'done' : ''}" style="width:${t.inviteWheel.pct}%"></i></div>
            </div>
            <div class="rw-right">
              <span class="rw-reward">${t.inviteWheel.rewardLabel}</span>
              <button type="button" class="rw-claim${t.inviteWheel.canClaim ? ' ready' : ''}" id="rwClaimIV" ${t.inviteWheel.canClaim ? '' : 'disabled'}>Claim</button>
            </div>
          </div>
        </div>

        <section class="rw-wheel-card">
          <div class="rw-wheel-head">
            <strong>Reward Wheel</strong>
            <span class="rw-spin-badge" id="rwSpinBadge">0 spins</span>
          </div>
          <div class="wheelWrap">
            <div class="wheelPointer"></div>
            <div class="wheel" id="wheel" aria-label="Reward wheel">
              <div class="wheelLabels" id="wheelLabels"></div>
            </div>
            <div class="wheelHub"><span id="spinCount">0</span><small>spins</small></div>
          </div>
          <div class="wheelFoot">
            <p>Invite 20 friends and deposit ₹200 for one spin. First spin always pays out (₹460–₹480). Later milestones pay flat ₹500.</p>
            <button type="button" class="spinBtn" id="spinBtn" disabled>Spin</button>
          </div>
          <div class="wheelResult" id="wheelResult" role="status"></div>
        </section>

        <div class="rw-sub-links">
          <button type="button" class="rw-slink" data-go="activity/gifts">${ICONS.gift}<span>Gift Code</span></button>
          <button type="button" class="rw-slink" data-go="activity/attendance">${ICONS.calendar}<span>Check-In</span></button>
          <button type="button" class="rw-slink" data-go="activity/award">${ICONS.medal}<span>Missions</span></button>
        </div>

        <div class="rw-sec-label"><span>Claims History</span><span>${ov.history.length}</span></div>
        <section class="rw-card">
          <div class="rw-hist-list">
            ${ov.history.length ? ov.history.slice(0, 15).map((r) => `
              <div class="rw-hist-row">
                <div>
                  <strong>${TP.Fmt.esc(r.label)}</strong>
                  <small>${TP.Fmt.dateTime(r.ts)}${r.locked ? ' · Bonus locked' : ''}</small>
                </div>
                <span class="rw-hist-amt${r.kind === 'rebate' ? ' main' : ''}">${r.amount > 0 ? `+${TP.Fmt.money(r.amount)}` : '₹0.00'}</span>
              </div>
            `).join('') : '<div class="text-xs text-muted text-center" style="padding:14px 0">No claims recorded yet. Complete a task above to earn demo rewards.</div>'}
          </div>
        </section>
      </div>
    `;

    TP.UI.bindTopBar(root);

    const bindClaim = (id, fn) => {
      const el = root.querySelector(id);
      if (!el) return;
      el.addEventListener('click', () => {
        try {
          const res = fn();
          TP.Sound.coin();
          if (typeof res === 'object' && res && res.kind === 'spin') {
            if (window.grantSpin) window.grantSpin(1);
            TP.UI.showToast('Unlocked 1 Reward Wheel spin!', 'success');
          } else {
            TP.UI.showToast(`Claimed ${TP.Fmt.money(typeof res === 'object' ? res.amount : res)}!`, 'success');
          }
          renderHub(root);
        } catch (err) {
          TP.UI.showToast(err.message || 'Not eligible yet.', 'error');
        }
      });
    };
    bindClaim('#rwClaimLB', () => TP.API.claimLossBack());
    bindClaim('#rwClaimDD', () => TP.API.claimDailyDeposit());
    bindClaim('#rwClaimDB', () => TP.API.claimDepositBonus());
    bindClaim('#rwClaimRB', () => TP.API.claimRebate());
    bindClaim('#rwClaimIV', () => TP.API.claimInviteMilestone());

    mountWheel(root, () => {
      const upd = TP.API.getRewardsOverview();
      const bLock = root.querySelector('.rw-stat-chips .gold');
      if (bLock) bLock.textContent = TP.Fmt.money(upd.bonusLocked);
    });
  }

  // ---------- Sub-screens (clean navy theme, zero emoji) ----------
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
