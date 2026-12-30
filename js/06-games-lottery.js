/* =====================================================================
   PART 2 — 06-games-lottery.js · 9 Playable Lottery Games (#1–#9)
   1-4 Win Go 30s/1m/3m/5m · 5 TRX Win Go · 6 Video WinGo · 7 K3 · 8 5D · 9 MotoRace
   Uses shared TP.Engine rounds/bets/payoutMap/forced-result pipeline.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  // ---------- Engine Generators & Settlers ----------
  function genWingo(game, rand, round) {
    const number = TP.RNG.pickInt(rand, 0, 9);
    return { number, hash: game.engine === 'trx' ? `${round.seed.slice(0, 22)}${number}` : undefined };
  }

  function settleWingo(game, bet, res) {
    const meta = TP.Fmt.wingoMeta(res.number);
    const pm = game.payoutMap;
    if (bet.type === 'color') {
      if (bet.selection === 'violet') return meta.colors.includes('violet') ? bet.stake * pm.violet : 0;
      return meta.colors.includes(bet.selection) ? bet.stake * pm.color : 0;
    }
    if (bet.type === 'number') return Number(bet.selection) === meta.number ? bet.stake * pm.number : 0;
    if (bet.type === 'size') return bet.selection.toLowerCase() === meta.size.toLowerCase() ? bet.stake * pm.size : 0;
    return 0;
  }

  ['wingo', 'trx', 'videowingo'].forEach((e) => TP.Engine.register(e, { generate: genWingo, settle: settleWingo }));

  TP.Engine.register('k3', {
    generate: (game, rand) => ({ dice: [TP.RNG.pickInt(rand, 1, 6), TP.RNG.pickInt(rand, 1, 6), TP.RNG.pickInt(rand, 1, 6)] }),
    settle: (game, bet, res) => {
      const d = res.dice || [1, 2, 3];
      const sum = d[0] + d[1] + d[2];
      const uniq = new Set(d).size;
      const pm = game.payoutMap;
      if (bet.type === 'size') {
        if (bet.selection === 'small') return sum >= 3 && sum <= 10 ? bet.stake * pm.small : 0;
        if (bet.selection === 'big') return sum >= 11 && sum <= 18 ? bet.stake * pm.big : 0;
      }
      if (bet.type === 'parity') {
        if (bet.selection === 'odd') return sum % 2 === 1 ? bet.stake * pm.odd : 0;
        if (bet.selection === 'even') return sum % 2 === 0 ? bet.stake * pm.even : 0;
      }
      if (bet.type === 'kind') {
        if (bet.selection === 'pair') return uniq <= 2 ? bet.stake * pm.pair : 0;
        if (bet.selection === 'triple') return uniq === 1 ? bet.stake * pm.triple : 0;
        if (bet.selection === 'diff') return uniq === 3 ? bet.stake * pm.diff : 0;
      }
      if (bet.type === 'sum') return Number(bet.selection) === sum ? bet.stake * (pm.sum[sum] || 6) : 0;
      return 0;
    }
  });

  TP.Engine.register('5d', {
    generate: (game, rand) => ({ digits: [0, 1, 2, 3, 4].map(() => TP.RNG.pickInt(rand, 0, 9)) }),
    settle: (game, bet, res) => {
      const digits = res.digits || [0, 0, 0, 0, 0];
      const pm = game.payoutMap;
      if (bet.type === 'sum') {
        const sum = digits.reduce((a, b) => a + b, 0);
        if (bet.selection === 'big') return sum >= 23 ? bet.stake * pm.sumBig : 0;
        if (bet.selection === 'small') return sum <= 22 ? bet.stake * pm.sumSmall : 0;
      }
      const posMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };
      const idx = posMap[bet.type] !== undefined ? posMap[bet.type] : 0;
      const val = digits[idx];
      if (/^[0-9]$/.test(String(bet.selection))) return Number(bet.selection) === val ? bet.stake * pm.digit : 0;
      if (bet.selection === 'big') return val >= 5 ? bet.stake * pm.big : 0;
      if (bet.selection === 'small') return val <= 4 ? bet.stake * pm.small : 0;
      if (bet.selection === 'odd') return val % 2 === 1 ? bet.stake * pm.odd : 0;
      if (bet.selection === 'even') return val % 2 === 0 ? bet.stake * pm.even : 0;
      return 0;
    }
  });

  TP.Engine.register('motorace', {
    generate: (game, rand) => ({ order: TP.RNG.shuffle(rand, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) }),
    settle: (game, bet, res) => {
      const order = res.order || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const posIdx = bet.type === '1st' ? 0 : bet.type === '2nd' ? 1 : 2;
      const mult = game.payoutMap[bet.type === '1st' ? 'first' : bet.type === '2nd' ? 'second' : 'third'] || 9.8;
      return Number(bet.selection) === Number(order[posIdx]) ? bet.stake * mult : 0;
    }
  });

  // ---------- Renderers ----------
  const fmtClock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  function renderWingoView(root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = { type: 'color', selection: 'green' };
    const round = TP.Engine.activeRound(game.id);
    const hist = TP.Engine.getRounds(game.id, 12);

    const draw = () => {
      const r = TP.Engine.activeRound(game.id);
      const rounds = TP.Engine.getRounds(game.id, 12);
      const bets = TP.Engine.getBets(game.id, 12);
      const last = rounds[0];
      const drum = game.engine === 'videowingo'
        ? `<div class="card mb-2 text-center" style="background:radial-gradient(circle,#263f94,#0d173a);border-color:var(--gold)">
             <div class="dealer-pulse">LIVE BALL DRUM · ${TP.Fmt.esc(game.name)}</div>
             <div class="flex items-center justify-center gap-2">${last ? TP.UI.ball(last.result.number, 'lg') : TP.UI.ball(5, 'lg')}<span class="text-xs text-muted">Latest draw</span></div>
           </div>` : '';
      const trxBox = game.engine === 'trx' && last
        ? `<div class="card mb-2 text-xs" style="background:#0b1533;font-family:ui-monospace,monospace">TRX Hash: <span class="text-gold">${TP.Fmt.esc((last.result.hash || last.seed).slice(0, 20))}</span><strong class="text-green">${last.result.number}</strong></div>` : '';

      const wingoModes = [
        [1, '30 sec'],
        [2, '1 min'],
        [3, '3 min'],
        [4, '5 min']
      ];
      const modeBar = game.engine === 'wingo'
        ? `<div class="seg-tabs mb-2" role="tablist" aria-label="Win Go timer modes">
             ${wingoModes.map(([id, lbl]) => `
               <button type="button" role="tab" class="seg-tab ${game.id === id ? 'active' : ''}" aria-selected="${game.id === id}" data-wgmode="${id}">${lbl}</button>
             `).join('')}
           </div>` : '';
      const modeLabel = game.engine === 'wingo' ? (wingoModes.find((x) => x[0] === game.id)?.[1] || `${game.roundSec}s`) : game.name;
      const displayGame = game.engine === 'wingo' ? { ...game, name: `Win Go · ${modeLabel}` } : game;

      root.innerHTML = `
        ${modeBar}
        ${TP.UI.gameHeader(displayGame, `<div class="game-timer-box"><div class="t-val" data-ltimer="${game.id}">${fmtClock(r.secondsLeft)}</div><div class="t-per">#${r.period.slice(-4)}</div></div>`)}
        ${drum}${trxBox}
        <div class="card">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs text-muted">Recent Balls</span>
            <div class="flex gap-1">${rounds.slice(0, 5).map((h) => TP.UI.ball(h.result.number, 'sm')).join('')}</div>
          </div>
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick.type === 'color' && pick.selection === 'green' ? 'selected' : ''}" style="background:linear-gradient(180deg,#12b76a,#0b874b)" data-wp="color:green">Green<small>2×</small></button>
            <button type="button" class="pick-btn ${pick.type === 'color' && pick.selection === 'violet' ? 'selected' : ''}" style="background:linear-gradient(180deg,#8b5cf6,#6530d9)" data-wp="color:violet">Violet<small>4.5×</small></button>
            <button type="button" class="pick-btn ${pick.type === 'color' && pick.selection === 'red' ? 'selected' : ''}" style="background:linear-gradient(180deg,#f04438,#c4271d)" data-wp="color:red">Red<small>2×</small></button>
          </div>
          <div class="num-grid-10">
            ${Array.from({ length: 10 }, (_, n) => `<button type="button" class="num-cell ${pick.type === 'number' && Number(pick.selection) === n ? 'selected' : ''}" data-wp="number:${n}">${TP.UI.ball(n, 'lg')}<span class="text-xs text-muted">9×</span></button>`).join('')}
          </div>
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-sm btn-orange ${pick.type === 'size' && pick.selection === 'big' ? 'badge-gold' : ''}" style="flex:1;${pick.type === 'size' && pick.selection === 'big' ? 'outline:2px solid #fff' : ''}" data-wp="size:big">Big (5–9) 2×</button>
            <button type="button" class="btn btn-sm btn-blue" style="flex:1;${pick.type === 'size' && pick.selection === 'small' ? 'outline:2px solid #fff' : ''}" data-wp="size:small">Small (0–4) 2×</button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-orange" style="flex:1.6" id="ltPlaceBet">Bet on ${pick.selection.toUpperCase()}</button>
            <button type="button" class="btn btn-ghost" style="flex:1" id="ltDrawNow">Draw Now</button>
          </div>
        </div>
        <div class="card mt-3" style="padding:0;overflow:hidden">
          <table class="data-table">
            <thead><tr><th>Period</th><th>Ball</th><th>Size</th><th>Colour</th></tr></thead>
            <tbody>${rounds.length ? rounds.map((h) => {
              const m = TP.Fmt.wingoMeta(h.result.number);
              return `<tr><td>${h.period.slice(-6)}</td><td>${TP.UI.ball(m.number, 'sm')}</td><td>${m.size}</td><td>${m.colors.map((c) => `<span class="badge badge-${c === 'green' ? 'green' : c === 'red' ? 'red' : 'violet'}">${c[0]}</span>`).join(' ')}</td></tr>`;
            }).join('') : `<tr><td colspan="4" class="text-muted">Tap Draw Now or wait for countdown</td></tr>`}</tbody>
          </table>
        </div>
        ${bets.length ? `<div class="card mt-3"><strong class="text-xs text-muted">My Recent Bets</strong>${bets.slice(0, 6).map((b) => `<div class="ledger-row mt-1"><div><strong class="text-sm">${b.type}: ${b.selection}</strong><div class="text-xs text-muted">#${b.period.slice(-4)} · ₹${b.stake}</div></div><span class="badge ${b.status === 'win' ? 'badge-green' : b.status === 'loss' ? 'badge-red' : 'badge-blue'}">${b.status === 'win' ? `+₹${b.payout}` : b.status}</span></div>`).join('')}</div>` : ''}
      `;
      root.querySelectorAll('[data-wgmode]').forEach((btn) => btn.addEventListener('click', () => {
        const targetId = Number(btn.dataset.wgmode);
        if (targetId !== game.id) {
          TP.Sound.tap();
          TP.App.go(`game/${targetId}`);
        }
      }));
      root.querySelectorAll('[data-wp]').forEach((btn) => btn.addEventListener('click', () => {
        const [t, s] = btn.dataset.wp.split(':'); pick = { type: t, selection: s }; TP.Sound.tap(); draw();
      }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#ltPlaceBet').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, pick.type, pick.selection, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); TP.UI.toast(`Placed ₹${res.bet.stake} on ${pick.selection}`, 'success'); draw();
      });
      root.querySelector('#ltDrawNow').addEventListener('click', () => {
        const sum = TP.Engine.closeRound(game.id);
        TP.UI.toast(`Drew ${sum.round.result.number}${sum.totalPayout > 0 ? ` · WON ₹${sum.totalPayout}!` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
        draw();
      });
    };
    draw();
    return TP.Engine.onTick(() => {
      const el = root.querySelector(`[data-ltimer="${game.id}"]`);
      if (el) el.textContent = fmtClock(TP.Engine.activeRound(game.id).secondsLeft);
    });
  }

  function renderK3View(root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = { type: 'size', selection: 'big' };
    const draw = (rolling) => {
      const r = TP.Engine.activeRound(game.id);
      const rounds = TP.Engine.getRounds(game.id, 8);
      const d = rounds[0] ? rounds[0].result.dice : [3, 5, 4];
      const sum = d[0] + d[1] + d[2];
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<div class="game-timer-box"><div class="t-val" data-ltimer="${game.id}">${fmtClock(r.secondsLeft)}</div><div class="t-per">#${r.period.slice(-4)}</div></div>`)}
        <div class="casino-table">
          <div class="text-xs text-muted">Last Roll Total: <strong class="text-gold">${sum}</strong> (${sum >= 11 ? 'Big' : 'Small'} · ${sum % 2 ? 'Odd' : 'Even'})</div>
          <div class="dice-row">${d.map((v) => `<div class="die-face ${rolling ? 'rolling' : ''}">${v}</div>`).join('')}</div>
        </div>
        <div class="card mt-2">
          <div class="flex gap-2">
            <button type="button" class="btn btn-sm btn-orange" style="flex:1;${pick.selection === 'big' ? 'outline:2px solid #fff' : ''}" data-kp="size:big">Big 11–18 (2×)</button>
            <button type="button" class="btn btn-sm btn-blue" style="flex:1;${pick.selection === 'small' ? 'outline:2px solid #fff' : ''}" data-kp="size:small">Small 3–10 (2×)</button>
          </div>
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-sm btn-green" style="flex:1;${pick.selection === 'odd' ? 'outline:2px solid #fff' : ''}" data-kp="parity:odd">Odd (2×)</button>
            <button type="button" class="btn btn-sm btn-violet" style="flex:1;${pick.selection === 'even' ? 'outline:2px solid #fff' : ''}" data-kp="parity:even">Even (2×)</button>
          </div>
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-sm btn-ghost" style="flex:1;${pick.selection === 'pair' ? 'outline:2px solid var(--gold)' : ''}" data-kp="kind:pair">2-Same 1.9×</button>
            <button type="button" class="btn btn-sm btn-red" style="flex:1;${pick.selection === 'triple' ? 'outline:2px solid #fff' : ''}" data-kp="kind:triple">3-Same 207×</button>
            <button type="button" class="btn btn-sm btn-ghost" style="flex:1;${pick.selection === 'diff' ? 'outline:2px solid var(--gold)' : ''}" data-kp="kind:diff">Diff 1.72×</button>
          </div>
          <div class="text-xs text-muted mt-2 mb-1">Exact Sum (6–60× by rarity)</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px">
            ${Object.entries(game.payoutMap.sum).map(([s, m]) => `<button type="button" class="chip-btn ${pick.type === 'sum' && Number(pick.selection) === Number(s) ? 'active' : ''}" data-kp="sum:${s}">${s} (${m}×)</button>`).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-orange" style="flex:1.6" id="k3Bet">Bet ${pick.selection.toUpperCase()}</button>
            <button type="button" class="btn btn-primary" style="flex:1" id="k3Roll">Roll Now</button>
          </div>
        </div>
        <div class="card mt-2" style="padding:0;overflow:hidden">
          <table class="data-table"><thead><tr><th>Period</th><th>Dice</th><th>Sum</th><th>Size</th></tr></thead>
            <tbody>${rounds.map((h) => { const s = h.result.dice.reduce((a, b) => a + b, 0); return `<tr><td>${h.period.slice(-5)}</td><td>${h.result.dice.join(' - ')}</td><td><strong>${s}</strong></td><td>${s >= 11 ? 'Big' : 'Small'}</td></tr>`; }).join('') || '<tr><td colspan="4" class="text-muted">Roll to start</td></tr>'}</tbody>
          </table>
        </div>
      `;
      root.querySelectorAll('[data-kp]').forEach((b) => b.addEventListener('click', () => { const [t, s] = b.dataset.kp.split(':'); pick = { type: t, selection: s }; TP.Sound.tap(); draw(false); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#k3Bet').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, pick.type, pick.selection, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); TP.UI.toast(`K3 bet placed: ₹${res.bet.stake}`, 'success');
      });
      root.querySelector('#k3Roll').addEventListener('click', () => {
        const sumRes = TP.Engine.closeRound(game.id);
        const tot = sumRes.round.result.dice.reduce((a, b) => a + b, 0);
        TP.UI.toast(`Dice [${sumRes.round.result.dice.join(',')}] = ${tot}${sumRes.totalPayout > 0 ? ` · WON ₹${sumRes.totalPayout}!` : ''}`, sumRes.totalPayout > 0 ? 'success' : 'info');
        draw(true);
      });
    };
    draw(false);
    return TP.Engine.onTick(() => {
      const el = root.querySelector(`[data-ltimer="${game.id}"]`);
      if (el) el.textContent = fmtClock(TP.Engine.activeRound(game.id).secondsLeft);
    });
  }

  function render5DView(root, game) {
    const betState = { base: 10, mult: 1 };
    let pos = 'A';
    let sel = 'big';
    const draw = () => {
      const r = TP.Engine.activeRound(game.id);
      const rounds = TP.Engine.getRounds(game.id, 8);
      const dig = rounds[0] ? rounds[0].result.digits : [5, 2, 7, 1, 9];
      const total = dig.reduce((a, b) => a + b, 0);
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<div class="game-timer-box"><div class="t-val" data-ltimer="${game.id}">${fmtClock(r.secondsLeft)}</div><div class="t-per">#${r.period.slice(-4)}</div></div>`)}
        <div class="casino-table">
          <div class="flex justify-between" style="max-width:280px;margin:0 auto">
            ${['A', 'B', 'C', 'D', 'E'].map((p, i) => `<div><div class="text-xs text-muted">${p}</div>${TP.UI.ball(dig[i], 'lg')}</div>`).join('')}
          </div>
          <div class="text-xs text-gold mt-2">Sum = <strong>${total}</strong> (${total >= 23 ? 'Big' : 'Small'})</div>
        </div>
        <div class="card mt-2">
          <div class="seg-tabs mb-2">${['A', 'B', 'C', 'D', 'E', 'SUM'].map((p) => `<button type="button" class="seg-tab ${pos === p ? 'active' : ''}" data-d5p="${p}">${p}</button>`).join('')}</div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-sm btn-orange" style="flex:1;${sel === 'big' ? 'outline:2px solid #fff' : ''}" data-d5s="big">Big (2×)</button>
            <button type="button" class="btn btn-sm btn-blue" style="flex:1;${sel === 'small' ? 'outline:2px solid #fff' : ''}" data-d5s="small">Small (2×)</button>
            ${pos !== 'SUM' ? `<button type="button" class="btn btn-sm btn-green" style="flex:1;${sel === 'odd' ? 'outline:2px solid #fff' : ''}" data-d5s="odd">Odd (2×)</button><button type="button" class="btn btn-sm btn-violet" style="flex:1;${sel === 'even' ? 'outline:2px solid #fff' : ''}" data-d5s="even">Even (2×)</button>` : ''}
          </div>
          ${pos !== 'SUM' ? `<div class="num-grid-10">${Array.from({ length: 10 }, (_, n) => `<button type="button" class="num-cell ${sel === String(n) ? 'selected' : ''}" data-d5s="${n}">${TP.UI.ball(n, 'sm')}<span class="text-xs text-muted">9×</span></button>`).join('')}</div>` : ''}
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-orange" style="flex:1.6" id="d5Bet">Bet ${pos} · ${sel.toUpperCase()}</button>
            <button type="button" class="btn btn-primary" style="flex:1" id="d5Draw">Draw Now</button>
          </div>
        </div>
        <div class="card mt-2" style="padding:0;overflow:hidden"><table class="data-table"><thead><tr><th>Period</th><th>A B C D E</th><th>Sum</th></tr></thead><tbody>${rounds.map((h) => `<tr><td>${h.period.slice(-5)}</td><td>${h.result.digits.join(' ')}</td><td><strong>${h.result.digits.reduce((a, b) => a + b, 0)}</strong></td></tr>`).join('') || '<tr><td colspan="3" class="text-muted">Draw to start</td></tr>'}</tbody></table></div>
      `;
      root.querySelectorAll('[data-d5p]').forEach((b) => b.addEventListener('click', () => { pos = b.dataset.d5p; if (pos === 'SUM' && !['big', 'small'].includes(sel)) sel = 'big'; draw(); }));
      root.querySelectorAll('[data-d5s]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.d5s; draw(); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#d5Bet').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, pos === 'SUM' ? 'sum' : pos, sel, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); TP.UI.toast(`5D bet placed!`, 'success');
      });
      root.querySelector('#d5Draw').addEventListener('click', () => {
        const s = TP.Engine.closeRound(game.id);
        TP.UI.toast(`5D Result: ${s.round.result.digits.join('-')}${s.totalPayout > 0 ? ` · WON ₹${s.totalPayout}!` : ''}`, s.totalPayout > 0 ? 'success' : 'info');
        draw();
      });
    };
    draw();
    return TP.Engine.onTick(() => {
      const el = root.querySelector(`[data-ltimer="${game.id}"]`);
      if (el) el.textContent = fmtClock(TP.Engine.activeRound(game.id).secondsLeft);
    });
  }

  function renderMotoRaceView(root, game) {
    const betState = { base: 10, mult: 1 };
    let place = '1st';
    let bike = 1;
    let racing = false;
    const colors = ['#f04438', '#3d7bff', '#12b76a', '#ff8a1f', '#8b5cf6', '#ffc247', '#0ea5e9', '#ec4899', '#a3e635', '#eab308'];

    const draw = (order) => {
      const last = TP.Engine.getRounds(game.id, 1)[0];
      const fin = order || (last ? last.result.order : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">12s Race · 9.8×</span>`)}
        <div class="moto-track" id="motoTrack">
          ${Array.from({ length: 10 }, (_, i) => {
            const num = i + 1;
            const rank = fin.indexOf(num);
            const pct = racing ? 12 : (last || order ? Math.max(18, 98 - rank * 8) : 10);
            return `<div class="moto-lane"><span style="color:${colors[i]};font-weight:800">#${num}</span><div class="moto-bar"><div class="moto-rider" data-bike="${num}" style="width:${pct}%;background:${colors[i]}"></div></div><span>${!racing && (last || order) ? `${rank + 1}` : ''}</span></div>`;
          }).join('')}
        </div>
        <div class="card mt-2">
          <div class="seg-tabs mb-2">${['1st', '2nd', '3rd'].map((p) => `<button type="button" class="seg-tab ${place === p ? 'active' : ''}" data-mrp="${p}">${p} Place (9.8×)</button>`).join('')}</div>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px">
            ${Array.from({ length: 10 }, (_, i) => `<button type="button" class="chip-btn ${bike === i + 1 ? 'active' : ''}" data-mrb="${i + 1}">🏍 ${i + 1}</button>`).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-orange" style="flex:1" id="mrBet">Bet #${bike} (${place})</button>
            <button type="button" class="btn btn-green" style="flex:1.2" id="mrStart" ${racing ? 'disabled' : ''}>Start Race (12s)</button>
          </div>
        </div>
      `;
      root.querySelectorAll('[data-mrp]').forEach((b) => b.addEventListener('click', () => { place = b.dataset.mrp; draw(); }));
      root.querySelectorAll('[data-mrb]').forEach((b) => b.addEventListener('click', () => { bike = Number(b.dataset.mrb); draw(); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#mrBet').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, place, String(bike), betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); TP.UI.toast(`MotoRace bet: Bike #${bike} for ${place}`, 'success');
      });
      root.querySelector('#mrStart').addEventListener('click', () => {
        if (racing) return;
        racing = true;
        const startBtn = root.querySelector('#mrStart');
        startBtn.disabled = true; startBtn.textContent = 'Racing...';
        let steps = 0;
        const t = window.setInterval(() => {
          steps++;
          root.querySelectorAll('.moto-rider').forEach((el) => {
            el.style.width = `${Math.min(96, 10 + steps * 6 + Math.random() * 14)}%`;
          });
          if (steps >= 12) {
            window.clearInterval(t);
            racing = false;
            const sum = TP.Engine.closeRound(game.id);
            TP.UI.toast(`Winner: #${sum.round.result.order[0]} / #${sum.round.result.order[1]} / #${sum.round.result.order[2]}${sum.totalPayout > 0 ? ` · WON ₹${sum.totalPayout}!` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
            draw(sum.round.result.order);
          }
        }, 1000);
      });
    };
    draw();
  }

  ['wingo', 'trx', 'videowingo'].forEach((e) => { TP.Games[e] = renderWingoView; });
  TP.Games.k3 = renderK3View;
  TP.Games['5d'] = render5DView;
  TP.Games.motorace = renderMotoRaceView;
})();
