/* =====================================================================
   PART 3 — 07-games-original.js · 21 Playable Original Games (#10–#30)
   Crash variants (7), Chicken Road 1/2 (2), Mines (3), Vortex, Plinko 16-row,
   Limbo, Keno 80/Extra (2), Tower 9-lvl, Dice 0-100, Hilo, Wheel 54.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  // Register headless result generators for Admin Draw Now & Test Harness
  TP.Engine.register('crash', { generate: (g, r) => ({ crashAt: TP.RNG.crashPoint(r, g.rtp) }), settle: () => 0 });
  TP.Engine.register('chicken', { generate: (g, r) => ({ safeSteps: TP.RNG.pickInt(r, 0, 8) }), settle: () => 0 });
  TP.Engine.register('mines', { generate: (g, r) => ({ mine: TP.RNG.pickInt(r, 0, 24) }), settle: () => 0 });
  TP.Engine.register('vortex', { generate: (g, r) => ({ skull: r() < 0.28 }), settle: () => 0 });
  TP.Engine.register('plinko', { generate: (g, r) => ({ bucket: TP.RNG.pickInt(r, 0, 16) }), settle: () => 0 });
  TP.Engine.register('limbo', { generate: (g, r) => ({ result: TP.RNG.crashPoint(r, g.rtp) }), settle: (g, b, res) => (res.result >= Number(b.selection) ? b.stake * Number(b.selection) : 0) });
  TP.Engine.register('keno', { generate: (g, r) => ({ drawn: TP.RNG.shuffle(r, Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 20) }), settle: () => 0 });
  TP.Engine.register('tower', { generate: (g, r) => ({ bombs: Array.from({ length: 9 }, () => TP.RNG.pickInt(r, 0, 2)) }), settle: () => 0 });
  TP.Engine.register('dice', { generate: (g, r) => ({ roll: Math.round(r() * 10000) / 100 }), settle: () => 0 });
  TP.Engine.register('hilo', { generate: (g, r) => ({ card: TP.RNG.pickInt(r, 1, 13) }), settle: () => 0 });
  TP.Engine.register('wheel54', { generate: (g, r) => {
    const x = TP.RNG.pickInt(r, 1, 54);
    const seg = x === 1 ? 'ruby' : x <= 4 ? 'gold' : x <= 11 ? 'green' : x <= 26 ? 'blue' : 'grey';
    return { segment: seg, index: x };
  }, settle: (g, b, res) => (b.selection === res.segment ? b.stake * (g.payoutMap[res.segment] || 2) : 0) });

  // ---------- 1. CRASH ENGINE (Aviator, Aviator Pro, Avia Fly, Crash X, Goal Wave, Cricket Crash, Horse Racing) ----------
  const CRASH_EMOJI = { 'aviator': '✈️', 'aviator-pro': '🛩️', 'avia-fly': '🛫', 'crash-x': '🚀', 'goal-wave': '⚽', 'cricket': '🏏', 'horse': '🏇' };

  TP.Games.crash = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let raf = null;
    let running = false;
    let activeBetId = null;
    let crashAt = 1.00;
    let curMult = 1.00;
    let startTime = 0;
    let history = [1.42, 3.18, 1.00, 7.64, 2.09];
    const icon = CRASH_EMOJI[game.variant] || '🚀';

    function render() {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-orange">3% Bust · Max 100×</span>`)}
        <div class="flex gap-1 mb-2" style="overflow-x:auto" id="crHist">
          ${history.map((v) => `<span class="badge ${v >= 2 ? 'badge-green' : 'badge-red'}">${v.toFixed(2)}×</span>`).join('')}
        </div>
        <div class="crash-readout">
          <canvas id="crashCanvas" width="350" height="170" style="position:absolute;inset:0;width:100%;height:100%"></canvas>
          <div class="crash-mult" id="crashMult">${curMult.toFixed(2)}×</div>
          <div class="text-xs text-muted" style="position:relative;z-index:3" id="crashSub">${running ? `${icon} Rising — cash out before bust!` : 'Ready to launch'}</div>
        </div>
        <div class="card mt-2">
          <div class="flex items-center justify-between gap-2 mb-2">
            <label for="crAutoTarget" class="text-xs text-muted">Auto Cash Out (optional ×)</label>
            <input type="number" id="crAutoTarget" class="stake-num" min="1.10" max="100" step="0.1" placeholder="Off" style="width:76px">
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-green" style="flex:1" id="crStart">Launch Bet</button>
            <button type="button" class="btn btn-orange" style="flex:1" id="crCash" disabled>Cash Out</button>
          </div>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      const canvas = root.querySelector('#crashCanvas');
      const ctx = canvas.getContext('2d');
      const multEl = root.querySelector('#crashMult');
      const subEl = root.querySelector('#crashSub');
      const startBtn = root.querySelector('#crStart');
      const cashBtn = root.querySelector('#crCash');
      const autoInput = root.querySelector('#crAutoTarget');

      function drawCurve(m, busted) {
        ctx.clearRect(0, 0, 350, 170);
        const prog = Math.min(1, Math.log(Math.max(1, m)) / Math.log(12));
        const endX = 20 + prog * 305;
        const endY = 152 - Math.pow(prog, 1.35) * 124;
        ctx.beginPath();
        ctx.moveTo(16, 154);
        ctx.quadraticCurveTo(16 + (endX - 16) * 0.55, 154, endX, endY);
        ctx.strokeStyle = busted ? '#f04438' : '#12b76a';
        ctx.lineWidth = 4; ctx.stroke();
        ctx.lineTo(endX, 160); ctx.lineTo(16, 160); ctx.closePath();
        ctx.fillStyle = busted ? 'rgba(240,68,56,0.22)' : 'rgba(18,183,106,0.22)'; ctx.fill();
        ctx.font = '22px sans-serif';
        ctx.fillText(busted ? '💥' : icon, Math.min(318, endX - 12), Math.max(26, endY + 4));
      }
      drawCurve(curMult, false);

      function finish(busted) {
        if (raf) cancelAnimationFrame(raf);
        running = false;
        startBtn.disabled = false;
        cashBtn.disabled = true;
        cashBtn.textContent = 'Cash Out';
        history.unshift(crashAt); if (history.length > 8) history.length = 8;
        const histEl = root.querySelector('#crHist');
        if (histEl) histEl.innerHTML = history.map((v) => `<span class="badge ${v >= 2 ? 'badge-green' : 'badge-red'}">${v.toFixed(2)}×</span>`).join('');
        if (busted && activeBetId) {
          TP.Engine.settleInstantBet(activeBetId, 0, { crashAt }, game.id);
          activeBetId = null;
          multEl.className = 'crash-mult busted';
          subEl.textContent = `Crashed at ${crashAt.toFixed(2)}×`;
          drawCurve(crashAt, true);
          TP.UI.toast(`Busted at ${crashAt.toFixed(2)}×`, 'error');
        }
      }

      function doCashOut() {
        if (!running || !activeBetId) return;
        const stBet = TP.Store.get().bets.find((b) => b.id === activeBetId);
        if (!stBet) return;
        const pay = Math.round(stBet.stake * curMult * 100) / 100;
        TP.Engine.settleInstantBet(activeBetId, pay, { crashAt, cashedAt: curMult }, game.id);
        activeBetId = null;
        subEl.textContent = `Cashed out at ${curMult.toFixed(2)}×! (Round bust was ${crashAt.toFixed(2)}×)`;
        finish(false);
        TP.UI.toast(`Cashed out ${TP.Fmt.money(pay)} at ${curMult.toFixed(2)}×!`, 'success');
      }

      startBtn.addEventListener('click', () => {
        if (running) return;
        const res = TP.Engine.placeBet(game.id, 'crash', 'auto', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        activeBetId = res.bet.id;
        const forced = TP.Engine.consumeForced(game.id);
        const rand = TP.RNG.fromSeed(res.round.seed);
        crashAt = forced && forced.crashAt ? Number(forced.crashAt) : TP.RNG.crashPoint(rand, game.rtp);
        const autoTarget = Number(autoInput.value) || 0;
        curMult = 1.00;
        running = true;
        startTime = performance.now();
        startBtn.disabled = true; cashBtn.disabled = false;
        multEl.className = 'crash-mult running';
        subEl.textContent = `${icon} Flying... tap Cash Out!`;

        const step = (now) => {
          if (!running) return;
          const elapsed = (now - startTime) / 1000;
          curMult = Math.max(1.00, Math.floor(Math.exp(elapsed * 0.24) * 100) / 100);
          if (curMult >= crashAt) {
            curMult = crashAt;
            multEl.textContent = `${crashAt.toFixed(2)}×`;
            finish(true);
            return;
          }
          if (autoTarget >= 1.10 && curMult >= autoTarget) {
            curMult = autoTarget;
            multEl.textContent = `${curMult.toFixed(2)}×`;
            doCashOut();
            return;
          }
          multEl.textContent = `${curMult.toFixed(2)}×`;
          cashBtn.textContent = `Cash Out ${TP.Fmt.money(res.bet.stake * curMult)}`;
          drawCurve(curMult, false);
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      });

      cashBtn.addEventListener('click', doCashOut);
    }
    render();
    return () => {
      if (running && activeBetId) {
        const stBet = TP.Store.get().bets.find((b) => b.id === activeBetId);
        if (stBet) {
          const pay = Math.round(stBet.stake * curMult * 100) / 100;
          TP.Engine.settleInstantBet(activeBetId, pay, { crashAt, cashedAt: curMult, autoExit: true }, game.id);
        }
        activeBetId = null;
      }
      running = false;
      if (raf) cancelAnimationFrame(raf);
    };
  };

  // ---------- 2. CHICKEN ROAD 1 & 2 ----------
  const CHK_MULTS = {
    low: [1.14, 1.32, 1.54, 1.82, 2.18, 2.66, 3.28, 4.10],
    medium: [1.30, 1.72, 2.34, 3.25, 4.60, 6.80, 10.4, 16.5],
    high: [1.65, 2.78, 4.85, 8.80, 16.5, 32.0, 64.0, 130.0]
  };
  const CHK_RISK = { low: 0.16, medium: 0.27, high: 0.42 };

  TP.Games.chicken = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let risk = 'medium';
    let activeBet = null;
    let step = -1;
    let boomAt = -1;
    let lost = false;

    const draw = () => {
      const mults = CHK_MULTS[risk];
      const curM = step >= 0 ? mults[step] : 1;
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">Step ${step + 1}/${mults.length}</span>`)}
        <div class="seg-tabs mb-2">
          ${['low', 'medium', 'high'].map((r) => `<button type="button" class="seg-tab ${risk === r ? 'active' : ''}" data-ckr="${r}" ${activeBet ? 'disabled' : ''}>${r.toUpperCase()}</button>`).join('')}
        </div>
        <div class="chicken-lanes">
          ${mults.map((m, i) => `
            <div class="chk-lane ${i === boomAt ? 'boom' : i <= step ? 'safe' : i === step + 1 && activeBet ? 'current' : ''}">
              <span style="font-size:20px">${i === boomAt ? '🔥' : i === step ? '🐔' : i < step ? '✓' : '🪙'}</span>
              <span>${m.toFixed(2)}×</span>
            </div>
          `).join('')}
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            ${!activeBet ? `<button type="button" class="btn btn-green w-full" id="ckStart">Start Run</button>` : `
              <button type="button" class="btn btn-primary" style="flex:1" id="ckStep">Hop Lane ${step + 2}</button>
              <button type="button" class="btn btn-orange" style="flex:1" id="ckCash" ${step < 0 ? 'disabled' : ''}>Cash ${TP.Fmt.money(activeBet.stake * curM)}</button>
            `}
          </div>
          ${lost ? `<div class="text-xs text-red text-center mt-2 font-bold">Roasted on lane ${boomAt + 1}! Try again.</div>` : ''}
        </div>
      `;
      root.querySelectorAll('[data-ckr]').forEach((b) => b.addEventListener('click', () => { risk = b.dataset.ckr; draw(); }));
      TP.UI.bindBetBar(root, betState);
      const stBtn = root.querySelector('#ckStart');
      if (stBtn) stBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'chicken', risk, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); activeBet = res.bet; step = -1; boomAt = -1; lost = false; draw();
      });
      const hopBtn = root.querySelector('#ckStep');
      if (hopBtn) hopBtn.addEventListener('click', () => {
        const hit = Math.random() < CHK_RISK[risk];
        const next = step + 1;
        if (hit) {
          boomAt = next; lost = true;
          TP.Engine.settleInstantBet(activeBet.id, 0, { safeSteps: step + 1, boomAt }, game.id);
          activeBet = null;
          TP.UI.toast('Hit obstacle! Run ended.', 'error'); draw();
        } else {
          step = next; TP.Sound.coin();
          if (step === mults.length - 1) {
            const pay = activeBet.stake * mults[step];
            TP.Engine.settleInstantBet(activeBet.id, pay, { safeSteps: mults.length }, game.id);
            activeBet = null;
            TP.UI.toast(`JACKPOT! Cleared road for ${TP.Fmt.money(pay)}!`, 'success');
          }
          draw();
        }
      });
      const cBtn = root.querySelector('#ckCash');
      if (cBtn) cBtn.addEventListener('click', () => {
        const pay = activeBet.stake * mults[step];
        TP.Engine.settleInstantBet(activeBet.id, pay, { safeSteps: step + 1 }, game.id);
        activeBet = null;
        TP.UI.toast(`Cashed out ${TP.Fmt.money(pay)}!`, 'success'); draw();
      });
    };
    draw();
  };

  // ---------- 3. MINES (5x5, 1-24 bombs, 0.97 / cumulative safe prob) ----------
  function minesMult(bombs, picks) {
    if (picks <= 0) return 1;
    let prob = 1;
    for (let i = 0; i < picks; i++) prob *= (25 - bombs - i) / (25 - i);
    return Math.max(1.01, Math.floor((0.97 / Math.max(1e-9, prob)) * 100) / 100);
  }

  TP.Games.mines = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let bombsCount = game.variant === 'turbo' ? 5 : 3;
    let activeBet = null;
    let bombSet = new Set();
    let opened = new Set();
    let ended = false;

    const draw = () => {
      const m = minesMult(bombsCount, opened.size);
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Next: ${minesMult(bombsCount, opened.size + 1).toFixed(2)}×</span>`)}
        <div class="card mb-2 flex items-center justify-between gap-2" style="padding:8px 10px">
          <span class="text-xs text-muted">Bombs: <strong class="text-red">${bombsCount}</strong></span>
          <input type="range" id="mnRange" min="1" max="24" value="${bombsCount}" style="flex:1" ${activeBet ? 'disabled' : ''}>
          <span class="text-xs text-green font-bold">${m.toFixed(2)}×</span>
        </div>
        <div class="mines-grid">
          ${Array.from({ length: 25 }, (_, i) => {
            const isOpen = opened.has(i);
            const isBomb = bombSet.has(i);
            const cls = isOpen ? (isBomb ? 'bomb' : 'safe') : (ended && isBomb ? 'bomb' : '');
            const sym = isOpen ? (isBomb ? '💣' : '💎') : (ended && isBomb ? '💣' : '');
            return `<button type="button" class="mine-tile ${cls}" data-mt="${i}" ${!activeBet || isOpen ? 'disabled' : ''}>${sym}</button>`;
          }).join('')}
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            ${!activeBet ? `<button type="button" class="btn btn-green w-full" id="mnStart">Start Round</button>` : `<button type="button" class="btn btn-orange w-full" id="mnCash" ${opened.size === 0 ? 'disabled' : ''}>Cash Out ${TP.Fmt.money(activeBet.stake * m)} (${m.toFixed(2)}×)</button>`}
          </div>
        </div>
      `;
      root.querySelector('#mnRange').addEventListener('input', (e) => { bombsCount = Number(e.target.value); draw(); });
      TP.UI.bindBetBar(root, betState);
      const sBtn = root.querySelector('#mnStart');
      if (sBtn) sBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'mines', `${bombsCount}bombs`, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const rand = TP.RNG.fromSeed(res.round.seed);
        const picks = TP.RNG.shuffle(rand, Array.from({ length: 25 }, (_, i) => i)).slice(0, bombsCount);
        bombSet = new Set(picks); opened = new Set(); activeBet = res.bet; ended = false; draw();
      });
      root.querySelectorAll('[data-mt]').forEach((t) => t.addEventListener('click', () => {
        const idx = Number(t.dataset.mt);
        opened.add(idx);
        if (bombSet.has(idx)) {
          ended = true;
          TP.Engine.settleInstantBet(activeBet.id, 0, { hitBomb: idx }, game.id);
          activeBet = null;
          TP.UI.toast('BOOM! Hit a mine.', 'error');
        } else {
          TP.Sound.coin();
          if (opened.size >= 25 - bombsCount) {
            const winM = minesMult(bombsCount, opened.size);
            const pay = activeBet.stake * winM;
            ended = true;
            TP.Engine.settleInstantBet(activeBet.id, pay, { cleared: true }, game.id);
            activeBet = null;
            TP.UI.toast(`Cleared board! Won ${TP.Fmt.money(pay)}!`, 'success');
          }
        }
        draw();
      }));
      const cBtn = root.querySelector('#mnCash');
      if (cBtn) cBtn.addEventListener('click', () => {
        const winM = minesMult(bombsCount, opened.size);
        const pay = activeBet.stake * winM;
        ended = true;
        TP.Engine.settleInstantBet(activeBet.id, pay, { cashedPicks: opened.size }, game.id);
        activeBet = null;
        TP.UI.toast(`Cashed out ${TP.Fmt.money(pay)}!`, 'success'); draw();
      });
    };
    draw();
  };

  // ---------- 4. VORTEX (3 Bars fill, Skull knocks back, Cash Out) ----------
  TP.Games.vortex = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let activeBet = null;
    let bars = [0, 0, 0]; // max 5 each
    const names = ['🔥 Fire', '💧 Water', '🌿 Earth'];
    const cols = ['#f04438', '#3d7bff', '#12b76a'];
    const totalMult = () => Math.max(0, Math.round((bars[0] * 0.45 + bars[1] * 0.8 + bars[2] * 1.4) * 100) / 100);

    const draw = (msg) => {
      const m = totalMult();
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-violet">${m.toFixed(2)}×</span>`)}
        <div class="vortex-bars">
          ${bars.map((v, i) => `
            <div class="vortex-bar-row">
              <strong class="text-xs">${names[i]}</strong>
              <div class="vortex-track"><div class="vortex-fill" style="width:${(v / 5) * 100}%;background:${cols[i]}"></div></div>
              <span class="text-xs font-bold text-right">${v}/5</span>
            </div>
          `).join('')}
          <div class="text-xs text-center text-gold">${msg || 'Spin to fill bars! 💀 Skull knocks back one segment.'}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            ${!activeBet ? `<button type="button" class="btn btn-violet w-full" id="vxStart">Start & Spin</button>` : `
              <button type="button" class="btn btn-primary" style="flex:1" id="vxSpin">Spin</button>
              <button type="button" class="btn btn-orange" style="flex:1" id="vxCash" ${m <= 0 ? 'disabled' : ''}>Cash ${TP.Fmt.money(activeBet.stake * m)}</button>
            `}
          </div>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      function doSpin() {
        const r = Math.random();
        if (r < 0.25) {
          const i = bars.findIndex((x) => x > 0);
          if (i >= 0) { bars[i]--; TP.Sound.lose(); draw('💀 Skull! Knocked back 1 step.'); }
          else {
            TP.Engine.settleInstantBet(activeBet.id, 0, { skullBust: true }, game.id);
            activeBet = null; TP.UI.toast('💀 Skull busted empty Vortex!', 'error'); draw('💀 Busted!');
          }
        } else {
          const idx = r < 0.56 ? 0 : r < 0.82 ? 1 : 2;
          bars[idx] = Math.min(5, bars[idx] + 1);
          TP.Sound.coin();
          draw(`+${names[idx]} boosted! Multiplier: ${totalMult().toFixed(2)}×`);
        }
      }
      const sBtn = root.querySelector('#vxStart');
      if (sBtn) sBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'vortex', 'spin', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); activeBet = res.bet; bars = [0, 0, 0]; doSpin();
      });
      const spBtn = root.querySelector('#vxSpin');
      if (spBtn) spBtn.addEventListener('click', doSpin);
      const cBtn = root.querySelector('#vxCash');
      if (cBtn) cBtn.addEventListener('click', () => {
        const pay = activeBet.stake * totalMult();
        TP.Engine.settleInstantBet(activeBet.id, pay, { bars: bars.slice() }, game.id);
        activeBet = null;
        TP.UI.toast(`Vortex cashed ${TP.Fmt.money(pay)}!`, 'success'); draw('Cashed out!');
      });
    };
    draw();
  };

  // ---------- 5. PLINKO (16 rows, 1000x edges to 0.2x centre) ----------
  const PLINKO_MULTS = [1000, 130, 26, 9, 4, 2, 1.5, 0.5, 0.2, 0.5, 1.5, 2, 4, 9, 26, 130, 1000];
  TP.Games.plinko = function (root, game) {
    const betState = { base: 10, mult: 1 };
    root.innerHTML = `
      ${TP.UI.gameHeader(game, `<span class="badge badge-gold">16 Rows · 1000× Edge</span>`)}
      <canvas id="plinkoCanvas" class="game-canvas" width="360" height="250"></canvas>
      <div style="display:grid;grid-template-columns:repeat(17,1fr);gap:1px;margin-top:4px">
        ${PLINKO_MULTS.map((m, i) => `<div style="background:${i === 0 || i === 16 ? '#f04438' : i < 3 || i > 13 ? '#ff8a1f' : '#1b2a5e'};font-size:6.8px;text-align:center;padding:3px 0;border-radius:3px;font-weight:800">${m >= 100 ? m : m}</div>`).join('')}
      </div>
      <div class="card mt-2">
        ${TP.UI.renderBetBar(game, betState)}
        <button type="button" class="btn btn-orange btn-block mt-2" id="plDrop">Drop Ball</button>
      </div>
    `;
    TP.UI.bindBetBar(root, betState);
    const canvas = root.querySelector('#plinkoCanvas');
    const ctx = canvas.getContext('2d');
    function drawBoard(ballPos) {
      ctx.clearRect(0, 0, 360, 250);
      ctx.fillStyle = '#08102a'; ctx.fillRect(0, 0, 360, 250);
      ctx.fillStyle = '#eaf0ff';
      for (let r = 0; r < 16; r++) {
        const y = 20 + r * 13.5;
        const count = r + 3;
        const span = count * 19;
        const x0 = 180 - span / 2 + 9.5;
        for (let c = 0; c < count; c++) {
          ctx.beginPath(); ctx.arc(x0 + c * 19, y, 2.3, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (ballPos) {
        ctx.fillStyle = '#ffc247';
        ctx.beginPath(); ctx.arc(ballPos.x, ballPos.y, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawBoard(null);
    root.querySelector('#plDrop').addEventListener('click', () => {
      const res = TP.Engine.placeBet(game.id, 'plinko', 'drop', betState.base, betState.mult);
      if (!res.ok) return TP.UI.toast(res.msg, 'error');
      TP.UI.syncBalance();
      const rand = TP.RNG.fromSeed(res.round.seed);
      const path = [];
      let pos = 0;
      for (let r = 0; r < 16; r++) {
        const step = rand() < 0.5 ? 0 : 1;
        pos += step;
        path.push({ x: 180 + (pos - (r + 1) / 2) * 19, y: 20 + r * 13.5 });
      }
      let idx = 0;
      const anim = window.setInterval(() => {
        drawBoard(path[idx]);
        idx++;
        if (idx >= path.length) {
          window.clearInterval(anim);
          const mult = PLINKO_MULTS[pos];
          const pay = res.bet.stake * mult;
          TP.Engine.settleInstantBet(res.bet.id, pay, { bucket: pos, mult }, game.id);
          TP.UI.toast(`Landed ${mult}× · Won ${TP.Fmt.money(pay)}!`, mult >= 1 ? 'success' : 'info');
        }
      }, 45);
    });
  };

  // ---------- 6. LIMBO (Target multiplier, win chance 97 / target) ----------
  TP.Games.limbo = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let target = 2.00;
    const draw = (last, won) => {
      const chance = Math.min(97, Math.max(0.97, 97 / target));
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">Win ${chance.toFixed(2)}%</span>`)}
        <div class="crash-readout" style="height:130px">
          <div class="crash-mult ${last === undefined ? '' : won ? 'running' : 'busted'}">${last !== undefined ? `${last.toFixed(2)}×` : '1.00×'}</div>
          <div class="text-xs text-muted">Target ≥ ${target.toFixed(2)}×</div>
        </div>
        <div class="card mt-2">
          <div class="field"><label class="field-label">Target Multiplier (1.01× – 100×)</label><div class="input-wrap"><input type="number" id="lmTarget" min="1.01" max="100" step="0.1" value="${target}"></div></div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-green btn-block mt-2" id="lmPlay">Roll Limbo</button>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#lmTarget').addEventListener('change', (e) => { target = Math.max(1.01, Math.min(100, Number(e.target.value) || 2)); draw(); });
      root.querySelector('#lmPlay').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'limbo', String(target), betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const forced = TP.Engine.consumeForced(game.id);
        const rand = TP.RNG.fromSeed(res.round.seed);
        const result = forced && forced.result ? Number(forced.result) : TP.RNG.crashPoint(rand, game.rtp);
        const isWin = result >= target;
        const pay = isWin ? res.bet.stake * target : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { result, target }, game.id);
        TP.UI.toast(isWin ? `Hit ${result.toFixed(2)}×! Won ${TP.Fmt.money(pay)}` : `Rolled ${result.toFixed(2)}× (missed ${target.toFixed(2)}×)`, isWin ? 'success' : 'error');
        draw(result, isWin);
      });
    };
    draw();
  };

  // ---------- 7. KENO 80 & KENO EXTRA ----------
  const KENO_PAY = { 1: [0, 3], 2: [0, 1, 9], 3: [0, 0, 2, 26], 4: [0, 0, 1.5, 8, 60], 5: [0, 0, 1, 3, 18, 120] };
  TP.Games.keno = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let picked = new Set([7, 19, 34, 48, 62]);
    let drawn = new Set();
    const extra = game.variant === 'extra' ? 1.15 : 1;

    const draw = () => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-blue">Pick ${picked.size}/10 · Draw 20</span>`)}
        <div class="keno-grid">
          ${Array.from({ length: 80 }, (_, i) => {
            const n = i + 1;
            const isP = picked.has(n); const isD = drawn.has(n);
            return `<button type="button" class="keno-cell ${isP && isD ? 'hit' : isP ? 'picked' : isD ? 'drawn' : ''}" data-kn="${n}">${n}</button>`;
          }).join('')}
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-ghost" style="flex:1" id="knAuto">Auto Pick 5</button>
            <button type="button" class="btn btn-green" style="flex:1.6" id="knDraw" ${picked.size === 0 ? 'disabled' : ''}>Draw 20 Balls</button>
          </div>
        </div>
      `;
      root.querySelectorAll('[data-kn]').forEach((b) => b.addEventListener('click', () => {
        const n = Number(b.dataset.kn);
        if (picked.has(n)) picked.delete(n);
        else if (picked.size < 10) picked.add(n);
        drawn = new Set(); draw();
      }));
      root.querySelector('#knAuto').addEventListener('click', () => {
        picked = new Set(TP.RNG.shuffle(Math.random, Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 5));
        drawn = new Set(); draw();
      });
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#knDraw').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'keno', [...picked].join(','), betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const rand = TP.RNG.fromSeed(res.round.seed);
        drawn = new Set(TP.RNG.shuffle(rand, Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 20));
        const hits = [...picked].filter((n) => drawn.has(n)).length;
        const tbl = KENO_PAY[picked.size] || Array(picked.size + 1).fill(0).map((_, k) => k >= 3 ? Math.round(Math.pow(2.4, k - 2) * 10) / 10 : 0);
        const mult = Math.round((tbl[hits] || 0) * extra * 100) / 100;
        const pay = res.bet.stake * mult;
        TP.Engine.settleInstantBet(res.bet.id, pay, { hits, drawn: [...drawn] }, game.id);
        TP.UI.toast(`Matched ${hits}/${picked.size}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)} (${mult}×)!` : ''}`, pay > 0 ? 'success' : 'info');
        draw();
      });
    };
    draw();
  };

  // ---------- 8. TOWER (9 levels, 3 tiles, 1 bomb) ----------
  const TOWER_MULTS = [1.45, 2.15, 3.22, 4.84, 7.26, 10.9, 16.3, 24.5, 36.8];
  TP.Games.tower = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let activeBet = null;
    let level = 0;
    let bombs = [];
    let picks = [];
    let lost = false;

    const draw = () => {
      const curM = level > 0 ? TOWER_MULTS[level - 1] : 1;
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">LVL ${level}/9 · ${curM}×</span>`)}
        <div class="tower-grid">
          ${TOWER_MULTS.map((m, r) => `
            <div class="tower-row">
              <span class="text-xs font-bold ${r === level && activeBet ? 'text-gold' : 'text-muted'}">${m}×</span>
              ${[0, 1, 2].map((c) => {
                const isPicked = picks[r] === c;
                const isBomb = bombs[r] === c;
                const cls = isPicked ? (isBomb ? 'bomb' : 'safe') : (lost && r <= level && isBomb ? 'bomb' : (activeBet && r === level ? 'active' : ''));
                const txt = isPicked ? (isBomb ? '💣' : '⭐') : (lost && r <= level && isBomb ? '💣' : '');
                return `<button type="button" class="tower-cell ${cls}" data-tw="${r}:${c}" ${activeBet && r === level ? '' : 'disabled'}>${txt}</button>`;
              }).join('')}
            </div>
          `).join('')}
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          ${!activeBet ? `<button type="button" class="btn btn-green btn-block mt-2" id="twStart">Start Climb</button>` : `<button type="button" class="btn btn-orange btn-block mt-2" id="twCash" ${level === 0 ? 'disabled' : ''}>Cash Out ${TP.Fmt.money(activeBet.stake * curM)}</button>`}
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      const sBtn = root.querySelector('#twStart');
      if (sBtn) sBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'tower', 'climb', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const rand = TP.RNG.fromSeed(res.round.seed);
        bombs = Array.from({ length: 9 }, () => TP.RNG.pickInt(rand, 0, 2));
        picks = []; level = 0; lost = false; activeBet = res.bet; draw();
      });
      root.querySelectorAll('[data-tw]').forEach((b) => b.addEventListener('click', () => {
        const [r, c] = b.dataset.tw.split(':').map(Number);
        picks[r] = c;
        if (bombs[r] === c) {
          lost = true;
          TP.Engine.settleInstantBet(activeBet.id, 0, { level: r }, game.id);
          activeBet = null; TP.UI.toast('Hit bomb on level ' + (r + 1), 'error');
        } else {
          TP.Sound.coin(); level = r + 1;
          if (level === 9) {
            const pay = activeBet.stake * TOWER_MULTS[8];
            TP.Engine.settleInstantBet(activeBet.id, pay, { level: 9 }, game.id);
            activeBet = null; TP.UI.toast(`TOP OF TOWER! Won ${TP.Fmt.money(pay)}!`, 'success');
          }
        }
        draw();
      }));
      const cBtn = root.querySelector('#twCash');
      if (cBtn) cBtn.addEventListener('click', () => {
        const pay = activeBet.stake * curM;
        TP.Engine.settleInstantBet(activeBet.id, pay, { level }, game.id);
        activeBet = null; TP.UI.toast(`Cashed out ${TP.Fmt.money(pay)}!`, 'success'); draw();
      });
    };
    draw();
  };

  // ---------- 9. DICE (0-100, over/under slider) ----------
  TP.Games.dice = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let mode = 'over';
    let target = 50;
    const draw = (roll, won) => {
      const chance = mode === 'over' ? (100 - target) : target;
      const mult = Math.round((97 / Math.max(1, chance)) * 100) / 100;
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">${mult}× · ${chance}%</span>`)}
        <div class="casino-table">
          <div class="crash-mult ${roll === undefined ? '' : won ? 'running' : 'busted'}">${roll !== undefined ? roll.toFixed(2) : '50.00'}</div>
          <div class="text-xs text-muted mt-1">Roll ${mode === 'over' ? '>' : '<'} ${target} to win ${mult}×</div>
          <input type="range" id="dcSlider" min="5" max="95" value="${target}" class="w-full mt-3">
          <div class="flex gap-2 mt-2">
            <button type="button" class="btn btn-sm ${mode === 'under' ? 'btn-orange' : 'btn-ghost'}" style="flex:1" id="dcUnder">Roll Under</button>
            <button type="button" class="btn btn-sm ${mode === 'over' ? 'btn-green' : 'btn-ghost'}" style="flex:1" id="dcOver">Roll Over</button>
          </div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-primary btn-block mt-2" id="dcRoll">Roll Dice</button>
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#dcSlider').addEventListener('input', (e) => { target = Number(e.target.value); draw(); });
      root.querySelector('#dcUnder').addEventListener('click', () => { mode = 'under'; draw(); });
      root.querySelector('#dcOver').addEventListener('click', () => { mode = 'over'; draw(); });
      root.querySelector('#dcRoll').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'dice', `${mode}${target}`, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const forced = TP.Engine.consumeForced(game.id);
        const r = forced && forced.roll !== undefined ? Number(forced.roll) : Math.round(TP.RNG.fromSeed(res.round.seed)() * 10000) / 100;
        const ok = mode === 'over' ? r > target : r < target;
        const pay = ok ? res.bet.stake * mult : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { roll: r }, game.id);
        TP.UI.toast(`Rolled ${r.toFixed(2)}${ok ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, ok ? 'success' : 'error');
        draw(r, ok);
      });
    };
    draw();
  };

  // ---------- 10. HILO (card higher/lower, streak multiplier) ----------
  TP.Games.hilo = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let deck = TP.RNG.makeDeck(Math.random);
    let curCard = deck.pop();
    let activeBet = null;
    let streak = 0;
    let mult = 1;

    const draw = (msg) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Streak ${streak} · ${mult.toFixed(2)}×</span>`)}
        <div class="casino-table">
          <div class="text-xs text-muted mb-2">${msg || 'Predict if next card is Higher or Lower'}</div>
          <div class="flex justify-center gap-3">${TP.UI.cardFace(curCard)}</div>
        </div>
        <div class="card mt-2">
          ${TP.UI.renderBetBar(game, betState)}
          ${!activeBet ? `<button type="button" class="btn btn-green btn-block mt-2" id="hlStart">Start Hilo Round</button>` : `
            <div class="flex gap-2 mt-2">
              <button type="button" class="btn btn-blue" style="flex:1" id="hlHi">Higher ▲</button>
              <button type="button" class="btn btn-red" style="flex:1" id="hlLo">Lower ▼</button>
            </div>
            <button type="button" class="btn btn-orange btn-block mt-2" id="hlCash" ${streak === 0 ? 'disabled' : ''}>Cash Out ${TP.Fmt.money(activeBet.stake * mult)}</button>
          `}
        </div>
      `;
      TP.UI.bindBetBar(root, betState);
      const sBtn = root.querySelector('#hlStart');
      if (sBtn) sBtn.addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'hilo', 'streak', betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); deck = TP.RNG.makeDeck(TP.RNG.fromSeed(res.round.seed)); curCard = deck.pop(); activeBet = res.bet; streak = 0; mult = 1; draw();
      });
      function guess(dir) {
        if (!deck.length) deck = TP.RNG.makeDeck(Math.random);
        const next = deck.pop();
        const ok = (dir === 'hi' && next.val >= curCard.val) || (dir === 'lo' && next.val <= curCard.val);
        curCard = next;
        if (ok) { streak++; mult = Math.round(mult * 1.48 * 100) / 100; TP.Sound.coin(); draw(`Nice! Drew ${next.rank}${next.suit}`); }
        else { TP.Engine.settleInstantBet(activeBet.id, 0, { streak, card: next.rank }, game.id); activeBet = null; TP.UI.toast(`Missed! Drew ${next.rank}${next.suit}`, 'error'); draw(`Missed with ${next.rank}${next.suit}`); }
      }
      const hi = root.querySelector('#hlHi'); if (hi) hi.addEventListener('click', () => guess('hi'));
      const lo = root.querySelector('#hlLo'); if (lo) lo.addEventListener('click', () => guess('lo'));
      const cBtn = root.querySelector('#hlCash'); if (cBtn) cBtn.addEventListener('click', () => {
        const pay = activeBet.stake * mult;
        TP.Engine.settleInstantBet(activeBet.id, pay, { streak }, game.id);
        activeBet = null; TP.UI.toast(`Hilo won ${TP.Fmt.money(pay)}!`, 'success'); draw(`Cashed ${TP.Fmt.money(pay)}!`);
      });
    };
    draw();
  };

  // ---------- 11. WHEEL (54 Segments) ----------
  TP.Games.wheel54 = function (root, game) {
    const betState = { base: 10, mult: 1 };
    let pick = 'blue';
    let spinning = false;
    const draw = (resSeg) => {
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-violet">54 Segments</span>`)}
        <div class="casino-table">
          <canvas id="whCanvas" width="220" height="220" style="margin:0 auto;display:block"></canvas>
          <div class="text-xs text-gold mt-2">${resSeg ? `Landed: ${resSeg.toUpperCase()} (${game.payoutMap[resSeg]}×)` : 'Pick a colour segment & spin'}</div>
        </div>
        <div class="card mt-2">
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px">
            ${[['grey', '#64748b', '2×'], ['blue', '#3d7bff', '3×'], ['green', '#12b76a', '5×'], ['gold', '#ffc247', '10×'], ['ruby', '#f04438', '50×']].map(([k, col, m]) => `
              <button type="button" class="chip-btn" style="background:${col};color:${k === 'gold' ? '#0b1533' : '#fff'};${pick === k ? 'outline:2px solid #fff' : ''}" data-whp="${k}">${m}</button>
            `).join('')}
          </div>
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-orange btn-block mt-2" id="whSpin" ${spinning ? 'disabled' : ''}>Spin Wheel (54)</button>
        </div>
      `;
      const canvas = root.querySelector('#whCanvas');
      const ctx = canvas.getContext('2d');
      const cmap = { grey: '#64748b', blue: '#3d7bff', green: '#12b76a', gold: '#ffc247', ruby: '#f04438' };
      function paint(rot) {
        ctx.clearRect(0, 0, 220, 220);
        for (let i = 0; i < 54; i++) {
          const k = i === 0 ? 'ruby' : i < 4 ? 'gold' : i < 11 ? 'green' : i < 26 ? 'blue' : 'grey';
          const a1 = rot + (i * Math.PI * 2) / 54;
          const a2 = rot + ((i + 1) * Math.PI * 2) / 54;
          ctx.beginPath(); ctx.moveTo(110, 110); ctx.arc(110, 110, 96, a1, a2); ctx.closePath();
          ctx.fillStyle = cmap[k]; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(110, 110, 28, 0, Math.PI * 2); ctx.fillStyle = '#0b1533'; ctx.fill();
        ctx.fillStyle = '#ffc247'; ctx.beginPath(); ctx.moveTo(110, 18); ctx.lineTo(100, 0); ctx.lineTo(120, 0); ctx.closePath(); ctx.fill();
      }
      paint(0);
      root.querySelectorAll('[data-whp]').forEach((b) => b.addEventListener('click', () => { pick = b.dataset.whp; draw(resSeg); }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#whSpin').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, 'wheel54', pick, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance(); spinning = true;
        const forced = TP.Engine.consumeForced(game.id);
        const rand = TP.RNG.fromSeed(res.round.seed);
        const x = TP.RNG.pickInt(rand, 1, 54);
        const seg = forced && forced.segment ? forced.segment : (x === 1 ? 'ruby' : x <= 4 ? 'gold' : x <= 11 ? 'green' : x <= 26 ? 'blue' : 'grey');
        let ang = 0; const t = setInterval(() => { ang += 0.48; paint(ang); }, 35);
        setTimeout(() => {
          clearInterval(t); spinning = false;
          const pay = seg === pick ? res.bet.stake * game.payoutMap[seg] : 0;
          TP.Engine.settleInstantBet(res.bet.id, pay, { segment: seg }, game.id);
          TP.UI.toast(`Wheel hit ${seg.toUpperCase()}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'info');
          draw(seg);
        }, 900);
      });
    };
    draw();
  };
})();
