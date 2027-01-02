/* =====================================================================
   TirangaPlay — 30-Game Config Catalog (5 Shared Engine Families)
   One engine per family; every game is config + real playable twist.
   Real money gaming · 18+ only · Fair crypto-RNG only.
   ===================================================================== */
window.TP = window.TP || {};

TP.FAMILIES = {
  crash: { key: 'crash', label: 'Crash', title: 'Crash Games', accent: '#ff8a1f' },
  mines: { key: 'mines', label: 'Mines', title: 'Mines Games', accent: '#8b5cf6' },
  ladder: { key: 'ladder', label: 'Ladder', title: 'Ladder & Climb', accent: '#12b76a' },
  wheel: { key: 'wheel', label: 'Wheel', title: 'Wheel & Dice', accent: '#22d3ee' },
  lottery: { key: 'lottery', label: 'Lottery', title: 'Lottery', accent: '#3d7bff' },
  slots: { key: 'slots', label: 'Slots', title: 'Slots', accent: '#f59e0b' },
  table: { key: 'table', label: 'Table', title: 'Table Games', accent: '#ffc247' }
};

TP.GAMES = [
  // ---------- FAMILY A: CRASH (4) ----------
  { slug: 'aviator', name: 'Aviator', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/aviator-art.jpg?v=20261231e', dedicated: 'aviator', href: '#aviator', twist: 'Plane flight with twin bet panels', rtp: '96.85%', roundMs: 12000, minStake: 10, maxStake: 100000, icon: 'plane', variant: 'plane' },
  { slug: 'luckyjet', name: 'Lucky Jet', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/luckyjet-art.jpg?v=20270101a', dedicated: 'luckyjet', href: '#luckyjet', twist: 'Jetpack pilot with auto-cashout target', rtp: '97.00%', roundMs: 12000, minStake: 10, maxStake: 100000, icon: 'jetpack', variant: 'jetpack' },
  { slug: 'rocketqueen', name: 'Rocket Queen', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/rocketqueen-art.jpg?v=20261231h', dedicated: 'rocketqueen', href: '#rocketqueen', twist: 'Sunset rocket flight with twin bet panels', rtp: '97.12%', roundMs: 12000, minStake: 10, maxStake: 100000, icon: 'rocket', variant: 'rocket' },
  { slug: 'trade', name: 'Trade Chart', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/trade-art.jpg?v=20261231k', dedicated: 'trade', href: '#trade', twist: 'Live OTC graph, CALL/PUT up to 88% profit', rtp: '94.00%', roundMs: 0, minStake: 10, maxStake: 100000, icon: 'chart', variant: 'chart' },

  // ---------- FAMILY B: MINES (1) ----------
  { slug: 'mines', name: 'Mines', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: 'assets/mines-art.jpg?v=20261231e', dedicated: 'mines', href: '#mines', twist: 'Classic 5×5 grid, 3 bombs fixed', rtp: '96.28%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'bomb', gridSize: 5, fixedBombs: 3, pickableBombs: false },

  // ---------- FAMILY C: LADDER (1) ----------
  { slug: 'chickenroad2', name: 'Chicken Road 2', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: 'assets/chickenroad2-art.jpg?v=20261231g', dedicated: 'chickenroad2', href: '#chickenroad2', twist: '4 risk levels, cross lanes & cash out', rtp: '96.00%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'road2' },

  // ---------- FAMILY D: WHEEL & DICE (4) ----------
  { slug: 'double', name: 'Double', family: 'wheel', badge: 'Wheel', accent: '#168bff', art: 'assets/instant-double.webp', dedicated: 'double', href: '#double', twist: 'Horizontal colour roulette · Red x2 · Blue x14 · Green x2', rtp: '92.86%', roundMs: 12700, minStake: 0.1, maxStake: 10000, icon: 'wheel' },
  { slug: 'plinko', name: 'Plinko', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: 'assets/plinko-art.jpg?v=20261231e', dedicated: 'plinko', href: '#plinko', twist: '16-row pyramid, Extreme 10K edge', rtp: '99.00%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'plinko' },
  { slug: 'dice', name: 'Dice', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: 'assets/dice-art.jpg?v=20261231i', dedicated: 'dice', href: '#dice', twist: 'Over/Under slider, synced chance & mult', rtp: '97.00%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'dice' },
  { slug: 'limbo', name: 'Limbo', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: 'assets/limbo-art.jpg?v=20261231e', dedicated: 'limbo', href: '#limbo', twist: 'Pick target, win chance 97/target', rtp: '97.33%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'arrow' },

  // ---------- FAMILY S: SLOTS (1) ----------
  { slug: 'rolldogroll', name: 'Roll Dog Roll', family: 'slots', badge: 'Slots', accent: '#f59e0b', art: 'assets/rolldogroll-art.jpg?v=20261231g', dedicated: 'rolldogroll', href: '#rolldogroll', twist: '6-reel dynamic ways, wilds & free spins', rtp: '96.15%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'star' },

  // ---------- FAMILY E1: LOTTERY (2) ----------
  { slug: 'wingo30', name: 'Win Go 30s', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-30.webp', dedicated: 'wingo/30', href: '#wingo/30', twist: '30s colour & number draw (0–9)', rtp: '97.52%', roundMs: 30000, minStake: 10, maxStake: 10000, icon: 'balls' },
  { slug: 'wingo60', name: 'Win Go 1m', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-60.webp', dedicated: 'wingo/60', href: '#wingo/60', twist: '1-minute colour prediction draw', roundMs: 60000, minStake: 10, maxStake: 10000, icon: 'balls' },
  { slug: 'wingo180', name: 'Win Go 3m', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-180.webp', dedicated: 'wingo/180', href: '#wingo/180', twist: '3-minute colour prediction draw', rtp: '97.28%', roundMs: 180000, minStake: 10, maxStake: 10000, icon: 'balls' },
  { slug: 'wingo300', name: 'Win Go 5m', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-300.webp', dedicated: 'wingo/300', href: '#wingo/300', twist: '5-minute colour prediction draw', roundMs: 300000, minStake: 10, maxStake: 10000, icon: 'balls' }
];

TP.getGameBySlug = function (slug) {
  return TP.GAMES.find((g) => g.slug === slug) || null;
};

TP.getGamesByFamily = function (fam) {
  return TP.GAMES.filter((g) => g.family === fam);
};

TP.getGameIconSVG = function (icon) {
  const paths = {
    plane: '<path d="M2 16l20-8-8 14-3-6-9-0z"/>',
    jetpack: '<path d="M12 3l4 8-4 10-4-10 4-8z"/><path d="M8 14l-3 4M16 14l3 4"/>',
    dual: '<path d="M4 18L12 6l4 6 4-6"/><circle cx="12" cy="6" r="1.6"/>',
    rocket: '<path d="M12 2c3 3 4 7 4 11l-4 4-4-4c0-4 1-8 4-11z"/><path d="M9 17l-2 4 5-2 5 2-2-4"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    balloon: '<ellipse cx="12" cy="9" rx="6" ry="7"/><path d="M12 16v5M10 17h4"/>',
    stages: '<rect x="5" y="14" width="14" height="5" rx="1"/><rect x="7" y="9" width="10" height="5" rx="1"/><path d="M12 3l3 6H9l3-6z"/>',
    bomb: '<circle cx="11" cy="14" r="6"/><path d="M15 9l3-3M19 4v2M21 6h-2"/>',
    star: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6L12 16.8 6.6 19.6l1-6L3.3 9.4l6-.9L12 3z"/>',
    timer: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l3 2M9 3h6"/>',
    gem: '<path d="M6 4h12l4 5-10 11L2 9l4-5z"/><path d="M2 9h20M12 4v16"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6l7-3z"/>',
    chest: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M4 12h16M10 12v3h4v-3"/>',
    tower: '<path d="M6 20h12M8 20V8l4-4 4 4v12M10 12h4M10 16h4"/>',
    road: '<path d="M6 20L10 4M18 20L14 4M12 7v2M12 12v2M12 17v2"/>',
    road2: '<path d="M4 20L9 4M20 20L15 4M12 6v3M12 12v3M12 18v2"/>',
    ladder: '<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>',
    jump: '<path d="M4 19h5l2-6h4l3-6"/><path d="M15 7h3v3"/>',
    wheel: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3L6.3 17.7"/>',
    plinko: '<circle cx="12" cy="5" r="1.2"/><circle cx="9" cy="10" r="1.2"/><circle cx="15" cy="10" r="1.2"/><circle cx="6" cy="15" r="1.2"/><circle cx="12" cy="15" r="1.2"/><circle cx="18" cy="15" r="1.2"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>',
    arrow: '<path d="M5 19L19 5M10 5h9v9"/>',
    palette: '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1"/><circle cx="14" cy="9" r="1"/><circle cx="15" cy="14" r="1"/><circle cx="10" cy="15" r="1"/>',
    balls: '<circle cx="8" cy="14" r="4"/><circle cx="16" cy="14" r="4"/><circle cx="12" cy="8" r="4"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
    k3: '<rect x="3" y="8" width="8" height="8" rx="1.5"/><rect x="13" y="8" width="8" height="8" rx="1.5"/><circle cx="7" cy="12" r="1"/><circle cx="17" cy="12" r="1"/>',
    d5: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10v4M12 10v4M17 10v4"/>',
    cards: '<rect x="5" y="4" width="11" height="15" rx="2"/><rect x="9" y="6" width="10" height="14" rx="2"/>',
    spade: '<path d="M12 4c-3 4-6 6-6 9a3 3 0 0 0 5 2l-1 4h4l-1-4a3 3 0 0 0 5-2c0-3-3-5-6-9z"/>'
  };
  return `<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[icon] || paths.star}</svg>`;
};
