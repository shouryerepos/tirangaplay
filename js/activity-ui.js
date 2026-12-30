/* =====================================================================
   Tiranga Play · Win Go — Activity Hub & All 7 Sub-Screens
   - #activity            (Hub: Today's/Total bonus, Bonus details, 5 icons,
                           Gifts + Attendance cards, Virtual Promo cards)
   - #activity/award      (Daily mission / Weekly tasks + Collection record)
   - #activity/rebate     (Real-time betting rebate + One-Click + History)
   - #activity/jackpot    (Super Jackpot win-streak tiers)
   - #activity/firstgift  (First Gift 30% virtual bonus details)
   - #activity/wheel      (Invite Wheel daily spin mini-game)
   - #activity/gifts      (Gift Code redemption + History + Notes)
   - #activity/attendance (7-day consecutive check-in streak)
   ===================================================================== */
window.TP = window.TP || {};

TP.ActivityUI = (function () {
  let missionTab = 'daily';
  let wheelAngle = 0;
  let spinning = false;

  function openBonusDetails() {
    const sum = TP.API.getBonusSummary();
    TP.UI.openDialog({
      title: 'Bonus Details',
      body: `
        <div class="act-sum-cols mb-2" style="background:rgba(10,18,44,.5);border-radius:12px;padding:10px;border:1px solid var(--line)">
          <div class="act-sum-col"><span>Today's bonus</span><strong class="text-green">${TP.Fmt.money(sum.todayBonus)}</strong></div>
          <div class="act-sum-col"><span>Total bonus</span><strong class="text-gold">${TP.Fmt.money(sum.totalBonus)}</strong></div>
        </div>
        ${sum.records.map((r) => `
          <div class="ledger-row">
            <div><strong class="text-sm">${TP.Fmt.esc(r.label)}</strong><div class="text-xs text-muted">${TP.Fmt.dateTime(r.ts)}</div></div>
            <strong class="text-green tabular">+${TP.Fmt.money(r.amount)}</strong>
          </div>
        `).join('') || '<div class="text-muted text-sm text-center" style="padding:18px 0">No bonus records yet. Claim Attendance, Gifts, Wheel, or Missions!</div>'}
      `
    });
  }

  function openCollectionRecord() {
    const m = TP.API.getActivityMissions();
    TP.UI.openDialog({
      title: 'Collection Record',
      body: m.records.map((r) => `
        <div class="ledger-row">
          <div><strong class="text-sm">${TP.Fmt.esc(r.label)}</strong><div class="text-xs text-muted">${TP.Fmt.dateTime(r.ts)}</div></div>
          <strong class="text-green tabular">+${TP.Fmt.money(r.amount)}</strong>
        </div>
      `).join('') || '<div class="text-muted text-sm text-center" style="padding:18px 0">No task rewards collected yet.</div>'
    });
  }

  // ---------- HUB ----------
  function renderHub(root) {
    const sum = TP.API.getBonusSummary();
    const rebate = TP.API.getRebateInfo();
    const attend = TP.API.getAttendanceInfo();
    const wheel = TP.API.getWheelInfo();
    const fg = TP.API.getFirstGiftInfo();

    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Activity', back: 'home', rightBadge: true })}

        <section class="act-summary">
          <div class="act-sum-cols">
            <div class="act-sum-col"><span>Today's bonus</span><strong>${TP.Fmt.money(sum.todayBonus)}</strong></div>
            <div class="act-sum-col"><span>Total bonus</span><strong>${TP.Fmt.money(sum.totalBonus)}</strong></div>
          </div>
          <button type="button" class="act-bonus-btn" id="actBonusDetails">Bonus details</button>
        </section>

        <div class="act-icon-grid">
          <button type="button" class="act-tile-btn" data-go="activity/award">
            <span class="act-tile-ico coral">🏅</span>
            <span>Activity<br>Award</span>
          </button>
          <button type="button" class="act-tile-btn" data-go="activity/rebate">
            <span class="act-tile-ico amber">💰${rebate.claimable >= 0.01 ? '<i class="act-dot"></i>' : ''}</span>
            <span>Betting<br>rebate</span>
          </button>
          <button type="button" class="act-tile-btn" data-go="activity/jackpot">
            <span class="act-tile-ico mint">🏆</span>
            <span>Super<br>Jackpot</span>
          </button>
          <button type="button" class="act-tile-btn" data-go="activity/firstgift">
            <span class="act-tile-ico violet">🎁${fg.canClaim ? '<i class="act-dot"></i>' : ''}</span>
            <span>First<br>gift</span>
          </button>
          <button type="button" class="act-tile-btn" data-go="activity/wheel">
            <span class="act-tile-ico rose">🎡${!wheel.spunToday ? '<i class="act-dot"></i>' : ''}</span>
            <span>Invite<br>Wheel</span>
          </button>
        </div>

        <div class="act-dual-cards">
          <button type="button" class="act-feature-card" data-go="activity/gifts">
            <div class="act-fc-art gifts">🧧</div>
            <div class="act-fc-body">
              <strong>Gifts</strong>
              <span>Enter redemption code to receive virtual rewards</span>
            </div>
          </button>
          <button type="button" class="act-feature-card" data-go="activity/attendance">
            <div class="act-fc-art attend">${attend.claimedToday ? '✅' : '📅'}</div>
            <div class="act-fc-body">
              <strong>Attendance bonus</strong>
              <span>Consecutive check-in days earn higher virtual bonus</span>
            </div>
          </button>
        </div>

        <button type="button" class="act-promo-card" data-go="activity/firstgift">
          <div class="act-promo-art teal">
            <div>
              <strong>FIRST TOP-UP BONUS</strong>
              <small>Up to 30% extra virtual demo coins (max ₹200)</small>
            </div>
            <span style="font-size:36px">🎁</span>
          </div>
          <div class="act-promo-foot">💸 First Demo Top-Up Bonus</div>
        </button>

        <button type="button" class="act-promo-card" data-go="aviator">
          <div class="act-promo-art sky">
            <div>
              <strong>AVIATOR SPECIAL CHALLENGE</strong>
              <small>Fly high, cash out before crash & build rebate volume</small>
            </div>
            <span style="font-size:36px">✈️</span>
          </div>
          <div class="act-promo-foot">✈️ Aviator Multiplier Challenge</div>
        </button>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#actBonusDetails').addEventListener('click', openBonusDetails);
  }

  // ---------- 1. ACTIVITY AWARD (Daily / Weekly Missions) ----------
  function renderAward(root) {
    const data = TP.API.getActivityMissions();
    const list = missionTab === 'daily' ? data.daily : data.weekly;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Activity Award', back: 'activity' })}

        <div class="sub-banner orange">
          <div>
            <h2>Activity Award</h2>
            <p>Complete daily or weekly Win Go tasks to earn virtual bonus coins. Unclaimed tasks reset at the end of each period.</p>
          </div>
          <span class="sub-banner-ico">🎁</span>
        </div>

        <div class="flex justify-between items-center mt-2">
          <span class="text-xs text-muted">Progress tracks Win Go volume live</span>
          <button type="button" class="badge badge-blue" id="awRecords" style="padding:5px 10px">Collection record</button>
        </div>

        <div class="act-seg" role="tablist">
          <button type="button" role="tab" class="act-seg-btn ${missionTab === 'daily' ? 'active' : ''}" aria-selected="${missionTab === 'daily'}" data-mtab="daily">Daily mission</button>
          <button type="button" role="tab" class="act-seg-btn ${missionTab === 'weekly' ? 'active' : ''}" aria-selected="${missionTab === 'weekly'}" data-mtab="weekly">Weekly tasks</button>
        </div>

        ${list.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          return `
            <div class="mission-card">
              <div class="mission-head">
                <span class="mission-tag ${m.period}">${m.period === 'daily' ? 'Daily mission' : 'Weekly tasks'}</span>
                <span class="text-xs ${m.claimed ? 'text-green' : m.canClaim ? 'text-gold' : 'text-muted'}">${m.claimed ? 'Claimed' : m.canClaim ? 'Ready!' : 'Unfinished'}</span>
              </div>
              <div class="mission-body">
                <div class="mission-row">
                  <span>🎯 ${TP.Fmt.esc(m.title)}</span>
                  <span class="text-red tabular">${Math.floor(m.progress)} / ${m.target}</span>
                </div>
                <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
                <div class="mission-award">
                  <span class="text-muted">Award amount</span>
                  <strong class="text-gold tabular">${TP.Fmt.money(m.reward)}</strong>
                </div>
                ${m.claimed
                  ? `<button type="button" class="btn btn-ghost btn-block btn-sm" disabled>Collected</button>`
                  : m.canClaim
                    ? `<button type="button" class="btn btn-green btn-block btn-sm" data-mclaim="${m.id}">Claim ${TP.Fmt.money(m.reward)}</button>`
                    : `<button type="button" class="btn btn-ghost btn-block btn-sm" data-go="wingo/30">to complete</button>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#awRecords').addEventListener('click', openCollectionRecord);
    root.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => {
      missionTab = b.dataset.mtab;
      TP.Sound.tap();
      renderAward(root);
    }));
    root.querySelectorAll('[data-mclaim]').forEach((b) => b.addEventListener('click', () => {
      try {
        const amt = TP.API.claimMission(b.dataset.mclaim);
        TP.Sound.win();
        TP.UI.toast(`Mission reward +${TP.Fmt.money(amt)} claimed!`, 'success');
        renderAward(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    }));
  }

  // ---------- 2. BETTING REBATE ----------
  function renderRebate(root) {
    const info = TP.API.getRebateInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Rebate', back: 'activity' })}

        <div class="act-seg">
          <button type="button" class="act-seg-btn active">All</button>
          <button type="button" class="act-seg-btn">Win Go</button>
        </div>

        <section class="rebate-hero">
          <div class="flex items-center justify-between">
            <strong class="text-sm">Total betting rebate</strong>
            <span class="badge badge-blue">Real-time count</span>
          </div>
          <div class="rebate-val">${info.claimable.toFixed(2)}</div>
          <div class="text-xs text-muted">Current VIP rate: <strong class="text-gold">${info.ratePct}</strong> on Win Go virtual volume (₹${info.pendingTurnover.toFixed(2)} pending)</div>

          <div class="rebate-dual">
            <div class="rebate-mini"><span>Today rebate</span><strong>${info.todayRebate.toFixed(2)}</strong></div>
            <div class="rebate-mini"><span>Total rebate</span><strong>${info.totalRebate.toFixed(2)}</strong></div>
          </div>

          <button type="button" class="btn ${info.claimable >= 0.01 ? 'btn-primary' : 'btn-ghost'} btn-block" id="rbClaimBtn" ${info.claimable < 0.01 ? 'disabled' : ''}>One-Click Rebate</button>
        </section>

        <div class="sec-head"><div class="sec-title"><span class="sec-bar"></span><span>Rebate history</span></div></div>

        ${info.history.length ? info.history.map((r) => `
          <div class="card">
            <div class="flex items-center justify-between">
              <div><strong class="text-sm">${TP.Fmt.esc(r.game)}</strong><div class="text-xs text-muted">${TP.Fmt.dateTime(r.ts)}</div></div>
              <span class="text-xs text-green font-bold">Completed</span>
            </div>
            <div class="rebate-tl">
              <div class="rebate-tl-row"><span>Betting volume</span><strong class="tabular">${Number(r.turnover).toFixed(2)}</strong></div>
              <div class="rebate-tl-row"><span>Rebate rate</span><strong class="text-red">${TP.Fmt.esc(r.ratePct)}</strong></div>
              <div class="rebate-tl-row"><span>Rebate amount</span><strong class="text-orange tabular">${Number(r.amount).toFixed(2)}</strong></div>
            </div>
          </div>
        `).join('') : '<div class="card text-center text-muted text-sm">No rebate claims yet. Play Win Go to build real-time rebate!</div>'}
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#rbClaimBtn')?.addEventListener('click', () => {
      try {
        const amt = TP.API.claimRebate();
        TP.Sound.coin();
        TP.UI.toast(`Claimed +${TP.Fmt.money(amt)} rebate!`, 'success');
        renderRebate(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    });
  }

  // ---------- 3. SUPER JACKPOT ----------
  function renderJackpot(root) {
    const jp = TP.API.getJackpotInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Super Jackpot', back: 'activity' })}
        <div class="sub-banner violet">
          <div>
            <h2>Super Jackpot</h2>
            <p>Hit consecutive winning rounds in Win Go to unlock virtual streak bonuses!</p>
          </div>
          <span class="sub-banner-ico">🏆</span>
        </div>
        <div class="home-stats">
          <div class="hstat"><strong class="text-green">${jp.currentStreak}</strong><span>Current Streak</span></div>
          <div class="hstat"><strong class="text-gold">${jp.bestStreak}</strong><span>Best Streak</span></div>
          <div class="hstat"><strong class="text-orange">₹500</strong><span>Top Tier</span></div>
        </div>
        ${jp.tiers.map((t) => `
          <div class="card flex items-center justify-between gap-2 mt-2">
            <div><strong class="text-sm">${TP.Fmt.esc(t.label)}</strong><div class="text-xs text-muted">Bonus: <strong class="text-gold">${TP.Fmt.money(t.reward)}</strong></div></div>
            ${t.claimed
              ? `<span class="badge badge-green">Claimed</span>`
              : t.canClaim
                ? `<button type="button" class="btn btn-green btn-sm" data-jpclaim="${t.id}">Claim</button>`
                : `<button type="button" class="btn btn-ghost btn-sm" data-go="wingo/30">Play</button>`}
          </div>
        `).join('')}
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelectorAll('[data-jpclaim]').forEach((b) => b.addEventListener('click', () => {
      try {
        const amt = TP.API.claimJackpot(b.dataset.jpclaim);
        TP.Sound.win();
        TP.UI.toast(`Jackpot bonus +${TP.Fmt.money(amt)}!`, 'success');
        renderJackpot(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    }));
  }

  // ---------- 4. FIRST GIFT ----------
  function renderFirstGift(root) {
    const fg = TP.API.getFirstGiftInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'First Gift Details', back: 'activity' })}
        <div class="sub-banner orange">
          <div>
            <h2>First Gift Bonus</h2>
            <p>New demo accounts earn 30% extra virtual coins on their first Add Coins top-up (up to ₹200.00).</p>
          </div>
          <span class="sub-banner-ico">🎁</span>
        </div>

        <table class="gift-table">
          <thead><tr><th>Condition</th><th>Bonus Reward</th><th>Bonus Limit</th></tr></thead>
          <tbody>
            <tr>
              <td>First demo top-up<br>for new accounts</td>
              <td>Total <strong class="text-red">30%</strong> extra<br>virtual demo coins</td>
              <td><strong class="text-gold">₹200.00</strong></td>
            </tr>
          </tbody>
        </table>

        <div class="card mt-3 text-center">
          <div class="text-xs text-muted">First Top-Up Detected: <strong class="text-gold">${TP.Fmt.money(fg.firstTopupAmount)}</strong></div>
          <div class="text-sm mt-1 mb-2">Eligible Bonus: <strong class="text-green">${TP.Fmt.money(fg.potential)}</strong></div>
          ${fg.claimed
            ? `<button type="button" class="btn btn-ghost btn-block" disabled>Already Claimed</button>`
            : fg.canClaim
              ? `<button type="button" class="btn btn-green btn-block" id="fgClaim">Claim +${TP.Fmt.money(fg.potential)}</button>`
              : `<button type="button" class="btn btn-primary btn-block" id="fgAddCoins">Add Virtual Demo Coins</button>`}
        </div>
        <div class="card text-xs text-muted">Demo entertainment reward only — virtual coins are non-redeemable.</div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#fgClaim')?.addEventListener('click', () => {
      try {
        const amt = TP.API.claimFirstGift();
        TP.Sound.win();
        TP.UI.toast(`First Gift +${TP.Fmt.money(amt)} claimed!`, 'success');
        renderFirstGift(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    });
    root.querySelector('#fgAddCoins')?.addEventListener('click', () => {
      TP.UI.openAddCoinsDialog();
    });
    if (!renderFirstGift._bound) {
      renderFirstGift._bound = true;
      TP.API.onWallet(() => {
        if (location.hash === '#activity/firstgift') {
          const out = document.getElementById('screenOutlet');
          if (out) renderFirstGift(out);
        }
      });
    }
  }

  // ---------- 5. INVITE WHEEL ----------
  function renderWheel(root) {
    const info = TP.API.getWheelInfo();
    const sliceDeg = 360 / info.slices.length;
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Invite Wheel', back: 'activity' })}
        <div class="sub-banner orange">
          <div>
            <h2>Daily Bonus Wheel</h2>
            <p>Spin once per day to win up to ₹200 in virtual demo coins!</p>
          </div>
          <span class="sub-banner-ico">🎡</span>
        </div>

        <div class="wheel-wrap">
          <div class="wheel-pointer"></div>
          <div class="wheel-disc" id="wheelDisc" style="transform:rotate(${wheelAngle}deg)">
            ${info.slices.map((v, i) => {
              const deg = i * sliceDeg + sliceDeg / 2 - 90;
              return `<span class="wheel-lbl" style="transform:rotate(${deg}deg) translateX(74px)">₹${v}</span>`;
            }).join('')}
          </div>
          <button type="button" class="wheel-center" id="wheelSpinBtn" ${info.spunToday ? 'disabled' : ''}>${info.spunToday ? 'DONE' : 'SPIN'}</button>
        </div>

        <div class="card text-center">
          <div class="text-sm">${info.spunToday ? 'Today’s free spin is used. Come back tomorrow!' : 'Tap SPIN to claim today’s random virtual bonus.'}</div>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#wheelSpinBtn')?.addEventListener('click', () => {
      if (spinning) return;
      try {
        const res = TP.API.spinInviteWheel();
        spinning = true;
        const targetSliceAngle = res.index * sliceDeg + sliceDeg / 2;
        wheelAngle += 360 * 5 + (360 - targetSliceAngle - (wheelAngle % 360));
        const disc = root.querySelector('#wheelDisc');
        if (disc) disc.style.transform = `rotate(${wheelAngle}deg)`;
        TP.Sound.tap();
        setTimeout(() => {
          spinning = false;
          TP.Sound.win();
          TP.UI.toast(`Wheel landed on +${TP.Fmt.money(res.reward)}!`, 'success');
          renderWheel(root);
        }, 3300);
      } catch (err) {
        TP.UI.toast(err.message, 'warning');
      }
    });
  }

  // ---------- 6. GIFTS (Redemption Code) ----------
  function renderGifts(root) {
    const hist = TP.API.getGiftHistory();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Gifts', back: 'activity' })}
        <div class="sub-banner blue">
          <div>
            <h2>Hi!</h2>
            <p>We have a gift for you. Try demo codes: <strong>TIRANGA50</strong>, <strong>WINGO100</strong>, <strong>WELCOME500</strong>, <strong>BONUS25</strong>.</p>
          </div>
          <span class="sub-banner-ico">👑</span>
        </div>

        <div class="card mt-3">
          <strong class="text-sm">Please enter the gift code below</strong>
          <div class="field mt-2"><div class="input-wrap"><input type="text" id="gfInput" placeholder="Please enter gift code" style="text-transform:uppercase"></div></div>
          <button type="button" class="btn btn-primary btn-block" id="gfReceiveBtn">Receive</button>
        </div>

        <div class="card mt-3">
          <strong class="text-sm">History</strong>
          ${hist.length ? hist.map((h) => `
            <div class="ledger-row mt-2">
              <div><strong class="text-sm">${TP.Fmt.esc(h.code)}</strong><div class="text-xs text-muted">${TP.Fmt.dateTime(h.ts)}</div></div>
              <strong class="text-green tabular">+${TP.Fmt.money(h.amount)}</strong>
            </div>
          `).join('') : '<div class="text-muted text-sm text-center" style="padding:20px 0">No data yet</div>'}
        </div>

        <div class="card mt-3">
          <strong class="text-sm">Redemption Notes</strong>
          <ul class="text-xs text-muted" style="margin:8px 0 0;padding-left:18px;line-height:1.5">
            <li>Each demo code can be claimed once per browser profile.</li>
            <li>Virtual bonus coins are credited immediately to your play balance.</li>
          </ul>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#gfReceiveBtn').addEventListener('click', () => {
      try {
        const res = TP.API.redeemCode(root.querySelector('#gfInput').value);
        TP.Sound.win();
        TP.UI.toast(`Received +${TP.Fmt.money(res.amount)} from ${res.code}!`, 'success');
        renderGifts(root);
      } catch (err) {
        TP.UI.toast(err.message, 'error');
      }
    });
  }

  // ---------- 7. ATTENDANCE BONUS (7-Day Streak) ----------
  function renderAttendance(root) {
    const info = TP.API.getAttendanceInfo();
    root.innerHTML = `
      <div class="screen">
        ${TP.UI.topBar({ title: 'Attendance Bonus', back: 'activity' })}
        <div class="sub-banner orange">
          <div>
            <h2>${info.claimedToday ? `Day ${((info.streak - 1) % 7) + 1} Checked In ✓` : `Day ${info.dayNumber} Streak`}</h2>
            <p>Check in daily to unlock higher consecutive virtual rewards up to ₹500 on Day 7!</p>
          </div>
          <span class="sub-banner-ico">📅</span>
        </div>

        <div class="attend-grid">
          ${info.tiers.map((t) => `
            <div class="attend-cell ${t.day === 7 ? 'day7' : ''} ${t.done ? 'done' : t.active ? 'active' : ''}">
              <span>Day ${t.day} ${t.done ? '✓' : ''}</span>
              <strong>₹${t.reward}</strong>
            </div>
          `).join('')}
        </div>

        <div class="card mt-3 text-center">
          <button type="button" class="btn ${info.claimedToday ? 'btn-ghost' : 'btn-orange'} btn-block" id="atClaimBtn" ${info.claimedToday ? 'disabled' : ''}>
            ${info.claimedToday ? 'Checked In Today ✓' : `Check In & Claim ₹${info.nextReward}`}
          </button>
          <div class="text-xs text-muted mt-2">Total check-in days recorded: ${info.streak}</div>
        </div>
      </div>
    `;
    TP.UI.bindTopBar(root);
    root.querySelector('#atClaimBtn')?.addEventListener('click', () => {
      try {
        const amt = TP.API.claimDailyCheckIn();
        TP.Sound.win();
        TP.UI.toast(`Attendance reward +${TP.Fmt.money(amt)}!`, 'success');
        renderAttendance(root);
      } catch (err) { TP.UI.toast(err.message, 'warning'); }
    });
  }

  function render(root, sub) {
    if (sub === 'award') return renderAward(root);
    if (sub === 'rebate') return renderRebate(root);
    if (sub === 'jackpot') return renderJackpot(root);
    if (sub === 'firstgift') return renderFirstGift(root);
    if (sub === 'wheel') return renderWheel(root);
    if (sub === 'gifts') return renderGifts(root);
    if (sub === 'attendance') return renderAttendance(root);
    return renderHub(root);
  }

  return { render };
})();
