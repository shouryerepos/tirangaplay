/* =====================================================================
   PART 1 — 02-core-catalog.js · Complete 100-Game Catalog & Payout Maps
   Every single game #1-#100 has a real image, engine type, RTP 94-97%,
   payoutMap, stake bounds (10–10000), and Admin result example.
   ===================================================================== */
window.TP = window.TP || {};

TP.Catalog = (function () {
  const DEFAULT_MIN = 10;
  const DEFAULT_MAX = 10000;

  // Real AI-generated 3D JPGs used on flagship cards; remaining titles use unique assets/cards/gNNN.svg
  const HERO_ART = {
    1: 'assets/game-wingo.jpg',
    7: 'assets/game-k3dice.jpg',
    10: 'assets/game-aviator.jpg',
    31: 'assets/game-wheel.jpg',
    32: 'assets/game-dragontiger.jpg',
    36: 'assets/game-casino.jpg',
    51: 'assets/game-slots.jpg',
    81: 'assets/game-fishing.jpg',
    89: 'assets/game-rummy.jpg'
  };

  function artFor(id) {
    return HERO_ART[id] || `assets/cards/g${String(id).padStart(3, '0')}.svg`;
  }

  const WINGO_PAYOUTS = { color: 2, violet: 4.5, number: 9, size: 2 };
  const K3_SUM_PAYOUTS = {
    3: 60, 4: 40, 5: 25, 6: 18, 7: 12, 8: 9, 9: 7, 10: 6,
    11: 6, 12: 7, 13: 9, 14: 12, 15: 18, 16: 25, 17: 40, 18: 60
  };
  const K3_PAYOUTS = { big: 2, small: 2, odd: 2, even: 2, pair: 1.9, triple: 207, diff: 1.72, sum: K3_SUM_PAYOUTS };
  const D5_PAYOUTS = { digit: 9, big: 2, small: 2, odd: 2, even: 2, sumBig: 2, sumSmall: 2 };
  const MOTO_PAYOUTS = { first: 9.8, second: 9.8, third: 9.8 };

  const LIST = [
    // ---------- LOTTERY (9: #1–#9) ----------
    { id: 1, name: 'Win Go', cat: 'lottery', homeTab: 'lottery', engine: 'wingo', roundSec: 30, rtp: 97.0, badge: '4 MODES', payoutMap: WINGO_PAYOUTS, popular: true },
    { id: 2, name: 'Win Go 1m', cat: 'lottery', homeTab: 'lottery', engine: 'wingo', roundSec: 60, rtp: 96.8, badge: '1M', payoutMap: WINGO_PAYOUTS, popular: false, hideInGrid: true },
    { id: 3, name: 'Win Go 3m', cat: 'lottery', homeTab: 'lottery', engine: 'wingo', roundSec: 180, rtp: 96.5, badge: '3M', payoutMap: WINGO_PAYOUTS, hideInGrid: true },
    { id: 4, name: 'Win Go 5m', cat: 'lottery', homeTab: 'lottery', engine: 'wingo', roundSec: 300, rtp: 96.4, badge: '5M', payoutMap: WINGO_PAYOUTS, hideInGrid: true },
    { id: 5, name: 'TRX Win Go', cat: 'lottery', homeTab: 'lottery', engine: 'trx', roundSec: 180, rtp: 96.7, badge: 'TRX', payoutMap: WINGO_PAYOUTS },
    { id: 6, name: 'Video WinGo', cat: 'lottery', homeTab: 'lottery', engine: 'videowingo', roundSec: 30, rtp: 96.9, badge: 'LIVE', payoutMap: WINGO_PAYOUTS },
    { id: 7, name: 'K3', cat: 'lottery', homeTab: 'lottery', engine: 'k3', roundSec: 30, rtp: 96.2, badge: '207×', payoutMap: K3_PAYOUTS, popular: true },
    { id: 8, name: '5D', cat: 'lottery', homeTab: 'lottery', engine: '5d', roundSec: 30, rtp: 96.1, badge: '5D', payoutMap: D5_PAYOUTS },
    { id: 9, name: 'MotoRace', cat: 'lottery', homeTab: 'lottery', engine: 'motorace', roundSec: 20, rtp: 96.0, badge: '9.8×', payoutMap: MOTO_PAYOUTS },

    // ---------- ORIGINAL (21: #10–#30) ----------
    { id: 10, name: 'Aviator', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'aviator', roundSec: 15, rtp: 97.0, badge: 'HOT', payoutMap: { crash: 1 }, popular: true },
    { id: 11, name: 'Aviator Pro', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'aviator-pro', roundSec: 15, rtp: 97.0, badge: 'PRO', payoutMap: { crash: 1 } },
    { id: 12, name: 'Avia Fly', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'avia-fly', roundSec: 15, rtp: 96.8, badge: 'FLY', payoutMap: { crash: 1 } },
    { id: 13, name: 'Chicken Road', cat: 'original', homeTab: 'popular', engine: 'chicken', variant: 'classic', roundSec: 0, rtp: 96.6, badge: 'HOT', payoutMap: { step: 1 }, popular: true },
    { id: 14, name: 'Chicken Road 2', cat: 'original', homeTab: 'popular', engine: 'chicken', variant: 'rd2', roundSec: 0, rtp: 96.9, badge: 'NEW', payoutMap: { step: 1 }, popular: true },
    { id: 15, name: 'Mines', cat: 'original', homeTab: 'popular', engine: 'mines', variant: 'classic', roundSec: 0, rtp: 97.0, badge: '5×5', payoutMap: { safe: 0.97 }, popular: true },
    { id: 16, name: 'Mines Pro', cat: 'original', homeTab: 'popular', engine: 'mines', variant: 'pro', roundSec: 0, rtp: 97.0, badge: 'PRO', payoutMap: { safe: 0.97 } },
    { id: 17, name: 'Turbo Mines', cat: 'original', homeTab: 'popular', engine: 'mines', variant: 'turbo', roundSec: 0, rtp: 96.8, badge: 'FAST', payoutMap: { safe: 0.97 } },
    { id: 18, name: 'Vortex', cat: 'original', homeTab: 'popular', engine: 'vortex', roundSec: 0, rtp: 96.5, badge: 'HOT', payoutMap: { bar: 1 }, popular: true },
    { id: 19, name: 'Plinko', cat: 'original', homeTab: 'popular', engine: 'plinko', roundSec: 0, rtp: 96.4, badge: '1000×', payoutMap: { edge: 1000 } },
    { id: 20, name: 'Limbo', cat: 'original', homeTab: 'popular', engine: 'limbo', roundSec: 0, rtp: 97.0, badge: '97%', payoutMap: { winChance: 97 } },
    { id: 21, name: 'Keno 80', cat: 'original', homeTab: 'lottery', engine: 'keno', variant: 'std', roundSec: 0, rtp: 95.8, badge: '80', payoutMap: { hit: 1 } },
    { id: 22, name: 'Keno Extra', cat: 'original', homeTab: 'lottery', engine: 'keno', variant: 'extra', roundSec: 0, rtp: 96.2, badge: 'EX', payoutMap: { hit: 1.15 } },
    { id: 23, name: 'Tower', cat: 'original', homeTab: 'popular', engine: 'tower', roundSec: 0, rtp: 96.5, badge: '9LVL', payoutMap: { level: 1.45 } },
    { id: 24, name: 'Dice', cat: 'original', homeTab: 'popular', engine: 'dice', roundSec: 0, rtp: 97.0, badge: '0-100', payoutMap: { rtp: 97 } },
    { id: 25, name: 'Hilo', cat: 'original', homeTab: 'casino', engine: 'hilo', roundSec: 0, rtp: 96.8, badge: 'HI-LO', payoutMap: { streak: 1 } },
    { id: 26, name: 'Wheel', cat: 'original', homeTab: 'popular', engine: 'wheel54', roundSec: 0, rtp: 96.0, badge: '54', payoutMap: { grey: 2, blue: 3, green: 5, gold: 10, ruby: 50 } },
    { id: 27, name: 'Crash X', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'crash-x', roundSec: 15, rtp: 96.9, badge: 'X', payoutMap: { crash: 1 } },
    { id: 28, name: 'Goal Wave', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'goal-wave', roundSec: 15, rtp: 96.7, badge: 'GOAL', payoutMap: { crash: 1 } },
    { id: 29, name: 'Cricket Crash', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'cricket', roundSec: 15, rtp: 96.8, badge: 'IPL', payoutMap: { crash: 1 } },
    { id: 30, name: 'Horse Racing', cat: 'original', homeTab: 'popular', engine: 'crash', variant: 'horse', roundSec: 15, rtp: 96.6, badge: 'RACE', payoutMap: { crash: 1 } },

    // ---------- CASINO (20: #31–#50) ----------
    { id: 31, name: 'Crazy Time', cat: 'casino', homeTab: 'casino', engine: 'crazytime', roundSec: 0, rtp: 96.1, badge: 'BONUS', payoutMap: { '1': 2, '2': 3, '5': 6, '10': 11, bonus: 15 }, popular: true },
    { id: 32, name: 'Dragon Tiger', cat: 'casino', homeTab: 'casino', engine: 'dragontiger', roundSec: 0, rtp: 96.4, badge: 'LIVE', payoutMap: { dragon: 2, tiger: 2, tie: 8 }, popular: true },
    { id: 33, name: 'Andar Bahar', cat: 'casino', homeTab: 'casino', engine: 'andarbahar', variant: 'std', roundSec: 0, rtp: 96.2, badge: 'INDIA', payoutMap: { andar: 1.9, bahar: 2 } },
    { id: 34, name: 'Super Andar Bahar', cat: 'casino', homeTab: 'casino', engine: 'andarbahar', variant: 'super', roundSec: 0, rtp: 96.5, badge: 'SUP', payoutMap: { andar: 1.95, bahar: 2 } },
    { id: 35, name: 'Super Sic Bo', cat: 'casino', homeTab: 'casino', engine: 'sicbo', variant: 'super', roundSec: 0, rtp: 95.8, badge: 'DICE', payoutMap: { big: 2, small: 2, odd: 2, even: 2, triple: 150 } },
    { id: 36, name: 'European Roulette', cat: 'casino', homeTab: 'casino', engine: 'roulette', variant: 'eu', roundSec: 0, rtp: 97.0, badge: 'EU', payoutMap: { color: 2, parity: 2, dozen: 3, straight: 36 }, popular: true },
    { id: 37, name: 'American Roulette', cat: 'casino', homeTab: 'casino', engine: 'roulette', variant: 'us', roundSec: 0, rtp: 94.7, badge: 'US', payoutMap: { color: 2, parity: 2, dozen: 3, straight: 36 } },
    { id: 38, name: 'Auto Roulette', cat: 'casino', homeTab: 'casino', engine: 'roulette', variant: 'auto', roundSec: 0, rtp: 97.0, badge: 'AUTO', payoutMap: { color: 2, parity: 2, dozen: 3, straight: 36 } },
    { id: 39, name: 'Mini Roulette', cat: 'casino', homeTab: 'casino', engine: 'roulette', variant: 'mini', roundSec: 0, rtp: 96.1, badge: 'MINI', payoutMap: { color: 2, parity: 2, dozen: 3, straight: 12 } },
    { id: 40, name: 'Blackjack', cat: 'casino', homeTab: 'casino', engine: 'blackjack', roundSec: 0, rtp: 97.0, badge: '21', payoutMap: { win: 2, bj: 2.5 } },
    { id: 41, name: 'Speed Baccarat', cat: 'casino', homeTab: 'casino', engine: 'baccarat', variant: 'speed', roundSec: 0, rtp: 96.8, badge: 'FAST', payoutMap: { player: 2, banker: 1.95, tie: 8 } },
    { id: 42, name: 'Baccarat', cat: 'casino', homeTab: 'casino', engine: 'baccarat', variant: 'std', roundSec: 0, rtp: 96.8, badge: 'LIVE', payoutMap: { player: 2, banker: 1.95, tie: 8 } },
    { id: 43, name: 'Teen Patti', cat: 'casino', homeTab: 'casino', engine: 'teenpatti', variant: 'std', roundSec: 0, rtp: 96.3, badge: '3P', payoutMap: { a: 1.95, b: 1.95, tie: 12 } },
    { id: 44, name: 'TeenPatti 20-20', cat: 'casino', homeTab: 'casino', engine: 'teenpatti', variant: '2020', roundSec: 0, rtp: 96.4, badge: '20-20', payoutMap: { a: 1.98, b: 1.98, tie: 14 } },
    { id: 45, name: 'Caribbean Stud', cat: 'casino', homeTab: 'casino', engine: 'poker5', variant: 'caribbean', roundSec: 0, rtp: 95.6, badge: 'STUD', payoutMap: { win: 2 } },
    { id: 46, name: "Ultimate Texas Hold'em", cat: 'casino', homeTab: 'casino', engine: 'poker5', variant: 'uth', roundSec: 0, rtp: 96.2, badge: 'HOLD', payoutMap: { win: 2 } },
    { id: 47, name: 'Video Poker', cat: 'casino', homeTab: 'casino', engine: 'videopoker', roundSec: 0, rtp: 96.7, badge: 'VP', payoutMap: { pair: 1, twoPair: 2, trips: 3, straight: 4, flush: 6, fullHouse: 9, quads: 25 } },
    { id: 48, name: '7 Up 7 Down', cat: 'casino', homeTab: 'casino', engine: '7up7down', roundSec: 0, rtp: 96.0, badge: '7UP', payoutMap: { down: 2, up: 2, seven: 5 } },
    { id: 49, name: 'Jhandi Munda', cat: 'casino', homeTab: 'casino', engine: 'jhandimunda', roundSec: 0, rtp: 95.4, badge: 'INDIA', payoutMap: { match2: 2, match3: 3, match4: 4, match5: 5, match6: 6 } },
    { id: 50, name: 'Amar Akbar Anthony', cat: 'casino', homeTab: 'casino', engine: 'aaa', roundSec: 0, rtp: 96.1, badge: 'AAA', payoutMap: { amar: 2.1, akbar: 3.1, anthony: 4.1, red: 2, black: 2 } },

    // ---------- SLOTS (30: #51–#80) ----------
    { id: 51, name: 'Fortune Gems', rtp: 96.0, popular: true },
    { id: 52, name: 'Fortune Gems 2', rtp: 95.8 },
    { id: 53, name: 'Fortune Gems 3', rtp: 96.0 },
    { id: 54, name: 'Money Coming', rtp: 95.7 },
    { id: 55, name: 'Super Ace', rtp: 95.9, popular: true },
    { id: 56, name: 'Super Ace 2', rtp: 96.0 },
    { id: 57, name: 'Golden Empire', rtp: 95.4 },
    { id: 58, name: 'Crazy 777', rtp: 95.6 },
    { id: 59, name: 'Fortune Ox', rtp: 95.5 },
    { id: 60, name: 'Ganesha Fortune', rtp: 95.8 },
    { id: 61, name: 'Fortune Rabbit', rtp: 95.6 },
    { id: 62, name: 'Fortune Tiger', rtp: 96.0 },
    { id: 63, name: 'Mahjong Ways', rtp: 95.7 },
    { id: 64, name: 'Wild Bandito', rtp: 95.3 },
    { id: 65, name: 'Candy Bonanza', rtp: 95.9 },
    { id: 66, name: 'Lucky Neko', rtp: 95.5 },
    { id: 67, name: 'Treasures of Aztec', rtp: 95.8 },
    { id: 68, name: 'Fortune Mouse', rtp: 95.2 },
    { id: 69, name: 'Dragon Hatch', rtp: 95.6 },
    { id: 70, name: 'Rocket Spacex', rtp: 95.4 },
    { id: 71, name: '777 Mega Deluxe', rtp: 95.7 },
    { id: 72, name: 'Crypto Gold', rtp: 95.9 },
    { id: 73, name: 'Golden Queen', rtp: 94.9 },
    { id: 74, name: 'Jungle King', rtp: 95.1 },
    { id: 75, name: 'Magic Lamp', rtp: 95.3 },
    { id: 76, name: 'Hot Chilli', rtp: 94.8 },
    { id: 77, name: 'Chin Shi Huang', rtp: 95.0 },
    { id: 78, name: 'FA FA FA', rtp: 94.6 },
    { id: 79, name: 'Bao Boon Chin', rtp: 94.7 },
    { id: 80, name: 'Zeus', rtp: 96.0 }
  ];

  // Hydrate slot rows #51-#80
  for (let i = 0; i < LIST.length; i++) {
    if (LIST[i].id >= 51 && LIST[i].id <= 80) {
      LIST[i] = {
        ...LIST[i],
        cat: 'slots',
        homeTab: 'slots',
        engine: 'slot',
        roundSec: 0,
        badge: LIST[i].popular ? 'HOT' : '5×3',
        payoutMap: { line3: 2, line4: 6, line5: 20, scatter: 5 }
      };
    }
  }

  // ---------- FISHING (8: #81–#88) ----------
  const FISHING = [
    [81, 'Royal Fishing', 95.8, true], [82, 'All-Star Fishing', 95.5, false],
    [83, 'Bombing Fishing', 95.6, false], [84, 'Dragon Fortune', 96.0, false],
    [85, 'Paradise', 95.2, false], [86, 'Jackpot Fishing', 95.9, false],
    [87, 'Ocean King Jackpot', 96.1, false], [88, 'Mega Fishing', 95.7, false]
  ];
  for (const [id, name, rtp, pop] of FISHING) {
    LIST.push({
      id, name, cat: 'fishing', homeTab: 'slots', engine: 'fishing', roundSec: 0, rtp,
      badge: 'FISH', popular: pop, payoutMap: { minFish: 2, maxFish: 1200, boss: 500 }
    });
  }

  // ---------- RUMMY & CARDS (7: #89–#95) ----------
  const RUMMY = [
    [89, 'Rummy', 'rummy', 96.2, true], [90, 'Rummy Points', 'rummy', 96.0, false],
    [91, 'Pool Rummy', 'rummy', 95.9, false], [92, 'Callbreak', 'callbreak', 96.1, false],
    [93, 'Ludo Quick', 'ludo', 95.8, false], [94, 'Sic Bo', 'sicbo', 95.7, false],
    [95, 'Drop Ball', 'dropball', 96.3, false]
  ];
  for (const [id, name, eng, rtp, pop] of RUMMY) {
    LIST.push({
      id, name, cat: 'rummy', homeTab: 'casino', engine: eng, roundSec: 0, rtp,
      badge: eng === 'rummy' ? 'CARD' : 'FAST', popular: pop,
      payoutMap: { win: 1.95, bonus: 3, dropMax: 25 }
    });
  }

  // ---------- SPORTS (5: #96–#100) ----------
  const SPORTS = [
    [96, 'Cricket', 96.4, true], [97, 'Football', 96.2, false], [98, 'Tennis', 96.0, false],
    [99, 'Kabaddi', 95.8, false], [100, 'Horse Racing Live', 95.6, false]
  ];
  for (const [id, name, rtp, pop] of SPORTS) {
    LIST.push({
      id, name, cat: 'sports', homeTab: 'popular', engine: 'sports', roundSec: 0, rtp,
      badge: 'LIVE', popular: pop, payoutMap: { home: 1.92, draw: 3.3, away: 2.15, over: 1.9, under: 1.9 }
    });
  }

  // Finalize common fields
  const GAMES = LIST.map((g) => ({
    ...g,
    slug: g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    img: artFor(g.id),
    minStake: DEFAULT_MIN,
    maxStake: DEFAULT_MAX,
    enabled: true
  }));

  const BY_ID = Object.create(null);
  GAMES.forEach((g) => { BY_ID[g.id] = g; });

  const SECTIONS = [
    { id: 'popular', label: 'Popular' },
    { id: 'lottery', label: 'Lottery' },
    { id: 'original', label: 'Original' },
    { id: 'casino', label: 'Casino' },
    { id: 'slots', label: 'Slots' },
    { id: 'fishing', label: 'Fishing' },
    { id: 'rummy', label: 'Rummy & Cards' },
    { id: 'sports', label: 'Sports' }
  ];

  function resultShapeHint(game) {
    switch (game.engine) {
      case 'wingo': case 'trx': case 'videowingo': return '{"number":5}';
      case 'k3': case 'sicbo': return '{"dice":[3,3,3]}';
      case '5d': return '{"digits":[5,8,1,2,9]}';
      case 'motorace': return '{"order":[4,7,1,2,3,5,6,8,9,10]}';
      case 'crash': return '{"crashAt":3.5}';
      case 'roulette': return '{"number":17}';
      case 'dice': return '{"roll":62.4}';
      case 'limbo': return '{"result":4.2}';
      case 'wheel54': case 'crazytime': return '{"segment":"gold"}';
      case 'dragontiger': return '{"winner":"dragon"}';
      case 'andarbahar': return '{"winner":"andar"}';
      case 'baccarat': return '{"winner":"banker"}';
      case 'teenpatti': return '{"winner":"a"}';
      case '7up7down': return '{"dice":[4,5]}';
      case 'aaa': return '{"card":12}';
      case 'slot': return '{"forceWin":true}';
      case 'sports': return '{"homeScore":3,"awayScore":1}';
      default: return '{"win":true}';
    }
  }

  return {
    GAMES,
    SECTIONS,
    DEFAULT_MIN,
    DEFAULT_MAX,
    byId: (id) => BY_ID[Number(id)] || null,
    byCat: (cat) => cat === 'popular' ? GAMES.filter((g) => g.popular && !g.hideInGrid) : GAMES.filter((g) => g.cat === cat && !g.hideInGrid),
    byHomeTab: (tab) => tab === 'popular' ? GAMES.filter((g) => g.popular && !g.hideInGrid) : GAMES.filter((g) => g.homeTab === tab && !g.hideInGrid),
    resultShapeHint
  };
})();
