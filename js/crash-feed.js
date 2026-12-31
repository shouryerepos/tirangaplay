/* =====================================================================
   TirangaPlay · Shared Deterministic Crash Betters Feed
   Uses 18 bundled illustrated portrait avatars (assets/avatars/av_01..18.jpg)
   with unique masked player IDs, stakes, and staggered cash-out targets
   seeded strictly by (gameTag, roundId).
   Every new round rotates fresh players, portraits, stakes, and cash-outs.
   Strictly simulated demo lobby entries (virtual coins only).
   ===================================================================== */
window.TP = window.TP || {};

TP.CrashFeed = (function () {
  const AVATAR_POOL = Array.from({ length: 18 }, (_, i) => `assets/avatars/av_${String(i + 1).padStart(2, '0')}.jpg`);

  const BG_PALETTES = [
    ['#2563eb', '#7c3aed'], ['#059669', '#0d9488'], ['#ea580c', '#db2777'],
    ['#7c3aed', '#db2777'], ['#0284c7', '#2563eb'], ['#d97706', '#dc2626'],
    ['#16a34a', '#65a30d'], ['#4f46e5', '#06b6d4'], ['#e11d48', '#f59e0b'],
    ['#0f766e', '#3b82f6'], ['#9333ea', '#6366f1'], ['#be123c', '#7c3aed']
  ];

  const STAKE_STEPS = [
    100, 150, 200, 250, 300, 400, 500, 600, 750, 800, 1000, 1200,
    1500, 1800, 2000, 2500, 3200, 3400, 3700, 3900, 4200, 4800, 5400, 6100, 6600, 6800, 8000
  ];

  function hash32(str) {
    if (TP.RNG && typeof TP.RNG.hash32 === 'function') return TP.RNG.hash32(str);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seedStr) {
    let a = hash32(seedStr) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function makeMaskedUser(rng) {
    const first = 1 + Math.floor(rng() * 9); // 1-9
    const last = Math.floor(rng() * 10);     // 0-9
    return `${first}***${last}`;
  }

  function avatarHTML(src, size, fallbackBg, label) {
    const px = size || 28;
    const ch = String(label || 'P').slice(-1);
    const fb = `this.style.display='none';this.nextElementSibling.style.display='inline-flex';`;
    return `<span class="cf-av-wrap" style="width:${px}px;height:${px}px;border-radius:50%;overflow:hidden;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:${fallbackBg || '#232a36'}">` +
      `<img src="${src}" alt="" loading="lazy" class="cf-avatar" width="${px}" height="${px}" style="width:100%;height:100%;object-fit:cover;display:block" onerror="${fb}">` +
      `<span style="display:none;width:100%;height:100%;align-items:center;justify-content:center;font-size:${Math.max(9, Math.round(px * 0.38))}px;font-weight:800;color:#fff">${ch}</span>` +
      `</span>`;
  }

  function avatarSVG(seedStr, size) {
    const rng = makeRng(`av_art:${seedStr}`);
    const src = AVATAR_POOL[Math.floor(rng() * AVATAR_POOL.length)];
    const bg = BG_PALETTES[Math.floor(rng() * BG_PALETTES.length)][0];
    return avatarHTML(src, size || 28, bg, seedStr);
  }

  function getTotalCount(roundId, gameTag) {
    const rng = makeRng(`cnt:${gameTag}:${Math.floor(Number(roundId) || 0)}`);
    if (gameTag === 'av') return 1120 + Math.floor(rng() * 780);
    if (gameTag === 'lj') return 420 + Math.floor(rng() * 410);
    return 240 + Math.floor(rng() * 290);
  }

  function buildRoundBetters(roundId, gameTag, count) {
    const rid = Math.floor(Number(roundId) || 0);
    const tag = String(gameTag || 'av');
    const n = Math.max(4, Math.min(18, Number(count) || 13));
    const rng = makeRng(`betters_v2:${tag}:${rid}`);

    // Shuffle all 18 portraits so every player in the round has a UNIQUE avatar
    const avatars = shuffle(AVATAR_POOL, rng);
    const usedNames = new Set();

    const rows = [];
    for (let i = 0; i < n; i++) {
      let name = makeMaskedUser(rng);
      let tries = 0;
      while (usedNames.has(name) && tries < 8) {
        name = makeMaskedUser(rng);
        tries++;
      }
      usedNames.add(name);

      const base = STAKE_STEPS[Math.floor(rng() * STAKE_STEPS.length)];
      const stake = base;
      const pal = BG_PALETTES[Math.floor(rng() * BG_PALETTES.length)];
      const avatarSrc = avatars[i % avatars.length];

      // Realistic staggered cash-out distribution
      const bucket = rng();
      let target;
      if (bucket < 0.36) target = 1.12 + rng() * 0.78;
      else if (bucket < 0.76) target = 1.90 + rng() * 2.45;
      else target = 4.35 + rng() * 10.5;
      target = Math.round(target * 100) / 100;

      const avatarSeed = `${tag}:${rid}:${i}:${avatarSrc}`;
      rows.push({
        name,
        color: pal[0],
        avatarSrc,
        avatar: avatarHTML(avatarSrc, 28, pal[0], name),
        avatarSeed,
        stake,
        target,
        cashedAt: 0,
        payout: 0,
        won: false
      });
    }

    // Sort highest stake first like real crash lobbies
    rows.sort((a, b) => b.stake - a.stake);
    return rows;
  }

  return { buildRoundBetters, avatarSVG, avatarHTML, getTotalCount, AVATAR_POOL };
})();
