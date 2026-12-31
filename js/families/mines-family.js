/* =====================================================================
   TirangaPlay — Family B: Mines Engine (6 configs)
   Multiplier curve: rtp / cumulative_safe_probability (exact combinatorics).
   Strictly virtual, non-redeemable demo coins.
   ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Families = root.TP.Families || {};
    root.TP.Families.mines = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const FAMILY = {
    key: 'mines',
    label: 'Mines',
    accent: '#8b5cf6',
    rtp: 0.97
  };

  const CONFIGS = [
    {
      slug: 'mines',
      name: 'Mines',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/mines-art.jpg',
      twist: '5×5 grid, 3 bombs fixed',
      rtp: 96.28,
      gridSize: 5,
      fixedBombs: 3,
      pickableBombs: false,
      minBombs: 3,
      maxBombs: 3,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'minespro',
      name: 'Mines Pro',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/slots/minespro.svg',
      twist: '5×5 grid, choose 1–24 bombs',
      rtp: 97.0,
      gridSize: 5,
      fixedBombs: null,
      pickableBombs: true,
      minBombs: 1,
      maxBombs: 24,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'turbomines',
      name: 'Turbo Mines',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/slots/turbomines.svg',
      twist: '8s decision timer per reveal',
      rtp: 96.5,
      gridSize: 5,
      fixedBombs: 3,
      pickableBombs: true,
      minBombs: 1,
      maxBombs: 20,
      turnTimerSec: 8,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'diamondrush',
      name: 'Diamond Rush',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/slots/diamondrush.svg',
      twist: '2 layers — gems pay more on layer 2',
      rtp: 96.6,
      gridSize: 5,
      fixedBombs: 4,
      pickableBombs: false,
      minBombs: 4,
      maxBombs: 4,
      layers: 2,
      layer2Boost: 1.25,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'bombsquad',
      name: 'Bomb Squad',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/slots/bombsquad.svg',
      twist: '6×6 grid, 5 bombs, sequential rows only',
      rtp: 96.4,
      gridSize: 6,
      fixedBombs: 5,
      pickableBombs: false,
      minBombs: 5,
      maxBombs: 5,
      sequential: true,
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'treasuretiles',
      name: 'Treasure Tiles',
      family: 'mines',
      accent: '#8b5cf6',
      art: 'assets/slots/treasuretiles.svg',
      twist: '4×4 grid, 2 bombs, higher base multiplier',
      rtp: 96.9,
      gridSize: 4,
      fixedBombs: 2,
      pickableBombs: false,
      minBombs: 2,
      maxBombs: 2,
      minStake: 10,
      maxStake: 10000
    }
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /**
   * Computes exact fair multiplier after `revealedSafe` safe reveals.
   */
  function calcMultiplier(totalTiles, bombs, revealedSafe, rtpPct, boost) {
    const r = Number(revealedSafe);
    const t = Number(totalTiles);
    const b = Number(bombs);
    if (!Number.isInteger(r) || r < 0) return 1.0;
    if (r === 0) return 1.0;
    if (b < 1 || b >= t || r > t - b) return 0;

    let safeProb = 1;
    for (let i = 0; i < r; i++) {
      safeProb *= (t - b - i) / (t - i);
    }
    const rtp = Number(rtpPct || 97) / 100;
    const mult = (rtp / safeProb) * Number(boost || 1);
    return Math.max(1.01, round2(mult));
  }

  function multiplierForConfig(cfg, bombs, revealedSafe, layer) {
    const total = cfg.gridSize * cfg.gridSize;
    const clampedBombs = cfg.pickableBombs
      ? Math.max(cfg.minBombs, Math.min(cfg.maxBombs, Number(bombs) || cfg.minBombs))
      : cfg.fixedBombs;
    const boost = cfg.layers === 2 && layer === 2 ? cfg.layer2Boost : 1;
    return calcMultiplier(total, clampedBombs, revealedSafe, cfg.rtp, boost);
  }

  function generateBoard(totalTiles, bombs, rngInt) {
    const indices = Array.from({ length: totalTiles }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = rngInt(0, i);
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    return new Set(indices.slice(0, bombs));
  }

  function getConfig(slug) {
    return CONFIGS.find((c) => c.slug === slug) || null;
  }

  return {
    FAMILY,
    CONFIGS,
    getConfig,
    calcMultiplier,
    multiplierForConfig,
    generateBoard
  };
});
