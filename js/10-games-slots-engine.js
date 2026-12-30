/* =====================================================================
   PART 5b — 10-games-slots-engine.js · Shared 5x3 20-Line Slot Engine
   Supports all 30 titles (#51–#80) with tumble animation, expanding wilds,
   free spins, auto-spin, payline highlights & TP.Engine accounting.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  // 20 paylines (each array holds row index 0..2 for reels 0..4)
  const LINES_20 = [
    [1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],
    [0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0],
    [2,1,1,1,2],[0,1,0,1,0],[2,1,2,1,2],[1,0,1,2,1],[1,2,1,0,1],
    [0,2,0,2,0],[2,0,2,0,2],[0,0,2,0,0],[2,2,0,2,2],[1,1,0,1,1]
  ];

  TP.Engine.register('slot', {
    generate: (g, r) => ({ forceWin: r() < 0.36 }),
    settle: () => 0
  });

  TP.Games.slot = function (root, game) {
    const cfg = TP.SlotConfigs.get(game.id);
    const betState = { base: 10, mult: 1 };
    let grid = Array.from({ length: 15 }, (_, i) => cfg.symbols[i % cfg.symbols.length]);
    let winCells = new Set();
    let freeSpins = 0;
    let lastWin = 0;
    let spinning = false;
    let autoSpin = false;

    function rollGrid(rand, forceWin) {
      const pool = cfg.symbols.concat(cfg.symbols.slice(0, 3), [cfg.wild, cfg.scatter]);
      const g = Array.from({ length: 15 }, () => pool[TP.RNG.pickInt(rand, 0, pool.length - 1)]);
      if (forceWin) {
        const s = cfg.symbols[0];
        g[5] = s; g[6] = s; g[7] = cfg.wild;
      }
      // Expanding wild feature fills middle reel when wild lands in center
      if (cfg.feature === 'expandingWild' && (g[2] === cfg.wild || g[7] === cfg.wild || g[12] === cfg.wild)) {
        g[2] = cfg.wild; g[7] = cfg.wild; g[12] = cfg.wild;
      }
      return g;
    }

    function evaluate(g, stake) {
      const wins = new Set();
      let totalMult = 0;
      const lineStake = stake / 20;
      LINES_20.forEach((line) => {
        const firstIdx = line[0] * 5 + 0;
        let sym = g[firstIdx];
        if (sym === cfg.wild) {
          for (let c = 1; c < 5; c++) {
            const candidate = g[line[c] * 5 + c];
            if (candidate !== cfg.wild && candidate !== cfg.scatter) { sym = candidate; break; }
          }
        }
        if (sym === cfg.scatter) return;
        let count = 1;
        for (let c = 1; c < 5; c++) {
          const cur = g[line[c] * 5 + c];
          if (cur === sym || cur === cfg.wild) count++;
          else break;
        }
        if (count >= 3 && cfg.paytable[sym]) {
          const mult = cfg.paytable[sym][count] || 1;
          totalMult += mult * (lineStake / stake) * 20 * 0.2;
          for (let c = 0; c < count; c++) wins.add(line[c] * 5 + c);
        }
      });
      const scatters = g.filter((s) => s === cfg.scatter).length;
      const gotFree = cfg.feature === 'freeSpins' && scatters >= 3 ? cfg.freeSpinAward : 0;
      if (scatters >= 3) totalMult += 1.5;
      return { payout: Math.round(stake * totalMult * 100) / 100, wins, gotFree };
    }

    const draw = (anim) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge" style="background:${cfg.accent};color:#0b1533">${cfg.feature === 'freeSpins' ? 'FREE SPINS' : 'EXP WILD'}</span>`)}
        <div class="slot-frame" style="border-color:${cfg.accent}">
          <div class="flex items-center justify-between text-xs mb-2">
            <span>Wild: ${cfg.wild} · Scatter: ${cfg.scatter}</span>
            <span class="text-gold font-bold">${freeSpins > 0 ? `FREE SPINS: ${freeSpins}` : '20 Paylines'}</span>
          </div>
          <div class="slot-grid">
            ${grid.map((sym, i) => `
              <div class="slot-cell ${anim ? 'spin' : ''} ${sym === cfg.wild ? 'wild' : ''} ${winCells.has(i) ? 'win' : ''}">
                <span>${sym}</span>
              </div>
            `).join('')}
          </div>
          <div class="flex items-center justify-between mt-2 text-xs">
            <span class="text-muted">Feature: ${cfg.feature === 'freeSpins' ? `3×${cfg.scatter} → +${cfg.freeSpinAward} FS` : `${cfg.wild} expands reel 3`}</span>
            <strong class="text-green tabular">Last Win: ${TP.Fmt.money(lastWin)}</strong>
          </div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-ghost" style="flex:0.8" id="slAuto">${autoSpin ? 'Stop Auto' : 'Auto'}</button>
            <button type="button" class="btn btn-orange" style="flex:1.6" id="slSpin" ${spinning ? 'disabled' : ''}>${freeSpins > 0 ? `FREE SPIN (${freeSpins})` : 'SPIN'}</button>
          </div>
        </div>
        <div class="card mt-2 text-xs">
          <strong class="text-muted">Top Symbol Paytable (3 / 4 / 5 of a kind)</strong>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:6px">
            ${cfg.symbols.slice(0, 6).map((s) => `<div style="background:var(--bg-deep);padding:5px;border-radius:6px;text-align:center">${s} <strong>${cfg.paytable[s][3]}× / ${cfg.paytable[s][4]}× / ${cfg.paytable[s][5]}×</strong></div>`).join('')}
          </div>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#slAuto').addEventListener('click', () => { autoSpin = !autoSpin; draw(false); if (autoSpin && !spinning) doSpin(); });
      root.querySelector('#slSpin').addEventListener('click', doSpin);
    };

    function doSpin() {
      if (spinning) return;
      const isFree = freeSpins > 0;
      let betObj = null;
      if (!isFree) {
        const res = TP.Engine.placeBet(game.id, 'slot', '20lines', betState.base, betState.mult);
        if (!res.ok) { autoSpin = false; return TP.UI.toast(res.msg, 'error'); }
        TP.UI.syncBalance();
        betObj = res.bet;
      } else {
        freeSpins -= 1;
      }
      spinning = true;
      const forced = TP.Engine.consumeForced(game.id);
      const rand = TP.RNG.fromSeed(TP.RNG.makeSeedHex(game.id, String(Date.now())));
      const stakeRef = isFree ? betState.base * betState.mult : betObj.stake;

      setTimeout(() => {
        grid = rollGrid(rand, forced && forced.forceWin);
        const ev = evaluate(grid, stakeRef);
        winCells = ev.wins;
        lastWin = ev.payout;
        if (ev.gotFree > 0) {
          freeSpins += ev.gotFree;
          TP.UI.toast(`BONUS! +${ev.gotFree} Free Spins!`, 'success');
        }
        if (betObj) {
          TP.Engine.settleInstantBet(betObj.id, ev.payout, { wins: ev.wins.size, free: ev.gotFree }, game.id);
        } else if (ev.payout > 0) {
          TP.Store.credit(ev.payout, `Free Spin Win · ${game.name}`, 'win');
          TP.UI.syncBalance();
          TP.Sound.win();
        }
        if (ev.payout > 0) TP.UI.toast(`WIN ${TP.Fmt.money(ev.payout)}!`, 'success');
        spinning = false;
        draw(true);
        if (autoSpin || (isFree && freeSpins > 0 && autoSpin)) {
          setTimeout(() => { if (autoSpin && root.querySelector('#slSpin')) doSpin(); }, 650);
        }
      }, 280);
    }
    draw(false);
    return () => { autoSpin = false; };
  };
})();
