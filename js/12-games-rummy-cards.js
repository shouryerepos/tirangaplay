/* =====================================================================
   PART 6b — 12-games-rummy-cards.js · Rummy & Cards (#89–#95)
   89 Rummy · 90 Rummy Points · 91 Pool Rummy · 92 Callbreak
   93 Ludo Quick · 94 Sic Bo (uses shared sicbo engine) · 95 Drop Ball
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  TP.Engine.register('rummy', { generate: (g, r) => ({ playerPts: TP.RNG.pickInt(r, 0, 40), oppPts: TP.RNG.pickInt(r, 0, 40) }), settle: () => 0 });
  TP.Engine.register('callbreak', { generate: (g, r) => ({ tricks: TP.RNG.pickInt(r, 1, 6) }), settle: () => 0 });
  TP.Engine.register('ludo', { generate: (g, r) => ({ roll: TP.RNG.pickInt(r, 1, 6) }), settle: () => 0 });
  TP.Engine.register('dropball', { generate: (g, r) => ({ mult: [0.5, 1.2, 2, 5, 10, 25][TP.RNG.pickInt(r, 0, 5)] }), settle: () => 0 });

  // ---------- RUMMY (Points / Pool / Classic) ----------
  TP.Games.rummy = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let hand = [], opp = [], activeBet = null, msg = 'Deal 5-card fast Rummy! Lowest points wins.';
    const score = (h) => h.reduce((s, c) => s + Math.min(10, c.val), 0);

    const draw = () => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">Fast Points</span>`)}
        <div class="casino-table">
          <div class="text-xs text-muted">Opponent Hand ${opp.length && !activeBet ? `(${score(opp)} pts)` : ''}</div>
          <div class="flex justify-center gap-1 mt-1">${opp.length ? opp.map((c) => TP.UI.cardFace(c, !!activeBet)).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-gold mt-3">Your Hand ${hand.length ? `(${score(hand)} pts)` : ''}</div>
          <div class="flex justify-center gap-1 mt-1">${hand.length ? hand.map((c, i) => `<button type="button" data-rmsw="${i}">${TP.UI.cardFace(c)}</button>`).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-muted mt-2">${msg}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          ${!activeBet ? `<button type="button" class="btn btn-green btn-block mt-2" id="rmDeal">Deal Rummy Hand</button>` : `<button type="button" class="btn btn-orange btn-block mt-2" id="rmShow">Declare / Show</button>`}
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelectorAll('[data-rmsw]').forEach((b) => b.addEventListener('click', () => {
        if (!activeBet) return;
        const i = Number(b.dataset.rmsw);
        hand[i] = TP.RNG.makeDeck(Math.random)[0];
        msg = `Redrew slot ${i + 1}! Current points: ${score(hand)}`; draw();
      }));
      const dBtn = root.querySelector('#rmDeal');
      if (dBtn) dBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'rummy', 'play', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        hand = deck.slice(0, 5); opp = deck.slice(5, 10); activeBet = res.bet;
        msg = 'Tap any card once to swap, then Declare!'; draw();
      });
      const shBtn = root.querySelector('#rmShow');
      if (shBtn) shBtn.addEventListener('click', () => {
        const ps = score(hand), os = score(opp);
        const pay = ps < os ? activeBet.stake * 1.95 : ps === os ? activeBet.stake : 0;
        TP.Engine.settleInstantBet(activeBet.id, pay, { ps, os }, game.id);
        activeBet = null;
        msg = ps < os ? `WON ${TP.Fmt.money(pay)}! (${ps} vs ${os} pts)` : ps === os ? `Tie! Refunded ${TP.Fmt.money(pay)} (${ps} pts)` : `Lost (${ps} vs ${os} pts)`;
        TP.UI.toast(msg, ps <= os ? 'success' : 'error'); draw();
      });
    };
    draw();
  };

  // ---------- CALLBREAK (#92) ----------
  TP.Games.callbreak = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let call = 3;
    const draw = (resTxt) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-blue">Bid Tricks</span>`)}
        <div class="casino-table"><div style="font-size:28px;font-weight:900;color:var(--gold)">${resTxt || `Call: ${call} Tricks`}</div><div class="text-xs text-muted mt-1">Higher call = higher payout multiplier</div></div>
        <div class="card mt-2">
          <div class="chip-row">${[1,2,3,4,5].map((n) => `<button type="button" class="chip-btn ${call === n ? 'active' : ''}" data-cbc="${n}">Bid ${n}</button>`).join('')}</div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-primary btn-block mt-2" id="cbPlay">Play Hand</button>
        </div>
      `;
      root.querySelectorAll('[data-cbc]').forEach((b) => b.addEventListener('click', () => { call = Number(b.dataset.cbc); draw(); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#cbPlay').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'callbreak', `bid${call}`, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const tricks = TP.RNG.pickInt(TP.RNG.fromSeed(res.round.seed), 1, 6);
        const mult = tricks >= call ? Math.round((1.15 + call * 0.42) * 100) / 100 : 0;
        const pay = res.bet.stake * mult;
        TP.Engine.settleInstantBet(res.bet.id, pay, { call, tricks }, game.id);
        TP.UI.toast(`Won ${tricks} tricks (bid ${call})${pay > 0 ? ` · +${TP.Fmt.money(pay)}` : ''}`, pay > 0 ? 'success' : 'error');
        draw(`Won ${tricks} Tricks!`);
      });
    };
    draw();
  };

  // ---------- LUDO QUICK (#93) ----------
  TP.Games.ludo = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'high';
    const draw = (r1, r2) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">Quick Roll Duel</span>`)}
        <div class="casino-table">
          <div class="flex justify-center gap-4">
            <div><div class="text-xs text-green">YOU</div><div class="die-face">${r1 || 6}</div></div>
            <div><div class="text-xs text-red">BOT</div><div class="die-face">${r2 || 4}</div></div>
          </div>
        </div>
        <div class="card mt-2">
          <div class="flex gap-2">
            <button type="button" class="btn btn-sm ${pick === 'high' ? 'btn-green' : 'btn-ghost'}" style="flex:1" data-ldp="high">Beat Bot (1.95×)</button>
            <button type="button" class="btn btn-sm ${pick === 'six' ? 'btn-orange' : 'btn-ghost'}" style="flex:1" data-ldp="six">Roll a 6 (5.5×)</button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-primary btn-block mt-2" id="ldRoll">Roll Ludo Dice</button>
        </div>
      `;
      root.querySelectorAll('[data-ldp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.ldp; draw(r1, r2); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#ldRoll').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'ludo', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const r = TP.RNG.fromSeed(res.round.seed);
        const a = TP.RNG.pickInt(r, 1, 6), b = TP.RNG.pickInt(r, 1, 6);
        const pay = (pick === 'six' && a === 6) ? res.bet.stake * 5.5 : (pick === 'high' && a > b) ? res.bet.stake * 1.95 : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { you: a, bot: b }, game.id);
        TP.UI.toast(`You ${a} vs Bot ${b}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'error');
        draw(a, b);
      });
    };
    draw();
  };

  // ---------- DROP BALL (#95) ----------
  TP.Games.dropball = function (root, game) {
    const betState = { base: 10, mult: 1 };
    const slots = [25, 5, 2, 0.5, 1.2, 10, 0.5, 2, 5, 25];
    const draw = (idx) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Up to 25×</span>`)}
        <div class="casino-table">
          <div style="font-size:32px;font-weight:900;color:var(--gold)">${idx !== undefined ? `${slots[idx]}×` : 'DROP!'}</div>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:10px">
            ${slots.map((m, i) => `<div style="padding:8px 2px;border-radius:7px;background:${i === idx ? '#12b76a' : '#1b2a5e'};border:1px solid ${i === idx ? '#fff' : 'rgba(255,255,255,0.18)'};font-weight:800;font-size:12px">${m}×</div>`).join('')}
          </div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="dbDrop">Drop Ball</button>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#dbDrop').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'dropball', 'drop', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const r = TP.RNG.fromSeed(res.round.seed);
        const pickIdx = TP.RNG.pickInt(r, 0, slots.length - 1);
        const pay = res.bet.stake * slots[pickIdx];
        TP.Engine.settleInstantBet(res.bet.id, pay, { mult: slots[pickIdx] }, game.id);
        TP.UI.toast(`Hit ${slots[pickIdx]}× · Won ${TP.Fmt.money(pay)}!`, pay >= res.bet.stake ? 'success' : 'info');
        draw(pickIdx);
      });
    };
    draw();
  };
})();
