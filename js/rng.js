/* =====================================================================
   Tiranga Play · Win Go — Shared Math, Formatting, PRNG & Audio Helpers
   ===================================================================== */
window.TP = window.TP || {};

TP.Fmt = {
  esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },
  money(n) {
    const num = Number(n) || 0;
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  },
  dateStamp(ms) {
    const d = new Date(ms || Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  },
  dateTime(ms) {
    const d = new Date(ms || Date.now());
    const p = (v) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  },
  uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  },
  wingoMeta(n) {
    const num = Math.max(0, Math.min(9, Number(n) || 0));
    const isBig = num >= 5;
    let colors = [];
    let ball = '';
    if (num === 0) { colors = ['red', 'violet']; ball = 'red-violet'; }
    else if (num === 5) { colors = ['green', 'violet']; ball = 'green-violet'; }
    else if (num % 2 === 1) { colors = ['green']; ball = 'green'; }
    else { colors = ['red']; ball = 'red'; }
    return { number: num, size: isBig ? 'Big' : 'Small', colors, ball };
  },
  settleBet(bet, resultNum) {
    const meta = TP.Fmt.wingoMeta(resultNum);
    const p = TP_CONFIG.PAYOUTS;
    if (bet.type === 'color') {
      if (bet.selection === 'violet') return meta.colors.includes('violet') ? round2(bet.stake * p.violet) : 0;
      if (bet.selection === 'green' && resultNum === 5) return round2(bet.stake * p.greenFive);
      return meta.colors.includes(bet.selection) ? round2(bet.stake * p.color) : 0;
    }
    if (bet.type === 'number') return Number(bet.selection) === meta.number ? round2(bet.stake * p.number) : 0;
    if (bet.type === 'size') return String(bet.selection).toLowerCase() === meta.size.toLowerCase() ? round2(bet.stake * p.size) : 0;
    return 0;
  },
  postUnlockRtp(roundsRemaining) {
    return Number(roundsRemaining) > 0 ? 1.08 : 0.96;
  },
  decrementPostUnlockRounds(roundsRemaining) {
    return Math.max(0, Math.floor(Number(roundsRemaining) || 0) - 1);
  },
  selectDigitForRtp(seed, payoutRatios, targetRtp) {
    if (!Array.isArray(payoutRatios) || payoutRatios.length !== 10
      || !payoutRatios.every((ratio) => Number.isFinite(ratio) && ratio >= 0)
      || !Number.isFinite(targetRtp) || targetRtp <= 0) {
      throw new RangeError('Ten non-negative payout ratios and a positive target RTP are required.');
    }
    const lower = Math.max(...payoutRatios.filter((ratio) => ratio <= targetRtp));
    const upper = Math.min(...payoutRatios.filter((ratio) => ratio >= targetRtp));
    const salt = `${seed}:target:${targetRtp.toFixed(4)}`;
    const pickFrom = (ratio, suffix) => {
      const choices = payoutRatios.reduce((out, value, index) => {
        if (value === ratio) out.push(index);
        return out;
      }, []);
      return choices[TP.RNG.hash32(`${salt}:${suffix}`) % choices.length];
    };
    if (lower === upper) return pickFrom(lower, 'exact');
    if (!Number.isFinite(lower)) return pickFrom(upper, 'upper');
    if (!Number.isFinite(upper)) return pickFrom(lower, 'lower');
    const highChance = (targetRtp - lower) / (upper - lower);
    const side = TP.RNG.hash32(`${salt}:side`) / 4294967296 < highChance ? upper : lower;
    return pickFrom(side, 'result');
  },
  modeInfo(modeSec) {
    return TP_CONFIG.MODES.find((m) => m.id === Number(modeSec)) || TP_CONFIG.MODES[0];
  },
  periodForIndex(modeSec, slotIndex) {
    const m = TP.Fmt.modeInfo(modeSec);
    const startMs = slotIndex * modeSec * 1000;
    const dayStartSec = Math.floor(Date.UTC(
      new Date(startMs).getUTCFullYear(),
      new Date(startMs).getUTCMonth(),
      new Date(startMs).getUTCDate()
    ) / 1000);
    const seqToday = Math.floor((slotIndex * modeSec - dayStartSec) / modeSec) + 1;
    const stamp = (() => {
      const d = new Date(startMs);
      return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    })();
    return `${stamp}${m.code}${String(seqToday).padStart(5, '0')}`;
  },
  digits(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return [mm[0], mm[1], ss[0], ss[1]];
  },
  formatShortClock(sec) {
    const [a, b, c, d] = TP.Fmt.digits(sec);
    return `${a}${b}:${c}${d}`;
  },
  computeStats(rounds) {
    // Expects newest-first array (uses up to last 100)
    const sample = rounds.slice(0, 100);
    const missing = Array(10).fill(0);
    const freq = Array(10).fill(0);
    const maxCons = Array(10).fill(0);
    const curCons = Array(10).fill(0);
    const avgGap = Array(10).fill(0);

    // Current missing count from newest
    for (let d = 0; d <= 9; d++) {
      let gap = 0;
      for (let i = 0; i < sample.length; i++) {
        if (sample[i].number === d) break;
        gap++;
      }
      missing[d] = gap;
    }

    // Oldest -> newest for streaks and frequencies
    const rev = [...sample].reverse();
    for (const r of rev) {
      freq[r.number]++;
      for (let d = 0; d <= 9; d++) {
        if (r.number === d) {
          curCons[d]++;
          if (curCons[d] > maxCons[d]) maxCons[d] = curCons[d];
        } else {
          curCons[d] = 0;
        }
      }
    }
    for (let d = 0; d <= 9; d++) {
      avgGap[d] = freq[d] > 0 ? Math.max(1, Math.round((sample.length - freq[d]) / freq[d])) : sample.length;
    }
    return { count: sample.length, missing, avgGap, freq, maxCons };
  }
};

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

