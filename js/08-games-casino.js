/* =====================================================================
   PART 4 — 08-games-casino.js · 20 Playable Casino Games (#31–#50)
   Crazy Time, Dragon Tiger, Andar Bahar (2), Super Sic Bo, Roulette (4),
   Blackjack, Baccarat (2), Teen Patti (2), Caribbean Stud, UTH,
   Video Poker, 7 Up 7 Down, Jhandi Munda, Amar Akbar Anthony.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  // Hand evaluation helper for 3-card Teen Patti & 5-card Video Poker/Stud
  function eval3(cards) {
    const vals = cards.map((c) => c.val === 1 ? 14 : c.val).sort((a, b) => b - a);
    const flush = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
    const straight = (vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1) || (vals[0] === 14 && vals[1] === 3 && vals[2] === 2);
    const uniq = new Set(vals).size;
    let rank = 1; // High card
    if (uniq === 1) rank = 6; // Trail
    else if (straight && flush) rank = 5;
    else if (straight) rank = 4;
    else if (flush) rank = 3;
    else if (uniq === 2) rank = 2;
    return rank * 10000 + vals[0] * 100 + vals[1] * 10 + vals[2];
  }

  function eval5(cards) {
    const vals = cards.map((c) => c.val === 1 ? 14 : c.val).sort((a, b) => b - a);
    const counts = {}; vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
    const freqs = Object.values(counts).sort((a, b) => b - a);
    const flush = new Set(cards.map((c) => c.suit)).size === 1;
    const uniqVals = [...new Set(vals)];
    const straight = uniqVals.length === 5 && (uniqVals[0] - uniqVals[4] === 4 || (uniqVals[0] === 14 && uniqVals[1] === 5));
    if (freqs[0] === 4) return { name: 'Four of a Kind', score: 700, pay: 'quads' };
    if (freqs[0] === 3 && freqs[1] === 2) return { name: 'Full House', score: 600, pay: 'fullHouse' };
    if (flush) return { name: 'Flush', score: 500, pay: 'flush' };
    if (straight) return { name: 'Straight', score: 400, pay: 'straight' };
    if (freqs[0] === 3) return { name: 'Three of a Kind', score: 300, pay: 'trips' };
    if (freqs[0] === 2 && freqs[1] === 2) return { name: 'Two Pair', score: 200, pay: 'twoPair' };
    if (freqs[0] === 2) return { name: 'Pair', score: 100 + Math.max(...Object.keys(counts).filter((k) => counts[k] === 2).map(Number)), pay: 'pair' };
    return { name: 'High Card', score: vals[0], pay: null };
  }

  function bjTotal(hand) {
    let total = hand.reduce((a, c) => a + c.bjVal, 0);
    let aces = hand.filter((c) => c.rank === 'A').length;
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  function baccVal(hand) {
    return hand.reduce((a, c) => a + (c.val >= 10 ? 0 : c.val), 0) % 10;
  }

  // Register headless engine handlers
  TP.Engine.register('crazytime', { generate: (g, r) => {
    const arr = ['1', '1', '1', '2', '2', '5', '10', 'bonus'];
    return { segment: arr[TP.RNG.pickInt(r, 0, arr.length - 1)], bonusMult: TP.RNG.pickInt(r, 2, 25) };
  }, settle: (g, b, res) => b.selection === res.segment ? b.stake * (res.segment === 'bonus' ? (res.bonusMult || 15) : (g.payoutMap[res.segment] || 2)) : 0 });
  TP.Engine.register('dragontiger', { generate: (g, r) => {
    const d = TP.RNG.makeDeck(r); const dr = d[0], ti = d[1];
    return { dragon: dr, tiger: ti, winner: dr.val > ti.val ? 'dragon' : ti.val > dr.val ? 'tiger' : 'tie' };
  }, settle: (g, b, res) => b.selection === res.winner ? b.stake * (g.payoutMap[res.winner] || 2) : 0 });
  TP.Engine.register('andarbahar', { generate: (g, r) => ({ winner: r() < 0.51 ? 'andar' : 'bahar' }), settle: (g, b, res) => b.selection === res.winner ? b.stake * (g.payoutMap[res.winner] || 1.95) : 0 });
  TP.Engine.register('sicbo', { generate: (g, r) => ({ dice: [TP.RNG.pickInt(r, 1, 6), TP.RNG.pickInt(r, 1, 6), TP.RNG.pickInt(r, 1, 6)] }), settle: (g, b, res) => {
    const s = res.dice.reduce((a, c) => a + c, 0); const tri = new Set(res.dice).size === 1;
    if (b.selection === 'triple') return tri ? b.stake * 150 : 0;
    if (b.selection === 'big') return !tri && s >= 11 ? b.stake * 2 : 0;
    if (b.selection === 'small') return !tri && s <= 10 ? b.stake * 2 : 0;
    if (b.selection === 'odd') return !tri && s % 2 === 1 ? b.stake * 2 : 0;
    if (b.selection === 'even') return !tri && s % 2 === 0 ? b.stake * 2 : 0;
    return 0;
  }});
  TP.Engine.register('roulette', { generate: (g, r) => ({ number: TP.RNG.pickInt(r, 0, g.variant === 'mini' ? 12 : 36) }), settle: () => 0 });
  TP.Engine.register('blackjack', { generate: () => ({ ok: true }), settle: () => 0 });
  TP.Engine.register('baccarat', { generate: (g, r) => ({ winner: r() < 0.45 ? 'banker' : r() < 0.89 ? 'player' : 'tie' }), settle: (g, b, res) => b.selection === res.winner ? b.stake * (g.payoutMap[res.winner] || 2) : 0 });
  TP.Engine.register('teenpatti', { generate: (g, r) => ({ winner: r() < 0.48 ? 'a' : r() < 0.96 ? 'b' : 'tie' }), settle: (g, b, res) => b.selection === res.winner ? b.stake * (g.payoutMap[res.winner] || 1.95) : 0 });
  TP.Engine.register('poker5', { generate: () => ({ ok: true }), settle: () => 0 });
  TP.Engine.register('videopoker', { generate: () => ({ ok: true }), settle: () => 0 });
  TP.Engine.register('7up7down', { generate: (g, r) => ({ dice: [TP.RNG.pickInt(r, 1, 6), TP.RNG.pickInt(r, 1, 6)] }), settle: () => 0 });
  TP.Engine.register('jhandimunda', { generate: (g, r) => ({ faces: Array.from({ length: 6 }, () => TP.RNG.pickInt(r, 0, 5)) }), settle: () => 0 });
  TP.Engine.register('aaa', { generate: (g, r) => ({ card: TP.RNG.pickInt(r, 1, 13) }), settle: () => 0 });

  // ---------- CRAZY TIME (#31) ----------
  TP.Games.crazytime = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = '1';
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-violet">Bonus Wheel</span>`)}
        <div class="casino-table">
          <div class="dealer-pulse">LIVE STUDIO</div>
          <div style="font-size:34px;font-weight:900;color:var(--gold)">${last ? (last.segment === 'bonus' ? `BONUS ${last.bonusMult}×` : `HIT ${last.segment}`) : 'SPIN!'}</div>
        </div>
        <div class="card mt-2">
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px">
            ${[['1', '2×'], ['2', '3×'], ['5', '6×'], ['10', '11×'], ['bonus', 'BONUS']].map(([k, lbl]) => `<button type="button" class="chip-btn ${pick === k ? 'active' : ''}" data-ctp="${k}">${k.toUpperCase()}<br><small>${lbl}</small></button>`).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-violet btn-block mt-2" id="ctSpin">Spin Crazy Time</button>
        </div>
      `;
      root.querySelectorAll('[data-ctp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.ctp; draw(last); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#ctSpin').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'crazytime', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const sum = TP.Engine.closeRound(game.id);
        const r = sum.round.result;
        TP.UI.toast(`Hit ${r.segment.toUpperCase()}${sum.totalPayout > 0 ? ` · WON ₹${sum.totalPayout}!` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
        draw(r);
      });
    };
    draw();
  };

  // ---------- DRAGON TIGER (#32) ----------
  TP.Games.dragontiger = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'dragon';
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">D/T 2× · Tie 8×</span>`)}
        <div class="casino-table">
          <div class="dealer-pulse">LIVE DEALER</div>
          <div class="flex items-center justify-between" style="max-width:250px;margin:0 auto">
            <div><div class="text-xs text-red font-bold mb-1">DRAGON</div>${last ? TP.UI.cardFace(last.dragon) : TP.UI.cardFace(null, true)}</div>
            <strong class="text-gold">VS</strong>
            <div><div class="text-xs text-orange font-bold mb-1">TIGER</div>${last ? TP.UI.cardFace(last.tiger) : TP.UI.cardFace(null, true)}</div>
          </div>
          ${last ? `<div class="badge badge-gold mt-2">Winner: ${last.winner.toUpperCase()}</div>` : ''}
        </div>
        <div class="card mt-2">
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick === 'dragon' ? 'selected' : ''}" style="background:#c7281e" data-dtp="dragon">Dragon<small>2×</small></button>
            <button type="button" class="pick-btn ${pick === 'tie' ? 'selected' : ''}" style="background:#0b8a4e" data-dtp="tie">Tie<small>8×</small></button>
            <button type="button" class="pick-btn ${pick === 'tiger' ? 'selected' : ''}" style="background:#e06500" data-dtp="tiger">Tiger<small>2×</small></button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="dtDeal">Deal Cards</button>
        </div>
      `;
      root.querySelectorAll('[data-dtp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.dtp; draw(last); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#dtDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'dragontiger', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const sum = TP.Engine.closeRound(game.id);
        TP.UI.toast(`Winner: ${sum.round.result.winner.toUpperCase()}${sum.totalPayout > 0 ? ` · WON ₹${sum.totalPayout}!` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
        draw(sum.round.result);
      });
    };
    draw();
  };

  // ---------- ANDAR BAHAR (#33, #34) ----------
  TP.Games.andarbahar = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'andar';
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">Andar / Bahar</span>`)}
        <div class="casino-table">
          <div class="dealer-pulse">JOKER DEAL</div>
          <div class="flex justify-center gap-3">
            <div><div class="text-xs text-muted">ANDAR</div>${last ? TP.UI.cardFace(last.andar) : TP.UI.cardFace(null, true)}</div>
            <div><div class="text-xs text-gold">JOKER</div>${last ? TP.UI.cardFace(last.joker) : TP.UI.cardFace(null, true)}</div>
            <div><div class="text-xs text-muted">BAHAR</div>${last ? TP.UI.cardFace(last.bahar) : TP.UI.cardFace(null, true)}</div>
          </div>
          ${last ? `<div class="badge badge-green mt-2">${last.winner.toUpperCase()} MATCHED!</div>` : ''}
        </div>
        <div class="card mt-2">
          <div class="flex gap-2">
            <button type="button" class="btn btn-blue" style="flex:1;${pick === 'andar' ? 'outline:2px solid #fff' : ''}" data-abp="andar">Andar (${game.payoutMap.andar}×)</button>
            <button type="button" class="btn btn-red" style="flex:1;${pick === 'bahar' ? 'outline:2px solid #fff' : ''}" data-abp="bahar">Bahar (${game.payoutMap.bahar}×)</button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-green btn-block mt-2" id="abDeal">Deal Andar Bahar</button>
        </div>
      `;
      root.querySelectorAll('[data-abp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.abp; draw(last); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#abDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'andarbahar', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        const forced = TP.Engine.consumeForced(game.id);
        const winner = forced && forced.winner ? forced.winner : (Math.random() < 0.5 ? 'andar' : 'bahar');
        const info = { winner, joker: deck[0], andar: winner === 'andar' ? { ...deck[0], suit: '♥', red: true } : deck[1], bahar: winner === 'bahar' ? { ...deck[0], suit: '♠', red: false } : deck[2] };
        const sum = TP.Engine.closeRound(game.id, info, !!forced);
        TP.UI.toast(`${winner.toUpperCase()} won!${sum.totalPayout > 0 ? ` +₹${sum.totalPayout}` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
        draw(info);
      });
    };
    draw();
  };

  // ---------- SIC BO (#35, #94) ----------
  TP.Games.sicbo = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'big';
    const draw = (d) => {
      const dice = d || [2, 5, 4]; const s = dice[0] + dice[1] + dice[2];
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Triple 150×</span>`)}
        <div class="casino-table"><div class="text-xs text-muted">Total: ${s}</div><div class="dice-row">${dice.map((v) => `<div class="die-face">${v}</div>`).join('')}</div></div>
        <div class="card mt-2">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
            ${[['big', 'Big 11–17'], ['small', 'Small 4–10'], ['triple', 'Triple 150×'], ['odd', 'Odd 2×'], ['even', 'Even 2×']].map(([k, lbl]) => `<button type="button" class="chip-btn ${pick === k ? 'active' : ''}" data-sbp="${k}">${lbl}</button>`).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="sbRoll">Roll 3 Dice</button>
        </div>
      `;
      root.querySelectorAll('[data-sbp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.sbp; draw(dice); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#sbRoll').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'sicbo', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const sum = TP.Engine.closeRound(game.id);
        TP.UI.toast(`Dice [${sum.round.result.dice.join(',')}]${sum.totalPayout > 0 ? ` · WON ₹${sum.totalPayout}!` : ''}`, sum.totalPayout > 0 ? 'success' : 'info');
        draw(sum.round.result.dice);
      });
    };
    draw();
  };

  // ---------- ROULETTE (#36 EU, #37 US, #38 Auto, #39 Mini) ----------
  const RED_SET = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  TP.Games.roulette = function (root, game) {
    const betState = { base: 10, mult: 1 };
    const maxNum = game.variant === 'mini' ? 12 : 36;
    let pick = 'red';
    const draw = (num) => {
      const colOf = (n) => n === 0 ? 'green' : RED_SET.has(n) ? 'red' : 'black';
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">0–${maxNum}</span>`)}
        <div class="casino-table">
          <div class="dealer-pulse">${game.variant.toUpperCase()} ROULETTE</div>
          <div class="ball lg ${num !== undefined ? (colOf(num) === 'black' ? 'violet' : colOf(num)) : 'green'}" style="width:58px;height:58px;font-size:24px;margin:0 auto">${num !== undefined ? num : '0'}</div>
        </div>
        <div class="card mt-2">
          <div class="flex gap-2">
            ${[['red', '#c7281e', 'Red 2×'], ['black', '#1e293b', 'Black 2×'], ['odd', '#7b4dff', 'Odd 2×'], ['even', '#3d7bff', 'Even 2×']].map(([k, bg, lbl]) => `<button type="button" class="btn btn-sm" style="flex:1;background:${bg};${pick === k ? 'outline:2px solid #ffc247' : ''}" data-rlp="${k}">${lbl}</button>`).join('')}
          </div>
          <div class="roulette-grid">
            ${Array.from({ length: maxNum + 1 }, (_, n) => `<button type="button" class="r-num ${colOf(n)} ${pick === String(n) ? 'selected' : ''}" data-rlp="${n}">${n}</button>`).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="rlSpin">Spin (${pick.toUpperCase()})</button>
        </div>
      `;
      root.querySelectorAll('[data-rlp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.rlp; draw(num); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#rlSpin').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'roulette', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const forced = TP.Engine.consumeForced(game.id);
        const r = forced && forced.number !== undefined ? Number(forced.number) : TP.RNG.pickInt(TP.RNG.fromSeed(res.round.seed), 0, maxNum);
        const c = colOf(r);
        let mult = 0;
        if (pick === String(r)) mult = game.payoutMap.straight;
        else if (pick === c && r !== 0) mult = 2;
        else if (pick === 'odd' && r > 0 && r % 2 === 1) mult = 2;
        else if (pick === 'even' && r > 0 && r % 2 === 0) mult = 2;
        const pay = res.bet.stake * mult;
        TP.Engine.settleInstantBet(res.bet.id, pay, { number: r, color: c }, game.id);
        TP.UI.toast(`Ball landed ${r} (${c.toUpperCase()})${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw(r);
      });
    };
    draw();
  };

  // ---------- BLACKJACK (#40) ----------
  TP.Games.blackjack = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let deck = [], player = [], dealer = [], activeBet = null, msg = 'Deal to start Blackjack (21)';
    const draw = (reveal) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">BJ Pays 2.5×</span>`)}
        <div class="casino-table">
          <div class="text-xs text-muted">Dealer ${reveal ? `(${bjTotal(dealer)})` : ''}</div>
          <div class="flex justify-center gap-2 mt-1">${dealer.length ? dealer.map((c, i) => TP.UI.cardFace(c, !reveal && i === 1)).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-gold mt-3">You ${player.length ? `(${bjTotal(player)})` : ''}</div>
          <div class="flex justify-center gap-2 mt-1">${player.length ? player.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-muted mt-2">${msg}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          ${!activeBet ? `<button type="button" class="btn btn-green btn-block mt-2" id="bjDeal">Deal Hand</button>` : `
            <div class="flex gap-2 mt-2">
              <button type="button" class="btn btn-blue" style="flex:1" id="bjHit">Hit</button>
              <button type="button" class="btn btn-orange" style="flex:1" id="bjStand">Stand</button>
            </div>
          `}
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      const dBtn = root.querySelector('#bjDeal');
      if (dBtn) dBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'blackjack', 'hand', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        player = [deck.pop(), deck.pop()]; dealer = [deck.pop(), deck.pop()];
        activeBet = res.bet; msg = 'Hit or Stand?';
        if (bjTotal(player) === 21) {
          const pay = activeBet.stake * 2.5;
          TP.Engine.settleInstantBet(activeBet.id, pay, { bj: true }, game.id);
          activeBet = null; msg = `BLACKJACK! Won ${TP.Fmt.money(pay)}!`; draw(true); return;
        }
        draw(false);
      });
      const hBtn = root.querySelector('#bjHit');
      if (hBtn) hBtn.addEventListener('click', () => {
        player.push(deck.pop());
        if (bjTotal(player) > 21) {
          TP.Engine.settleInstantBet(activeBet.id, 0, { bust: true }, game.id);
          activeBet = null; msg = 'Bust! Over 21.'; TP.UI.toast('Bust!', 'error'); draw(true);
        } else draw(false);
      });
      const sBtn = root.querySelector('#bjStand');
      if (sBtn) sBtn.addEventListener('click', () => {
        while (bjTotal(dealer) < 17) dealer.push(deck.pop());
        const pt = bjTotal(player), dt = bjTotal(dealer);
        const pay = (dt > 21 || pt > dt) ? activeBet.stake * 2 : (pt === dt ? activeBet.stake : 0);
        TP.Engine.settleInstantBet(activeBet.id, pay, { pt, dt }, game.id);
        activeBet = null;
        msg = pay > 0 ? (pt === dt ? `Push! Refunded ${TP.Fmt.money(pay)}` : `You win ${TP.Fmt.money(pay)}!`) : 'Dealer wins.';
        draw(true);
      });
    };
    draw(false);
  };

  // ---------- BACCARAT (#41, #42) ----------
  TP.Games.baccarat = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'player';
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-blue">P 2× · B 1.95× · T 8×</span>`)}
        <div class="casino-table">
          <div class="flex justify-between" style="max-width:290px;margin:0 auto">
            <div><div class="text-xs text-blue">PLAYER ${last ? `(${last.pv})` : ''}</div><div class="flex gap-1 mt-1">${last ? last.p.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div></div>
            <div><div class="text-xs text-red">BANKER ${last ? `(${last.bv})` : ''}</div><div class="flex gap-1 mt-1">${last ? last.b.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div></div>
          </div>
          ${last ? `<div class="badge badge-gold mt-2">Winner: ${last.winner.toUpperCase()}</div>` : ''}
        </div>
        <div class="card mt-2">
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick === 'player' ? 'selected' : ''}" style="background:#3d7bff" data-bcp="player">Player<small>2×</small></button>
            <button type="button" class="pick-btn ${pick === 'tie' ? 'selected' : ''}" style="background:#0b8a4e" data-bcp="tie">Tie<small>8×</small></button>
            <button type="button" class="pick-btn ${pick === 'banker' ? 'selected' : ''}" style="background:#c7281e" data-bcp="banker">Banker<small>1.95×</small></button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-green btn-block mt-2" id="bcDeal">Deal Baccarat</button>
        </div>
      `;
      root.querySelectorAll('[data-bcp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.bcp; draw(last); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#bcDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'baccarat', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        const p = [deck.pop(), deck.pop()], b = [deck.pop(), deck.pop()];
        if (baccVal(p) <= 5) p.push(deck.pop());
        if (baccVal(b) <= 5) b.push(deck.pop());
        const pv = baccVal(p), bv = baccVal(b);
        const winner = pv > bv ? 'player' : bv > pv ? 'banker' : 'tie';
        const pay = winner === pick ? res.bet.stake * game.payoutMap[winner] : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { winner, pv, bv }, game.id);
        TP.UI.toast(`${winner.toUpperCase()} (${pv} vs ${bv})${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw({ p, b, pv, bv, winner });
      });
    };
    draw();
  };

  // ---------- TEEN PATTI (#43, #44) ----------
  TP.Games.teenpatti = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'a';
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">3-Card Battle</span>`)}
        <div class="casino-table">
          <div class="text-xs text-muted">PLAYER A</div>
          <div class="flex justify-center gap-1 mt-1">${last ? last.a.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-gold mt-2">PLAYER B</div>
          <div class="flex justify-center gap-1 mt-1">${last ? last.b.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div>
          ${last ? `<div class="badge badge-green mt-2">Winner: ${last.winner.toUpperCase()}</div>` : ''}
        </div>
        <div class="card mt-2">
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick === 'a' ? 'selected' : ''}" style="background:#3d7bff" data-tpp="a">Player A<small>${game.payoutMap.a}×</small></button>
            <button type="button" class="pick-btn ${pick === 'tie' ? 'selected' : ''}" style="background:#8b5cf6" data-tpp="tie">Tie<small>${game.payoutMap.tie}×</small></button>
            <button type="button" class="pick-btn ${pick === 'b' ? 'selected' : ''}" style="background:#e06500" data-tpp="b">Player B<small>${game.payoutMap.b}×</small></button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="tpDeal">Deal Teen Patti</button>
        </div>
      `;
      root.querySelectorAll('[data-tpp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.tpp; draw(last); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#tpDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'teenpatti', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        const a = [deck.pop(), deck.pop(), deck.pop()], b = [deck.pop(), deck.pop(), deck.pop()];
        const sa = eval3(a), sb = eval3(b);
        const winner = sa > sb ? 'a' : sb > sa ? 'b' : 'tie';
        const pay = winner === pick ? res.bet.stake * game.payoutMap[winner] : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { winner }, game.id);
        TP.UI.toast(`Winner: ${winner.toUpperCase()}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw({ a, b, winner });
      });
    };
    draw();
  };

  // ---------- 5-CARD POKER (#45 Caribbean Stud, #46 UTH) ----------
  TP.Games.poker5 = function (root, game) {
    const betState = { base: 10, mult: 1 };
    const draw = (last) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-violet">5-Card Showdown</span>`)}
        <div class="casino-table">
          <div class="text-xs text-muted">Dealer ${last ? `(${last.dh.name})` : ''}</div>
          <div class="flex justify-center gap-1 mt-1">${last ? last.d.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-gold mt-3">You ${last ? `(${last.ph.name})` : ''}</div>
          <div class="flex justify-center gap-1 mt-1">${last ? last.p.map((c) => TP.UI.cardFace(c)).join('') : TP.UI.cardFace(null, true)}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-primary btn-block mt-2" id="pkDeal">Deal & Compare</button>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#pkDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'poker5', 'play', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
        const p = Array.from({ length: 5 }, () => deck.pop());
        const d = Array.from({ length: 5 }, () => deck.pop());
        const ph = eval5(p), dh = eval5(d);
        const pay = ph.score > dh.score ? res.bet.stake * 2 : ph.score === dh.score ? res.bet.stake : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { player: ph.name, dealer: dh.name }, game.id);
        TP.UI.toast(`${ph.name} vs ${dh.name}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'error');
        draw({ p, d, ph, dh });
      });
    };
    draw();
  };

  // ---------- VIDEO POKER (#47) ----------
  TP.Games.videopoker = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let deck = [], hand = [], held = new Set(), activeBet = null, msg = 'Deal 5 cards, hold keepers, draw!';
    const draw = () => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Quads 25×</span>`)}
        <div class="casino-table">
          <div class="flex justify-center gap-1">${hand.length ? hand.map((c, i) => `<button type="button" data-vph="${i}" style="position:relative;${held.has(i) ? 'transform:translateY(-8px)' : ''}">${TP.UI.cardFace(c)}${held.has(i) ? '<span class="badge badge-gold" style="position:absolute;bottom:-6px;left:50%;transform:translateX(-50%)">HOLD</span>' : ''}</button>`).join('') : TP.UI.cardFace(null, true)}</div>
          <div class="text-xs text-gold mt-3">${msg}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn ${activeBet ? 'btn-orange' : 'btn-green'} btn-block mt-2" id="vpBtn">${activeBet ? 'Draw Replacement' : 'Deal 5 Cards'}</button>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelectorAll('[data-vph]').forEach((b) => b.addEventListener('click', () => {
        if (!activeBet) return;
        const i = Number(b.dataset.vph);
        if (held.has(i)) held.delete(i); else held.add(i);
        draw();
      }));
      root.querySelector('#vpBtn').addEventListener('click', () => {
        if (!activeBet) {
          const res = TP.Engine.placeBet(game.id, 'videopoker', 'deal', betState.base, betState.mult);
          if (!res.ok) return TP.UI.toast(res.msg, 'error');
          TP.UI.syncBalance();
          deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed));
          hand = Array.from({ length: 5 }, () => deck.pop()); held = new Set(); activeBet = res.bet;
          msg = 'Tap cards to HOLD, then Draw!'; draw();
        } else {
          for (let i = 0; i < 5; i++) if (!held.has(i)) hand[i] = deck.pop();
          const ev = eval5(hand);
          const mult = ev.pay ? (game.payoutMap[ev.pay] || 1) : 0;
          const pay = activeBet.stake * mult;
          TP.Engine.settleInstantBet(activeBet.id, pay, { hand: ev.name, mult }, game.id);
          activeBet = null;
          msg = `${ev.name}${pay > 0 ? ` · Won ${TP.Fmt.money(pay)} (${mult}×)!` : ' · No win'}`;
          draw();
        }
      });
    };
    draw();
  };

  // ---------- 7 UP 7 DOWN (#48) ----------
  TP.Games['7up7down'] = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'up';
    const draw = (d) => {
      const dice = d || [4, 3]; const s = dice[0] + dice[1];
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">Lucky 7 = 5×</span>`)}
        <div class="casino-table"><div class="dice-row">${dice.map((v) => `<div class="die-face">${v}</div>`).join('')}</div><div class="text-sm font-bold text-gold">Sum = ${s}</div></div>
        <div class="card mt-2">
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick === 'down' ? 'selected' : ''}" style="background:#3d7bff" data-7p="down">7 Down<small>2–6 · 2×</small></button>
            <button type="button" class="pick-btn ${pick === 'seven' ? 'selected' : ''}" style="background:#ff8a1f;color:#0b1533" data-7p="seven">Lucky 7<small>7 · 5×</small></button>
            <button type="button" class="pick-btn ${pick === 'up' ? 'selected' : ''}" style="background:#12b76a" data-7p="up">7 Up<small>8–12 · 2×</small></button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-primary btn-block mt-2" id="s7Roll">Roll Dice</button>
        </div>
      `;
      root.querySelectorAll('[data-7p]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset['7p']; draw(dice); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#s7Roll').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, '7up7down', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const r = TP.RNG.fromSeed(res.round.seed);
        const nd = [TP.RNG.pickInt(r, 1, 6), TP.RNG.pickInt(r, 1, 6)];
        const sum = nd[0] + nd[1];
        const ok = (pick === 'down' && sum < 7) || (pick === 'seven' && sum === 7) || (pick === 'up' && sum > 7);
        const pay = ok ? res.bet.stake * (pick === 'seven' ? 5 : 2) : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { dice: nd, sum }, game.id);
        TP.UI.toast(`Rolled ${sum}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw(nd);
      });
    };
    draw();
  };

  // ---------- JHANDI MUNDA (#49) ----------
  const JM_SYM = ['♠', '♣', '♦', '♥', '👑', '🚩'];
  TP.Games.jhandimunda = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 4;
    const draw = (faces) => {
      const f = faces || [0, 4, 2, 4, 1, 5];
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Match 2–6×</span>`)}
        <div class="casino-table"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:210px;margin:0 auto">${f.map((i) => `<div class="die-face" style="width:100%">${JM_SYM[i]}</div>`).join('')}</div></div>
        <div class="card mt-2">
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px">${JM_SYM.map((s, i) => `<button type="button" class="chip-btn ${pick === i ? 'active' : ''}" style="font-size:18px" data-jmp="${i}">${s}</button>`).join('')}</div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="jmRoll">Roll 6 Jhandi Dice</button>
        </div>
      `;
      root.querySelectorAll('[data-jmp]').forEach((b) => b.addEventListener('click', () => { pick = Number(b.dataset.jmp); draw(f); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#jmRoll').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'jhandimunda', JM_SYM[pick], betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const r = TP.RNG.fromSeed(res.round.seed);
        const nf = Array.from({ length: 6 }, () => TP.RNG.pickInt(r, 0, 5));
        const cnt = nf.filter((x) => x === pick).length;
        const pay = cnt >= 2 ? res.bet.stake * cnt : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { faces: nf, matches: cnt }, game.id);
        TP.UI.toast(`Matched ${cnt}× ${JM_SYM[pick]}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw(nf);
      });
    };
    draw();
  };

  // ---------- AMAR AKBAR ANTHONY (#50) ----------
  TP.Games.aaa = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'amar';
    const draw = (card) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-violet">A–6 · 7–10 · J–K</span>`)}
        <div class="casino-table"><div class="flex justify-center">${card ? TP.UI.cardFace(card) : TP.UI.cardFace(null, true)}</div></div>
        <div class="card mt-2">
          <div class="color-picks">
            <button type="button" class="pick-btn ${pick === 'amar' ? 'selected' : ''}" style="background:#3d7bff" data-aaap="amar">Amar A–6<small>2.1×</small></button>
            <button type="button" class="pick-btn ${pick === 'akbar' ? 'selected' : ''}" style="background:#ff8a1f;color:#0b1533" data-aaap="akbar">Akbar 7–10<small>3.1×</small></button>
            <button type="button" class="pick-btn ${pick === 'anthony' ? 'selected' : ''}" style="background:#8b5cf6" data-aaap="anthony">Anthony J–K<small>4.1×</small></button>
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-green btn-block mt-2" id="aaaDeal">Deal Card</button>
        </div>
      `;
      root.querySelectorAll('[data-aaap]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.aaap; draw(card); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#aaaDeal').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'aaa', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const c = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed))[0];
        const ok = (pick === 'amar' && c.val <= 6) || (pick === 'akbar' && c.val >= 7 && c.val <= 10) || (pick === 'anthony' && c.val >= 11);
        const pay = ok ? res.bet.stake * game.payoutMap[pick] : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { card: c.rank + c.suit }, game.id);
        TP.UI.toast(`Drew ${c.rank}${c.suit}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
        draw(c);
      });
    };
    draw();
  };
})();
