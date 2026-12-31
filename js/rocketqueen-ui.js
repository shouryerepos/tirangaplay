/* =====================================================================
   TirangaPlay · Rocket Queen — Sunset Space Crash Game
   Independent UTC clock-synced seed (rq_sync_v1) + fair Web Crypto RNG
   P(crash >= m) = 0.97 / m, 3% instant bust at 1.00x.
   Strictly virtual, non-redeemable demo coins only.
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

  // Spring-damper flight physics state (bob, pitch, squash/stretch & exhaust trail)
  const phys = { y: 0, vy: 0, rot: 0, vrot: 0, sx: 1, sy: 1, lastFrameMs: 0, gustTimer: 0, gustForce: 0 };
  let particles = [];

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
          commitHash: TP.RNG.fakeHash(`rq_demo:${rid}:${cp.toFixed(2)}`)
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
        <small>Demo coins</small>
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
    const balEl = mountedRoot.querySelector('#rqBalVal');
    if (balEl) balEl.textContent = TP.Fmt.money(TP.API.getUser().balance);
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
    cta.className = 'rq-cta';
    cta.disabled = false;
    if (p.state === 'active' && phase === 'flying') {
      const pot = Math.round(p.activeStake * curMult * 100) / 100;
      cta.classList.add('state-active');
      cta.innerHTML = `<span class="rq-cta-amt">${TP.Fmt.money(pot)}</span><span class="rq-cta-sub">WITHDRAW</span>`;
    } else if (p.state === 'queued' || (p.state === 'active' && phase === 'waiting')) {
      cta.classList.add('state-waiting');
      cta.innerHTML = `<span>WAITING</span>`;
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
    TP.Sound.tap();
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
    TP.Sound.tap();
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

  function stepFlightPhysics(nowMs, isFlying, speedFactor) {
    const dt = phys.lastFrameMs ? Math.min(0.05, Math.max(0.001, (nowMs - phys.lastFrameMs) / 1000)) : 0.016;
    phys.lastFrameMs = nowMs;
    const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFlying || reduced) {
      phys.y *= 0.85;
      phys.vy = 0;
      phys.rot *= 0.85;
      phys.vrot = 0;
      phys.sx = 1;
      phys.sy = 1;
      if (!isFlying) particles.length = 0;
      return;
    }

    // Periodic air-pocket gust impulse reacting to multiplier speed
    phys.gustTimer -= dt;
    if (phys.gustTimer <= 0) {
      phys.gustTimer = 0.35 + Math.random() * 0.45;
      phys.gustForce = (Math.random() - 0.48) * 165 * speedFactor;
    }
    const waveForce = Math.sin(nowMs / 165) * 85 * speedFactor + Math.cos(nowMs / 290) * 42;
    const stiffness = 34;
    const damping = 5.4;
    const accY = -stiffness * phys.y - damping * phys.vy + waveForce + phys.gustForce;
    phys.gustForce *= 0.88;
    phys.vy += accY * dt;
    phys.y += phys.vy * dt;
    phys.y = Math.max(-16, Math.min(16, phys.y));

    // Pitch banking spring coupled directly to vertical velocity
    const targetRot = Math.max(-0.26, Math.min(0.18, -0.06 - (phys.vy / 260)));
    const accRot = 26 * (targetRot - phys.rot) - 6.2 * phys.vrot;
    phys.vrot += accRot * dt;
    phys.rot += phys.vrot * dt;

    // Subtle elastic squash-and-stretch driven by vertical acceleration
    const stretch = Math.max(-0.065, Math.min(0.065, -accY / 2600));
    phys.sx = 1 - stretch * 0.65;
    phys.sy = 1 + stretch;
  }

  function emitAndDrawParticles(ctx, emitX, emitY, isFlying, scale, dt) {
    if (isFlying) {
      const count = 2;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: emitX + (Math.random() - 0.5) * 10 * scale,
          y: emitY + (Math.random() - 0.5) * 10 * scale,
          vx: -(65 + Math.random() * 95) * scale,
          vy: (32 + Math.random() * 56) * scale,
          life: 0.42 + Math.random() * 0.34,
          age: 0,
          r: (3 + Math.random() * 4.5) * scale,
          kind: Math.random() < 0.45 ? 'spark' : 'puff'
        });
      }
      if (particles.length > 56) particles.splice(0, particles.length - 56);
    }
    ctx.save();
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const a = 1 - pt.age / pt.life;
      if (pt.kind === 'spark') {
        ctx.fillStyle = `rgba(254, 240, 138, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.55 * a, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 226, 178, ${(a * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1.2 + pt.age * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawHero(ctx, x, y, rot, sx, sy, scale, nowT) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      const targetH = 134 * scale;
      const aspect = heroImg.naturalWidth / heroImg.naturalHeight;
      const drawH = targetH;
      const drawW = drawH * aspect;
      // Soft exhaust shimmer behind nozzle
      const flick = 0.82 + Math.sin(nowT * 30) * 0.18;
      ctx.save();
      ctx.globalAlpha = 0.45 * flick;
      const glow = ctx.createRadialGradient(-drawW * 0.36, drawH * 0.30, 2, -drawW * 0.36, drawH * 0.30, 30 * scale);
      glow.addColorStop(0, '#fef08a');
      glow.addColorStop(0.5, '#fb923c');
      glow.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-drawW * 0.36, drawH * 0.30, 30 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.drawImage(heroImg, -drawW * 0.50, -drawH * 0.56, drawW, drawH);
    } else {
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26 * scale, 12 * scale, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-20 * scale, 8 * scale, 6 * scale, 0, Math.PI * 2);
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

    drawSunsetScene(ctx, w, h, nowMs);

    const waitEl = mountedRoot.querySelector('#rqWaitOverlay');
    const multEl = mountedRoot.querySelector('#rqMultOverlay');
    const multValEl = mountedRoot.querySelector('#rqMultVal');
    const flewEl = mountedRoot.querySelector('#rqFlewLbl');
    const fillEl = mountedRoot.querySelector('#rqWaitFill');

    if (phase === 'waiting') {
      stepFlightPhysics(nowMs, false, 1);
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
    const prog = Math.min(1, elapsed / 6800);
    const startX = 0;
    const startY = h - 4;
    const endX = Math.min(w * 0.72, startX + (w * 0.68) * (0.24 + prog * 0.76));
    const endY = Math.max(h * 0.34, startY - (h * 0.60) * Math.pow(0.24 + prog * 0.76, 1.35));
    const cpX = endX * 0.56;
    const cpY = startY - (startY - endY) * 0.14;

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
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineCap = 'round';
    ctx.stroke();

    const scale = Math.min(1.02, Math.max(0.74, w / 365));
    const dt = 0.016;
    if (phase === 'flying') {
      const speedFactor = 1 + Math.min(1.6, (curMult - 1) * 0.22);
      stepFlightPhysics(nowMs, true, speedFactor);
      const hx = endX + 4 * scale;
      const hy = endY - 12 * scale + phys.y;
      emitAndDrawParticles(ctx, hx - 42 * scale, hy + 26 * scale, true, scale, dt);
      drawHero(ctx, hx, hy, phys.rot - prog * 0.06, phys.sx, phys.sy, scale, nowMs / 1000);
    } else {
      const sinceCrash = Math.max(0, (nowMs - phaseStartMs) / 680);
      emitAndDrawParticles(ctx, endX - 30 * scale, endY + 20 * scale, false, scale, dt);
      if (sinceCrash < 1.25) {
        const stretch = 1 + Math.min(0.14, sinceCrash * 0.14);
        drawHero(ctx, endX + sinceCrash * 200, endY - sinceCrash * 150, -0.34, 1 / stretch, stretch, scale, nowMs / 1000);
      }
    }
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
      const betCnt = mountedRoot && mountedRoot.querySelector('#rqBetsCount');
      if (betCnt) betCnt.textContent = String(TP.CrashFeed ? TP.CrashFeed.getTotalCount(roundId, 'rq') : (14 + (roundId % 19)));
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
    raf = requestAnimationFrame(loop);
  }

  function openHistorySheet(initialTab) {
    let tab = initialTab || 'rounds';
    const renderBody = (el) => {
      const myBets = TP.API.getRocketQueenBets();
      const liveBetters = TP.CrashFeed ? TP.CrashFeed.buildRoundBetters(roundId, 'rq', 10) : [];
      const curM = phase === 'flying' ? multNow : (phase === 'crashed' ? crashPoint : 0);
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
        ? `<div class="rq-hist-grid">${historyCache.map((v) => `<span class="rq-pill ${pillClass(v)}">${v.toFixed(2)}x</span>`).join('')}</div>`
        : tab === 'my'
          ? (myBets.length ? myBets.slice(0, 20).map((b) => `
              <div class="rq-hrow ${b.status}">
                <div><strong>${TP.Fmt.money(b.stake)}</strong> · #${String(b.roundId).slice(-4)}</div>
                <div>${b.status === 'win' ? `<span class="text-green">${Number(b.cashedAt).toFixed(2)}× (+${TP.Fmt.money(b.payout)})</span>` : b.status === 'loss' ? `<span class="text-red">${Number(b.crashAt || 1).toFixed(2)}× Bust</span>` : 'Live'}</div>
              </div>
            `).join('') : '<div class="text-sm text-muted">No Rocket Queen bets yet.</div>')
          : `<div class="text-sm" style="line-height:1.55;color:#cbd5e1">
              <p><strong>Rocket Queen</strong> is a clock-synced virtual-coin crash game using a fair curve formula: <code>P(crash ≥ m) = 0.97 / m</code> (3% instant bust at 1.00×).</p>
              <p style="margin-top:8px">Tap <strong>BET</strong> before takeoff or while flying to queue for the next round. Tap <strong>WITHDRAW</strong> before the rocket flies away to lock in your multiplier.</p>
              <p style="margin-top:8px;color:#93a2cd">Virtual demo coins only — no real money or redeemable value.</p>
            </div>`;
      el.innerHTML = `
        <div class="rq-sheet-tabs">
          <button type="button" class="rq-sheet-tab ${tab === 'live' ? 'active' : ''}" data-rqst="live">Live Bets</button>
          <button type="button" class="rq-sheet-tab ${tab === 'rounds' ? 'active' : ''}" data-rqst="rounds">Rounds</button>
          <button type="button" class="rq-sheet-tab ${tab === 'my' ? 'active' : ''}" data-rqst="my">My Bets</button>
          <button type="button" class="rq-sheet-tab ${tab === 'rules' ? 'active' : ''}" data-rqst="rules">Rules</button>
        </div>
        ${content}
      `;
      el.querySelectorAll('[data-rqst]').forEach((b) => b.addEventListener('click', () => {
        tab = b.dataset.rqst;
        renderBody(el);
      }));
    };
    TP.UI.openSheet({
      title: 'Rocket Queen',
      body: '<div id="rqSheetHost"></div>',
      onMount(el) { renderBody(el.querySelector('#rqSheetHost') || el); }
    });
  }

  function panelHTML(p) {
    return `
      <div class="rq-panel" data-rq-panel="${p.idx}">
        <div class="rq-panel-top">
          <label class="rq-check-lbl"><input type="checkbox" class="rq-autoplay-chk"><span>Autobet</span></label>
          <label class="rq-check-lbl"><input type="checkbox" class="rq-autocash-chk"><span>Autowithdrawal</span></label>
          <label class="rq-auto-target">x <input type="number" class="rq-autocash-inp" min="1.05" max="100" step="0.1" value="${p.autoCashAt.toFixed(2)}" inputmode="decimal" aria-label="Auto withdrawal multiplier"></label>
        </div>
        <div class="rq-panel-main">
          <div class="rq-stake-box">
            <div class="rq-stepper">
              <button type="button" class="rq-step-btn" data-rq-step="-10" aria-label="Decrease bet">−</button>
              <input type="number" class="rq-stake-inp" min="10" max="100000" step="10" value="${p.stake.toFixed(2)}" inputmode="numeric" aria-label="Bet amount">
              <button type="button" class="rq-step-btn" data-rq-step="10" aria-label="Increase bet">+</button>
            </div>
            <div class="rq-chips">
              <button type="button" class="rq-chip" data-rq-chip="10">10</button>
              <button type="button" class="rq-chip" data-rq-chip="25">25</button>
              <button type="button" class="rq-chip" data-rq-chip="500">500</button>
              <button type="button" class="rq-chip" data-rq-chip="10000">10K</button>
            </div>
          </div>
          <button type="button" class="rq-cta state-idle">BET</button>
        </div>
      </div>
    `;
  }

  function render(root) {
    mountedRoot = root;
    const bal = TP.API.getUser().balance;
    const soundOn = TP.API.getSound();
    root.innerHTML = `
      <div class="rq-screen">
        <header class="rq-topbar">
          <div class="rq-left-grp">
            <button type="button" class="rq-icon-btn" id="rqBackBtn" aria-label="Back to home">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>
            </button>
            <div class="rq-bal-chip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="16" cy="12" r="1.5"/></svg>
              <span id="rqBalVal">${TP.Fmt.money(bal)}</span>
            </div>
          </div>

          <div class="rq-brand">
            <span class="rq-brand-top">Rocket</span>
            <span class="rq-brand-sub">QUEEN</span>
          </div>

          <div class="rq-right-grp">
            <button type="button" class="rq-icon-btn" id="rqSoundBtn" aria-label="Toggle sound">${soundOn ? '🔊' : '🔇'}</button>
            <button type="button" class="rq-icon-btn" id="rqRulesBtn" aria-label="Rules">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.8-2.3 2.2-2.3 3.7M12 17h.01"/></svg>
            </button>
          </div>
        </header>

        <div class="rq-bottom-bar">
          <div class="rq-bets-count"><small>Bets</small><strong id="rqBetsCount">19</strong></div>
          <div class="rq-pills-scroll" id="rqPills"></div>
          <button type="button" class="rq-hist-btn" id="rqHistBtn" aria-label="Round history">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          </button>
        </div>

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

        <div class="rq-panels">${panels.map(panelHTML).join('')}</div>
      </div>
    `;

    root.querySelector('#rqBackBtn').addEventListener('click', () => { TP.UI.haptic(); TP.Sound.tap(); TP.App.go('home'); });
    root.querySelector('#rqSoundBtn').addEventListener('click', (e) => {
      const next = !TP.API.getSound();
      TP.API.setSound(next);
      e.currentTarget.textContent = next ? '🔊' : '🔇';
    });
    root.querySelector('#rqRulesBtn').addEventListener('click', () => { TP.UI.haptic(); openHistorySheet('rules'); });
    root.querySelector('#rqHistBtn').addEventListener('click', () => { TP.UI.haptic(); openHistorySheet('rounds'); });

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
        TP.Sound.tap();
      }));
      card.querySelectorAll('[data-rq-chip]').forEach((b) => b.addEventListener('click', () => {
        p.stake = Number(b.dataset.rqChip);
        inp.value = p.stake.toFixed(2);
        TP.Sound.tap();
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
    panels.forEach(refreshPanelUI);
    TP.Sound.startBgm('luckyjet');
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    mountedRoot = null;
    TP.Sound.stopBgm();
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
