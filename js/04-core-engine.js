/* =====================================================================
   PART 1 — 04-core-engine.js · Shared Round, Bet & Settlement Engine
   ALL 100 games share:
   - rounds(id, gameId, period, seed, result, forced, closedAt)
   - bets(id, roundId, userId, type, selection, stake, payout, status)
   - Countdown timers, forced value consume-then-clear, atomic debit/credit
   - Settlement reading effective game payoutMap & 1x/2x/5x/10x scale
   ===================================================================== */
window.TP = window.TP || {};

TP.Engine = (function () {
  const activeRounds = Object.create(null); // gameId -> round
  const resultGenerators = Object.create(null); // engineName -> fn(game, rand) => resultObj
  const settlers = Object.create(null);         // engineName -> fn(game, bet, result) => payoutNumber
  const listeners = { tick: new Set(), settle: new Set() };
  let intervalId = null;

  function register(engineName, { generate, settle }) {
    if (generate) resultGenerators[engineName] = generate;
    if (settle) settlers[engineName] = settle;
  }

  function ensureRound(gameId) {
    const game = TP.Store.effectiveGame(gameId);
    if (!game) return null;
    if (activeRounds[gameId]) return activeRounds[gameId];
    const period = TP.Store.nextPeriod(gameId);
    const seed = TP.RNG.makeSeedHex(gameId, period);
    const round = {
      id: TP.Fmt.uid('rnd'),
      gameId: game.id,
      period,
      seed,
      committedResult: null,
      result: null,
      forced: false,
      secondsLeft: game.roundSec > 0 ? game.roundSec : 0,
      closedAt: null
    };
    activeRounds[gameId] = round;
    return round;
  }

  function consumeForced(gameId) {
    const state = TP.Store.get();
    const forced = state.admin.forcedResults[gameId];
    if (forced !== undefined && forced !== null) {
      const ov = TP.Store.getGameOverride(gameId);
      // Consume then clear (when autoRandom is ON, default true)
      if (ov.autoRandom !== false) {
        delete state.admin.forcedResults[gameId];
        TP.Store.save();
      }
      return forced;
    }
    return null;
  }

  function peekForced(gameId) {
    return TP.Store.get().admin.forcedResults[gameId] ?? null;
  }

  function generateResult(game, round) {
    const forcedVal = consumeForced(game.id);
    if (forcedVal !== null) {
      return { result: forcedVal, forced: true };
    }
    const rand = TP.RNG.fromSeed(round.seed);
    const gen = resultGenerators[game.engine];
    if (gen) return { result: gen(game, rand, round), forced: false };
    return { result: { value: TP.RNG.pickInt(rand, 0, 9) }, forced: false };
  }

  function placeBet(gameId, type, selection, rawStake, mult) {
    const game = TP.Store.effectiveGame(gameId);
    if (!game) return { ok: false, msg: 'Game not found.' };
    if (!game.enabled) return { ok: false, msg: `${game.name} is currently unavailable.` };
    const u = TP.Store.getUser();
    if (u.blocked) return { ok: false, msg: 'Account is currently paused.' };

    const scale = [1, 2, 5, 10].includes(Number(mult)) ? Number(mult) : 1;
    const stake = Math.round(Number(rawStake) * scale * 100) / 100;
    if (!Number.isFinite(stake) || stake < game.minStake) {
      return { ok: false, msg: `Min stake is ₹${game.minStake}.` };
    }
    if (stake > game.maxStake) {
      return { ok: false, msg: `Max stake is ₹${game.maxStake}.` };
    }

    const round = ensureRound(gameId);
    if (game.roundSec > 0 && round.secondsLeft <= 2) {
      return { ok: false, msg: 'Round closing — wait for next period.' };
    }

    const deb = TP.Store.debit(stake, `${game.name} · ${type} ${selection}`, 'bet', u.id);
    if (!deb.ok) return deb;

    const bet = {
      id: TP.Fmt.uid('bet'),
      roundId: round.id,
      gameId: game.id,
      userId: u.id,
      period: round.period,
      type,
      selection,
      stake,
      payout: 0,
      status: 'pending',
      createdAt: Date.now()
    };
    const st = TP.Store.get();
    st.bets.unshift(bet);
    if (st.bets.length > 400) st.bets.length = 400;
    TP.Store.save();
    TP.Sound.bet();
    return { ok: true, bet, round };
  }

  // Commit + settle round atomically. Works for both timed and instant games.
  function closeRound(gameId, explicitResult, wasForced) {
    const game = TP.Store.effectiveGame(gameId);
    if (!game) return null;
    const round = ensureRound(gameId);

    let result, forced;
    if (explicitResult !== undefined && explicitResult !== null) {
      result = explicitResult;
      forced = !!wasForced;
    } else {
      const g = generateResult(game, round);
      result = g.result;
      forced = g.forced;
    }

    round.result = result;
    round.forced = forced;
    round.closedAt = Date.now();

    const st = TP.Store.get();
    const record = {
      id: round.id,
      gameId: round.gameId,
      period: round.period,
      seed: round.seed,
      result: round.result,
      forced: round.forced,
      closedAt: round.closedAt
    };
    st.rounds.unshift(record);
    if (st.rounds.length > 350) st.rounds.length = 350;

    // Settle all pending bets linked to this roundId
    const settleFn = settlers[game.engine];
    let totalStake = 0;
    let totalPayout = 0;
    const settled = [];
    for (const bet of st.bets) {
      if (bet.roundId === round.id && bet.status === 'pending') {
        const pay = settleFn ? Math.max(0, Math.round(settleFn(game, bet, result) * 100) / 100) : 0;
        bet.payout = pay;
        bet.status = pay > 0 ? 'win' : 'loss';
        totalStake += bet.stake;
        totalPayout += pay;
        settled.push(bet);
        if (pay > 0) {
          TP.Store.credit(pay, `Win · ${game.name} (${bet.selection})`, 'win', bet.userId);
        }
      }
    }

    TP.Store.save();

    // Rotate next round
    delete activeRounds[gameId];
    const next = ensureRound(gameId);

    const summary = { game, round: record, nextRound: next, settled, totalStake, totalPayout };
    if (settled.length > 0) {
      if (totalPayout > 0) TP.Sound.win();
      else TP.Sound.lose();
    }
    listeners.settle.forEach((fn) => fn(summary));
    if (TP.UI && TP.UI.syncBalance) TP.UI.syncBalance();
    return summary;
  }

  // Helper for instant single-player games (mines, chicken, slots, blackjack, video poker, etc.)
  function settleInstantBet(betId, payout, resultObj, gameId) {
    const st = TP.Store.get();
    const bet = st.bets.find((b) => b.id === betId);
    if (!bet || bet.status !== 'pending') return null;
    const game = TP.Store.effectiveGame(bet.gameId || gameId);
    const pay = Math.max(0, Math.round(Number(payout) * 100) / 100);
    bet.payout = pay;
    bet.status = pay > 0 ? 'win' : 'loss';

    const round = {
      id: bet.roundId,
      gameId: bet.gameId,
      period: bet.period,
      seed: TP.RNG.makeSeedHex(bet.gameId, bet.period),
      result: resultObj || { payout: pay },
      forced: false,
      closedAt: Date.now()
    };
    st.rounds.unshift(round);
    if (st.rounds.length > 350) st.rounds.length = 350;

    if (pay > 0) {
      TP.Store.credit(pay, `Win · ${game ? game.name : 'Game'} (${bet.selection})`, 'win', bet.userId);
      TP.Sound.win();
    } else {
      TP.Sound.lose();
    }
    TP.Store.save();
    if (TP.UI && TP.UI.syncBalance) TP.UI.syncBalance();
    listeners.settle.forEach((fn) => fn({ game, round, settled: [bet], totalStake: bet.stake, totalPayout: pay }));
    return { bet, round, payout: pay };
  }

  function getRounds(gameId, limit) {
    return TP.Store.get().rounds.filter((r) => r.gameId === Number(gameId)).slice(0, limit || 20);
  }

  function getBets(gameId, limit) {
    const list = TP.Store.get().bets;
    return (gameId ? list.filter((b) => b.gameId === Number(gameId)) : list).slice(0, limit || 30);
  }

  function startTicker() {
    if (intervalId) return;
    // Pre-init timed lottery games
    TP.Catalog.GAMES.filter((g) => g.roundSec > 0 && g.cat === 'lottery').forEach((g) => ensureRound(g.id));
    intervalId = window.setInterval(() => {
      Object.keys(activeRounds).forEach((gidStr) => {
        const gid = Number(gidStr);
        const game = TP.Store.effectiveGame(gid);
        const r = activeRounds[gid];
        if (!game || !r || game.roundSec <= 0) return;
        r.secondsLeft -= 1;
        if (r.secondsLeft <= 0) {
          closeRound(gid);
        }
      });
      listeners.tick.forEach((fn) => fn(activeRounds));
    }, 1000);
  }

  return {
    register,
    ensureRound,
    placeBet,
    closeRound,
    settleInstantBet,
    consumeForced,
    peekForced,
    getRounds,
    getBets,
    startTicker,
    activeRound: (gid) => ensureRound(Number(gid)),
    onTick: (fn) => { listeners.tick.add(fn); return () => listeners.tick.delete(fn); },
    onSettle: (fn) => { listeners.settle.add(fn); return () => listeners.settle.delete(fn); }
  };
})();
