/* =====================================================================
   PART 6a — 11-games-fishing.js · 8 Fishing Games (#81–#88)
   Shared Canvas shooter engine: aim cannon, bullets 1/5/10, fish 2x-1200x,
   and boss with jackpot HP bar. Each title has its own ocean theme config.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  const THEMES = {
    81: { bg: '#0c2e59', boss: 'Golden Dragon King', emoji: '🐲', jp: 1200 },
    82: { bg: '#13245e', boss: 'All-Star Kraken', emoji: '🐙', jp: 800 },
    83: { bg: '#2c1738', boss: 'Bomb Shark', emoji: '🦈', jp: 900 },
    84: { bg: '#0e3c3c', boss: 'Emerald Dragon', emoji: '🐉', jp: 1000 },
    85: { bg: '#0a4357', boss: 'Coral Whale', emoji: '🐋', jp: 600 },
    86: { bg: '#1c184c', boss: 'Jackpot Leviathan', emoji: '🦈', jp: 1200 },
    87: { bg: '#07223d', boss: 'Ocean King', emoji: '👑', jp: 1200 },
    88: { bg: '#16354d', boss: 'Mega Serpent', emoji: '🐍', jp: 950 }
  };

  TP.Engine.register('fishing', { generate: (g, r) => ({ catchMult: [2, 5, 10, 25, 100][TP.RNG.pickInt(r, 0, 4)] }), settle: () => 0 });

  TP.Games.fishing = function (root, game) {
    const theme = THEMES[game.id] || THEMES[81];
    let bulletCost = 1;
    let aimX = 180, aimY = 100;
    let bossHp = 100, bossMax = 100;
    let bullets = [];
    let fishes = [];
    let raf = null;
    let alive = true;
    let sessionWon = 0;

    function spawnFish() {
      const tiers = [
        { e: '🐟', r: 12, mult: 2, spd: 1.5 },
        { e: '🐠', r: 13, mult: 5, spd: 1.2 },
        { e: '🐡', r: 15, mult: 12, spd: 1.0 },
        { e: '🐢', r: 17, mult: 30, spd: 0.75 },
        { e: '🦈', r: 20, mult: 100, spd: 0.9 }
      ];
      const t = tiers[Math.floor(Math.random() * tiers.length)];
      const left = Math.random() < 0.5;
      fishes.push({ x: left ? -20 : 380, y: 56 + Math.random() * 145, vx: left ? t.spd : -t.spd, ...t });
    }
    for (let i = 0; i < 8; i++) spawnFish();

    root.innerHTML = `
      ${TP.UI.gameHeader(game, `<span class="badge badge-gold">Boss ${theme.jp}×</span>`)}
      <div class="fish-stage">
        <div class="fish-boss-bar">
          <div class="flex justify-between text-xs"><span>${theme.emoji} ${theme.boss}</span><strong class="text-gold" id="bossHpTxt">${bossHp}/${bossMax}</strong></div>
          <div class="boss-track"><div class="boss-fill" id="bossFill" style="width:100%"></div></div>
        </div>
        <canvas id="fishCanvas" width="360" height="270" style="width:100%;display:block;cursor:crosshair"></canvas>
      </div>
      <div class="card mt-2">
        <div class="flex items-center justify-between text-xs mb-2">
          <span class="text-muted">Tap ocean to aim & fire!</span>
          <strong class="text-green tabular" id="fishWon">Session Won: ₹0.00</strong>
        </div>
        <div class="flex gap-2">
          ${[1, 5, 10].map((c) => `<button type="button" class="chip-btn ${c === 1 ? 'active' : ''}" style="flex:1" data-fcost="${c}">Cannon ₹${c}</button>`).join('')}
        </div>
      </div>
    `;

    root.querySelectorAll('[data-fcost]').forEach((b) => b.addEventListener('click', () => {
      bulletCost = Number(b.dataset.fcost);
      root.querySelectorAll('[data-fcost]').forEach((x) => x.classList.toggle('active', x === b));
      TP.Sound.tap();
    }));

    const canvas = root.querySelector('#fishCanvas');
    const ctx = canvas.getContext('2d');
    const wonEl = root.querySelector('#fishWon');
    const bossTxt = root.querySelector('#bossHpTxt');
    const bossFill = root.querySelector('#bossFill');

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      aimX = ((e.clientX - rect.left) / rect.width) * 360;
      aimY = ((e.clientY - rect.top) / rect.height) * 270;
      const deb = TP.Store.debit(bulletCost, `${game.name} shot`, 'bet');
      if (!deb.ok) return TP.UI.toast(deb.msg, 'error');
      TP.UI.syncBalance();
      const ang = Math.atan2(aimY - 256, aimX - 180);
      bullets.push({ x: 180, y: 256, vx: Math.cos(ang) * 7.5, vy: Math.sin(ang) * 7.5, cost: bulletCost });
      TP.Sound.tap();
    });

    function loop() {
      if (!alive) return;
      ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, 360, 270);
      // Subtle water rays
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 18;
      ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(130, 270); ctx.moveTo(220, 0); ctx.lineTo(290, 270); ctx.stroke();

      // Move & draw fishes
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = fishes.length - 1; i >= 0; i--) {
        const f = fishes[i];
        f.x += f.vx;
        if (f.x < -35 || f.x > 395) { fishes.splice(i, 1); spawnFish(); continue; }
        ctx.font = `${f.r * 1.5}px sans-serif`; ctx.fillText(f.e, f.x, f.y);
        ctx.font = 'bold 9px Inter,sans-serif'; ctx.fillStyle = '#ffc247'; ctx.fillText(`${f.mult}×`, f.x, f.y + f.r + 3);
      }

      // Move bullets & check hits
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx; b.y += b.vy;
        ctx.fillStyle = '#ffc247'; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
        let hit = false;
        for (let j = fishes.length - 1; j >= 0; j--) {
          const f = fishes[j];
          if (Math.hypot(b.x - f.x, b.y - f.y) < f.r + 6) {
            hit = true;
            bossHp = Math.max(0, bossHp - b.cost);
            if (Math.random() < Math.min(0.65, 1.05 / f.mult)) {
              const pay = Math.round(b.cost * f.mult * 100) / 100;
              TP.Store.credit(pay, `${game.name} caught ${f.mult}×`, 'win');
              sessionWon = Math.round((sessionWon + pay) * 100) / 100;
              wonEl.textContent = `Session Won: ${TP.Fmt.money(sessionWon)}`;
              TP.UI.syncBalance(); TP.Sound.coin();
              fishes.splice(j, 1); spawnFish();
            }
            if (bossHp <= 0) {
              const jpPay = Math.round(b.cost * Math.min(1200, theme.jp) * 0.25);
              TP.Store.credit(jpPay, `${theme.boss} JACKPOT`, 'win');
              sessionWon += jpPay;
              wonEl.textContent = `Session Won: ${TP.Fmt.money(sessionWon)}`;
              TP.UI.toast(`JACKPOT! ${theme.boss} down! +${TP.Fmt.money(jpPay)}`, 'success');
              TP.UI.syncBalance(); TP.Sound.win();
              bossHp = bossMax;
            }
            bossTxt.textContent = `${bossHp}/${bossMax}`;
            bossFill.style.width = `${(bossHp / bossMax) * 100}%`;
            break;
          }
        }
        if (hit || b.x < 0 || b.x > 360 || b.y < 0 || b.y > 270) bullets.splice(i, 1);
      }

      // Cannon base
      const ang = Math.atan2(aimY - 256, aimX - 180);
      ctx.save(); ctx.translate(180, 256); ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#ffc247'; ctx.fillRect(-7, -24, 14, 24); ctx.restore();
      ctx.fillStyle = '#3d7bff'; ctx.beginPath(); ctx.arc(180, 256, 16, Math.PI, 0); ctx.fill();

      raf = requestAnimationFrame(loop);
    }
    loop();
    return () => { alive = false; if (raf) cancelAnimationFrame(raf); };
  };
})();