// Deterministic hash-PRNG (used only for offline preview mode when API_BASE is empty)
TP.RNG = (function () {
  function hash32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function pickDigitFromSeed(seedStr) {
    // High-entropy local draw using Web Crypto when available, seeded fallback for history backfill
    const h = hash32(seedStr);
    const t = Math.imul(h ^ (h >>> 15), 2246822507);
    const u = Math.imul(t ^ (t >>> 13), 3266489909);
    return ((u ^ (u >>> 16)) >>> 0) % 10;
  }
  function randomDigit() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % 10;
    }
    return Math.floor(Math.random() * 10);
  }
  function fakeHash(str) {
    return hash32(str).toString(16).padStart(8, '0') + hash32(str + '_b').toString(16).padStart(8, '0');
  }
  return { hash32, pickDigitFromSeed, randomDigit, fakeHash };
})();

TP.Sound = (function () {
  let ctx = null;
  let enabled = true;
  let bgmTimer = null;
  let bgmMode = '';
  let bgmStep = 0;
  let bgmGain = null;
  let unlockBound = false;

  function ac() {
    if (!ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx && ctx.state === 'suspended' && enabled) {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function bindUnlock() {
    if (unlockBound || typeof document === 'undefined') return;
    unlockBound = true;
    const unlock = () => {
      if (enabled && ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (enabled && bgmMode && !bgmTimer) startBgm(bgmMode);
    };
    ['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
      document.addEventListener(evt, unlock, { passive: true });
    });
  }

  function getBgmMaster(c) {
    if (!bgmGain) {
      bgmGain = c.createGain();
      bgmGain.gain.value = 0.22;
      bgmGain.connect(c.destination);
    }
    return bgmGain;
  }

  function playNote(c, dest, freq, startOffset, dur, type, vol, cutoff) {
    const t0 = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    let node = osc;
    if (cutoff) {
      const filt = c.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff, t0);
      node.connect(filt);
      node = filt;
    }
    node.connect(g);
    g.connect(dest);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  function playNoiseBurst(c, dest, startOffset, dur, freqStart, freqEnd, vol, q) {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = q || 1.2;
    const t0 = c.currentTime + startOffset;
    filt.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd) filt.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function tone(freq, dur, type, vol) {
    if (!enabled) return;
    try {
      const c = ac();
      if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.value = vol || 0.04;
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      osc.stop(c.currentTime + dur);
    } catch { /* ignore audio block */ }
  }

  // Original synthesized lounge loop for Aviator (96 BPM) & space-synth beat for Lucky Jet (112 BPM)
  const AVIATOR_CHORDS = [
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [130.81, 196.00, 246.94, 293.66], // Cmaj9
    [196.00, 246.94, 293.66, 392.00]  // G
  ];
  const LUCKYJET_CHORDS = [
    [164.81, 246.94, 329.63, 392.00], // Em
    [130.81, 196.00, 261.63, 329.63], // C
    [196.00, 246.94, 293.66, 392.00], // G
    [146.83, 220.00, 293.66, 369.99]  // D
  ];
  const LUCKYJET_ARP = [329.63, 392.00, 493.88, 659.25, 493.88, 392.00, 587.33, 493.88];

  function tickBgm() {
    if (!enabled || !bgmMode) return;
    try {
      const c = ac();
      if (!c || c.state !== 'running') return;
      const dest = getBgmMaster(c);
      const step = bgmStep++;
      if (bgmMode === 'aviator') {
        // Warm lounge pad + gentle bass pulse + airy hat
        const chordIdx = Math.floor(step / 8) % AVIATOR_CHORDS.length;
        const chord = AVIATOR_CHORDS[chordIdx];
        if (step % 8 === 0) {
          chord.forEach((f) => playNote(c, dest, f, 0, 2.35, 'triangle', 0.045, 900));
        }
        if (step % 2 === 0) {
          playNote(c, dest, chord[0] * 0.5, 0, 0.36, 'sine', 0.14);
        }
        if (step % 2 === 1) {
          playNoiseBurst(c, dest, 0, 0.055, 5200, 3200, 0.018, 2.2);
        }
        if (step % 4 === 2) {
          const melody = [523.25, 493.88, 392.00, 440.00][chordIdx];
          playNote(c, dest, melody, 0, 0.48, 'sine', 0.04, 1400);
        }
      } else if (bgmMode === 'luckyjet') {
        // Energetic space-synth pulse + shimmering arpeggio + kick
        const chordIdx = Math.floor(step / 8) % LUCKYJET_CHORDS.length;
        const chord = LUCKYJET_CHORDS[chordIdx];
        if (step % 8 === 0) {
          chord.forEach((f) => playNote(c, dest, f, 0, 1.95, 'sawtooth', 0.024, 720));
        }
        if (step % 2 === 0) {
          // Punchy synth kick drop
          const kOsc = c.createOscillator();
          const kG = c.createGain();
          const t0 = c.currentTime;
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(128, t0);
          kOsc.frequency.exponentialRampToValueAtTime(42, t0 + 0.12);
          kG.gain.setValueAtTime(0.18, t0);
          kG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
          kOsc.connect(kG);
          kG.connect(dest);
          kOsc.start(t0);
          kOsc.stop(t0 + 0.2);
        }
        if (step % 2 === 1) {
          playNoiseBurst(c, dest, 0, 0.045, 7600, 4800, 0.022, 2.0);
        }
        const arpF = LUCKYJET_ARP[step % LUCKYJET_ARP.length] * (chordIdx === 1 ? 0.9 : chordIdx === 3 ? 1.12 : 1.0);
        playNote(c, dest, arpF, 0, 0.22, 'triangle', 0.042, 2200);
      }
    } catch { /* ignore */ }
  }

  function startBgm(mode) {
    bindUnlock();
    const target = mode === 'luckyjet' ? 'luckyjet' : 'aviator';
    if (bgmMode === target && bgmTimer) return;
    stopBgm();
    bgmMode = target;
    bgmStep = 0;
    if (!enabled) return;
    ac();
    const intervalMs = target === 'luckyjet' ? 268 : 312;
    tickBgm();
    bgmTimer = setInterval(tickBgm, intervalMs);
  }

  function stopBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    bgmMode = '';
  }

  return {
    setEnabled: (v) => {
      enabled = !!v;
      if (!enabled && bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      else if (enabled && bgmMode && !bgmTimer) startBgm(bgmMode);
    },
    startBgm,
    stopBgm,
    tap: () => tone(520, 0.045, 'triangle', 0.025),
    tick: () => tone(780, 0.05, 'sine', 0.03),
    lockTick: () => tone(940, 0.08, 'square', 0.022),
    balance: () => { tone(660, 0.08, 'sine', 0.04); setTimeout(() => tone(990, 0.14, 'sine', 0.04), 60); },
    win: () => { tone(523, 0.1, 'triangle', 0.05); setTimeout(() => tone(659, 0.1, 'triangle', 0.05), 80); setTimeout(() => tone(784, 0.22, 'triangle', 0.05), 160); },
    cashout: () => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        [587.33, 783.99, 987.77, 1174.66].forEach((f, i) => playNote(c, c.destination, f, i * 0.055, 0.22, 'triangle', 0.055));
      } catch { /* */ }
    },
    takeoff: () => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        playNoiseBurst(c, c.destination, 0, 0.42, 320, 1400, 0.06, 1.4);
        playNote(c, c.destination, 180, 0, 0.35, 'sine', 0.04);
      } catch { /* */ }
    },
    flewAway: () => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        playNoiseBurst(c, c.destination, 0, 0.45, 1300, 220, 0.065, 1.2);
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, c.currentTime);
        osc.frequency.exponentialRampToValueAtTime(110, c.currentTime + 0.34);
        g.gain.setValueAtTime(0.035, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.38);
        osc.connect(g);
        g.connect(c.destination);
        osc.start();
        osc.stop(c.currentTime + 0.4);
      } catch { /* */ }
    },
    gem: (step) => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        const base = 587.33 * Math.pow(1.06, Math.min(18, Number(step) || 0));
        playNote(c, c.destination, base, 0, 0.14, 'triangle', 0.05);
        playNote(c, c.destination, base * 1.5, 0.035, 0.18, 'sine', 0.035);
      } catch { /* */ }
    },
    boom: () => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        playNoiseBurst(c, c.destination, 0, 0.42, 420, 75, 0.085, 0.9);
        playNote(c, c.destination, 95, 0, 0.34, 'sawtooth', 0.06, 260);
      } catch { /* */ }
    },
    peg: (intensity) => {
      if (!enabled) return;
      try {
        const c = ac();
        if (!c) return;
        const f = 760 + (Math.random() * 140) + (Number(intensity) || 0) * 60;
        playNote(c, c.destination, f, 0, 0.045, 'sine', 0.014);
      } catch { /* */ }
    },
    loss: () => { tone(280, 0.14, 'sawtooth', 0.03); setTimeout(() => tone(210, 0.2, 'sawtooth', 0.03), 100); }
  };
})();
