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
      return meta.colors.includes(bet.selection) ? round2(bet.stake * p.color) : 0;
    }
    if (bet.type === 'number') return Number(bet.selection) === meta.number ? round2(bet.stake * p.number) : 0;
    if (bet.type === 'size') return String(bet.selection).toLowerCase() === meta.size.toLowerCase() ? round2(bet.stake * p.size) : 0;
    return 0;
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

// Deterministic hash-PRNG (used only for offline local demo mode when API_BASE is empty)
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
  function ac() {
    if (!ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return ctx;
  }
  function tone(freq, dur, type, vol) {
    if (!enabled) return;
    try {
      const c = ac();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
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
  return {
    setEnabled: (v) => { enabled = !!v; },
    tap: () => tone(520, 0.045, 'triangle', 0.025),
    tick: () => tone(780, 0.05, 'sine', 0.03),
    lockTick: () => tone(940, 0.08, 'square', 0.022),
    coin: () => { tone(660, 0.08, 'sine', 0.04); setTimeout(() => tone(990, 0.14, 'sine', 0.04), 60); },
    win: () => { tone(523, 0.1, 'triangle', 0.05); setTimeout(() => tone(659, 0.1, 'triangle', 0.05), 80); setTimeout(() => tone(784, 0.22, 'triangle', 0.05), 160); },
    loss: () => { tone(280, 0.14, 'sawtooth', 0.03); setTimeout(() => tone(210, 0.2, 'sawtooth', 0.03), 100); }
  };
})();
