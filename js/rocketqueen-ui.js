/* =====================================================================
   TirangaPlay · Rocket Queen — Sunset Space Crash Game
   Independent UTC clock-synced seed (rq_sync_v1) + fair Web Crypto RNG
   P(crash >= m) = 0.97 / m, 3% instant bust at 1.00x.
   Real money gaming · 18+ only.
   ===================================================================== */
window.TP = window.TP || {};

TP.RocketQueenUI = (function () {
  const WAIT_MS = 5000;
  const CRASH_MS = 2600;
  const GROWTH_RATE = 0.21;
  const MAX_MULT = 1000;
  const EPOCH_MS = 600000;

  let mountedRoot = null;
  let raf = null;
  let phase = 'waiting';
  let phaseStartMs = 0;
  let flyingAtMs = 0;
  let roundId = 0;
  let crashPoint = 1.00;
  let curMult = 1.00;
  let commitHash = '';
  let historyCache = [];
  let lastHandledRoundId = 0;
  let lastCrashRoundId = 0;

  const panels = [
    { idx: 0, stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0 },
    { idx: 1, stake: 10, autoPlay: false, autoCashOn: false, autoCashAt: 2.00, state: 'idle', betId: null, betRoundId: 0, activeStake: 0, queuedStake: 0 }
  ];

  // Preload user-attached Rocket Queen cutout sprite (guarded for headless Node tests)
  let heroImg = null;
  if (typeof Image !== 'undefined') {
    heroImg = new Image();
    heroImg.src = 'assets/rocket-queen-hero.png?v=20261231h';
  }

  function multAtElapsed(elapsedMs) {
    const sec = Math.max(0, Number(elapsedMs) || 0) / 1000;
    return Math.max(1.00, Math.floor(Math.exp(sec * GROWTH_RATE) * 100) / 100);
  }
  function durationForCrash(cp) {
    const v = Number(cp) || 1.00;
    if (v <= 1.00) return 0;
    return Math.ceil((Math.log(v) / GROWTH_RATE) * 1000);
  }
  function pillClass(v) {
    if (v >= 10) return 'high';
    if (v >= 2) return 'mid';
    return 'low';
  }

  function seededU(seedStr) {
    const h = TP.RNG.hash32(seedStr);
    const t = Math.imul(h ^ (h >>> 15), 2246822507);
    const u = Math.imul(t ^ (t >>> 13), 3266489909);
    return ((u ^ (u >>> 16)) >>> 0) / 4294967296;
  }
  function seededCrash(epochId, seq) {
    const u = seededU(`rq_sync_v1:${epochId}:${seq}`);
    if (u < 0.03) return 1.00;
    const m = Math.floor((0.97 / Math.max(0.0009, 1 - u)) * 100) / 100;
    return Math.max(1.01, Math.min(MAX_MULT, m));
  }
  function computeEpochHistory(epochId) {
    const arr = [];
    let t = 0;
    let seq = 0;
    while (t < EPOCH_MS && seq < 120) {
      const cp = seededCrash(epochId, seq);
      arr.push(cp);
      t += WAIT_MS + durationForCrash(cp) + CRASH_MS;
      seq++;
    }
    return arr;
  }
  function getClockSnapshot(nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const epochId = Math.floor(now / EPOCH_MS);
    const epochStart = epochId * EPOCH_MS;
    const inEpoch = now - epochStart;
    let t = 0;
    let seq = 0;
    const histCur = [];
    let cur = null;

    while (seq < 150) {
      const cp = seededCrash(epochId, seq);
      const flyDur = durationForCrash(cp);
      const total = WAIT_MS + flyDur + CRASH_MS;
      const rid = epochId * 100 + seq;
      if (inEpoch < t + total) {
        const off = inEpoch - t;
        let ph = 'waiting';
        let phStart = epochStart + t;
        const flyStart = epochStart + t + WAIT_MS;
        if (off >= WAIT_MS && off < WAIT_MS + flyDur) {
          ph = 'flying';
          phStart = flyStart;
        } else if (off >= WAIT_MS + flyDur) {
          ph = 'crashed';
          phStart = flyStart + flyDur;
        }
        cur = {
          roundId: rid,
          phase: ph,
          phaseStartMs: phStart,
          flyingAtMs: flyStart,
          crashPoint: cp,
          commitHash: TP.RNG.fakeHash(`rq_preview:${rid}:${cp.toFixed(2)}`)
        };
        if (ph === 'crashed') histCur.unshift(cp);
        break;
      }
      histCur.unshift(cp);
      t += total;
      seq++;
    }

    let hist = histCur;
    if (hist.length < 24) {
      const prev = computeEpochHistory(epochId - 1).reverse();
      hist = hist.concat(prev);
    }
    return { cur, history: hist.slice(0, 30) };
  }

  function showWinBanner(mult, payout) {
    let stack = document.getElementById('rqWinStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'rqWinStack';
      stack.className = 'rq-win-stack';
      document.body.appendChild(stack);
    }
    const el = document.createElement('div');
    el.className = 'rq-win-banner';
    el.innerHTML = `
      <div class="rq-wb-left">
        <small>Rocket Queen Cashed Out!</small>
        <strong>${mult.toFixed(2)}×</strong>
      </div>
      <div class="rq-wb-pill">
        <strong>+${TP.Fmt.money(payout)}</strong>
        <small>Balance</small>
      </div>
    `;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { el.remove(); }, 280);
    }, 2400);
  }

  function updateWalletEls() {
    if (!mountedRoot) return;
    const money = TP.Fmt.money(TP.API.getUser().balance);
    mountedRoot.querySelectorAll('[data-bal]').forEach(el => { el.textContent = money; });
    renderFeed();
  }

  function refreshPanelUI(p) {
    if (!mountedRoot) return;
    const card = mountedRoot.querySelector(`[data-rq-panel="${p.idx}"]`);
    if (!card) return;
    const inp = card.querySelector('.rq-stake-inp');
    if (inp && document.activeElement !== inp) inp.value = p.stake.toFixed(2);
    const autoPlayEl = card.querySelector('.rq-autoplay-chk');
    if (autoPlayEl) autoPlayEl.checked = p.autoPlay;
    const autoCashEl = card.querySelector('.rq-autocash-chk');
    if (autoCashEl) autoCashEl.checked = p.autoCashOn;
    const autoValEl = card.querySelector('.rq-autocash-inp');
    if (autoValEl && document.activeElement !== autoValEl) autoValEl.value = p.autoCashAt.toFixed(2);

    const cta = card.querySelector('.rq-cta');
    if (!cta) return;
    cta.className = 'rq-cta lj-act-btn';
    cta.disabled = false;
    if (p.state === 'active' && phase === 'flying') {
      const pot = Math.round(p.activeStake * curMult * 100) / 100;
      cta.classList.add('state-active');
      cta.innerHTML = `<span class="rq-cta-amt">${TP.Fmt.money(pot)}</span><span class="rq-cta-sub">WITHDRAW</span>`;
    } else if (p.state === 'queued' || (p.state === 'active' && phase === 'waiting')) {
      cta.classList.add('state-waiting');
      cta.innerHTML = `<span>CANCEL</span>`;
    } else {
      cta.classList.add('state-idle');
      cta.innerHTML = `<span>BET</span>`;
    }
  }

  function renderPillsStrip() {
    if (!mountedRoot) return;
    const box = mountedRoot.querySelector('#rqPills');
    if (!box) return;
    const livePill = phase === 'flying' || phase === 'waiting'
      ? '<span class="rq-pill live">?</span>'
      : '';
    mountedRoot.querySelector('#rqRoundId').textContent = 'Round ID: ' + roundId;
    mountedRoot.querySelector('#rqDrawerGrid').innerHTML = historyHTML();
    box.innerHTML = livePill + historyCache.slice(0, 12).map((v) =>
      `<span class="rq-pill ${pillClass(v)}">${v.toFixed(2)}x</span>`
    ).join('');
  }

  function tryPlaceBet(p, forCurrentRound) {
    const stake = Math.max(10, Math.min(100000, Math.round(Number(p.stake) * 100) / 100));
    p.stake = stake;
    const targetRid = forCurrentRound ? roundId : roundId + 1;
    const res = TP.API.createRocketQueenBet({ roundId: targetRid, stake, panel: p.idx + 1 });
    if (!res.ok) {
      if (p.autoPlay) p.autoPlay = false;
      TP.UI.toast(res.msg, 'error');
      refreshPanelUI(p);
      return false;
    }
    p.betId = res.bet.id;
    p.betRoundId = targetRid;
    if (forCurrentRound) {
      p.state = 'active';
      p.activeStake = stake;
      p.queuedStake = 0;
    } else {
      p.state = 'queued';
      p.queuedStake = stake;
      p.activeStake = 0;
    }
    updateWalletEls();
    refreshPanelUI(p);
    return true;
  }

  function cancelBetPanel(p) {
    if (!p.betId) return;
    TP.API.refundRocketQueenBet(p.betId);
    p.betId = null;
    p.betRoundId = 0;
    p.queuedStake = 0;
    p.activeStake = 0;
    p.state = 'idle';
    TP.UI.toast('Bet cancelled & refunded.', 'info');
    updateWalletEls();
    refreshPanelUI(p);
  }

  function cashOutPanel(p) {
    if (p.state !== 'active' || phase !== 'flying' || !p.betId) return;
    const mult = curMult;
    const pay = Math.round(p.activeStake * mult * 100) / 100;
    TP.API.settleRocketQueenBet(p.betId, pay, null, mult);
    p.betId = null;
    p.betRoundId = 0;
    p.activeStake = 0;
    p.state = 'idle';
    TP.Sound.cashout();
    showWinBanner(mult, pay);
    updateWalletEls();
    refreshPanelUI(p);
  }

  function drawSparkle(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(255, 229, 77, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSunsetScene(ctx, w, h, nowMs) {
    const t = nowMs / 1000;
    // Soft translucent sunset cloud bands
    ctx.save();
    const shift = (t * 14) % (w + 180);
    ctx.fillStyle = 'rgba(255, 198, 92, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.22 - shift * 0.2, h * 0.62, w * 0.56, h * 0.72);
    ctx.quadraticCurveTo(w * 0.85, h * 0.79, w, h * 0.52);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 130, 48, 0.20)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.34, h * 0.84, w * 0.72, h * 0.68);
    ctx.quadraticCurveTo(w * 0.92, h * 0.60, w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle upper purple streak
    ctx.fillStyle = 'rgba(134, 25, 224, 0.22)';
    ctx.beginPath();
    ctx.ellipse(w * 0.66 - (t * 18) % (w * 0.5), h * 0.24, w * 0.26, 20, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling diamond sparkles
    drawSparkle(ctx, w * 0.12, h * 0.20, 6 + Math.sin(t * 2.5) * 1.4, 0.85);
    drawSparkle(ctx, w * 0.87, h * 0.14, 5 + Math.cos(t * 2.1) * 1.2, 0.75);
    drawSparkle(ctx, w * 0.79, h * 0.83, 6.5 + Math.sin(t * 3.1) * 1.4, 0.85);
    drawSparkle(ctx, w * 0.28, h * 0.76, 4.5 + Math.cos(t * 2.8) * 1.0, 0.65);
    ctx.restore();
  }

  // Local coordinates follow the 420 x 395 source artwork. Keep the
  // exhaust attached to the engine through banking and acceleration.
  function drawExhaust(ctx, t, boost) {
    ctx.save();
    ctx.translate(97, 307);
    ctx.rotate(-0.47);
    ctx.scale(1 + boost * 0.55, 1);
    const glow = ctx.createRadialGradient(-51, 0, 0, -51, 0, 100);
    glow.addColorStop(0, 'rgba(255,245,111,.88)');
    glow.addColorStop(1, 'rgba(255,141,21,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-151, -100, 200, 200);
    for (const [length, radius, color] of [[165,29,'#ff962a'],[148,22,'#ffdf50'],[114,14,'#fffbb4'],[68,10,'#fff']]) {
      ctx.beginPath();
      for (const side of [1,-1]) {
        for (let i = 0; i <= 36; i++) {
          const u = side === 1 ? i / 36 : 1 - i / 36;
          const wave = 12 * u - 17 * t;
          const x = -u * length * (1 + 0.09 * Math.sin(t * 21));
          const y = u * (11 * Math.sin(wave) + 5 * Math.sin(2 * wave));
          const width = radius * Math.pow(1 - u, 0.73) * (1 + 0.21 * Math.sin(wave * 1.7));
          ctx.lineTo(x, y + width * side);
        }
      }
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.fillStyle = '#fff9bd';
    for (let i = 0; i < 9; i++) {
      const u = (t * (1.6 + i * 0.07) + i * 0.37) % 1;
      ctx.globalAlpha = 1 - u;
      ctx.beginPath();
      ctx.ellipse(-65 - 181 * u, Math.sin(i * 9 + u * 4) * (16 + u * 28), 9 - 6 * u, 3 - 2 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Relative displacement of a damped mass on a moving base. Analytic
  // response keeps the same pose after a dropped frame or a late join.
  const bumps = [[8.1, 8, 0], [12.6, 3.4, 1.7], [16.4, 1.5, 0.8]];
  function response(t, natural, damping) {
    let displacement = 0;
    for (const [frequency, amplitude, phase] of bumps) {
      const angle = frequency * t + phase;
      if (!natural) {
        displacement += amplitude * Math.sin(angle);
        continue;
      }
      const r = frequency / natural;
      const k = 1 - r * r, d = 2 * damping * r;
      displacement += amplitude * r * r * (k * Math.sin(angle) - d * Math.cos(angle)) / (k * k + d * d);
    }
    return displacement;
  }

  let riderRig;
  function makeRiderRig() {
    const surface = document.createElement('canvas');
    surface.width = 420;
    surface.height = 419;
    const g = surface.getContext('2d', { willReadFrequently: true });
    g.drawImage(heroImg, 0, 24, 420, 395);
    const source = new Uint32Array(g.getImageData(0, 0, 420, 419).data.buffer);
    // Only skin the rider. The engine and nose retain the original pixels.
    const tile = g.createImageData(300, 360);
    const pixels = new Uint32Array(tile.data.buffer);
    const weights = new Float32Array(pixels.length * 5);
    const clamp = n => Math.min(1, Math.max(0, n));
    const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
    for (let i = 0; i < pixels.length; i++) {
      const x = 30 + i % 300, y = Math.floor(i / 300) - 24;
      const oval = (cx, cy, rx, ry) => smooth(1 - ((x-cx)/rx)**2 - ((y-cy)/ry)**2);
      // The spine pivots at the seat. Fade to zero at the supporting wrist.
      const spine = smooth((x-30)/25) * smooth((214-y)/122) * smooth((306-x)/50 + (120-y)/50);
      weights[5*i] = spine;
      weights[5*i+1] = oval(222, 128, 43, 38);
      weights[5*i+2] = oval(208, 203, 46, 34);
      weights[5*i+3] = smooth((x-30)/22) * smooth((156-x)/98) * smooth((205-y)/52);
      weights[5*i+4] = oval(284, 286, 43, 54);
    }
    return { surface, g, source, tile, pixels, weights };
  }

  function riderFrame(t) {
    if (!riderRig) riderRig = makeRiderRig();
    const {surface, g, source, tile, pixels, weights} = riderRig;
    const lean = 0.008 * response(t, 11, 0.55);
    const lift = response(t, 13, 0.53);
    const chest = 0.84 * response(t, 14, 0.35);
    const hip = 0.75 * response(t, 16, 0.4);
    const hair = 12 + 9 * Math.sin(6*t) + response(t, 9, 0.52);
    const boot = response(t, 12, 0.48);
    // Bilinear sampling prevents stepping at subpixel displacements.
    const mask = 0x00ff00ff;
    function blend(a, b, f) {
      const rb = (((a & mask) * (256-f) + (b & mask) * f) >>> 8) & mask;
      const ga = (((a >>> 8 & mask) * (256-f) + (b >>> 8 & mask) * f) >>> 8) & mask;
      return rb | (ga << 8);
    }
    for (let i = 0, j = 0; i < pixels.length; i++, j += 5) {
      const x = 30 + i % 300, y = ((i / 300) | 0) - 24;
      const dx = weights[j] * lean * (205-y) - 0.48 * weights[j+2] * hip
        - 0.52 * weights[j+3] * hair + weights[j+4] * boot;
      const dy = weights[j] * (lift + lean * (x-209)) + weights[j+1] * chest
        + weights[j+2] * hip - weights[j+3] * hair + 0.3 * weights[j+4] * boot;
      const sx = x-dx, sy = y+24-dy;
      const a = Math.floor(sx), b = Math.floor(sy);
      const fx = (sx-a)*256 | 0, fy = (sy-b)*256 | 0;
      const p = b * 420 + a;
      pixels[i] = blend(blend(source[p],source[p+1],fx), blend(source[p+420],source[p+421],fx),fy);
    }
    g.putImageData(tile, 30, 0);
    return surface;
  }

  function drawHero(ctx, x, y, size, pitch, t, boost) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pitch);
    ctx.scale(size, size);
    ctx.translate(-224, -196);
    drawExhaust(ctx, t, boost);
    if (heroImg && heroImg.complete && heroImg.naturalWidth) {
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(420, -24);
      ctx.lineTo(420, 395);
      ctx.lineTo(100, 395);
      ctx.lineTo(121, 338);
      ctx.lineTo(84, 302);
      ctx.lineTo(83, 273);
      ctx.lineTo(0, 273);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(riderFrame(t), 0, -24);
    } else {
      ctx.fillStyle = '#ffd567';
      ctx.beginPath();
      ctx.ellipse(232, 233, 161, 46, -0.47, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderCanvas(nowMs) {
    if (!mountedRoot) return;
    const canvas = mountedRoot.querySelector('#rqCanvas');
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(200, rect.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    drawSunsetScene(ctx, w, h, reduced ? 0 : nowMs);

    const waitEl = mountedRoot.querySelector('#rqWaitOverlay');
    const multEl = mountedRoot.querySelector('#rqMultOverlay');
    const multValEl = mountedRoot.querySelector('#rqMultVal');
    const flewEl = mountedRoot.querySelector('#rqFlewLbl');
    const fillEl = mountedRoot.querySelector('#rqWaitFill');

    if (phase === 'waiting') {
      if (waitEl) waitEl.hidden = false;
      if (multEl) multEl.hidden = true;
      const remain = Math.max(0, 1 - (nowMs - phaseStartMs) / WAIT_MS);
      if (fillEl) fillEl.style.transform = `scaleX(${remain.toFixed(3)})`;
      return;
    }

    if (waitEl) waitEl.hidden = true;
    if (multEl) {
      multEl.hidden = false;
      multEl.className = `rq-mult-overlay ${phase === 'crashed' ? 'crashed' : 'flying'}`;
    }
    if (multValEl) multValEl.textContent = `x${curMult.toFixed(2)}`;
    if (flewEl) flewEl.hidden = phase !== 'crashed';

    const elapsed = Math.max(0, (phase === 'flying' ? nowMs - flyingAtMs : durationForCrash(crashPoint)));
    // Evaluate the same arc at any frame rate, including late joins.
    const u = reduced ? 1 : Math.min(1, elapsed / 650);
    const progress = 1 - (1 - u) ** 3;
    const t = reduced ? 0 : elapsed / 1000;
    const startX = 0;
    const startY = h - 2;
    const endX = w * 0.73 * progress;
    const rise = h * 0.49 * progress ** 2;
    const endY = startY - rise;
    const cpX = endX / 2;
    const cpY = startY;

    if (multValEl && multEl) {
      const flying = phase === 'flying';
      multEl.style.paddingLeft = flying ? '6%' : '';
      // Leave clearance for the ponytail while crossing the left column.
      multEl.style.transform = flying ? 'translateY(' + (-30 * (1 - u) ** 1.4) + '%)' : '';
      const digits = multValEl.textContent.length;
      multValEl.style.fontSize = flying
        ? Math.min(62, w * 0.123, w * 0.59 / digits) + 'px' : '';
    }

    // Warm sunset amber fill beneath curve
    const grad = ctx.createLinearGradient(0, endY, 0, h);
    grad.addColorStop(0, 'rgba(255, 224, 130, 0.55)');
    grad.addColorStop(0.55, 'rgba(255, 160, 42, 0.36)');
    grad.addColorStop(1, 'rgba(255, 122, 24, 0.08)');
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.lineTo(endX, h);
    ctx.lineTo(startX, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Glowing white flight curve stroke
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineCap = 'round';
    ctx.stroke();

    const exit = phase === 'crashed' ? Math.max(0, (nowMs - phaseStartMs) / 380) : 0;
    if (phase === 'crashed' && (reduced || exit >= 1 || elapsed === 0)) return;
    const size = Math.min(w / 875, h / 610);
    const drift = Math.sin(t * 3.1);
    const pitch = -0.19 * progress + 0.031 * drift - 0.14 * exit;
    const distance = exit * (0.46 + 0.52 * exit);
    const x = endX + w * (distance + 0.006 * drift);
    const y = endY - h * (distance + 0.016 * Math.sin(t * 3.1 + 0.5) * progress) + size * response(t);
    drawHero(ctx, x, y, size, pitch, t + exit * 0.38, 1 - progress + exit);
  }

  function stepClock(nowMs) {
    const snap = getClockSnapshot(nowMs);
    if (!snap.cur) return;
    const c = snap.cur;
    const prevPhase = phase;
    const prevRoundId = roundId;
    roundId = c.roundId;
    phase = c.phase;
    phaseStartMs = c.phaseStartMs;
    flyingAtMs = c.flyingAtMs;
    crashPoint = c.crashPoint;
    commitHash = c.commitHash;
    historyCache = snap.history;
    if (prevPhase !== phase || prevRoundId !== roundId) {
      TP.API.setRocketQueenHistory(historyCache);
    }

    if (phase === 'flying') {
      curMult = Math.min(crashPoint, multAtElapsed(nowMs - flyingAtMs));
      if (lastHandledRoundId !== roundId) {
        lastHandledRoundId = roundId;
        if (prevPhase === 'waiting') TP.Sound.takeoff();
        for (const p of panels) {
          if (p.state === 'queued' && p.betRoundId <= roundId) {
            p.state = 'active';
            p.activeStake = p.queuedStake;
            p.queuedStake = 0;
            refreshPanelUI(p);
          }
        }
      }
      for (const p of panels) {
        if (p.state === 'active' && p.autoCashOn && curMult >= p.autoCashAt) {
          cashOutPanel(p);
        }
      }
    } else if (phase === 'crashed') {
      curMult = crashPoint;
      if (lastCrashRoundId !== roundId) {
        lastCrashRoundId = roundId;
        TP.Sound.flewAway();
        for (const p of panels) {
          if (p.state === 'active' && p.betId) {
            TP.API.settleRocketQueenBet(p.betId, 0, crashPoint, 0);
            p.betId = null;
            p.betRoundId = 0;
            p.activeStake = 0;
            p.state = 'idle';
          }
          refreshPanelUI(p);
        }
      }
    } else {
      curMult = 1.00;
      if (prevPhase !== 'waiting') {
        for (const p of panels) {
          if (p.autoPlay && p.state === 'idle') {
            tryPlaceBet(p, true);
          }
          refreshPanelUI(p);
        }
      }
    }

    if (prevPhase !== phase || prevRoundId !== roundId) {
      renderPillsStrip();
      renderFeed();
      panels.forEach(refreshPanelUI);
    } else if (phase === 'flying') {
      panels.forEach((p) => { if (p.state === 'active') refreshPanelUI(p); });
    }
  }

  function loop(ts) {
    if (!mountedRoot) return;
    const now = TP.API.getServerNow();
    stepClock(now);
    renderCanvas(now);
    TP.FlightMusic?.sync('rocketqueen', phase, flyingAtMs, now);
    raf = requestAnimationFrame(loop);
  }

  let feedTab = 'rounds';
  function historyHTML() {
    return historyCache.map(v => `<span class="rq-pill ${pillClass(v)}">${v.toFixed(2)}x</span>`).join('');
  }

  function renderFeed() {
    const el = mountedRoot?.querySelector('#rqFeedBox');
    if (!el) return;
    mountedRoot.querySelectorAll('[data-rqst]').forEach(button => {
      const selected = button.dataset.rqst === feedTab;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    el.innerHTML = feedContent(feedTab);
  }

  function feedContent(tab) {
    const myBets = TP.API.getRocketQueenBets();
    const liveBetters = TP.CrashFeed ? TP.CrashFeed.buildRoundBetters(roundId, 'rq', 10) : [];
    const curM = phase === 'flying' ? curMult : (phase === 'crashed' ? crashPoint : 0);
    const content = tab === 'live'
      ? (liveBetters.length ? liveBetters.map((s) => {
          const cashed = curM >= s.target && phase !== 'waiting';
          const pay = cashed ? Math.round(s.stake * s.target * 100) / 100 : 0;
          return `
            <div class="rq-hrow ${cashed ? 'win' : ''}" style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <div style="display:flex;align-items:center;gap:8px">${s.avatar}<div><strong>${TP.Fmt.esc(s.name)}</strong><div class="text-xs text-muted">${TP.Fmt.money(s.stake)}</div></div></div>
              <div style="text-align:right">${cashed ? `<span class="text-green">${s.target.toFixed(2)}× · +${TP.Fmt.money(pay)}</span>` : '<span class="text-muted">—</span>'}</div>
            </div>
          `;
        }).join('') : '<div class="text-sm text-muted">No live entries.</div>')
      : tab === 'rounds'
      ? `<div class="rq-hist-grid">${historyHTML()}</div>`
      : tab === 'my'
        ? (myBets.length ? myBets.slice(0, 20).map((b) => `
            <div class="rq-hrow ${b.status}">
              <div><strong>${TP.Fmt.money(b.stake)}</strong> · #${String(b.roundId).slice(-4)}</div>
              <div>${b.status === 'win' ? `<span class="text-green">${Number(b.cashedAt).toFixed(2)}× (+${TP.Fmt.money(b.payout)})</span>` : b.status === 'loss' ? `<span class="text-red">${Number(b.crashAt || 1).toFixed(2)}× Bust</span>` : 'Live'}</div>
            </div>
          `).join('') : '<div class="text-sm text-muted">No Rocket Queen bets yet.</div>')
        : `<div class="text-sm" style="line-height:1.55;color:#cbd5e1">
            <p><strong>Rocket Queen</strong> is a clock-synced local-balance crash game using a fair curve formula: <code>P(crash ≥ m) = 0.97 / m</code> (3% instant bust at 1.00×).</p>
            <p style="margin-top:8px">Tap <strong>BET</strong> before takeoff or while flying to queue for the next round. Tap <strong>WITHDRAW</strong> before the rocket flies away to lock in your multiplier.</p>
            <p style="margin-top:8px;color:#93a2cd">Real money gaming · 18+ only.</p>
          </div>`;
    return content;
  }

  function panelHTML(p) {
    return `
      <div class="lj-panel" data-rq-panel="${p.idx}">
        <div class="lj-auto-row">
          <label class="lj-chk-label"><input type="checkbox" class="lj-chk rq-autoplay-chk"><span>Auto bet</span></label>
          <label class="lj-chk-label"><input type="checkbox" class="lj-chk rq-autocash-chk"><span>Auto withdrawal</span></label>
          <label class="lj-target-wrap">x <input type="number" class="lj-target-inp rq-autocash-inp" min="1.05" max="100" step="0.1" value="${p.autoCashAt.toFixed(2)}" inputmode="decimal" aria-label="Auto withdrawal multiplier"></label>
        </div>
        <div class="lj-prow">
          <div class="lj-amt-box">
            <div class="lj-stepper">
              <button type="button" class="lj-step-btn rq-step-btn" data-rq-step="-10" aria-label="Decrease bet">−</button>
              <input type="number" class="lj-amt-inp rq-stake-inp" min="10" max="100000" step="10" value="${p.stake.toFixed(2)}" inputmode="numeric" aria-label="Bet amount">
              <button type="button" class="lj-step-btn rq-step-btn" data-rq-step="10" aria-label="Increase bet">+</button>
            </div>
            <div class="lj-chips">
              <button type="button" class="lj-chip rq-chip" data-rq-chip="10">10</button>
              <button type="button" class="lj-chip rq-chip" data-rq-chip="25">25</button>
              <button type="button" class="lj-chip rq-chip" data-rq-chip="500">500</button>
              <button type="button" class="lj-chip rq-chip" data-rq-chip="10000">10K</button>
            </div>
          </div>
          <div class="lj-action-col"><button type="button" class="lj-act-btn rq-cta state-idle">BET</button></div>
        </div>
      </div>
    `;
  }

  function render(root) {
    mountedRoot = root;
    const bal = TP.API.getUser().balance;
    const soundOn = TP.API.getSound();
    root.innerHTML = `
      <div class="screen rq-screen">
        ${TP.UI.topBar({ title: 'Rocket Queen', back: 'home', rightBadge: true })}
        <div class="lj-subhead">
          <div class="lj-brand">
            <span class="lj-b1">Rocket</span><span class="lj-b2">Queen</span>
            <button type="button" class="lj-help-btn" id="rqRulesBtn" aria-label="Rocket Queen rules">?</button>
          </div>
          <div class="av-desk-links" aria-label="Quick links">
            <button type="button" data-go="home">Home</button>
            <button type="button" data-go="wingo/30">Win Go</button>
            <button type="button" data-go="aviator">Aviator</button>
            <button type="button" data-go="account">Account</button>
          </div>
          <div class="lj-meta-right">
            <button type="button" class="lj-bal-chip" data-go="account"><span data-bal>${TP.Fmt.money(bal)}</span></button>
            <button type="button" class="lj-sound-btn" id="rqSoundBtn" aria-label="Toggle sound">${soundOn ? '🔊' : '🔇'}</button>
          </div>
        </div>
        <div class="lj-layout">
          <div class="lj-main-col">
            <div class="lj-hist-wrap">
              <div class="lj-hist-bar">
                <div class="lj-hist-pills-mask"><div class="lj-hist-pills" id="rqPills"></div></div>
                <button type="button" class="lj-hist-toggle" id="rqHistBtn" aria-expanded="false" aria-controls="rqDrawer" aria-label="Round history">🕒</button>
              </div>
              <div class="lj-hist-drawer" id="rqDrawer" hidden>
                <div class="lj-drawer-head">Rocket Queen History<button type="button" id="rqDrawerClose" aria-label="Close history">×</button></div>
                <div class="lj-drawer-grid" id="rqDrawerGrid"></div>
              </div>
            </div>
            <div class="lj-round-meta"><span id="rqRoundId"></span><span>Clock Sync</span></div>
            <div class="rq-stage">
              <canvas class="rq-canvas" id="rqCanvas"></canvas>
              <div class="rq-wait-overlay" id="rqWaitOverlay">
                <div class="rq-wait-ring">
                  <svg class="rq-wait-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/></svg>
                </div>
                <div class="rq-wait-label">WAITING FOR THE NEXT ROUND</div>
                <div class="rq-wait-track"><div class="rq-wait-fill" id="rqWaitFill"></div></div>
              </div>
              <div class="rq-mult-overlay flying" id="rqMultOverlay" hidden>
                <div class="rq-mult-val" id="rqMultVal">x1.00</div>
                <div class="rq-flew-lbl" id="rqFlewLbl" hidden>FLEW AWAY</div>
              </div>
            </div>

            <div class="lj-panels-grid">${panels.map(panelHTML).join('')}</div>
          </div>
          <aside class="lj-feed-col" aria-label="Rocket Queen history">
            <div class="lj-feed-tabs">
              <button type="button" class="lj-ftab" data-rqst="live">Simulated</button>
              <button type="button" class="lj-ftab" data-rqst="my">My Bets</button>
              <button type="button" class="lj-ftab" data-rqst="rounds">Rounds</button>
            </div>
            <div class="lj-feed-box" id="rqFeedBox"></div>
          </aside>
        </div>
      </div>
    `;

    TP.UI.bindTopBar(root);
    feedTab = 'rounds';
    root.querySelectorAll('[data-rqst]').forEach(button => button.addEventListener('click', () => {
      feedTab = button.dataset.rqst;
      renderFeed();
    }));
    root.querySelector('#rqSoundBtn').addEventListener('click', (e) => {
      const next = !TP.API.getSound();
      TP.API.setSound(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });
    root.querySelector('#rqRulesBtn').addEventListener('click', () => {
      TP.UI.openSheet({ title: 'Rocket Queen · Rules', body: feedContent('rules') });
    });
    const drawer = root.querySelector('#rqDrawer');
    const toggle = root.querySelector('#rqHistBtn');
    function showHistory(open) {
      drawer.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (!open) toggle.focus({preventScroll:true});
    }
    toggle.addEventListener('click', () => showHistory(drawer.hidden));
    root.querySelector('#rqDrawerClose').addEventListener('click', () => showHistory(false));

    panels.forEach((p) => {
      const card = root.querySelector(`[data-rq-panel="${p.idx}"]`);
      const inp = card.querySelector('.rq-stake-inp');
      inp.addEventListener('change', () => {
        const v = Math.max(10, Math.min(100000, Number(inp.value) || 10));
        p.stake = Math.round(v * 100) / 100;
        inp.value = p.stake.toFixed(2);
      });
      card.querySelectorAll('[data-rq-step]').forEach((b) => b.addEventListener('click', () => {
        p.stake = Math.max(10, Math.min(100000, Math.round((p.stake + Number(b.dataset.rqStep)) * 100) / 100));
        inp.value = p.stake.toFixed(2);
      }));
      card.querySelectorAll('[data-rq-chip]').forEach((b) => b.addEventListener('click', () => {
        p.stake = Number(b.dataset.rqChip);
        inp.value = p.stake.toFixed(2);
      }));
      card.querySelector('.rq-autoplay-chk').addEventListener('change', (e) => {
        p.autoPlay = e.target.checked;
        if (p.autoPlay && p.state === 'idle' && phase === 'waiting') tryPlaceBet(p, true);
      });
      card.querySelector('.rq-autocash-chk').addEventListener('change', (e) => {
        p.autoCashOn = e.target.checked;
      });
      card.querySelector('.rq-autocash-inp').addEventListener('change', (e) => {
        const v = Math.max(1.05, Math.min(100, Number(e.target.value) || 2.00));
        p.autoCashAt = Math.round(v * 100) / 100;
        e.target.value = p.autoCashAt.toFixed(2);
      });
      card.querySelector('.rq-cta').addEventListener('click', (e) => {
        const btn = e.currentTarget;
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          if (p.state === 'queued') return cancelBetPanel(p);
          if (p.state === 'active' && phase === 'waiting') return cancelBetPanel(p);
          if (p.state === 'active' && phase === 'flying') return cashOutPanel(p);
          tryPlaceBet(p, phase === 'waiting');
        } finally {
          setTimeout(() => { if (mountedRoot && document.body.contains(btn)) refreshPanelUI(p); }, 120);
        }
      });
    });

    if (raf) cancelAnimationFrame(raf);
    lastHandledRoundId = 0;
    lastCrashRoundId = 0;
    stepClock(TP.API.getServerNow());
    renderPillsStrip();
    renderFeed();
    panels.forEach(refreshPanelUI);
    TP.FlightMusic?.mount('rocketqueen');
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    mountedRoot = null;
    TP.FlightMusic?.unmount('rocketqueen');
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    for (const p of panels) {
      if (p.state === 'queued' && p.betId) TP.API.refundRocketQueenBet(p.betId);
      else if (p.state === 'active' && p.betId) {
        if (phase === 'flying') {
          TP.API.settleRocketQueenBet(p.betId, Math.round(p.activeStake * curMult * 100) / 100, null, curMult);
        } else TP.API.refundRocketQueenBet(p.betId);
      }
      p.betId = null;
      p.betRoundId = 0;
      p.activeStake = 0;
      p.queuedStake = 0;
      p.state = 'idle';
      p.autoPlay = false;
    }
  }

  function getLatestMult() {
    return getClockSnapshot(TP.API.getServerNow()).history[0] || 1.00;
  }

  return { render, unmount, getLatestMult };
})();
