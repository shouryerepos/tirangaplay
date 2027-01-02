/* =====================================================================
   TirangaPlay — DOUBLE (Horizontal Colour Roulette · Virtual-Coin Demo)
   Balanced 28-outcome fair strip: 13 Red (x2), 13 Green (x2), 2 Blue (x14).
   Strict crypto-RNG independent of bets, history, balance, or losses.
   Zero third-party branding · GPU-accelerated rAF reel.
   ===================================================================== */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = exported.DoubleEngine;
  if (root) {
    root.TP = root.TP || {};
    root.TP.DoubleEngine = exported.DoubleEngine;
    if (exported.DoubleUI) root.TP.DoubleUI = exported.DoubleUI;
  }
})(typeof window !== 'undefined' ? window : null, function (win) {
  'use strict';

  /* ---------- Pure Fair Engine (testable in Node) ---------- */
  const MULTIPLIERS = Object.freeze({ red: 2, green: 2, blue: 14 });
  const DENOMS = Object.freeze([0.1, 0.5, 1, 5, 10, 50, 100]);
  const START_BALANCE = 10000;

  // 28 balanced outcomes: 13 Red, 13 Green, 2 Blue — zero adjacent duplicate colours even on wrap!
  const BASE_STRIP = Object.freeze([
    'blue',
    'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red',
    'blue',
    'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green', 'red', 'green'
  ]);

  const TIMINGS = Object.freeze({
    COUNTDOWN_MS: 8000,
    LOCK_MS: 500,
    ACCEL_MS: 350,
    CRUISE_MS: 1500,
    DECEL_MS: 2350,
    RESULT_MS: 2200,
    RESET_MS: 260
  });

  function round2(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return Object.is(v, -0) ? 0 : v;
  }

  function cryptoRandomIndex(max) {
    if (max <= 1) return 0;
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let val = 0;
    do {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(arr);
      } else {
        arr[0] = Math.floor(Math.random() * 0x100000000);
      }
      val = arr[0];
    } while (val >= limit);
    return val % max;
  }

  /**
   * Checks whether adding `additions` (e.g. { red: 1, blue: 1 }) respects
   * opposite-bet prohibition (Red & Green forbidden together) and balance.
   */
  function canPlaceBets(currentBets, additions, balance) {
    const nextRed = round2((currentBets.red || 0) + (additions.red || 0));
    const nextGreen = round2((currentBets.green || 0) + (additions.green || 0));
    if (nextRed > 0 && nextGreen > 0) {
      return { ok: false, reason: 'opposite', message: 'Opposite betting not allowed' };
    }
    const cost = round2((additions.red || 0) + (additions.blue || 0) + (additions.green || 0));
    if (cost <= 0) return { ok: false, reason: 'empty', message: 'Select a valid chip amount' };
    if (cost > round2(balance) + 1e-9) {
      return { ok: false, reason: 'balance', message: 'Insufficient virtual balance' };
    }
    return { ok: true, cost };
  }

  /**
   * C1 velocity-continuous 3-phase spin profile (acceleration -> cruise -> quartic ease-out).
   * Guarantees zero jerk across phase transitions and exact landing at totalDistance.
   */
  function evalSpinProgress(elapsedMs) {
    const t1 = TIMINGS.ACCEL_MS;
    const t2 = TIMINGS.CRUISE_MS;
    const t3 = TIMINGS.DECEL_MS;
    const totalT = t1 + t2 + t3;
    const normDenom = 0.5 * t1 + t2 + t3 / 4; // proportional to total travel distance
    const vPeakNorm = 1 / normDenom;

    if (elapsedMs <= 0) return { progress: 0, speedNorm: 0, phase: 'SPINNING' };
    if (elapsedMs >= totalT) return { progress: 1, speedNorm: 0, phase: 'RESULT' };

    if (elapsedMs < t1) {
      const u = elapsedMs / t1;
      return {
        progress: 0.5 * vPeakNorm * t1 * u * u,
        speedNorm: u,
        phase: 'SPINNING'
      };
    }

    const d1 = 0.5 * vPeakNorm * t1;
    if (elapsedMs < t1 + t2) {
      const dt = elapsedMs - t1;
      return {
        progress: d1 + vPeakNorm * dt,
        speedNorm: 1,
        phase: 'SPINNING'
      };
    }

    const d2 = d1 + vPeakNorm * t2;
    const u = (elapsedMs - t1 - t2) / t3;
    const rem = 1 - u;
    const decelDist = (vPeakNorm * t3 / 4) * (1 - rem * rem * rem * rem);
    return {
      progress: d2 + decelDist,
      speedNorm: rem * rem * rem,
      phase: 'SLOWING_DOWN'
    };
  }

  function settleRound(committedBets, winColor) {
    const mult = MULTIPLIERS[winColor] || 0;
    const stakeOnWinner = round2(committedBets[winColor] || 0);
    const totalStake = round2((committedBets.red || 0) + (committedBets.blue || 0) + (committedBets.green || 0));
    const payout = round2(stakeOnWinner * mult);
    return {
      winColor,
      multiplier: mult,
      totalStake,
      stakeOnWinner,
      payout,
      won: payout > 0
    };
  }

  const DoubleEngine = {
    MULTIPLIERS,
    DENOMS,
    START_BALANCE,
    BASE_STRIP,
    TIMINGS,
    round2,
    cryptoRandomIndex,
    canPlaceBets,
    evalSpinProgress,
    settleRound
  };

  if (!win || !win.document) {
    return { DoubleEngine, DoubleUI: null };
  }

  /* ---------- Web Audio SFX Synthesizer ---------- */
  const SFX = (function () {
    let ctx = null;
    let enabled = true;

    function ensure() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = win.AudioContext || win.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch { return null; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, dur, type, vol, slideTo) {
      const c = ensure();
      if (!c) return;
      const now = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, now);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(now);
      o.stop(now + dur + 0.01);
    }

    return {
      setEnabled: (v) => { enabled = Boolean(v); },
      isEnabled: () => enabled,
      unlock: () => ensure(),
      tap: () => tone(520, 0.045, 'triangle', 0.06, 360),
      chip: () => {
        tone(880, 0.055, 'triangle', 0.08, 620);
        setTimeout(() => tone(1320, 0.04, 'sine', 0.045), 18);
      },
      countdownTick: (n) => tone(n <= 3 ? 660 : 480, 0.06, 'sine', n <= 3 ? 0.07 : 0.045),
      lock: () => tone(300, 0.14, 'sawtooth', 0.04, 150),
      reelTick: (speedNorm) => {
        const pitch = 240 + Math.round(speedNorm * 220);
        const vol = 0.025 + speedNorm * 0.025;
        tone(pitch, 0.028, 'triangle', vol, 140);
      },
      stop: () => tone(190, 0.12, 'triangle', 0.09, 95),
      win: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => tone(f, 0.22, 'triangle', 0.08), i * 70);
        });
      },
      coin: () => {
        tone(1174.66, 0.09, 'sine', 0.06);
        setTimeout(() => tone(1567.98, 0.16, 'sine', 0.065), 65);
      },
      warn: () => {
        tone(210, 0.11, 'square', 0.045, 160);
        setTimeout(() => tone(175, 0.14, 'square', 0.04, 130), 100);
      }
    };
  })();

  /* ---------- Persistence ---------- */
  const STORE_KEY = 'tp_double_demo_v1';
  const LOOP_COPIES = 6;
  const REST_COPY = 1; // Resting cards live in indices [28..55]

  function seedHistory() {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const idx = cryptoRandomIndex(BASE_STRIP.length);
      const color = BASE_STRIP[idx];
      out.push({ id: `seed-${i}`, color, mult: MULTIPLIERS[color] });
    }
    return out;
  }

  function loadStore() {
    try {
      const raw = win.localStorage.getItem(STORE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p.balance === 'number') {
          return {
            balance: round2(Math.max(0, p.balance)),
            sound: p.sound !== false,
            denom: DENOMS.includes(Number(p.denom)) ? Number(p.denom) : 1,
            history: Array.isArray(p.history) ? p.history.slice(0, 60) : seedHistory(),
            txs: Array.isArray(p.txs) ? p.txs.slice(0, 80) : []
          };
        }
      }
    } catch { /* ignore */ }
    return {
      balance: START_BALANCE,
      sound: true,
      denom: 1,
      history: seedHistory(),
      txs: []
    };
  }

  function saveStore(s) {
    try { win.localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* quota */ }
  }

  function fmtCoins(v) {
    return round2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtChip(v) {
    const n = round2(v);
    if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
    return Number.isInteger(n) ? String(n) : String(n).replace(/0+$/, '').replace(/\.$/, '');
  }

  /* ---------- UI Icons (original inline SVG) ---------- */
  const IC = {
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v1H5a2 2 0 0 0-2 2V7Z"/><path d="M3 9v8a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="13.5" r="1" fill="currentColor"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Zm9.4 4.9-.9.6.1 1.1a2 2 0 0 1-1 1.9l-1 .6-.6 1a2 2 0 0 1-1.9 1l-1.1-.1-.6.9a2 2 0 0 1-2 .9h-.8a2 2 0 0 1-2-.9l-.6-.9-1.1.1a2 2 0 0 1-1.9-1l-.6-1-1-.6a2 2 0 0 1-1-1.9l.1-1.1-.9-.6a2 2 0 0 1-.9-2v-.8a2 2 0 0 1 .9-2l.9-.6-.1-1.1a2 2 0 0 1 1-1.9l1-.6.6-1a2 2 0 0 1 1.9-1l1.1.1.6-.9a2 2 0 0 1 2-.9h.8a2 2 0 0 1 2 .9l.6.9 1.1-.1a2 2 0 0 1 1.9 1l.6 1 1 .6a2 2 0 0 1 1 1.9l-.1 1.1.9.6a2 2 0 0 1 .9 2v.8a2 2 0 0 1-.9 2Z"/></svg>',
    fs: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    chevDown: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7-1a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM2.5 19.2c0-3 2.9-5.2 6.5-5.2s6.5 2.2 6.5 5.2v.8h-13v-.8Zm14.1.8v-.8c0-1.6-.6-3-1.7-4.1.4-.1.8-.1 1.2-.1 2.9 0 5.4 1.8 5.4 4.2v.8h-4.9Z"/></svg>',
    undo: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a5 5 0 0 1 0 10h-2"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  /* ---------- Runtime Controller ---------- */
  let rootEl = null;
  let store = loadStore();
  let state = 'WAITING';
  let roundId = 0;
  let settledRoundId = -1;
  let phaseStartMs = 0;
  let rafId = 0;
  let lastCountdownDigit = -1;
  let lastTickSlot = -999;
  let splashTimer = null;
  let warnTimer = null;
  let resizeObs = null;
  let onResizeWin = null;
  let onVisChange = null;
  let onKeyDown = null;
  let isMounted = false;

  // Geometry cache
  let vpW = 390;
  let cardW = 110;
  let cardGap = 4;
  let pitch = 114;
  let currentSlot = REST_COPY * BASE_STRIP.length + 1;
  let spinStartX = 0;
  let spinTargetX = 0;
  let spinTargetSlot = currentSlot;
  let spinWinnerColor = 'red';
  let spinWinnerBaseIdx = 1;
  let trackX = 0;

  // Bet state
  let roundBets = { red: 0, blue: 0, green: 0 };
  let committedBets = { red: 0, blue: 0, green: 0 };
  let lastRoundBets = null;
  let betStack = []; // Array of arrays: [ [ {color, amount}, ... ], ... ]
  let participantJitter = [0, 0, 0]; // visual crowd count per colour during countdown

  // Cached DOM nodes
  let els = {};

  function getTotalBet(b) {
    const src = b || roundBets;
    return round2((src.red || 0) + (src.blue || 0) + (src.green || 0));
  }

  function offsetForIndex(slotIdx) {
    return (vpW / 2) - (slotIdx * pitch + cardW / 2);
  }

  function applyTrackX(x) {
    trackX = x;
    if (els.track) {
      els.track.style.transform = `translate3d(${x.toFixed(2)}px, -50%, 0)`;
    }
  }

  function measureGeometry() {
    if (!els.reelWrap || !els.track) return;
    const rect = els.reelWrap.getBoundingClientRect();
    vpW = rect.width || 390;
    const sampleCard = els.track.children[0];
    if (sampleCard) {
      cardW = sampleCard.getBoundingClientRect().width || 110;
    }
    const cs = win.getComputedStyle(els.track);
    cardGap = parseFloat(cs.columnGap || cs.gap || '4') || 4;
    pitch = cardW + cardGap;

    // Preserve exact pixel alignment on resize
    if (state === 'SPINNING' || state === 'SLOWING_DOWN') {
      spinStartX = offsetForIndex(currentSlot);
      spinTargetX = offsetForIndex(spinTargetSlot);
    } else {
      applyTrackX(offsetForIndex(currentSlot));
    }
  }

  function buildStripHTML() {
    const out = [];
    for (let copy = 0; copy < LOOP_COPIES; copy++) {
      for (let i = 0; i < BASE_STRIP.length; i++) {
        const col = BASE_STRIP[i];
        const slot = copy * BASE_STRIP.length + i;
        out.push(
          `<div class="dbl-card ${col}" data-slot="${slot}" data-color="${col}">` +
            `<div class="dbl-card-players">${IC.users}<span data-cnt="${col}">0</span></div>` +
            `<div class="dbl-card-coin"><span class="dbl-card-emblem">TP</span></div>` +
            `<span aria-hidden="true" style="height:4px"></span>` +
          `</div>`
        );
      }
    }
    return out.join('');
  }

  function updateCardCounts() {
    if (!els.track) return;
    els.track.querySelectorAll('[data-cnt="red"]').forEach((n) => { n.textContent = String(participantJitter[0]); });
    els.track.querySelectorAll('[data-cnt="blue"]').forEach((n) => { n.textContent = String(participantJitter[1]); });
    els.track.querySelectorAll('[data-cnt="green"]').forEach((n) => { n.textContent = String(participantJitter[2]); });
  }

  function clearWinnerClasses() {
    if (!els.reelWrap) return;
    els.reelWrap.classList.remove('is-result');
    if (els.track) {
      els.track.querySelectorAll('.is-winner').forEach((c) => c.classList.remove('is-winner'));
      els.track.classList.remove('is-fast');
    }
    if (els.colors) {
      els.colors.querySelectorAll('.is-win-glow').forEach((b) => b.classList.remove('is-win-glow'));
    }
    if (els.winCallout) els.winCallout.classList.remove('is-show');
    if (els.winToast) els.winToast.classList.remove('is-show');
  }

  function renderBalance() {
    if (els.bal) els.bal.innerHTML = `${fmtCoins(store.balance)}<small>Coins</small>`;
  }

  function renderSoundToggle() {
    if (!els.soundBtn) return;
    const on = SFX.isEnabled();
    els.soundBtn.classList.toggle('is-on', on);
    els.soundBtn.setAttribute('aria-pressed', String(on));
    els.soundBtn.setAttribute('aria-label', on ? 'Mute sound' : 'Unmute sound');
    els.soundKnob.innerHTML = on ? IC.soundOn : IC.soundOff;
  }

  function renderHistory(animateFirst) {
    if (!els.histStrip) return;
    const recent = store.history.slice(0, 12);
    els.histStrip.innerHTML = recent.map((item, idx) => {
      const cls = `dbl-hist-item ${item.color}${animateFirst && idx === 0 ? ' is-new' : ''}`;
      const sep = idx < recent.length - 1 ? '<span class="dbl-hist-dot" aria-hidden="true"></span>' : '';
      return `<span class="${cls}">x${item.mult}</span>${sep}`;
    }).join('');

    if (els.histGrid && els.histSummary) {
      const counts = { red: 0, green: 0, blue: 0 };
      store.history.forEach((h) => { if (counts[h.color] !== undefined) counts[h.color]++; });
      els.histSummary.textContent = `Last ${store.history.length} · R ${counts.red} · G ${counts.green} · B ${counts.blue} (28-slot: 13/13/2)`;
      els.histGrid.innerHTML = store.history.slice(0, 40).map((h) => {
        const label = h.color === 'red' ? 'Red' : h.color === 'green' ? 'Green' : 'Blue';
        return `<span class="dbl-hist-pill ${h.color}">${label} x${h.mult}</span>`;
      }).join('');
    }
  }

  function renderBets(bounceColors) {
    const active = state === 'COUNTDOWN' ? roundBets : committedBets;
    const total = getTotalBet(active);
    if (els.totalBet) els.totalBet.textContent = `${fmtCoins(total)} Coins`;

    ['red', 'blue', 'green'].forEach((c) => {
      const btn = els[`btn_${c}`];
      const slot = els[`chip_${c}`];
      if (!btn || !slot) return;
      const amt = round2(active[c] || 0);
      btn.classList.toggle('is-selected', amt > 0);
      if (amt > 0) {
        const bounce = bounceColors && bounceColors.includes(c);
        slot.innerHTML = `<span class="dbl-placed-chip${bounce ? ' is-bounce' : ''}">${fmtChip(amt)}</span>`;
      } else {
        slot.innerHTML = '';
      }
    });

    const bettingOpen = state === 'COUNTDOWN';
    ['red', 'blue', 'green'].forEach((c) => {
      if (els[`btn_${c}`]) els[`btn_${c}`].disabled = !bettingOpen;
    });
    if (els.comboRB) els.comboRB.disabled = !bettingOpen;
    if (els.comboBG) els.comboBG.disabled = !bettingOpen;
    if (els.undoBtn) els.undoBtn.disabled = !bettingOpen || betStack.length === 0;
    if (els.denomBtn) {
      els.denomBtn.disabled = !bettingOpen;
      els.denomBtn.textContent = fmtChip(store.denom);
    }

    if (els.rightActBtn) {
      if (total > 0) {
        els.rightActBtn.dataset.mode = 'double';
        els.rightActBtn.innerHTML = 'x2';
        els.rightActBtn.classList.add('is-blue');
        els.rightActBtn.disabled = !bettingOpen || store.balance + 1e-9 < total;
        els.rightActBtn.setAttribute('aria-label', 'Double current bet');
      } else if (lastRoundBets && getTotalBet(lastRoundBets) > 0) {
        els.rightActBtn.dataset.mode = 'repeat';
        els.rightActBtn.innerHTML = IC.repeat;
        els.rightActBtn.classList.add('is-blue');
        els.rightActBtn.disabled = !bettingOpen || store.balance + 1e-9 < getTotalBet(lastRoundBets);
        els.rightActBtn.setAttribute('aria-label', 'Repeat previous bet');
      } else {
        els.rightActBtn.dataset.mode = 'repeat';
        els.rightActBtn.innerHTML = IC.repeat;
        els.rightActBtn.classList.remove('is-blue');
        els.rightActBtn.disabled = true;
        els.rightActBtn.setAttribute('aria-label', 'No previous bet');
      }
    }
  }

  function showWarning(msg) {
    if (!els.warnToast) return;
    SFX.warn();
    els.warnToast.textContent = msg;
    els.warnToast.classList.add('is-show');
    if (warnTimer) clearTimeout(warnTimer);
    warnTimer = setTimeout(() => {
      if (els.warnToast) els.warnToast.classList.remove('is-show');
    }, 1800);
  }

  function closeDenomPopover() {
    if (els.denomPop) els.denomPop.hidden = true;
  }

  function pushTx(kind, amount, label) {
    store.txs.unshift({
      kind,
      amount: round2(amount),
      label,
      balanceAfter: round2(store.balance),
      at: new Date().toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    if (store.txs.length > 80) store.txs.length = 80;
  }

  function addBets(additions) {
    if (state !== 'COUNTDOWN') return;
    SFX.unlock();
    const check = canPlaceBets(roundBets, additions, store.balance);
    if (!check.ok) {
      showWarning(check.message);
      return;
    }
    const entries = [];
    ['red', 'blue', 'green'].forEach((c) => {
      const a = round2(additions[c] || 0);
      if (a > 0) {
        roundBets[c] = round2((roundBets[c] || 0) + a);
        entries.push({ color: c, amount: a });
      }
    });
    store.balance = round2(store.balance - check.cost);
    betStack.push(entries);
    saveStore(store);
    SFX.chip();
    renderBalance();
    renderBets(entries.map((e) => e.color));
    closeDenomPopover();
  }

  function undoBet() {
    if (state !== 'COUNTDOWN' || !betStack.length) return;
    const last = betStack.pop();
    let refund = 0;
    last.forEach(({ color, amount }) => {
      roundBets[color] = round2(Math.max(0, (roundBets[color] || 0) - amount));
      refund = round2(refund + amount);
    });
    store.balance = round2(store.balance + refund);
    saveStore(store);
    SFX.tap();
    renderBalance();
    renderBets();
  }

  function handleRightAction() {
    if (state !== 'COUNTDOWN') return;
    const mode = els.rightActBtn && els.rightActBtn.dataset.mode;
    if (mode === 'double') {
      const add = {};
      ['red', 'blue', 'green'].forEach((c) => {
        if (roundBets[c] > 0) add[c] = roundBets[c];
      });
      addBets(add);
    } else if (lastRoundBets && getTotalBet(lastRoundBets) > 0) {
      addBets({ ...lastRoundBets });
    }
  }

  // Server commit-reveal state (live Cloudflare Workers + D1)
  let serverOffsetMs = 0;
  let serverPeriod = '';
  let serverCloseAtMs = 0;
  let serverSeedHash = '';
  let lastVerifiedProof = null; // { period, seedHash, serverSeed, result, ok }
  let serverSynced = false;
  let verifyingLock = false;

  function cfFetch(path) {
    const base = String((win.TP_CONFIG && win.TP_CONFIG.CF_API_BASE) || '').trim().replace(/\/+$/, '');
    if (!base) return Promise.reject(new Error('CF_API_BASE not configured'));
    if (win.TP && win.TP.Http && typeof win.TP.Http.api === 'function') {
      return win.TP.Http.api(path, { baseUrl: base, credentials: 'omit' });
    }
    return win.fetch(`${base}${path}`, { credentials: 'omit' }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
  }

  function serverNowMs() {
    return Date.now() + serverOffsetMs;
  }

  async function syncServerRound(replaceHistory) {
    try {
      const data = await cfFetch('/rounds/double/current');
      if (!data || !data.period || !data.closeAt) return false;
      serverOffsetMs = Number(data.serverTime || Date.now()) - Date.now();
      serverPeriod = String(data.period);
      serverCloseAtMs = Number(data.closeAt);
      serverSeedHash = String(data.seedHash || '');
      serverSynced = true;
      if (replaceHistory && Array.isArray(data.history) && data.history.length) {
        const parsed = data.history.map((h) => {
          try {
            const r = typeof h.result_json === 'string' ? JSON.parse(h.result_json) : (h.result_json || {});
            const col = r.color === 'red' || r.color === 'green' || r.color === 'blue' ? r.color : null;
            if (!col) return null;
            return { id: String(h.period), color: col, mult: Number(r.multiplier || MULTIPLIERS[col]) };
          } catch { return null; }
        }).filter(Boolean);
        if (parsed.length) {
          store.history = parsed.slice(0, 60);
          saveStore(store);
          renderHistory(false);
        }
      }
      return true;
    } catch {
      serverSynced = false;
      return false;
    }
  }

  async function fetchVerifiedOutcome(period) {
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const v = await cfFetch(`/rounds/double/${encodeURIComponent(period)}/verify`);
        if (v && v.settled && v.result && typeof v.result.index === 'number') {
          return v;
        }
      } catch {
        // retry briefly on edge timing jitter
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  }

  /* ---------- State Machine ---------- */
  function startCountdownRound() {
    roundId++;
    state = 'COUNTDOWN';
    phaseStartMs = performance.now();
    lastCountdownDigit = -1;
    verifyingLock = false;
    roundBets = { red: 0, blue: 0, green: 0 };
    committedBets = { red: 0, blue: 0, green: 0 };
    betStack = [];
    participantJitter = [
      Math.floor(Math.random() * 2),
      0,
      Math.floor(Math.random() * 2)
    ];

    clearWinnerClasses();
    if (els.reelWrap) els.reelWrap.classList.remove('is-lit');
    if (els.colors) els.colors.classList.remove('is-locked');
    if (els.chipCollapse) els.chipCollapse.classList.remove('is-collapsed');
    if (els.countdownOv) els.countdownOv.classList.remove('is-hidden');
    if (els.histPending) els.histPending.classList.remove('is-active');

    // Normalize resting slot silently back into copy 1 (identical neighbours -> zero visual jump)
    const baseIdx = ((currentSlot % BASE_STRIP.length) + BASE_STRIP.length) % BASE_STRIP.length;
    currentSlot = REST_COPY * BASE_STRIP.length + baseIdx;
    applyTrackX(offsetForIndex(currentSlot));
    updateCardCounts();
    renderBets();

    // Sync upcoming server period & commit hash (secret seed stays strictly on Cloudflare Worker)
    syncServerRound(store.history.length < 2);
  }

  function prepareSpinTarget(winnerIdx, winnerCol) {
    spinWinnerBaseIdx = winnerIdx;
    spinWinnerColor = winnerCol;
    const curMod = ((currentSlot % BASE_STRIP.length) + BASE_STRIP.length) % BASE_STRIP.length;
    let delta = ((spinWinnerBaseIdx - curMod) + BASE_STRIP.length) % BASE_STRIP.length;
    delta += BASE_STRIP.length; // at least 1 full 28-card cycle
    if (delta < 36) delta += BASE_STRIP.length; // travel 36..63 cards cleanly inside buffer
    spinTargetSlot = currentSlot + delta;
    spinStartX = offsetForIndex(currentSlot);
    spinTargetX = offsetForIndex(spinTargetSlot);
    lastTickSlot = currentSlot;
  }

  function enterLockPhase() {
    if (verifyingLock) return;
    verifyingLock = true;
    state = 'LOCKED';
    phaseStartMs = performance.now();
    closeDenomPopover();
    committedBets = { ...roundBets };
    const total = getTotalBet(committedBets);
    if (total > 0) {
      lastRoundBets = { ...committedBets };
      const summary = ['red', 'blue', 'green']
        .filter((c) => committedBets[c] > 0)
        .map((c) => `${c.toUpperCase()} ${fmtChip(committedBets[c])}`)
        .join(' + ');
      pushTx('bet', -total, `Round #${roundId} · ${summary}`);
      saveStore(store);
    }

    // Update ambient crowd counts for visual authenticity
    participantJitter = [
      1 + cryptoRandomIndex(4) + (committedBets.red > 0 ? 1 : 0),
      cryptoRandomIndex(3) + (committedBets.blue > 0 ? 1 : 0),
      1 + cryptoRandomIndex(4) + (committedBets.green > 0 ? 1 : 0)
    ];
    updateCardCounts();

    if (els.countdownOv) els.countdownOv.classList.add('is-hidden');
    if (els.reelWrap) els.reelWrap.classList.add('is-lit');
    if (els.colors) els.colors.classList.add('is-locked');
    if (els.chipCollapse) els.chipCollapse.classList.add('is-collapsed');
    if (els.histPending) els.histPending.classList.add('is-active');
    renderBets();
    SFX.lock();

    const activePeriod = serverSynced && serverPeriod ? serverPeriod : '';
    const myRound = roundId;
    const lockPromise = activePeriod
      ? fetchVerifiedOutcome(activePeriod)
      : Promise.resolve(null);

    const lockStart = performance.now();
    lockPromise.then((proof) => {
      if (!isMounted || myRound !== roundId) return;
      if (proof && proof.result) {
        const idx = Number(proof.result.index);
        const col = proof.result.color;
        if (idx >= 0 && idx < BASE_STRIP.length && (col === 'red' || col === 'green' || col === 'blue')) {
          lastVerifiedProof = {
            period: proof.period,
            seedHash: proof.seedHash,
            serverSeed: proof.serverSeed,
            color: col,
            mult: Number(proof.result.multiplier || MULTIPLIERS[col])
          };
          prepareSpinTarget(idx, col);
        } else {
          const localIdx = cryptoRandomIndex(BASE_STRIP.length);
          prepareSpinTarget(localIdx, BASE_STRIP[localIdx]);
        }
      } else {
        // Graceful local CSPRNG fallback when offline/unreachable
        const localIdx = cryptoRandomIndex(BASE_STRIP.length);
        prepareSpinTarget(localIdx, BASE_STRIP[localIdx]);
      }
      const waitMore = Math.max(0, TIMINGS.LOCK_MS - (performance.now() - lockStart));
      if (waitMore > 0) {
        setTimeout(() => { if (isMounted && myRound === roundId && state === 'LOCKED') enterSpinPhase(); }, waitMore);
      } else if (state === 'LOCKED') {
        enterSpinPhase();
      }
    });
  }

  function enterSpinPhase() {
    state = 'SPINNING';
    phaseStartMs = performance.now();
  }

  function enterResultPhase() {
    if (settledRoundId === roundId) return; // Prevent double settlement
    settledRoundId = roundId;
    state = 'RESULT';
    phaseStartMs = performance.now();
    currentSlot = spinTargetSlot;

    // Exact centre stop
    applyTrackX(offsetForIndex(currentSlot));
    if (els.track) els.track.classList.remove('is-fast');
    if (els.reelWrap) els.reelWrap.classList.add('is-result');
    if (els.histPending) els.histPending.classList.remove('is-active');

    const winCard = els.track && els.track.querySelector(`[data-slot="${currentSlot}"]`);
    if (winCard) winCard.classList.add('is-winner');
    SFX.stop();

    // History update
    store.history.unshift({
      id: `r-${roundId}-${Date.now()}`,
      color: spinWinnerColor,
      mult: MULTIPLIERS[spinWinnerColor]
    });
    if (store.history.length > 60) store.history.length = 60;

    // Settlement
    const outcome = settleRound(committedBets, spinWinnerColor);
    if (outcome.won) {
      store.balance = round2(store.balance + outcome.payout);
      pushTx('win', outcome.payout, `Win x${outcome.multiplier} (${spinWinnerColor.toUpperCase()})`);

      const winBtn = els[`btn_${spinWinnerColor}`];
      if (winBtn) winBtn.classList.add('is-win-glow');

      if (els.winCallout) {
        els.winCallout.innerHTML = `<strong>x${outcome.multiplier}</strong><span>You Win!</span>`;
        els.winCallout.classList.add('is-show');
      }
      if (els.winToast) {
        els.winToast.innerHTML =
          `<div class="dbl-win-toast-left">` +
            `<strong>You Win! 🎉</strong>` +
            `<span>Multiplier <b>x${outcome.multiplier}</b></span>` +
          `</div>` +
          `<div class="dbl-win-pill">+${fmtCoins(outcome.payout)} Coins</div>`;
        els.winToast.classList.add('is-show');
      }
      SFX.win();
      setTimeout(() => { if (isMounted) SFX.coin(); }, 220);
    }

    saveStore(store);
    renderBalance();
    renderHistory(true);
    renderBets();
  }

  function frame(now) {
    if (!isMounted) return;
    const elapsed = now - phaseStartMs;

    if (state === 'COUNTDOWN') {
      const remMs = serverSynced && serverCloseAtMs > 0
        ? Math.max(0, serverCloseAtMs - serverNowMs())
        : Math.max(0, TIMINGS.COUNTDOWN_MS - elapsed);
      const digit = Math.min(15, Math.ceil(remMs / 1000));
      if (digit !== lastCountdownDigit) {
        lastCountdownDigit = digit;
        if (els.cdNum) {
          els.cdNum.textContent = String(digit);
          els.cdNum.classList.remove('is-pop');
          void els.cdNum.offsetWidth;
          els.cdNum.classList.add('is-pop');
        }
        if (digit > 0 && digit <= 8) {
          SFX.countdownTick(digit);
          // Slight natural visual participant activity during countdown
          participantJitter[0] += Math.random() < 0.35 ? 1 : 0;
          participantJitter[2] += Math.random() < 0.35 ? 1 : 0;
          if (Math.random() < 0.14) participantJitter[1] += 1;
        }
      }
      if (remMs <= 0) enterLockPhase();
    } else if (state === 'LOCKED') {
      // enterSpinPhase() is driven cleanly by enterLockPhase()'s server reveal promise + LOCK_MS floor.
    } else if (state === 'SPINNING' || state === 'SLOWING_DOWN') {
      const p = evalSpinProgress(elapsed);
      state = p.phase;
      const x = spinStartX + (spinTargetX - spinStartX) * p.progress;
      applyTrackX(x);

      if (els.track) {
        els.track.classList.toggle('is-fast', p.speedNorm > 0.65);
      }

      // Sync mechanical tick to card passing centre pointer
      const slotUnderPtr = Math.round(((vpW / 2) - x - cardW / 2) / pitch);
      if (slotUnderPtr !== lastTickSlot) {
        lastTickSlot = slotUnderPtr;
        if (!win.document.hidden) SFX.reelTick(p.speedNorm);
      }

      if (p.phase === 'RESULT') enterResultPhase();
    } else if (state === 'RESULT') {
      if (elapsed >= TIMINGS.RESULT_MS) {
        state = 'RESET';
        phaseStartMs = now;
      }
    } else if (state === 'RESET') {
      if (elapsed >= TIMINGS.RESET_MS) startCountdownRound();
    }

    rafId = win.requestAnimationFrame(frame);
  }

  /* ---------- Settings Dialog ---------- */
  function openSettingsDialog() {
    if (!els.dialog) return;
    SFX.tap();
    const txHTML = store.txs.length
      ? store.txs.slice(0, 25).map((t) =>
          `<div class="dbl-tx-row ${t.kind}"><span>${t.at} · ${t.label}</span><b>${t.amount >= 0 ? '+' : ''}${fmtCoins(t.amount)}</b></div>`
        ).join('')
      : '<div style="font-size:11.5px;color:#8e94a0;text-align:center;padding:8px 0;">No demo rounds played yet.</div>';

    const proofHTML = serverSynced
      ? `<div class="dbl-fair-box" style="word-break:break-all;margin-top:4px;">
           <strong>Live Server Commit-Reveal (Cloudflare D1)</strong><br>
           Round: <code>${serverPeriod || '—'}</code><br>
           Open Hash: <code>${serverSeedHash ? serverSeedHash.slice(0, 24) + '…' : '—'}</code>
           ${lastVerifiedProof ? `<br>Last Settled: <code>${lastVerifiedProof.period}</code> → <b>${lastVerifiedProof.color.toUpperCase()} x${lastVerifiedProof.mult}</b><br>Revealed Seed: <code>${String(lastVerifiedProof.serverSeed || '').slice(0, 24)}…</code>` : ''}
         </div>`
      : `<div class="dbl-fair-box" style="margin-top:4px;"><strong>Offline local CSPRNG mode</strong><br>Server unreachable — using browser cryptographic RNG with zero pre-stored results.</div>`;

    els.dlgBody.innerHTML = `
      <div class="dbl-dlg-row">
        <span>Sound effects</span>
        <button type="button" class="dbl-dlg-btn" id="dblDlgSound">${SFX.isEnabled() ? 'Mute' : 'Unmute'}</button>
      </div>
      <div class="dbl-dlg-row">
        <span>Demo balance (${fmtCoins(store.balance)})</span>
        <button type="button" class="dbl-dlg-btn" id="dblDlgResetBal">Reset 10,000</button>
      </div>
      <div class="dbl-dlg-row">
        <span>Round history</span>
        <button type="button" class="dbl-dlg-btn danger" id="dblDlgClearHist">Clear</button>
      </div>
      <div class="dbl-fair-box">
        <strong>Balanced 28-Outcome Fair Distribution</strong><br>
        • 13 Red (x2) &nbsp;·&nbsp; 13 Green (x2) &nbsp;·&nbsp; 2 Blue (x14)<br>
        • Virtual, non-redeemable demo coins only.<br>
        • Generated with cryptographic RNG independently of player selections, history, or balance.
      </div>
      ${proofHTML}
      <div>
        <div style="font-size:12px;font-weight:700;color:#cfd4dc;margin-bottom:6px;">Recent Demo Transactions</div>
        <div class="dbl-tx-list">${txHTML}</div>
      </div>
    `;

    els.dlgBody.querySelector('#dblDlgSound').addEventListener('click', (e) => {
      const next = !SFX.isEnabled();
      SFX.setEnabled(next);
      store.sound = next;
      saveStore(store);
      e.currentTarget.textContent = next ? 'Mute' : 'Unmute';
      renderSoundToggle();
      if (next) SFX.tap();
    });
    els.dlgBody.querySelector('#dblDlgResetBal').addEventListener('click', () => {
      store.balance = START_BALANCE;
      pushTx('win', 0, 'Demo balance reset to 10,000.00');
      saveStore(store);
      renderBalance();
      renderBets();
      els.dialog.close();
    });
    els.dlgBody.querySelector('#dblDlgClearHist').addEventListener('click', () => {
      store.history = seedHistory();
      store.txs = [];
      saveStore(store);
      renderHistory(false);
      els.dialog.close();
    });

    if (typeof els.dialog.showModal === 'function') els.dialog.showModal();
    else els.dialog.setAttribute('open', '');
  }

  /* ---------- Mount / Unmount ---------- */
  function toggleFullscreen() {
    SFX.tap();
    const doc = win.document;
    const el = els.root || doc.documentElement;
    if (!doc.fullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => {});
    }
  }

  function render(host) {
    unmount();
    isMounted = true;
    rootEl = host;
    store = loadStore();
    SFX.setEnabled(store.sound !== false);

    host.innerHTML = `
      <div class="dbl-root" id="dblRoot">
        <!-- Branded Loading Splash -->
        <div class="dbl-splash" id="dblSplash" aria-hidden="true">
          <div class="dbl-splash-cards">
            <div class="dbl-sc red"><div class="dbl-sc-coin">TP</div></div>
            <div class="dbl-sc blue"><div class="dbl-sc-coin">TP</div></div>
            <div class="dbl-sc green"><div class="dbl-sc-coin">TP</div></div>
          </div>
          <h1 class="dbl-splash-title">DOUBLE</h1>
          <div class="dbl-splash-foot">
            <div class="dbl-splash-brand">Tiranga<i>Play</i></div>
            <div class="dbl-splash-bar"><span id="dblSplashFill"></span></div>
          </div>
        </div>

        <!-- Compact Header -->
        <header class="dbl-header">
          <div class="dbl-brand-bar">
            <button type="button" class="dbl-icon-btn" id="dblBackBtn" aria-label="Back to home">${IC.back}</button>
            <div class="dbl-title-cluster">
              <span class="dbl-wordmark">Tiranga<i>Play</i></span>
              <span class="dbl-x">×</span>
              <span class="dbl-gamename">DOUBLE</span>
              <span class="dbl-demo-badge">DEMO</span>
            </div>
            <button type="button" class="dbl-icon-btn" id="dblFsBtn" aria-label="Toggle fullscreen">${IC.fs}</button>
          </div>

          <div class="dbl-meta-row">
            <div class="dbl-balance-wrap">
              <span class="dbl-wallet-ic" aria-hidden="true">${IC.wallet}</span>
              <span class="dbl-bal-text" id="dblBal">10,000.00<small>Coins</small></span>
            </div>
            <div class="dbl-meta-actions">
              <button type="button" class="dbl-sound-switch" id="dblSoundBtn" aria-label="Mute sound" aria-pressed="true">
                <span class="dbl-sound-knob" id="dblSoundKnob"></span>
              </button>
              <button type="button" class="dbl-icon-btn" id="dblGearBtn" aria-label="Settings">${IC.gear}</button>
            </div>
          </div>

          <div class="dbl-hist-bar">
            <span class="dbl-hist-pending" id="dblHistPending" aria-hidden="true">?</span>
            <div class="dbl-hist-strip" id="dblHistStrip" aria-label="Result history"></div>
            <button type="button" class="dbl-hist-toggle" id="dblHistToggle" aria-label="Expand result history" aria-expanded="false">${IC.chevDown}</button>
          </div>

          <div class="dbl-hist-drawer" id="dblHistDrawer" hidden>
            <div class="dbl-hist-summary" id="dblHistSummary"></div>
            <div class="dbl-hist-grid" id="dblHistGrid"></div>
          </div>
        </header>

        <!-- Main Game Stage -->
        <main class="dbl-stage" id="dblStage">
          <div class="dbl-win-toast" id="dblWinToast" role="status" aria-live="polite"></div>

          <div class="dbl-win-callout" id="dblWinCallout" aria-hidden="true"></div>

          <div class="dbl-reel-wrap" id="dblReelWrap">
            <div class="dbl-ptr dbl-ptr-top" aria-hidden="true"></div>
            <div class="dbl-ptr dbl-ptr-bot" aria-hidden="true"></div>
            <div class="dbl-reel-track" id="dblReelTrack">${buildStripHTML()}</div>
            <div class="dbl-countdown-ov" id="dblCountdownOv">
              <div class="dbl-cd-num" id="dblCdNum">8</div>
              <div class="dbl-cd-sub">Place your bets!</div>
            </div>
          </div>

          <div class="dbl-stage-spacer" aria-hidden="true"></div>
        </main>

        <!-- Warning Toast -->
        <div class="dbl-warn-toast" id="dblWarnToast" role="alert"></div>

        <!-- Bottom Control Panel -->
        <section class="dbl-dock" aria-label="Selection controls">
          <div class="dbl-bet-card">
            <div class="dbl-total-row">Total bet: <strong id="dblTotalBet">0.00 Coins</strong></div>

            <div class="dbl-colors" id="dblColors">
              <button type="button" class="dbl-color-btn red" id="dblBtnRed" aria-label="Select Red x2">
                <span class="dbl-mult-ghost">x2</span>
                <span id="dblChipRed"></span>
              </button>
              <button type="button" class="dbl-color-btn blue" id="dblBtnBlue" aria-label="Select Blue x14">
                <span class="dbl-mult-ghost">x14</span>
                <span id="dblChipBlue"></span>
              </button>
              <button type="button" class="dbl-color-btn green" id="dblBtnGreen" aria-label="Select Green x2">
                <span class="dbl-mult-ghost">x2</span>
                <span id="dblChipGreen"></span>
              </button>

              <button type="button" class="dbl-combo-btn dbl-combo-rb" id="dblComboRB" aria-label="Select Red and Blue combination">
                <span class="dbl-combo-core"></span>
              </button>
              <button type="button" class="dbl-combo-btn dbl-combo-bg" id="dblComboBG" aria-label="Select Green and Blue combination">
                <span class="dbl-combo-core"></span>
              </button>
            </div>
          </div>

          <div class="dbl-chip-collapse" id="dblChipCollapse">
            <div class="dbl-denom-pop" id="dblDenomPop" hidden role="listbox" aria-label="Chip denomination">
              ${DENOMS.map((d) => `<button type="button" class="dbl-denom-opt${store.denom === d ? ' is-active' : ''}" data-denom="${d}">${fmtChip(d)}</button>`).join('')}
            </div>

            <div class="dbl-chip-row">
              <button type="button" class="dbl-act-btn" id="dblUndoBtn" aria-label="Undo last selection">${IC.undo}</button>
              <button type="button" class="dbl-chip-selector" id="dblDenomBtn" aria-label="Change chip denomination">${fmtChip(store.denom)}</button>
              <button type="button" class="dbl-act-btn" id="dblRightActBtn" aria-label="Double or repeat selection">${IC.repeat}</button>
            </div>
          </div>
        </section>

        <!-- Native Light-Dismiss Settings Dialog -->
        <dialog class="dbl-dialog" id="dblDialog" closedby="any" aria-labelledby="dblDlgTitle">
          <div class="dbl-dlg-head">
            <h2 id="dblDlgTitle">DOUBLE Settings &amp; Demo Info</h2>
            <button type="button" class="dbl-icon-btn" id="dblDlgClose" aria-label="Close settings">${IC.close}</button>
          </div>
          <div class="dbl-dlg-body" id="dblDlgBody"></div>
        </dialog>
      </div>
    `;

    els = {
      root: host.querySelector('#dblRoot'),
      splash: host.querySelector('#dblSplash'),
      splashFill: host.querySelector('#dblSplashFill'),
      bal: host.querySelector('#dblBal'),
      soundBtn: host.querySelector('#dblSoundBtn'),
      soundKnob: host.querySelector('#dblSoundKnob'),
      histPending: host.querySelector('#dblHistPending'),
      histStrip: host.querySelector('#dblHistStrip'),
      histToggle: host.querySelector('#dblHistToggle'),
      histDrawer: host.querySelector('#dblHistDrawer'),
      histSummary: host.querySelector('#dblHistSummary'),
      histGrid: host.querySelector('#dblHistGrid'),
      winToast: host.querySelector('#dblWinToast'),
      winCallout: host.querySelector('#dblWinCallout'),
      reelWrap: host.querySelector('#dblReelWrap'),
      track: host.querySelector('#dblReelTrack'),
      countdownOv: host.querySelector('#dblCountdownOv'),
      cdNum: host.querySelector('#dblCdNum'),
      warnToast: host.querySelector('#dblWarnToast'),
      totalBet: host.querySelector('#dblTotalBet'),
      colors: host.querySelector('#dblColors'),
      btn_red: host.querySelector('#dblBtnRed'),
      btn_blue: host.querySelector('#dblBtnBlue'),
      btn_green: host.querySelector('#dblBtnGreen'),
      chip_red: host.querySelector('#dblChipRed'),
      chip_blue: host.querySelector('#dblChipBlue'),
      chip_green: host.querySelector('#dblChipGreen'),
      comboRB: host.querySelector('#dblComboRB'),
      comboBG: host.querySelector('#dblComboBG'),
      chipCollapse: host.querySelector('#dblChipCollapse'),
      denomPop: host.querySelector('#dblDenomPop'),
      undoBtn: host.querySelector('#dblUndoBtn'),
      denomBtn: host.querySelector('#dblDenomBtn'),
      rightActBtn: host.querySelector('#dblRightActBtn'),
      dialog: host.querySelector('#dblDialog'),
      dlgBody: host.querySelector('#dblDlgBody')
    };

    // Event wiring
    host.querySelector('#dblBackBtn').addEventListener('click', () => {
      SFX.tap();
      win.location.hash = '#home';
    });
    host.querySelector('#dblFsBtn').addEventListener('click', toggleFullscreen);
    els.soundBtn.addEventListener('click', () => {
      const next = !SFX.isEnabled();
      SFX.setEnabled(next);
      store.sound = next;
      saveStore(store);
      renderSoundToggle();
      if (next) SFX.tap();
    });
    host.querySelector('#dblGearBtn').addEventListener('click', openSettingsDialog);
    host.querySelector('#dblDlgClose').addEventListener('click', () => els.dialog.close());

    // Fallback light-dismiss for Safari / browsers lacking <dialog closedby>
    if (els.dialog && typeof win.HTMLDialogElement !== 'undefined' && !('closedBy' in win.HTMLDialogElement.prototype)) {
      els.dialog.addEventListener('click', (event) => {
        if (event.target !== els.dialog) return;
        const r = els.dialog.getBoundingClientRect();
        const inside = r.top <= event.clientY && event.clientY <= r.top + r.height && r.left <= event.clientX && event.clientX <= r.left + r.width;
        if (!inside) els.dialog.close();
      });
    }

    els.histToggle.addEventListener('click', () => {
      SFX.tap();
      const open = els.histDrawer.hidden;
      els.histDrawer.hidden = !open;
      els.histToggle.classList.toggle('is-open', open);
      els.histToggle.setAttribute('aria-expanded', String(open));
    });

    els.btn_red.addEventListener('click', () => addBets({ red: store.denom }));
    els.btn_blue.addEventListener('click', () => addBets({ blue: store.denom }));
    els.btn_green.addEventListener('click', () => addBets({ green: store.denom }));
    els.comboRB.addEventListener('click', () => addBets({ red: store.denom, blue: store.denom }));
    els.comboBG.addEventListener('click', () => addBets({ green: store.denom, blue: store.denom }));
    els.undoBtn.addEventListener('click', undoBet);
    els.rightActBtn.addEventListener('click', handleRightAction);

    els.denomBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      SFX.tap();
      els.denomPop.hidden = !els.denomPop.hidden;
    });

    els.denomPop.querySelectorAll('[data-denom]').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = Number(opt.dataset.denom);
        if (!DENOMS.includes(val)) return;
        store.denom = val;
        saveStore(store);
        els.denomPop.querySelectorAll('[data-denom]').forEach((b) => b.classList.toggle('is-active', b === opt));
        SFX.tap();
        renderBets();
        closeDenomPopover();
      });
    });

    els.root.addEventListener('click', (e) => {
      if (!els.denomPop.hidden && !els.denomPop.contains(e.target) && e.target !== els.denomBtn) {
        closeDenomPopover();
      }
      if (!els.histDrawer.hidden && !els.histDrawer.contains(e.target) && !els.histToggle.contains(e.target)) {
        els.histDrawer.hidden = true;
        els.histToggle.classList.remove('is-open');
        els.histToggle.setAttribute('aria-expanded', 'false');
      }
    });

    onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDenomPopover();
        if (els.histDrawer && !els.histDrawer.hidden) {
          els.histDrawer.hidden = true;
          els.histToggle.classList.remove('is-open');
          els.histToggle.setAttribute('aria-expanded', 'false');
        }
      }
    };
    win.addEventListener('keydown', onKeyDown);

    onResizeWin = () => measureGeometry();
    win.addEventListener('resize', onResizeWin);
    if (typeof win.ResizeObserver === 'function') {
      resizeObs = new win.ResizeObserver(() => measureGeometry());
      resizeObs.observe(els.reelWrap);
    }

    onVisChange = () => {
      if (!isMounted || win.document.hidden) return;
      measureGeometry();
    };
    win.document.addEventListener('visibilitychange', onVisChange);

    // Initial render
    renderBalance();
    renderSoundToggle();
    renderHistory(false);
    measureGeometry();

    // Smooth splash progress & fade out
    win.requestAnimationFrame(() => {
      if (els.splashFill) els.splashFill.style.transform = 'scaleX(1)';
    });
    splashTimer = setTimeout(() => {
      if (els.splash) els.splash.classList.add('is-hidden');
    }, 620);

    startCountdownRound();
    rafId = win.requestAnimationFrame(frame);
  }

  function unmount() {
    isMounted = false;
    if (rafId) { win.cancelAnimationFrame(rafId); rafId = 0; }
    if (splashTimer) { clearTimeout(splashTimer); splashTimer = null; }
    if (warnTimer) { clearTimeout(warnTimer); warnTimer = null; }
    if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
    if (onResizeWin) { win.removeEventListener('resize', onResizeWin); onResizeWin = null; }
    if (onVisChange) { win.document.removeEventListener('visibilitychange', onVisChange); onVisChange = null; }
    if (onKeyDown) { win.removeEventListener('keydown', onKeyDown); onKeyDown = null; }
    if (rootEl) rootEl = null;
    els = {};
  }

  return {
    DoubleEngine,
    DoubleUI: { render, unmount }
  };
});
