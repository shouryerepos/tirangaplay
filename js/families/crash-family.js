/* =====================================================================
   TirangaPlay — Family A: Crash Engine (7 configs)
   Provably-fair distribution: P(crash >= m) = 0.97 / m, 3% instant bust.
   Strictly virtual, non-redeemable demo coins.
   ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Families = root.TP.Families || {};
    root.TP.Families.crash = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const FAMILY = {
    key: 'crash',
    label: 'Crash',
    accent: '#ff8a1f',
    rtp: 0.97,
    instantBustPct: 3
  };

  const CONFIGS = [
    {
      slug: 'aviator',
      name: 'Aviator',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/aviator-art.jpg',
      twist: 'Plane flight with twin bet slots',
      rtp: 96.85,
      roundMs: 12000,
      waitMs: 5000,
      growthRate: 0.22,
      minStake: 10,
      maxStake: 10000,
      maxMult: 1000,
      betSlots: 2,
      variant: 'plane'
    },
    {
      slug: 'luckyjet',
      name: 'Lucky Jet',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/luckyjet-art.jpg',
      twist: 'Jetpack pilot with auto-cashout target',
      rtp: 97.0,
      roundMs: 12000,
      waitMs: 5000,
      growthRate: 0.22,
      minStake: 10,
      maxStake: 10000,
      maxMult: 1000,
      autoCashout: true,
      variant: 'jetpack'
    },
    {
      slug: 'jetx',
      name: 'JetX',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/slots/jetx.svg',
      twist: 'Dual curve, cash out either slot',
      rtp: 96.7,
      roundMs: 11000,
      waitMs: 4500,
      growthRate: 0.24,
      minStake: 10,
      maxStake: 10000,
      maxMult: 500,
      dualCurve: true,
      variant: 'dual'
    },
    {
      slug: 'spacexy',
      name: 'Space XY',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/slots/spacexy.svg',
      twist: 'Rising rocket with live crash multiplier',
      rtp: 97.0,
      roundMs: 12000,
      waitMs: 5000,
      growthRate: 0.21,
      minStake: 10,
      maxStake: 10000,
      maxMult: 1000,
      variant: 'rocket'
    },
    {
      slug: 'jetrush',
      name: 'Jet Rush',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/slots/jetrush.svg',
      twist: '5s turbo rounds only',
      rtp: 96.5,
      roundMs: 5000,
      waitMs: 2000,
      growthRate: 0.45,
      minStake: 10,
      maxStake: 10000,
      maxMult: 200,
      turbo: true,
      variant: 'bolt'
    },
    {
      slug: 'balloonburst',
      name: 'Balloon Burst',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/slots/balloonburst.svg',
      twist: 'Balloon inflates and pops at crash point',
      rtp: 96.6,
      roundMs: 10000,
      waitMs: 4000,
      growthRate: 0.26,
      minStake: 10,
      maxStake: 10000,
      maxMult: 250,
      variant: 'balloon'
    },
    {
      slug: 'rocketx',
      name: 'Rocket X',
      family: 'crash',
      accent: '#ff8a1f',
      art: 'assets/slots/rocketx.svg',
      twist: '3-stage fuel bar, cash out per stage',
      rtp: 96.9,
      roundMs: 14000,
      waitMs: 5000,
      growthRate: 0.2,
      minStake: 10,
      maxStake: 10000,
      maxMult: 500,
      stages: [1.5, 3.0, 6.0],
      variant: 'stages'
    }
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /**
   * Computes crash multiplier from uniform u in [0, 1).
   * P(crash >= m) = rtp / m, with instant bust at 1.00 when u < instantBustPct/100.
   */
  function crashPointFromUnit(u, cfg) {
    const rtp = Number((cfg && cfg.rtp ? cfg.rtp / 100 : FAMILY.rtp));
    const maxMult = Number((cfg && cfg.maxMult) || 1000);
    const bustP = FAMILY.instantBustPct / 100;
    const clamped = Math.max(0, Math.min(0.999999, Number(u)));
    if (clamped < bustP) return 1.0;
    const raw = Math.floor((rtp / Math.max(0.0009, 1 - clamped)) * 100) / 100;
    return Math.max(1.01, Math.min(maxMult, raw));
  }

  function multiplierAt(elapsedMs, cfg) {
    if (elapsedMs <= 0) return 1.0;
    const rate = Number((cfg && cfg.growthRate) || 0.22);
    const maxMult = Number((cfg && cfg.maxMult) || 1000);
    const m = Math.floor(Math.exp((elapsedMs / 1000) * rate) * 100) / 100;
    return Math.max(1.0, Math.min(maxMult, m));
  }

  function settleBet(stake, cashoutMult, crashPoint, cfg) {
    const s = Number(stake);
    const min = Number((cfg && cfg.minStake) || 10);
    const max = Number((cfg && cfg.maxStake) || 10000);
    if (!Number.isFinite(s) || s < min || s > max) {
      return { ok: false, error: `Stake must be between ${min} and ${max}.` };
    }
    const target = Number(cashoutMult);
    if (!Number.isFinite(target) || target < 1.01 || crashPoint <= 1.0 || target >= crashPoint) {
      return { ok: true, status: 'loss', payout: 0, multiplier: crashPoint };
    }
    return {
      ok: true,
      status: 'win',
      payout: round2(s * target),
      multiplier: target
    };
  }

  function getConfig(slug) {
    return CONFIGS.find((c) => c.slug === slug) || null;
  }

  return {
    FAMILY,
    CONFIGS,
    getConfig,
    crashPointFromUnit,
    multiplierAt,
    settleBet
  };
});
