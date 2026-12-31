/* =====================================================================
   TirangaPlay · Trade Chart (Demo Binary Graph Game)
   Fair Web Crypto random-walk simulated OTC price feed.
   Strictly virtual, non-redeemable demo coins only.
   ===================================================================== */
window.TP = window.TP || {};

TP.TradeUI = (function () {
  const ASSETS = [
    { id: 'palladium', name: 'Palladium (OTC)', short: 'Pd', pct: 88, start: 953.800, vol: 0.34, dec: 3 },
    { id: 'gold', name: 'Gold (OTC)', short: 'Au', pct: 86, start: 2642.50, vol: 0.72, dec: 2 },
    { id: 'silver', name: 'Silver (OTC)', short: 'Ag', pct: 84, start: 30.420, vol: 0.025, dec: 3 },
    { id: 'btc', name: 'BTC/USD (OTC)', short: '₿', pct: 85, start: 94210.0, vol: 28.0, dec: 1 },
    { id: 'eth', name: 'ETH/USD (OTC)', short: 'Ξ', pct: 87, start: 3428.40, vol: 1.45, dec: 2 },
    { id: 'arb', name: 'Arbitrum (OTC)', short: 'A', pct: 82, start: 0.100505, vol: 0.00018, dec: 6 }
  ];
  const DURATIONS = [
    { sec: 5, label: '5sec' },
    { sec: 15, label: '15sec' },
    { sec: 30, label: '30sec' },
    { sec: 60, label: '1min' },
    { sec: 180, label: '3min' }
  ];

  let assetIdx = 0;
  let durIdx = 3; // default 1min (matches screenshot)
  let invest = 20;
  let oneClick = false;
  let chartType = 'line'; // 'line' | 'candles' | 'area'
  let viewTab = 'chart'; // 'chart' | 'trades'
  let sentimentPut = 49;

  let rootEl = null;
  let rafId = null;
  let tickTimer = null;
  let pendingSheet = null; // { dir, price, timeStr }
  let resultModal = null;  // closed trade object
  let hideResultToday = false;

  // Live ticks per asset
  const feeds = {};
  // Active open demo trades
  const activeTrades = [];
  // Recent closed trades (session cache synced w/ TP.API)
  const closedTrades = [];

  function secureRand() {
    if (window.crypto && window.crypto.getRandomValues) {
      const a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  function makeFeed(a) {
    const now = Date.now();
    const ticks = [];
    let p = a.start;
    for (let i = 90; i >= 1; i--) {
      const step = (secureRand() - 0.5) * 2 * a.vol;
      // Occasional crisp impulse like OTC chart
      const spike = secureRand() < 0.04 ? (secureRand() - 0.5) * 5 * a.vol : 0;
      p = Math.max(a.start * 0.5, p + step + spike);
      ticks.push({ t: now - i * 450, p });
    }
    return { ticks, candles: buildCandles(ticks) };
  }

  function buildCandles(ticks) {
    const out = [];
    const size = 4;
    for (let i = 0; i < ticks.length; i += size) {
      const slice = ticks.slice(i, i + size);
      if (!slice.length) continue;
      const o = slice[0].p;
      const c = slice[slice.length - 1].p;
      let h = -Infinity;
      let l = Infinity;
      for (const s of slice) {
        if (s.p > h) h = s.p;
        if (s.p < l) l = s.p;
      }
      out.push({ t: slice[slice.length - 1].t, o, h, l, c });
    }
    return out;
  }

  function getFeed(a) {
    if (!feeds[a.id]) feeds[a.id] = makeFeed(a);
    return feeds[a.id];
  }

  function fmtPrice(p, a) {
    return Number(p).toFixed(a.dec);
  }

  function fmtTime(ms, withMs) {
    const d = new Date(ms);
    const pad = (n, l = 2) => String(n).padStart(l, '0');
    const base = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    return withMs ? `${base}.${pad(d.getMilliseconds(), 3)}` : base;
  }

  function fmtCountdown(secLeft) {
    const s = Math.max(0, Math.ceil(secLeft));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function stepAllFeeds() {
    const now = Date.now();
    for (const a of ASSETS) {
      const f = getFeed(a);
      const last = f.ticks[f.ticks.length - 1].p;
      const drift = (a.start - last) * 0.004; // mild mean reversion
      const noise = (secureRand() - 0.5) * 2 * a.vol;
      const spike = secureRand() < 0.03 ? (secureRand() - 0.5) * 4.5 * a.vol : 0;
      const next = Math.max(a.start * 0.5, last + drift + noise + spike);
      f.ticks.push({ t: now, p: next });
      if (f.ticks.length > 140) f.ticks.shift();
      f.candles = buildCandles(f.ticks);
    }

    // Subtle sentiment shift
    if (secureRand() < 0.35) {
      sentimentPut = Math.max(30, Math.min(70, sentimentPut + (secureRand() < 0.5 ? -1 : 1)));
    }

    // Settle expired active trades
    const closedNow = [];
    for (let i = activeTrades.length - 1; i >= 0; i--) {
      const tr = activeTrades[i];
      if (now >= tr.closeAt) {
        const asset = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
        const f = getFeed(asset);
        const closePrice = f.ticks[f.ticks.length - 1].p;
        const won = tr.dir === 'call' ? closePrice > tr.openPrice : closePrice < tr.openPrice;
        const push = closePrice === tr.openPrice;
        const profitPct = push ? 0 : won ? asset.pct : -100;
        const income = push ? tr.stake : won ? Math.round(tr.stake * (1 + asset.pct / 100) * 100) / 100 : 0;
        const profit = Math.round((income - tr.stake) * 100) / 100;

        tr.closePrice = closePrice;
        tr.profit = profit;
        tr.profitPct = profitPct;
        tr.income = income;
        tr.status = push ? 'Closed even' : won ? 'Closed with a profit' : 'Closed with a loss';
        tr.won = won;
        tr.push = push;
        tr.snapshot = f.ticks.filter((tk) => tk.t >= tr.openAt - 4000 && tk.t <= tr.closeAt + 500).map((tk) => ({ ...tk }));
        if (tr.snapshot.length < 4) tr.snapshot = f.ticks.slice(-24).map((tk) => ({ ...tk }));

        const mult = push ? 1 : won ? Math.round((1 + asset.pct / 100) * 100) / 100 : 0;
        TP.API.settleArcadeBet(tr.betId, {
          payout: income,
          multiplier: mult,
          status: won ? 'win' : (push ? 'win' : 'loss'),
          resultText: `${tr.dir.toUpperCase()} ${asset.short} · ${fmtPrice(tr.openPrice, asset)} → ${fmtPrice(closePrice, asset)}`
        });

        activeTrades.splice(i, 1);
        closedTrades.unshift(tr);
        if (closedTrades.length > 50) closedTrades.length = 50;
        closedNow.push(tr);

        if (won) TP.Sound.cashout();
        else TP.Sound.tap();
      }
    }

    if (closedNow.length && rootEl) {
      updateBalanceUI();
      updateTradesBadge();
      const todayKey = new Date().toISOString().slice(0, 10);
      const suppressed = localStorage.getItem('tp_trade_hide_res') === todayKey;
      if (!suppressed) {
        resultModal = closedNow[0];
        renderOverlays();
      } else {
        const latest = closedNow[0];
        TP.UI.showToast(`${latest.assetName} ${latest.won ? '+' : ''}${TP.Fmt.money(latest.profit)}`, latest.won ? 'success' : 'error');
      }
      if (viewTab === 'trades') renderTradesList();
    }

    if (rootEl && viewTab === 'chart') updateLiveHUD();
    if (rootEl && viewTab === 'trades') updateActiveTimers();
  }

  function updateBalanceUI() {
    if (!rootEl) return;
    const el = rootEl.querySelector('#trBal');
    if (el) el.textContent = TP.Fmt.money(TP.API.getUser().balance);
  }

  function updateTradesBadge() {
    if (!rootEl) return;
    const btn = rootEl.querySelector('#trTabBtn');
    if (!btn) return;
    btn.innerHTML = viewTab === 'trades'
      ? '<span>Chart</span>'
      : `<span>Trades</span>${activeTrades.length ? `<span class="tr-tab-dot">${activeTrades.length}</span>` : ''}`;
  }

  function updateLiveHUD() {
    const a = ASSETS[assetIdx];
    const f = getFeed(a);
    const cur = f.ticks[f.ticks.length - 1].p;
    const lp = rootEl.querySelector('#trLivePrice');
    if (lp) lp.textContent = fmtPrice(cur, a);
    const sr = rootEl.querySelector('#trSentRed');
    const st = rootEl.querySelector('#trSentTop');
    const sb = rootEl.querySelector('#trSentBot');
    if (sr) sr.style.height = `${sentimentPut}%`;
    if (st) st.textContent = `${sentimentPut}%`;
    if (sb) sb.textContent = `${100 - sentimentPut}%`;
  }

  function drawChart() {
    if (!rootEl || viewTab !== 'chart') return;
    const canvas = rootEl.querySelector('#trCanvas');
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const W = Math.round(rect.width * dpr);
    const H = Math.round(rect.height * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    const a = ASSETS[assetIdx];
    const f = getFeed(a);
    const visTicks = f.ticks.slice(-56);
    if (visTicks.length < 2) return;

    const padL = 22;
    const padR = 66;
    const padT = 20;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = Math.max(80, h - padT - padB);

    let minP = Infinity;
    let maxP = -Infinity;
    for (const tk of visTicks) {
      if (tk.p < minP) minP = tk.p;
      if (tk.p > maxP) maxP = tk.p;
    }
    // Include active trade entry prices on this asset
    for (const tr of activeTrades) {
      if (tr.assetId === a.id) {
        if (tr.openPrice < minP) minP = tr.openPrice;
        if (tr.openPrice > maxP) maxP = tr.openPrice;
      }
    }
    const span = Math.max(a.vol * 2.5, maxP - minP);
    minP -= span * 0.16;
    maxP += span * 0.16;

    const toY = (p) => Math.max(padT, Math.min(h - padB, padT + (1 - (p - minP) / (maxP - minP)) * plotH));
    // Live price lands at 72% width so future space mirrors broker chart
    const nowX = padL + plotW * 0.72;
    const toX = (idx) => padL + (idx / (visTicks.length - 1)) * (nowX - padL);

    // Subtle grid lines & right price axis
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '600 9.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (i / 4) * plotH;
      const pv = maxP - (i / 4) * (maxP - minP);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR + 4, y);
      ctx.stroke();
      ctx.fillText(fmtPrice(pv, a), w - padR + 8, y + 3);
    }

    // Time labels along bottom
    ctx.textAlign = 'center';
    const tMid = visTicks[Math.floor(visTicks.length * 0.4)];
    ctx.fillText(fmtTime(tMid.t), toX(Math.floor(visTicks.length * 0.4)), h - 8);
    ctx.fillText(fmtTime(visTicks[visTicks.length - 1].t), nowX, h - 8);

    // Vertical dashed "current time" line
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.beginPath();
    ctx.moveTo(nowX, padT);
    ctx.lineTo(nowX, h - padB);
    ctx.stroke();
    ctx.restore();

    if (chartType === 'candles') {
      const candles = f.candles.slice(-22);
      const cw = Math.max(4, ((nowX - padL) / Math.max(1, candles.length)) * 0.62);
      candles.forEach((c, i) => {
        const cx = padL + ((i + 0.5) / candles.length) * (nowX - padL);
        const up = c.c >= c.o;
        const col = up ? '#16c77c' : '#e05328';
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, toY(c.h));
        ctx.lineTo(cx, toY(c.l));
        ctx.stroke();
        const yO = toY(c.o);
        const yC = toY(c.c);
        ctx.fillStyle = col;
        ctx.fillRect(cx - cw / 2, Math.min(yO, yC), cw, Math.max(2, Math.abs(yC - yO)));
      });
    } else {
      // Soft gradient area under curve
      const grad = ctx.createLinearGradient(0, padT, 0, h - padB);
      if (chartType === 'area') {
        grad.addColorStop(0, 'rgba(59, 130, 246, 0.32)');
        grad.addColorStop(1, 'rgba(59, 130, 246, 0.02)');
      } else {
        grad.addColorStop(0, 'rgba(226, 232, 240, 0.16)');
        grad.addColorStop(1, 'rgba(226, 232, 240, 0.01)');
      }
      ctx.beginPath();
      ctx.moveTo(toX(0), h - padB);
      visTicks.forEach((tk, i) => ctx.lineTo(toX(i), toY(tk.p)));
      ctx.lineTo(nowX, h - padB);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Main price line
      ctx.beginPath();
      visTicks.forEach((tk, i) => {
        if (i === 0) ctx.moveTo(toX(i), toY(tk.p));
        else ctx.lineTo(toX(i), toY(tk.p));
      });
      ctx.strokeStyle = chartType === 'area' ? '#60a5fa' : '#f1f5f9';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Active trade entry horizontal lines & pills
    const curPrice = visTicks[visTicks.length - 1].p;
    const minT = visTicks[0].t;
    const maxT = visTicks[visTicks.length - 1].t;
    for (const tr of activeTrades) {
      if (tr.assetId !== a.id) continue;
      const ey = toY(tr.openPrice);
      const winning = tr.dir === 'call' ? curPrice > tr.openPrice : curPrice < tr.openPrice;
      const col = winning ? '#16c77c' : '#e05328';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, ey);
      ctx.lineTo(w - padR + 4, ey);
      ctx.stroke();
      ctx.restore();

      const ratio = Math.max(0, Math.min(1, (tr.openAt - minT) / Math.max(1, maxT - minT)));
      const ex = padL + ratio * (nowX - padL);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Bubble ₹20 above entry dot
      const lbl = `₹${Math.round(tr.stake)}`;
      ctx.font = '800 10px Inter, system-ui, sans-serif';
      const bw = ctx.measureText(lbl).width + 12;
      const bx = Math.max(padL, Math.min(w - padR - bw, ex - bw / 2));
      const by = Math.max(4, ey - 26);
      roundRect(ctx, bx, by, bw, 18, 9);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, bx + bw / 2, by + 12.5);
    }

    // Current price horizontal line + glowing dot + right pill
    const cy = toY(curPrice);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, cy);
    ctx.lineTo(w - padR + 4, cy);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(nowX, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(nowX, cy, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Right axis live price pill
    const pillTxt = fmtPrice(curPrice, a);
    const pw = padR - 4;
    const py = Math.max(4, Math.min(h - 22, cy - 10));
    roundRect(ctx, w - padR + 2, py, pw, 20, 10);
    ctx.fillStyle = '#0d1629';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '800 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pillTxt, w - padR + 2 + pw / 2, py + 13.5);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawResultCanvas(canvas, tr) {
    const a = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 310;
    const h = rect.height || 130;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pts = tr.snapshot || [];
    if (pts.length < 2) return;
    let minP = Math.min(tr.openPrice, tr.closePrice);
    let maxP = Math.max(tr.openPrice, tr.closePrice);
    for (const p of pts) {
      if (p.p < minP) minP = p.p;
      if (p.p > maxP) maxP = p.p;
    }
    const sp = Math.max(a.vol * 2, maxP - minP);
    minP -= sp * 0.2;
    maxP += sp * 0.2;
    const padL = 12;
    const padR = 58;
    const padT = 18;
    const padB = 18;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const toY = (v) => padT + (1 - (v - minP) / (maxP - minP)) * plotH;
    const toX = (i) => padL + (i / (pts.length - 1)) * plotW;

    // Entry horizontal line
    const ey = toY(tr.openPrice);
    ctx.strokeStyle = 'rgba(22, 199, 124, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, ey);
    ctx.lineTo(w - padR + 4, ey);
    ctx.stroke();

    // Closing vertical orange flag line
    const cx = toX(pts.length - 1);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, h - 6);
    ctx.stroke();

    // Price path
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(toX(i), toY(p.p)) : ctx.lineTo(toX(i), toY(p.p))));
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Entry bubble
    const ex = toX(Math.floor(pts.length * 0.14));
    roundRect(ctx, ex - 20, Math.max(2, ey - 22), 42, 16, 8);
    ctx.fillStyle = tr.won ? '#16c77c' : '#16c77c';
    ctx.fill();
    ctx.fillStyle = '#06140c';
    ctx.font = '800 9.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`₹${tr.stake.toFixed(0)}`, ex + 1, Math.max(2, ey - 22) + 11.5);

    // Price pills on right
    roundRect(ctx, w - padR + 3, ey - 9, padR - 6, 17, 6);
    ctx.fillStyle = '#16c77c';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 9px Inter, system-ui, sans-serif';
    ctx.fillText(fmtPrice(tr.openPrice, a), w - padR + 3 + (padR - 6) / 2, ey + 3);

    const clY = Math.max(2, Math.min(h - 19, toY(tr.closePrice) - 9));
    roundRect(ctx, w - padR + 3, clY, padR - 6, 17, 6);
    ctx.fillStyle = '#0d1629';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(fmtPrice(tr.closePrice, a), w - padR + 3 + (padR - 6) / 2, clY + 12);
  }

  function startLoop() {
    stopLoop();
    tickTimer = setInterval(stepAllFeeds, 450);
    const frame = () => {
      drawChart();
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function executeTrade(dir) {
    const a = ASSETS[assetIdx];
    const d = DURATIONS[durIdx];
    const stake = Math.max(10, Math.min(100000, Math.round(Number(invest) || 20)));
    const f = getFeed(a);
    const openPrice = f.ticks[f.ticks.length - 1].p;
    const now = Date.now();
    const res = TP.API.debitArcadeBet({
      game: 'trade',
      title: `${a.name} ${dir.toUpperCase()}`,
      detail: `${d.label} @ ${fmtPrice(openPrice, a)}`,
      stake
    });
    if (!res || !res.ok) {
      TP.UI.showToast((res && res.msg) || 'Insufficient virtual balance.', 'error');
      return;
    }
    TP.Sound.coin();
    activeTrades.unshift({
      betId: res.bet.id,
      tradeId: String(4101798700000000 + Math.floor(secureRand() * 99999999)),
      assetId: a.id,
      assetName: a.name,
      assetShort: a.short,
      pct: a.pct,
      dir,
      stake,
      durSec: d.sec,
      durLabel: d.label,
      openPrice,
      openAt: now,
      closeAt: now + d.sec * 1000
    });
    pendingSheet = null;
    updateBalanceUI();
    updateTradesBadge();
    renderOverlays();
    TP.UI.showToast(`${dir.toUpperCase()} ₹${stake} opened @ ${fmtPrice(openPrice, a)}`, 'success');
  }

  function openConfirm(dir) {
    if (oneClick) {
      executeTrade(dir);
      return;
    }
    const a = ASSETS[assetIdx];
    const f = getFeed(a);
    pendingSheet = {
      dir,
      price: f.ticks[f.ticks.length - 1].p,
      timeStr: fmtTime(Date.now())
    };
    renderOverlays();
  }

  function renderOverlays() {
    if (!rootEl) return;
    const host = rootEl.querySelector('#trOverlays');
    if (!host) return;
    host.innerHTML = '';

    if (pendingSheet) {
      const a = ASSETS[assetIdx];
      const d = DURATIONS[durIdx];
      const stake = Math.max(10, Math.min(100000, Math.round(Number(invest) || 20)));
      const profit = Math.round(stake * (a.pct / 100) * 100) / 100;
      const total = Math.round((stake + profit) * 100) / 100;
      const isCall = pendingSheet.dir === 'call';
      host.innerHTML = `
        <div class="tr-backdrop" id="trSheetBg">
          <div class="tr-sheet" role="dialog" aria-modal="true">
            <div class="tr-handle"></div>
            <div class="tr-sheet-head">
              <span>${TP.Fmt.esc(a.name)}</span>
              <span class="tr-dir-tag ${pendingSheet.dir}">${isCall ? 'CALL ↗' : 'PUT ↘'}</span>
            </div>
            <div class="tr-srow"><span>Current Price</span><strong>${fmtPrice(pendingSheet.price, a)}</strong></div>
            <div class="tr-srow"><span>Duration</span><strong>${d.label}</strong></div>
            <div class="tr-srow"><span>Current Time</span><strong>${pendingSheet.timeStr}</strong></div>
            <div class="tr-srow"><span>Investment Amount</span><strong>${TP.Fmt.money(stake)}</strong></div>
            <div class="tr-srow"><span>Profitability</span><strong class="green">${a.pct.toFixed(2)}% (${TP.Fmt.money(total)})</strong></div>
            <div class="tr-snote">
              The income will amount to <b>+${TP.Fmt.money(total)}</b><br>
              If after ${d.label} the price rate is ${isCall ? 'above' : 'below'} <strong>${fmtPrice(pendingSheet.price, a)}</strong>
            </div>
            <button type="button" class="tr-confirm-btn ${pendingSheet.dir}" id="trConfirmBtn">Confirm ${TP.Fmt.money(stake)}</button>
          </div>
        </div>
      `;
      host.querySelector('#trSheetBg').addEventListener('click', (e) => {
        if (e.target.id === 'trSheetBg') { pendingSheet = null; renderOverlays(); }
      });
      host.querySelector('#trConfirmBtn').addEventListener('click', () => executeTrade(pendingSheet.dir));
      return;
    }

    if (resultModal) {
      const tr = resultModal;
      const a = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
      const cls = tr.won ? 'win' : (tr.push ? '' : 'loss');
      host.innerHTML = `
        <div class="tr-backdrop center" id="trResBg">
          <div class="tr-modal" role="dialog" aria-modal="true">
            <div class="tr-modal-head">
              <div class="tr-asset-left">
                <div class="tr-asset-ico">${a.short}</div>
                <strong>${TP.Fmt.esc(tr.assetName)}</strong>
              </div>
              <button type="button" id="trResCloseX" style="font-size:18px;color:#94a3b8;padding:2px 6px">✕</button>
            </div>
            <canvas class="tr-res-canvas" id="trResCanvas"></canvas>
            <div class="tr-res-dur">Duration · ${tr.durLabel}</div>
            <div class="tr-res-4">
              <div><span>Investment</span><strong>${TP.Fmt.money(tr.stake)}</strong></div>
              <div><span>Profit</span><strong class="${cls}">${tr.profit >= 0 ? '+' : ''}${TP.Fmt.money(tr.profit)}</strong></div>
              <div><span>Profit(%)</span><strong class="${cls}">${tr.profitPct}%</strong></div>
              <div><span>Income</span><strong>+${TP.Fmt.money(tr.income)}</strong></div>
            </div>
            <div class="tr-dot-row"><span>Opening price</span><i></i><strong>${fmtPrice(tr.openPrice, a)}</strong></div>
            <div class="tr-dot-row"><span>Closing price</span><i></i><strong>${fmtPrice(tr.closePrice, a)}</strong></div>
            <div class="tr-dot-row"><span>Opening Time</span><i></i><strong>${fmtTime(tr.openAt, true)}</strong></div>
            <div class="tr-dot-row"><span>Closing Time</span><i></i><strong>${fmtTime(tr.closeAt, true)}</strong></div>
            <div class="tr-dot-row"><span>Status</span><i></i><strong>${tr.status}</strong></div>
            <div class="tr-dot-row"><span>Trade ID</span><i></i><strong>${tr.tradeId}</strong></div>
            <label class="tr-dontshow"><input type="checkbox" id="trHideChk" ${hideResultToday ? 'checked' : ''}> Don't show trade results again today.</label>
            <button type="button" class="tr-modal-close" id="trResCloseBtn">Close</button>
          </div>
        </div>
      `;
      const resCanvas = host.querySelector('#trResCanvas');
      if (resCanvas) requestAnimationFrame(() => drawResultCanvas(resCanvas, tr));
      const closeModal = () => {
        const chk = host.querySelector('#trHideChk');
        if (chk && chk.checked) {
          hideResultToday = true;
          try { localStorage.setItem('tp_trade_hide_res', new Date().toISOString().slice(0, 10)); } catch { /* */ }
        }
        resultModal = null;
        renderOverlays();
      };
      host.querySelector('#trResCloseX').addEventListener('click', closeModal);
      host.querySelector('#trResCloseBtn').addEventListener('click', closeModal);
      host.querySelector('#trResBg').addEventListener('click', (e) => {
        if (e.target.id === 'trResBg') closeModal();
      });
    }
  }

  function updateActiveTimers() {
    if (!rootEl || viewTab !== 'trades') return;
    const now = Date.now();
    for (const tr of activeTrades) {
      const a = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
      const f = getFeed(a);
      const cur = f.ticks[f.ticks.length - 1].p;
      const left = Math.max(0, (tr.closeAt - now) / 1000);
      const frac = Math.max(0, Math.min(1, left / tr.durSec));
      const tEl = rootEl.querySelector(`[data-tr-time="${tr.betId}"]`);
      const pEl = rootEl.querySelector(`[data-tr-cur="${tr.betId}"]`);
      const rEl = rootEl.querySelector(`[data-tr-ring="${tr.betId}"]`);
      if (tEl) tEl.textContent = fmtCountdown(left);
      if (pEl) pEl.textContent = fmtPrice(cur, a);
      if (rEl) rEl.setAttribute('stroke-dashoffset', String(Math.round(125.6 * (1 - frac))));
    }
  }

  function renderTradesList() {
    if (!rootEl) return;
    const box = rootEl.querySelector('#trMainBody');
    if (!box) return;
    const now = Date.now();
    const activeHtml = activeTrades.length ? activeTrades.map((tr) => {
      const a = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
      const cur = getFeed(a).ticks.slice(-1)[0].p;
      const left = Math.max(0, (tr.closeAt - now) / 1000);
      const frac = Math.max(0, Math.min(1, left / tr.durSec));
      const dashOff = Math.round(125.6 * (1 - frac));
      return `
        <div class="tr-tcard">
          <div class="tr-tcard-head">
            <div class="tr-tcard-name">
              <div class="tr-asset-ico">${a.short}</div>
              <div>
                <div>${TP.Fmt.esc(tr.assetName)}</div>
                <span class="tr-tcard-badge">${tr.pct}%</span>
              </div>
            </div>
            <div class="tr-tcard-amt" style="color:${tr.dir === 'call' ? '#16c77c' : '#f06538'}">
              <small>Investment Amount</small>
              ${tr.dir === 'call' ? '↗' : '↘'} ${TP.Fmt.money(tr.stake)}
            </div>
          </div>
          <div class="tr-tcard-grid">
            <div class="tr-kv"><span>Opening price</span><strong>${fmtPrice(tr.openPrice, a)}</strong><span style="margin-top:4px">Current Price</span><strong data-tr-cur="${tr.betId}">${fmtPrice(cur, a)}</strong></div>
            <div class="tr-kv"><span>Opening Time</span><strong>${fmtTime(tr.openAt, true)}</strong><span style="margin-top:4px">Duration</span><strong>${tr.durLabel}</strong></div>
            <div class="tr-ring-wrap">
              <svg width="48" height="48" viewBox="0 0 48 48">
                <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="3"/>
                <circle data-tr-ring="${tr.betId}" cx="24" cy="24" r="20" fill="none" stroke="#16c77c" stroke-width="3" stroke-linecap="round" stroke-dasharray="125.6" stroke-dashoffset="${dashOff}" transform="rotate(-90 24 24)"/>
              </svg>
              <span data-tr-time="${tr.betId}">${fmtCountdown(left)}</span>
            </div>
          </div>
        </div>
      `;
    }).join('') : '<div class="tr-tcard" style="text-align:center;color:#8fa0cc;font-size:12px">No active trades right now.</div>';

    const histHtml = closedTrades.length ? closedTrades.map((tr) => {
      const a = ASSETS.find((x) => x.id === tr.assetId) || ASSETS[0];
      const cls = tr.won ? 'win' : (tr.push ? '' : 'loss');
      return `
        <div class="tr-tcard">
          <div class="tr-tcard-head">
            <div class="tr-tcard-name">
              <div class="tr-asset-ico">${a.short}</div>
              <div>
                <div>${TP.Fmt.esc(tr.assetName)}</div>
                <span class="tr-tcard-badge">${tr.pct}%</span>
              </div>
            </div>
            <div class="tr-tcard-amt" style="color:${tr.dir === 'call' ? '#16c77c' : '#f06538'}">
              <small>Investment Amount</small>
              ${tr.dir === 'call' ? '↗' : '↘'} ${TP.Fmt.money(tr.stake)}
            </div>
          </div>
          <div class="tr-tcard-grid" style="grid-template-columns:1fr 1fr 1fr">
            <div class="tr-kv"><span>Opening price</span><strong>${fmtPrice(tr.openPrice, a)}</strong><span style="margin-top:4px">Closing price</span><strong>${fmtPrice(tr.closePrice, a)}</strong></div>
            <div class="tr-kv"><span>Opening Time</span><strong>${fmtTime(tr.openAt, true)}</strong><span style="margin-top:4px">Closing Time</span><strong>${fmtTime(tr.closeAt, true)}</strong></div>
            <div class="tr-kv" style="text-align:right"><span>Profit</span><strong class="${cls}">${tr.profit >= 0 ? '+' : ''}${TP.Fmt.money(tr.profit)}</strong><span style="margin-top:4px">Income</span><strong>${TP.Fmt.money(tr.income)}</strong></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#8fa0cc;border-top:1px solid rgba(255,255,255,0.06);padding-top:6px">
            <span>${tr.status}</span>
            <strong style="color:#cbd5e1;font-variant-numeric:tabular-nums">ID ${tr.tradeId}</strong>
          </div>
        </div>
      `;
    }).join('') : '<div class="tr-tcard" style="text-align:center;color:#8fa0cc;font-size:12px">No closed trades yet this session.</div>';

    box.innerHTML = `
      <div class="tr-trades-view">
        <div class="tr-sec-title">Active (${activeTrades.length})</div>
        ${activeHtml}
        <div class="tr-sec-title" style="margin-top:6px">History (${closedTrades.length})</div>
        ${histHtml}
      </div>
    `;
  }

  function renderChartBody() {
    const a = ASSETS[assetIdx];
    const d = DURATIONS[durIdx];
    const f = getFeed(a);
    const cur = f.ticks[f.ticks.length - 1].p;
    const profit = Math.round(invest * (a.pct / 100) * 100) / 100;
    const expected = Math.round((invest + profit) * 100) / 100;
    const box = rootEl.querySelector('#trMainBody');
    if (!box) return;
    box.innerHTML = `
      <div class="tr-asset-bar">
        <div class="tr-asset-pick">
          <div class="tr-asset-left" style="flex:1">
            <div class="tr-asset-ico">${a.short}</div>
            <select class="tr-asset-select" id="trAssetSel" aria-label="Select Asset">
              ${ASSETS.map((x, idx) => `<option value="${idx}" ${idx === assetIdx ? 'selected' : ''}>${TP.Fmt.esc(x.name)}</option>`).join('')}
            </select>
          </div>
          <span class="tr-asset-pct">${a.pct}%</span>
        </div>
        <div class="tr-ctypes">
          <button type="button" class="tr-ctype${chartType === 'line' ? ' active' : ''}" data-ct="line" title="Line">ms</button>
          <button type="button" class="tr-ctype${chartType === 'candles' ? ' active' : ''}" data-ct="candles" title="Candles">
            <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 3v12M13 3v12"/><rect x="3" y="6" width="4" height="6" fill="currentColor"/><rect x="11" y="5" width="4" height="7"/></svg>
          </button>
          <button type="button" class="tr-ctype${chartType === 'area' ? ' active' : ''}" data-ct="area" title="Area">
            <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 14L6 9l4 3 6-7v9H2z" fill="currentColor" fill-opacity="0.25"/></svg>
          </button>
        </div>
      </div>

      <div class="tr-info-row">
        <span>EXPECTED PROFIT <strong id="trExpProfit">+${TP.Fmt.money(expected)} (${a.pct}%)</strong></span>
        <span class="tr-live-pill"><i></i><span id="trLivePrice">${fmtPrice(cur, a)}</span></span>
      </div>

      <div class="tr-stage">
        <canvas class="tr-canvas" id="trCanvas"></canvas>
        <div class="tr-sent">
          <span class="tr-sent-top" id="trSentTop">${sentimentPut}%</span>
          <div class="tr-sent-red" id="trSentRed" style="height:${sentimentPut}%"></div>
          <div class="tr-sent-grn"></div>
          <span class="tr-sent-bot" id="trSentBot">${100 - sentimentPut}%</span>
        </div>
      </div>

      <div class="tr-deck">
        <div class="tr-ctrl-row">
          <div class="tr-ctrl-box">
            <span class="tr-ctrl-lbl">Invest</span>
            <div class="tr-stepper">
              <button type="button" class="tr-step-btn" id="trInvMinus">−</button>
              <input class="tr-step-val" id="trInvVal" type="number" inputmode="numeric" min="10" max="100000" value="${invest}">
              <button type="button" class="tr-step-btn" id="trInvPlus">+</button>
            </div>
          </div>
          <div class="tr-ctrl-box">
            <span class="tr-ctrl-lbl">Time</span>
            <div class="tr-stepper">
              <button type="button" class="tr-step-btn" id="trDurMinus">−</button>
              <span class="tr-step-val" id="trDurVal">${d.label}</span>
              <button type="button" class="tr-step-btn" id="trDurPlus">+</button>
            </div>
          </div>
          <div class="tr-ctrl-box">
            <span class="tr-ctrl-lbl">Buy in one click</span>
            <button type="button" class="tr-toggle${oneClick ? ' on' : ''}" id="trOneClick" aria-pressed="${oneClick}"><i></i></button>
          </div>
        </div>

        <div class="tr-actions">
          <button type="button" class="tr-act-btn put" id="trPutBtn">
            <span class="tr-act-main">PUT ↘</span>
            <span class="tr-act-sub"><b>${a.pct}% of profit</b>if rate falls after ${d.label}</span>
          </button>
          <button type="button" class="tr-act-btn call" id="trCallBtn">
            <span class="tr-act-sub"><b>${a.pct}% of profit</b>if rate rises after ${d.label}</span>
            <span class="tr-act-main">↗ CALL</span>
          </button>
        </div>
      </div>
    `;

    const refreshExp = () => {
      const val = Math.max(10, Math.min(100000, Math.round(Number(invest) || 20)));
      const tot = Math.round((val + val * (a.pct / 100)) * 100) / 100;
      const el = rootEl.querySelector('#trExpProfit');
      if (el) el.textContent = `+${TP.Fmt.money(tot)} (${a.pct}%)`;
    };

    box.querySelector('#trAssetSel').addEventListener('change', (e) => {
      assetIdx = Number(e.target.value) || 0;
      renderChartBody();
    });
    box.querySelectorAll('[data-ct]').forEach((b) => {
      b.addEventListener('click', () => {
        chartType = b.dataset.ct;
        renderChartBody();
      });
    });

    const invInput = box.querySelector('#trInvVal');
    const stepInv = (delta) => {
      invest = Math.max(10, Math.min(100000, invest + delta));
      invInput.value = String(invest);
      refreshExp();
    };
    box.querySelector('#trInvMinus').addEventListener('click', () => stepInv(invest >= 100 ? -50 : -10));
    box.querySelector('#trInvPlus').addEventListener('click', () => stepInv(invest >= 100 ? 50 : 10));
    invInput.addEventListener('change', () => {
      invest = Math.max(10, Math.min(100000, Math.round(Number(invInput.value) || 20)));
      invInput.value = String(invest);
      refreshExp();
    });

    box.querySelector('#trDurMinus').addEventListener('click', () => {
      durIdx = Math.max(0, durIdx - 1);
      renderChartBody();
    });
    box.querySelector('#trDurPlus').addEventListener('click', () => {
      durIdx = Math.min(DURATIONS.length - 1, durIdx + 1);
      renderChartBody();
    });

    box.querySelector('#trOneClick').addEventListener('click', () => {
      oneClick = !oneClick;
      const tg = box.querySelector('#trOneClick');
      tg.classList.toggle('on', oneClick);
      tg.setAttribute('aria-pressed', String(oneClick));
    });

    box.querySelector('#trPutBtn').addEventListener('click', () => openConfirm('put'));
    box.querySelector('#trCallBtn').addEventListener('click', () => openConfirm('call'));
  }

  function render(root) {
    rootEl = root;
    viewTab = 'chart';
    pendingSheet = null;
    resultModal = null;

    root.innerHTML = `
      <div class="tr-screen">
        <header class="tr-topbar">
          <button type="button" class="tr-back" id="trBackBtn" aria-label="Back">‹</button>
          <div class="tr-bal-wrap">
            <span class="tr-bal-tag">Demo Balance · Trade Chart</span>
            <span class="tr-bal" id="trBal">${TP.Fmt.money(TP.API.getUser().balance)}</span>
          </div>
          <button type="button" class="tr-tab-btn" id="trTabBtn"><span>Trades</span></button>
        </header>
        <div id="trMainBody" style="display:flex;flex-direction:column;flex:1 1 0;min-height:0;overflow:hidden"></div>
        <div id="trOverlays"></div>
      </div>
    `;

    const mainBody = root.querySelector('#trMainBody');
    root.querySelector('#trBackBtn').addEventListener('click', () => {
      location.hash = '#home';
    });
    root.querySelector('#trTabBtn').addEventListener('click', () => {
      viewTab = viewTab === 'chart' ? 'trades' : 'chart';
      updateTradesBadge();
      if (viewTab === 'chart') {
        if (mainBody) mainBody.style.overflow = 'hidden';
        renderChartBody();
      } else {
        if (mainBody) mainBody.style.overflowY = 'auto';
        renderTradesList();
      }
    });

    updateTradesBadge();
    renderChartBody();
    startLoop();
  }

  function unmount() {
    stopLoop();
    rootEl = null;
  }

  return { render, unmount, ASSETS, DURATIONS };
})();
