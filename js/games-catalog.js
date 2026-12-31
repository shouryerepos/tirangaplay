/* =====================================================================
   TirangaPlay — 30-Game Config Catalog (5 Shared Engine Families)
   One engine per family; every game is config + real playable twist.
   Strictly virtual, non-redeemable demo coins · Fair crypto-RNG only.
   ===================================================================== */
window.TP = window.TP || {};

TP.FAMILIES = {
  crash: { key: 'crash', label: 'Crash', title: 'Crash Games', accent: '#ff8a1f' },
  mines: { key: 'mines', label: 'Mines', title: 'Mines Games', accent: '#8b5cf6' },
  ladder: { key: 'ladder', label: 'Ladder', title: 'Ladder & Climb', accent: '#12b76a' },
  wheel: { key: 'wheel', label: 'Wheel', title: 'Wheel & Dice', accent: '#22d3ee' },
  lottery: { key: 'lottery', label: 'Lottery', title: 'Lottery', accent: '#3d7bff' },
  table: { key: 'table', label: 'Table', title: 'Table Games', accent: '#ffc247' }
};

TP.GAMES = [
  // ---------- FAMILY A: CRASH (7) ----------
  { slug: 'aviator', name: 'Aviator', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/aviator-art.jpg?v=20261231d', dedicated: 'aviator', href: '#aviator', twist: 'Plane flight with twin bet panels', rtp: '96.85%', roundMs: 12000, minStake: 10, maxStake: 10000, icon: 'plane', variant: 'plane' },
  { slug: 'luckyjet', name: 'Lucky Jet', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: 'assets/luckyjet-art.jpg?v=20261231d', dedicated: 'luckyjet', href: '#luckyjet', twist: 'Jetpack pilot with auto-cashout target', rtp: '97.00%', roundMs: 12000, minStake: 10, maxStake: 10000, icon: 'jetpack', variant: 'jetpack' },
  { slug: 'jetx', name: 'JetX', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: '', href: '#play/jetx', twist: 'Dual curve — cash out either slot early', rtp: '96.72%', roundMs: 11000, minStake: 10, maxStake: 10000, icon: 'dual', variant: 'dual' },
  { slug: 'spacexy', name: 'Space XY', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: '', href: '#play/spacexy', twist: 'Live rocket trajectory with live grid', rtp: '97.14%', roundMs: 12000, minStake: 10, maxStake: 10000, icon: 'rocket', variant: 'rocket' },
  { slug: 'jetrush', name: 'Jet Rush', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: '', href: '#play/jetrush', twist: '5-second turbo crash rounds only', rtp: '96.48%', roundMs: 5000, minStake: 10, maxStake: 10000, icon: 'bolt', variant: 'turbo' },
  { slug: 'balloon', name: 'Balloon Burst', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: '', href: '#play/balloon', twist: 'Hold/watch balloon inflate before pop', rtp: '96.36%', roundMs: 10000, minStake: 10, maxStake: 10000, icon: 'balloon', variant: 'balloon' },
  { slug: 'rocketx', name: 'Rocket X', family: 'crash', badge: 'Crash', accent: '#ff8a1f', art: '', href: '#play/rocketx', twist: '3-stage fuel bar — cash out per stage', rtp: '96.95%', roundMs: 12000, minStake: 10, maxStake: 10000, icon: 'stages', variant: 'stages' },

  // ---------- FAMILY B: MINES (6) ----------
  { slug: 'mines', name: 'Mines', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: 'assets/mines-art.jpg?v=20261231d', dedicated: 'mines', href: '#mines', twist: 'Classic 5×5 grid, 3 bombs fixed', rtp: '96.28%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'bomb', gridSize: 5, fixedBombs: 3, pickableBombs: false },
  { slug: 'minespro', name: 'Mines Pro', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: '', href: '#play/minespro', twist: '5×5 grid, pick 1–24 bombs', rtp: '97.02%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'star', gridSize: 5, fixedBombs: 5, pickableBombs: true },
  { slug: 'turbomines', name: 'Turbo Mines', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: '', href: '#play/turbomines', twist: '8s decision timer per tile reveal', rtp: '96.61%', roundMs: 8000, minStake: 10, maxStake: 10000, icon: 'timer', gridSize: 5, fixedBombs: 3, pickableBombs: true, turnTimerSec: 8 },
  { slug: 'diamondrush', name: 'Diamond Rush', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: '', href: '#play/diamondrush', twist: '2-layer gems — layer 2 pays 1.35× extra', rtp: '97.20%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'gem', gridSize: 5, fixedBombs: 4, pickableBombs: false, layers: 2 },
  { slug: 'bombsquad', name: 'Bomb Squad', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: '', href: '#play/bombsquad', twist: '6×6 grid, 5 bombs, sequential rows only', rtp: '96.54%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'shield', gridSize: 6, fixedBombs: 5, pickableBombs: false, sequential: true },
  { slug: 'treasuretiles', name: 'Treasure Tiles', family: 'mines', badge: 'Mines', accent: '#8b5cf6', art: '', href: '#play/treasuretiles', twist: '4×4 compact grid, 2 bombs, faster curve', rtp: '97.41%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'chest', gridSize: 4, fixedBombs: 2, pickableBombs: false },

  // ---------- FAMILY C: LADDER (5) ----------
  { slug: 'tower', name: 'Tower', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: '', href: '#play/tower', twist: '9 levels, 3 tiles, 1 bomb per level', rtp: '96.88%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'tower', levels: 9, tilesPerLevel: 3, bombsPerLevel: 1 },
  { slug: 'chickenroad', name: 'Chicken Road', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: '', href: '#play/chickenroad', twist: '20 lanes, easy risk stepping curve', rtp: '97.10%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'road', levels: 20, tilesPerLevel: 3, bombsPerLevel: 1, easyStep: true },
  { slug: 'chickenroad2', name: 'Chicken Road 2', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: '', href: '#play/chickenroad2', twist: '25 lanes, hardcore higher multiplier curve', rtp: '96.42%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'road2', levels: 25, tilesPerLevel: 3, bombsPerLevel: 2 },
  { slug: 'ladderclimb', name: 'Ladder Climb', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: '', href: '#play/ladderclimb', twist: '12 rungs, 2 safe of 3 per rung', rtp: '96.91%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'ladder', levels: 12, tilesPerLevel: 3, bombsPerLevel: 1 },
  { slug: 'cliffjump', name: 'Cliff Jump', family: 'ladder', badge: 'Ladder', accent: '#12b76a', art: '', href: '#play/cliffjump', twist: 'Timed jump, 1.18× per ledge, no pause', rtp: '96.15%', roundMs: 4000, minStake: 10, maxStake: 10000, icon: 'jump', levels: 15, tilesPerLevel: 2, bombsPerLevel: 1, ledgeMult: 1.18, turnTimerSec: 4 },

  // ---------- FAMILY D: WHEEL & DICE (5) ----------
  { slug: 'wheel', name: 'Wheel', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: '', href: '#play/wheel', twist: '54-segment fortune wheel spin', rtp: '96.76%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'wheel', wheelKind: 'spin54' },
  { slug: 'plinko', name: 'Plinko', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: 'assets/plinko-art.jpg?v=20261231d', dedicated: 'plinko', href: '#plinko', twist: '16-row pyramid, 1000× edges', rtp: '99.00%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'plinko' },
  { slug: 'dice', name: 'Dice', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: '', href: '#play/dice', twist: 'Roll 0–100 with over/under slider', rtp: '97.06%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'dice', wheelKind: 'dice100' },
  { slug: 'limbo', name: 'Limbo', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: 'assets/limbo-art.jpg?v=20261231d', dedicated: 'limbo', href: '#limbo', twist: 'Pick target, win chance 97/target', rtp: '97.33%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'arrow' },
  { slug: 'colorgame', name: 'Color Game', family: 'wheel', badge: 'Wheel', accent: '#22d3ee', art: '', href: '#play/colorgame', twist: '6-colour wheel, 3× hit payout', rtp: '96.55%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'palette', wheelKind: 'color6' },

  // ---------- FAMILY E1: LOTTERY (5) ----------
  { slug: 'wingo30', name: 'Win Go 30s', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-art.jpg?v=20261231d', dedicated: 'wingo/30', href: '#wingo/30', twist: '30s colour & number draw (0–9)', rtp: '97.52%', roundMs: 30000, minStake: 10, maxStake: 10000, icon: 'balls' },
  { slug: 'wingo180', name: 'Win Go 3m', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: 'assets/wingo-art.jpg?v=20261231d', dedicated: 'wingo/180', href: '#wingo/180', twist: '3-minute colour prediction draw', rtp: '97.28%', roundMs: 180000, minStake: 10, maxStake: 10000, icon: 'balls' },
  { slug: 'trxwingo', name: 'TRX Win Go', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: '', dedicated: 'wingo/180', href: '#wingo/180', twist: '3m hash-last-digit style draw', rtp: '97.18%', roundMs: 180000, minStake: 10, maxStake: 10000, icon: 'hash' },
  { slug: 'k3', name: 'K3 Dice', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: '', href: '#play/k3', twist: '3 dice totals, big/small & 207× triple', rtp: '96.32%', roundMs: 30000, minStake: 10, maxStake: 10000, icon: 'k3', lotteryKind: 'k3' },
  { slug: 'd5', name: '5D Draw', family: 'lottery', badge: 'Lottery', accent: '#3d7bff', art: '', href: '#play/d5', twist: 'Positions A–E, digit 9× & sum 2×', rtp: '96.65%', roundMs: 30000, minStake: 10, maxStake: 10000, icon: 'd5', lotteryKind: 'd5' },

  // ---------- FAMILY E2: TABLE (2) ----------
  { slug: 'dragontiger', name: 'Dragon Tiger', family: 'table', badge: 'Table', accent: '#ffc247', art: '', href: '#play/dragontiger', twist: '1-card high showdown, Tie pays 8×', rtp: '96.27%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'cards', tableKind: 'dt' },
  { slug: 'andarbahar', name: 'Andar Bahar', family: 'table', badge: 'Table', accent: '#ffc247', art: '', href: '#play/andarbahar', twist: 'Match the Joker rank — Andar or Bahar', rtp: '96.81%', roundMs: 0, minStake: 10, maxStake: 10000, icon: 'spade', tableKind: 'ab' }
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
