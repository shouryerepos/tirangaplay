/* =====================================================================
   TirangaPlay — Family C: Ladder Engine (5 configs)
   Step-by-step multipliers derived from safe probability & RTP.
   Strictly virtual, non-redeemable demo coins.
   ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Families = root.TP.Families || {};
    root.TP.Families.ladder = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const FAMILY = {
    key: 'ladder',
    label: 'Ladder',
    accent: '#12b76a',
    rtp: 0.96
  };

  const CONFIGS = [
    {
      slug: 'tower',
      name: 'Tower',
      family: 'ladder',
      accent: '#12b76a',
      art: 'assets/slots/tower.svg',
      twist: '9 levels, 3 tiles, 1 bomb per level',
      rtp: 96.5,
      steps: 9,
      tilesPerStep: 3,
      safePerStep: 2,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'chickenroad',
      name: 'Chicken Road',
      family: 'ladder',
      accent: '#12b76a',
      art: 'assets/slots/chickenroad.svg',
      twist: '20 lanes, easy risk curve',
      rtp: 96.0,
      steps: 20,
      tilesPerStep: 25,
      safePerStep: 24,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'chickenroad2',
      name: 'Chicken Road 2',
      family: 'ladder',
      accent: '#12b76a',
      art: 'assets/chickenroad2-art.jpg',
      twist: '25 lanes, hardcore curve',
      rtp: 96.0,
      steps: 25,
      tilesPerStep: 5,
      safePerStep: 4,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'ladderclimb',
      name: 'Ladder Climb',
      family: 'ladder',
      accent: '#12b76a',
      art: 'assets/slots/ladderclimb.svg',
      twist: '12 rungs, 2 safe of 3',
      rtp: 96.2,
      steps: 12,
      tilesPerStep: 3,
      safePerStep: 2,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'cliffjump',
      name: 'Cliff Jump',
      family: 'ladder',
      accent: '#12b76a',
      art: 'assets/slots/cliffjump.svg',
      twist: 'Timed jump, 1.18× per ledge, no pause',
      rtp: 96.3,
      steps: 15,
      tilesPerStep: 6,
      safePerStep: 5,
      fixedStepFactor: 1.18,
      turnTimerSec: 4,
      minStake: 10,
      maxStake: 10000
    }
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function multiplierCurve(cfg) {
    const curve = [];
    const rtp = Number(cfg.rtp || 96) / 100;
    if (cfg.fixedStepFactor) {
      for (let i = 1; i <= cfg.steps; i++) {
        curve.push(round2(Math.pow(cfg.fixedStepFactor, i)));
      }
      return curve;
    }
    const stepSafeProb = cfg.safePerStep / cfg.tilesPerStep;
    for (let i = 1; i <= cfg.steps; i++) {
      const m = rtp / Math.pow(stepSafeProb, i);
      curve.push(Math.max(1.01, round2(m)));
    }
    return curve;
  }

  function payoutAtStep(cfg, stake, stepIndex) {
    const curve = multiplierCurve(cfg);
    if (!Number.isInteger(stepIndex) || stepIndex < 1 || stepIndex > curve.length) return 0;
    return round2(Number(stake) * curve[stepIndex - 1]);
  }

  function getConfig(slug) {
    return CONFIGS.find((c) => c.slug === slug) || null;
  }

  return {
    FAMILY,
    CONFIGS,
    getConfig,
    multiplierCurve,
    payoutAtStep
  };
});
