/* =====================================================================
   TirangaPlay · Shared Deterministic Crash Betters Feed
   Generates unique names, illustrated SVG avatars, stakes, and staggered
   cash-out targets seeded strictly by (gameTag, roundId).
   Every device viewing the same round sees the exact same players,
   avatars, stakes, and cash-out multipliers. Every new round rotates
   fresh players, portraits, stakes, and cash-out timings.
   Strictly simulated demo lobby entries (virtual coins only).
   ===================================================================== */
window.TP = window.TP || {};

TP.CrashFeed = (function () {
  const NAMES = [
    'Arjun_77', 'PriyaK', 'Rahul_M', 'Ananya92', 'Sid_X', 'Neha_01',
    'Vikram_P', 'Kabir_R', 'Pooja_S', 'Dev_99', 'Tanvi_G', 'Rishi_K',
    'Sneha_B', 'Manish_D', 'Kunal_J', 'Aarti_V', 'Nikhil_T', 'Divya_N',
    'Sahil_C', 'Ritu_H', 'Gaurav_L', 'Meera_W', 'Aditya_Q', 'Komal_Z',
    'Yash_14', 'Nisha_88', 'Aryan_52', 'Shreya_3', 'Varun_66', 'Isha_24',
    'Omkar_7', 'Kajal_11', 'Suresh90', 'Poonam_5', 'Harsh_44', 'Bhavna_8',
    'Deepak_2', 'Swati_31', 'Aman_78', 'Sonal_6', 'Rohan_45', 'Tanya_19',
    'Karthik7', 'Simran_K', 'Vivek_84', 'Payal_12', 'Mohit_39', 'Nandini5',
    'Rajesh_9', 'Kritika8', 'Tarun_63', 'Alka_27', 'Pranav_4', 'Zoya_71',
    'MaxFly', 'Elena_V', 'Alex_707', 'Luna_X', 'Nova_21', 'Marco_R',
    'Kai_19', 'Mina_12', 'Leo_91', 'Maya_44', 'Tariq_M', 'Sam_777'
  ];

  const BG_PALETTES = [
    ['#2563eb', '#7c3aed'], ['#059669', '#0d9488'], ['#ea580c', '#db2777'],
    ['#7c3aed', '#db2777'], ['#0284c7', '#2563eb'], ['#d97706', '#dc2626'],
    ['#16a34a', '#65a30d'], ['#4f46e5', '#06b6d4'], ['#e11d48', '#f59e0b'],
    ['#0f766e', '#3b82f6'], ['#9333ea', '#6366f1'], ['#be123c', '#7c3aed']
  ];
  const SKINS = ['#f6d0b1', '#e8b48c', '#d19263', '#ad6c40', '#f0c3a0', '#c88a5b'];
  const HAIRS = ['#1e1b2e', '#3b2416', '#5c3317', '#0f172a', '#6b4226', '#2b1d36', '#7c4a1d'];
  const SHIRTS = ['#3b82f6', '#10b981', '#f97316', '#a855f7', '#ec4899', '#06b6d4', '#eab308', '#ef4444'];

  const STAKE_STEPS = [
    50, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 750,
    800, 950, 1000, 1200, 1500, 1750, 2000, 2250, 2500, 3000, 3500, 4200, 4800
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

  function avatarSVG(seedStr, size) {
    const px = size || 28;
    const rng = makeRng(`av_art:${seedStr}`);
    const bg = BG_PALETTES[Math.floor(rng() * BG_PALETTES.length)];
    const skin = SKINS[Math.floor(rng() * SKINS.length)];
    const hair = HAIRS[Math.floor(rng() * HAIRS.length)];
    const shirt = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    const style = Math.floor(rng() * 4); // hair/hat variant
    const glasses = rng() < 0.34;
    const smile = rng() < 0.72;
    const gid = `pf_${hash32(seedStr).toString(36)}`;

    let topShape = `<path d="M9 17c0-5 3.6-8.2 7-8.2s7 3.2 7 8.2c-2-2.2-4.4-3-7-3s-5 .8-7 3Z" fill="${hair}"/>`;
    if (style === 1) {
      topShape = `<path d="M8.5 18c0-6 3.2-9.5 7.5-9.5s7.5 3.5 7.5 9.5l-1.5 6h-1.8v-6.2c-2.6-2-5.8-2-8.4 0V24H10l-1.5-6Z" fill="${hair}"/>`;
    } else if (style === 2) {
      // Cap / headset
      topShape = `<path d="M9 15c0-4.4 3.2-7.2 7-7.2s7 2.8 7 7.2H9Z" fill="${shirt}"/><rect x="8.5" y="13.5" width="15" height="2.4" rx="1.2" fill="#0f172a"/>`;
    } else if (style === 3) {
      // Spiky / modern
      topShape = `<path d="M9.2 15.8L10.5 10l2.8 1.5L16 8.5l2.7 3 2.8-1.5 1.3 5.8c-2.4-2.2-4.6-2.8-6.8-2.8s-4.4.6-6.8 2.8Z" fill="${hair}"/>`;
    }

    const eyes = glasses
      ? `<rect x="11.4" y="16.4" width="3.8" height="2.8" rx="1" fill="#0f172a" stroke="#e2e8f0" stroke-width="0.7"/><rect x="16.8" y="16.4" width="3.8" height="2.8" rx="1" fill="#0f172a" stroke="#e2e8f0" stroke-width="0.7"/><path d="M15.2 17.8h1.6" stroke="#e2e8f0" stroke-width="0.7"/>`
      : `<circle cx="13.6" cy="17.6" r="1.1" fill="#1e1b2e"/><circle cx="18.4" cy="17.6" r="1.1" fill="#1e1b2e"/>`;
    const mouth = smile
      ? `<path d="M13.5 21.2c1.2 1.2 3.8 1.2 5 0" stroke="#7c2d12" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
      : `<path d="M14.2 21.5h3.6" stroke="#7c2d12" stroke-width="1.1" stroke-linecap="round"/>`;

    return `<svg viewBox="0 0 32 32" width="${px}" height="${px}" class="cf-avatar" aria-hidden="true" style="border-radius:50%;flex-shrink:0;display:block"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg[0]}"/><stop offset="100%" stop-color="${bg[1]}"/></linearGradient></defs><circle cx="16" cy="16" r="16" fill="url(#${gid})"/><path d="M6 31c1-5.8 5-9 10-9s9 3.2 10 9" fill="${shirt}"/><circle cx="16" cy="17.5" r="6.3" fill="${skin}"/>${topShape}${eyes}${mouth}</svg>`;
  }

  function getTotalCount(roundId, gameTag) {
    const rng = makeRng(`cnt:${gameTag}:${Math.floor(Number(roundId) || 0)}`);
    if (gameTag === 'av') return 420 + Math.floor(rng() * 340);
    if (gameTag === 'lj') return 210 + Math.floor(rng() * 190);
    return 140 + Math.floor(rng() * 160);
  }

  function buildRoundBetters(roundId, gameTag, count) {
    const rid = Math.floor(Number(roundId) || 0);
    const tag = String(gameTag || 'av');
    const n = Math.max(4, Math.min(20, Number(count) || 10));
    const rng = makeRng(`betters:${tag}:${rid}`);

    // Seeded Fisher-Yates shuffle on NAMES pool
    const pool = NAMES.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    const rows = [];
    for (let i = 0; i < n; i++) {
      const name = pool[i];
      const base = STAKE_STEPS[Math.floor(rng() * STAKE_STEPS.length)];
      const jitter = Math.floor(rng() * 4) * 10;
      const stake = base + (base >= 500 ? jitter : 0);
      const pal = BG_PALETTES[Math.floor(rng() * BG_PALETTES.length)];

      // Realistic staggered cash-out distribution:
      // 35% early (1.08–1.85), 40% mid (1.85–4.2), 25% ambitious (4.2–14.5)
      const bucket = rng();
      let target;
      if (bucket < 0.35) target = 1.08 + rng() * 0.77;
      else if (bucket < 0.75) target = 1.85 + rng() * 2.35;
      else target = 4.2 + rng() * 10.3;
      target = Math.round(target * 100) / 100;

      // Unique seed per round+player so avatar changes every round too!
      const avatarSeed = `${tag}:${rid}:${i}:${name}`;
      rows.push({
        name,
        color: pal[0],
        avatar: avatarSVG(avatarSeed, 28),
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

  return { buildRoundBetters, avatarSVG, getTotalCount };
})();
