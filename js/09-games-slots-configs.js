/* =====================================================================
   PART 5a — 09-games-slots-configs.js · 30 Slot Paytable Configs (#51–#80)
   One shared 5x3 20-line engine reads each title's symbols, wild, scatter,
   free-spin / expanding-wild feature, accent colour & RTP 94-96%.
   ===================================================================== */
window.TP = window.TP || {};

TP.SlotConfigs = (function () {
  // Format: [id, accent, feature('freeSpins'|'expandingWild'), symbols(6), wildSym, scatterSym, payScale]
  const RAW = [
    [51, '#ff8a1f', 'expandingWild', ['💎', '👑', '🔮', '🪙', '🅰️', '🅺'], '⭐', '🎁', 1.0],
    [52, '#8b5cf6', 'freeSpins',     ['💠', '💎', '💍', '🪙', '🅹', '🆀'], '🌟', '🔑', 1.05],
    [53, '#0ea5e9', 'expandingWild', ['🔷', '👑', '⚡', '🪙', '🅰️', '10'], '💫', '🏺', 1.08],
    [54, '#12b76a', 'freeSpins',     ['₹', '💵', '💰', '🪙', '7️⃣', '🔔'], '💎', '🎁', 1.02],
    [55, '#f04438', 'freeSpins',     ['🅰️', '🅺', '🆀', '🅹', '♠️', '♥️'], '🃏', '⭐', 1.06],
    [56, '#d946ef', 'expandingWild', ['🅰️', '♦️', '♣️', '♠️', '🅺', '🆀'], '🃏', '👑', 1.08],
    [57, '#ffc247', 'freeSpins',     ['👑', '🏛️', '🦅', '🪙', '🅰️', '🅺'], '🌞', '🔑', 0.98],
    [58, '#f04438', 'expandingWild', ['7️⃣', '🍒', '🔔', 'BAR', '⭐', '💰'], '💎', '🎰', 1.0],
    [59, '#ff8a1f', 'expandingWild', ['🐂', '🧧', '🍊', '🪙', '🔔', '🏮'], '👑', '🎆', 1.04],
    [60, '#8b5cf6', 'freeSpins',     ['🐘', '🪷', '🪔', '🪙', '🅰️', '🅺'], '✨', '🔔', 1.06],
    [61, '#ec4899', 'freeSpins',     ['🐇', '🥕', '🧧', '🪙', '🏮', '🌸'], '⭐', '💰', 1.02],
    [62, '#ff8a1f', 'expandingWild', ['🐯', '🧧', '🍊', '🪙', '🪔', '🔔'], '👑', '💎', 1.1],
    [63, '#12b76a', 'freeSpins',     ['🀅', '🀄', '🀆', '🪙', '🎋', '🏮'], '⭐', '🔑', 1.04],
    [64, '#f04438', 'expandingWild', ['💀', '🎸', '🌶️', '🪙', '🅰️', '🅺'], '🤠', '💣', 0.98],
    [65, '#ec4899', 'freeSpins',     ['🍬', '🍭', '🍩', '🍓', '🍇', '🍒'], '🌈', '🎁', 1.06],
    [66, '#ffc247', 'freeSpins',     ['🐱', '🍣', '🏮', '🪙', 'FAN', '🌸'], '👑', '🔔', 1.02],
    [67, '#12b76a', 'expandingWild', ['🗿', '🏺', '🌞', '💎', '🅰️', '🅺'], '👑', '🔑', 1.06],
    [68, '#ff8a1f', 'expandingWild', ['🐭', '🧀', '🧧', '🪙', '🥜', '🏮'], '⭐', '💰', 0.97],
    [69, '#f04438', 'freeSpins',     ['🐉', '🥚', '🔥', '💎', '🪙', '👑'], '🌋', '⭐', 1.04],
    [70, '#3d7bff', 'freeSpins',     ['🚀', '🛸', '🌙', '⭐', '☄️', '🪐'], '🌌', '💎', 1.0],
    [71, '#8b5cf6', 'expandingWild', ['7️⃣', '💎', '🔔', 'BAR', '🍒', '🍇'], '⭐', '🎰', 1.03],
    [72, '#ffc247', 'freeSpins',     ['₿', 'Ξ', '🪙', '💎', '🔒', '📈'], '⚡', '🎁', 1.05],
    [73, '#d946ef', 'expandingWild', ['👸', '👑', '💍', '💎', '🅰️', '🅺'], '🌹', '🔑', 0.95],
    [74, '#12b76a', 'freeSpins',     ['🦁', '🌴', '🥁', '💎', '🅰️', '🅺'], '👑', '🗺️', 0.96],
    [75, '#7b4dff', 'expandingWild', ['🪔', '🧞', '👑', '💎', '🗡️', '💍'], '✨', '🌙', 0.98],
    [76, '#f04438', 'freeSpins',     ['🌶️', '🔥', '🌮', '🎸', '🍋', '💰'], '⭐', '💣', 0.95],
    [77, '#ff8a1f', 'expandingWild', ['🐉', '⚔️', '👑', '🏺', '🪙', '🏮'], '🌞', '🔑', 0.96],
    [78, '#f04438', 'freeSpins',     ['發', '中', '白', '🧧', '🪙', '🏮'], '👑', '💎', 0.94],
    [79, '#3d7bff', 'expandingWild', ['⚖️', '👑', '🪙', '📜', '🏮', '🔔'], '⭐', '🎁', 0.95],
    [80, '#7b4dff', 'freeSpins',     ['⚡', '🏛️', '👑', '🦅', '💎', '🏺'], '🌩️', '🔑', 1.08]
  ];

  const MAP = Object.create(null);
  RAW.forEach(([id, accent, feature, symbols, wild, scatter, scale]) => {
    const paytable = {};
    symbols.forEach((sym, i) => {
      const base = (symbols.length - i) * scale;
      paytable[sym] = { 3: Math.round(base * 0.7 * 100) / 100, 4: Math.round(base * 2.1 * 100) / 100, 5: Math.round(base * 6.5 * 100) / 100 };
    });
    MAP[id] = { id, accent, feature, symbols, wild, scatter, paytable, freeSpinAward: 5 };
  });

  return { get: (id) => MAP[id] || MAP[51], ALL: MAP };
})();
