/* =====================================================================
   TirangaPlay — Family D: Wheel & Dice Engine (5 configs)
   Strictly fair probability math · Virtual, non-redeemable demo coins.
   ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Families = root.TP.Families || {};
    root.TP.Families.wheel = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const FAMILY = {
    key: 'wheel',
    label: 'Wheel',
    accent: '#22d3ee',
    rtp: 0.97
  };

  const WHEEL_54_PAYOUTS = [
    ...Array(26).fill(0),
    ...Array(16).fill(2),
    ...Array(7).fill(4),
    ...Array(3).fill(8),
    ...Array(1).fill(15),
    ...Array(1).fill(30)
  ]; // 54 segments

  const PLINKO_16_EDGE_1000 = [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000];

  const CONFIGS = [
    {
      slug: 'wheel',
      name: 'Wheel',
      family: 'wheel',
      accent: '#22d3ee',
      art: 'assets/slots/wheel.svg',
      twist: '54 segments, spin and cash out',
      rtp: 96.3,
      segments: 54,
      payoutTable: WHEEL_54_PAYOUTS,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'plinko',
      name: 'Plinko',
      family: 'wheel',
      accent: '#22d3ee',
      art: 'assets/plinko-art.jpg',
      twist: '16-row pyramid, 1000× edges',
      rtp: 99.0,
      rows: 16,
      edgePayouts: PLINKO_16_EDGE_1000,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'dice',
      name: 'Dice',
      family: 'wheel',
      accent: '#22d3ee',
      art: 'assets/dice-art.jpg',
      twist: 'Roll 0–100 with over/under slider',
      rtp: 97.0,
      minRoll: 0,
      maxRoll: 100,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'limbo',
      name: 'Limbo',
      family: 'wheel',
      accent: '#22d3ee',
      art: 'assets/limbo-art.jpg',
      twist: 'Pick target, win chance = 97 / target',
      rtp: 97.0,
      minTarget: 1.01,
      maxTarget: 1000,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'colorgame',
      name: 'Color Game',
      family: 'wheel',
      accent: '#22d3ee',
      art: 'assets/slots/colorgame.svg',
      twist: '6-colour wheel, 3× per colour',
      rtp: 96.0,
      colors: ['red', 'blue', 'green', 'yellow', 'violet', 'orange'],
      payoutMult: 3,
      minStake: 10,
      maxStake: 10000
    }
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function diceOdds(threshold, mode, rtpPct) {
    const t = Math.max(2, Math.min(98, Number(threshold)));
    const chance = mode === 'over' ? (100 - t) : t;
    const mult = round2((Number(rtpPct || 97) / chance));
    return { chance: round2(chance), multiplier: Math.max(1.01, mult) };
  }

  function limboChance(target, rtpPct) {
    const t = Math.max(1.01, Math.min(1000, Number(target)));
    return round2(Math.max(0.01, Math.min(96.04, Number(rtpPct || 97) / t)));
  }

  function settleColorWheel(stake, pickedColor, landedColor) {
    const cfg = getConfig('colorgame');
    if (String(pickedColor).toLowerCase() === String(landedColor).toLowerCase()) {
      return { status: 'win', payout: round2(Number(stake) * cfg.payoutMult) };
    }
    return { status: 'loss', payout: 0 };
  }

  function getConfig(slug) {
    return CONFIGS.find((c) => c.slug === slug) || null;
  }

  return {
    FAMILY,
    CONFIGS,
    getConfig,
    diceOdds,
    limboChance,
    settleColorWheel
  };
});
