/* =====================================================================
   PART 1 — 01-core-rng.js · Seeded RNG, Hashing, Formatters, Sound
   Every round receives a deterministic seed committed before close.
   ===================================================================== */
window.TP = window.TP || {};

TP.RNG = (function () {
  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeSeedHex(gameId, period) {
    const entropy = `${gameId}|${period}|${Date.now()}|${Math.random().toString(36).slice(2, 10)}`;
    const a = hashString(entropy).toString(16).padStart(8, '0');
    const b = hashString(entropy + '::b').toString(16).padStart(8, '0');
    const c = hashString(entropy + '::c').toString(16).padStart(8, '0');
    const d = hashString(entropy + '::d').toString(16).padStart(8, '0');
    return `${a}${b}${c}${d}`;
  }

  function mulberry32(seedInt) {
    let t = seedInt >>> 0;
    return function () {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fromSeed(seedHex) {
    return mulberry32(hashString(seedHex));
  }

  function pickInt(rand, min, max) {
    return Math.floor(rand() * (max - min + 1)) + min;
  }

  function shuffle(rand, arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function makeDeck(rand) {
    const deck = [];
    for (const suit of SUITS) {
      for (let i = 0; i < RANKS.length; i++) {
        deck.push({
          rank: RANKS[i],
          suit,
          val: i + 1, // A=1..K=13
          bjVal: i === 0 ? 11 : Math.min(10, i + 1),
          red: suit === '♥' || suit === '♦'
        });
      }
    }
    return rand ? shuffle(rand, deck) : deck;
  }

  // Crash multiplier formula: 3% instant bust, P(crash >= m) = (rtp/100) / m, capped 100x
  function crashPoint(rand, rtpPct) {
    const r = rand();
    const edge = Math.max(0.85, Math.min(0.99, (rtpPct || 97) / 100));
    if (r < (1 - edge)) return 1.00;
    const raw = edge / Math.max(0.0001, 1 - r);
    return Math.min(100.00, Math.max(1.00, Math.floor(raw * 100) / 100));
  }

  return { hashString, makeSeedHex, fromSeed, pickInt, shuffle, makeDeck, crashPoint, SUITS, RANKS };
})();

TP.Fmt = {
  money(n) {
    const v = Number(n) || 0;
    return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  },
  short(n) {
    return Number(n || 0).toFixed(2);
  },
  esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },
  dateStamp() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  },
  time(ts) {
    return new Date(ts).toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  },
  uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 9000 + 1000)}`;
  },
  wingoMeta(num) {
    const n = Number(num);
    if (n === 0) return { number: 0, colors: ['red', 'violet'], primary: 'violet', ball: 'red-violet', size: 'Small' };
    if (n === 5) return { number: 5, colors: ['green', 'violet'], primary: 'violet', ball: 'green-violet', size: 'Big' };
    if (n % 2 === 1) return { number: n, colors: ['green'], primary: 'green', ball: 'green', size: n >= 5 ? 'Big' : 'Small' };
    return { number: n, colors: ['red'], primary: 'red', ball: 'red', size: n >= 5 ? 'Big' : 'Small' };
  }
};

TP.Sound = (function () {
  let ctx = null;
  function getCtx() {
    if (TP.Store && !TP.Store.get().settings.sound) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }
  function beep(freq, dur, type, vol, delay) {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    tap: () => beep(600, 0.05, 'triangle', 0.04),
    bet: () => { beep(500, 0.06, 'triangle', 0.06); beep(740, 0.08, 'triangle', 0.06, 0.05); },
    win: () => { beep(523, 0.12, 'triangle', 0.08); beep(659, 0.12, 'triangle', 0.08, 0.07); beep(784, 0.16, 'sine', 0.09, 0.14); beep(1046, 0.24, 'sine', 0.1, 0.22); },
    lose: () => { beep(290, 0.14, 'sawtooth', 0.04); beep(210, 0.2, 'sawtooth', 0.035, 0.1); },
    tick: (u) => beep(u ? 960 : 520, 0.04, 'square', u ? 0.03 : 0.015),
    coin: () => { beep(980, 0.07, 'sine', 0.06); beep(1320, 0.14, 'sine', 0.06, 0.05); }
  };
})();
