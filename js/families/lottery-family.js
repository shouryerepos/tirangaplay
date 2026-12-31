/* =====================================================================
   TirangaPlay — Family E: Lottery & Table Engine (7 configs)
   Win Go map: 0=red+violet+small, 5=green+violet+big, 1/3/7/9=green, 2/4/6/8=red.
   Strictly virtual, non-redeemable demo coins.
   ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Families = root.TP.Families || {};
    root.TP.Families.lottery = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const FAMILY = {
    key: 'lottery',
    label: 'Lottery',
    accent: '#3d7bff',
    tableAccent: '#ffc247',
    rtp: 0.97
  };

  const K3_SUM_PAYOUTS = {
    3: 207.36, 4: 69.12, 5: 34.56, 6: 20.74, 7: 13.83, 8: 9.88,
    9: 8.3, 10: 7.68, 11: 7.68, 12: 8.3, 13: 9.88, 14: 13.83,
    15: 20.74, 16: 34.56, 17: 69.12, 18: 207.36
  };

  const CONFIGS = [
    {
      slug: 'wingo30',
      name: 'Win Go 30s',
      family: 'lottery',
      accent: '#3d7bff',
      art: 'assets/wingo-art.jpg',
      twist: '30s colour & number draw (0–9)',
      rtp: 97.52,
      roundMs: 30000,
      payoutMap: { color: 2, violet: 4.5, number: 9, size: 2 },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'wingo180',
      name: 'Win Go 3m',
      family: 'lottery',
      accent: '#3d7bff',
      art: 'assets/wingo-art.jpg',
      twist: '3-minute colour prediction draw',
      rtp: 97.28,
      roundMs: 180000,
      payoutMap: { color: 2, violet: 4.5, number: 9, size: 2 },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'trxwingo',
      name: 'TRX Win Go',
      family: 'lottery',
      accent: '#3d7bff',
      art: 'assets/slots/trxwingo.svg',
      twist: '3-minute draw derived from last hex digit',
      rtp: 97.0,
      roundMs: 180000,
      payoutMap: { color: 2, violet: 4.5, number: 9, size: 2 },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'k3',
      name: 'K3',
      family: 'lottery',
      accent: '#3d7bff',
      art: 'assets/slots/k3.svg',
      twist: '3 dice totals, 207× triple match',
      rtp: 96.4,
      roundMs: 60000,
      payoutMap: { big: 2, small: 2, odd: 2, even: 2, twoSame: 1.9, triple: 207, different: 1.72, sum: K3_SUM_PAYOUTS },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: '5d',
      name: '5D',
      family: 'lottery',
      accent: '#3d7bff',
      art: 'assets/slots/5d.svg',
      twist: 'Positions A–E plus sum big/small',
      rtp: 96.8,
      roundMs: 60000,
      positions: ['A', 'B', 'C', 'D', 'E'],
      payoutMap: { digit: 9, big: 2, small: 2, odd: 2, even: 2 },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'dragontiger',
      name: 'Dragon Tiger',
      family: 'table',
      accent: '#ffc247',
      art: 'assets/slots/dragontiger.svg',
      twist: 'Single-card showdown, Tie pays 8×',
      rtp: 96.27,
      roundMs: 30000,
      payoutMap: { dragon: 2, tiger: 2, tie: 8 },
      minStake: 10,
      maxStake: 10000
    },
    {
      slug: 'andarbahar',
      name: 'Andar Bahar',
      family: 'table',
      accent: '#ffc247',
      art: 'assets/slots/andarbahar.svg',
      twist: 'Match the joker rank on Andar or Bahar',
      rtp: 96.5,
      roundMs: 30000,
      payoutMap: { andar: 1.9, bahar: 2.0 },
      minStake: 10,
      maxStake: 10000
    }
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function wingoMeta(n) {
    const num = Math.max(0, Math.min(9, Number(n)));
    const colors = num === 0
      ? ['red', 'violet']
      : num === 5
        ? ['green', 'violet']
        : num % 2 === 1
          ? ['green']
          : ['red'];
    return { number: num, size: num >= 5 ? 'Big' : 'Small', colors };
  }

  function settleWingo(type, selection, stake, drawnNum, payoutMap) {
    const meta = wingoMeta(drawnNum);
    const sel = String(selection || '').toLowerCase();
    const map = payoutMap || { color: 2, violet: 4.5, number: 9, size: 2 };
    if (type === 'color') {
      if (sel === 'violet') return meta.colors.includes('violet') ? round2(stake * map.violet) : 0;
      return meta.colors.includes(sel) ? round2(stake * map.color) : 0;
    }
    if (type === 'number') return Number(sel) === meta.number ? round2(stake * map.number) : 0;
    if (type === 'size') return sel === meta.size.toLowerCase() ? round2(stake * map.size) : 0;
    return 0;
  }

  function settleK3(type, selection, stake, dice) {
    const [a, b, c] = dice;
    const total = a + b + c;
    const isTriple = a === b && b === c;
    if (type === 'triple') return isTriple ? round2(stake * 207) : 0;
    if (type === 'sum') return K3_SUM_PAYOUTS[Number(selection)] && Number(selection) === total ? round2(stake * K3_SUM_PAYOUTS[total]) : 0;
    if (type === 'size') {
      if (selection === 'small') return total >= 3 && total <= 10 ? round2(stake * 2) : 0;
      if (selection === 'big') return total >= 11 && total <= 18 ? round2(stake * 2) : 0;
    }
    return 0;
  }

  function getConfig(slug) {
    return CONFIGS.find((c) => c.slug === slug) || null;
  }

  return {
    FAMILY,
    CONFIGS,
    K3_SUM_PAYOUTS,
    getConfig,
    wingoMeta,
    settleWingo,
    settleK3
  };
});
