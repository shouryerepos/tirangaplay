/* =====================================================================
   Server-Authoritative Continuous Aviator Engine
   - Single shared live flight state for EVERY connected mobile client
   - Phases: waiting (5.0s) -> flying -> crashed (2.6s) -> next round
   - Crash point generated strictly on server via crypto.randomBytes(4)
     P(crash >= m) = 0.97 / m (3% instant bust @1.00x, max 1000x)
   - Hidden SHA-256 commitHash published during waiting/flying; actual
     crashPoint & secretSeed revealed ONLY after crash!
   - Atomic PostgreSQL transactions for bet, cancel, cashout & auto-cash.
   ===================================================================== */
const crypto = require('crypto');

const WAIT_MS = 5000;
const CRASH_MS = 2600;
const GROWTH_RATE = 0.22;
const MAX_MULT = 1000;
const HISTORY_SEED = 54;
const START_ROUND_ID = 36498400;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function genCrashPoint() {
  const u = crypto.randomBytes(4).readUInt32BE(0) / 4294967296;
  if (u < 0.03) return 1.00;
  const m = Math.floor((0.97 / Math.max(0.0009, 1 - u)) * 100) / 100;
  return Math.max(1.01, Math.min(MAX_MULT, m));
}

function multAtElapsed(elapsedMs) {
  const sec = Math.max(0, Number(elapsedMs) || 0) / 1000;
  return Math.max(1.00, Math.floor(Math.exp(sec * GROWTH_RATE) * 100) / 100);
}

function durationForCrash(crashPoint) {
  const cp = Number(crashPoint) || 1.00;
  if (cp <= 1.00) return 0;
  return Math.ceil((Math.log(cp) / GROWTH_RATE) * 1000);
}

function commitHashFor(roundId, crashPoint, seedHex) {
  return crypto.createHash('sha256').update(`aviator:${roundId}:${Number(crashPoint).toFixed(2)}:${seedHex}`).digest('hex');
}

function maskHandle(name) {
  const s = String(name || 'P').trim();
  if (s.length <= 2) return `${s[0] || 'P'}***`;
  return `${s[0]}***${s[s.length - 1]}`;
}

function createAviatorScheduler(pool, { onState, onCrash, onBets }) {
  let timer = null;
  let busy = false;
  let lastBroadcastMs = 0;

  let state = {
    roundId: START_ROUND_ID,
    phase: 'waiting', // 'waiting' | 'flying' | 'crashed'
    crashPoint: 1.00,
    secretSeed: '',
    commitHash: '',
    phaseStartMs: Date.now(),
    flyingAtMs: 0,
    crashDurationMs: 0,
    history: []
  };

  let activeBetsCache = []; // non-sensitive public bet feed for current roundId

  async function refreshRoundBets() {
    const { rows } = await pool.query(
      `SELECT id, user_name, panel, stake, status, cashed_at, payout
       FROM aviator_bets
       WHERE round_id = $1 AND status != 'cancelled'
       ORDER BY created_at DESC LIMIT 80`,
      [state.roundId]
    );
    activeBetsCache = rows.map((r) => ({
      id: r.id,
      user: maskHandle(r.user_name),
      panel: r.panel,
      stake: Number(r.stake),
      status: r.status,
      cashedAt: r.cashed_at !== null ? Number(r.cashed_at) : 0,
      payout: Number(r.payout || 0)
    }));
    if (onBets) onBets({ roundId: state.roundId, bets: activeBetsCache });
  }

  function getPublicState() {
    const now = Date.now();
    const curMult = state.phase === 'flying'
      ? Math.min(state.crashPoint, multAtElapsed(now - state.flyingAtMs))
      : state.phase === 'crashed'
        ? state.crashPoint
        : 1.00;
    const out = {
      roundId: state.roundId,
      phase: state.phase,
      phaseStartMs: state.phaseStartMs,
      flyingAtMs: state.flyingAtMs,
      waitMs: WAIT_MS,
      crashMs: CRASH_MS,
      growthRate: GROWTH_RATE,
      curMult,
      commitHash: state.commitHash,
      history: state.history.slice(0, 54),
      bets: activeBetsCache,
      serverTime: now
    };
    // Reveal crashPoint & secretSeed ONLY after the plane has crashed!
    if (state.phase === 'crashed') {
      out.crashPoint = state.crashPoint;
      out.secretSeed = state.secretSeed;
    }
    return out;
  }

  async function seedHistoryIfEmpty() {
    const { rows } = await pool.query('SELECT MAX(round_id) AS max_id FROM aviator_rounds');
    let maxId = rows[0] && rows[0].max_id !== null ? Number(rows[0].max_id) : null;

    if (maxId === null) {
      const values = [];
      const params = [];
      let p = 1;
      for (let i = 0; i < HISTORY_SEED; i++) {
        const rid = START_ROUND_ID + i + 1;
        const cp = genCrashPoint();
        const seed = crypto.randomBytes(12).toString('hex');
        const hash = commitHashFor(rid, cp, seed);
        const ts = new Date(Date.now() - (HISTORY_SEED - i) * 15000);
        values.push(`($${p++},'crashed',$${p++},$${p++},$${p++},$${p++},$${p++},$${p++})`);
        params.push(rid, cp, seed, hash, ts, ts, ts);
      }
      await pool.query(
        `INSERT INTO aviator_rounds (round_id, status, crash_point, secret_seed, commit_hash, started_at, flying_at, crashed_at)
         VALUES ${values.join(',')} ON CONFLICT (round_id) DO NOTHING`,
        params
      );
      maxId = START_ROUND_ID + HISTORY_SEED;
    }

    // Close any stale waiting/flying rows left over from a restart
    const stale = await pool.query(`SELECT round_id, crash_point FROM aviator_rounds WHERE status IN ('waiting','flying')`);
    for (const s of stale.rows) {
      await settleRemainingLosses(Number(s.round_id), Number(s.crash_point));
      await pool.query(`UPDATE aviator_rounds SET status='crashed', crashed_at=NOW() WHERE round_id=$1`, [s.round_id]);
    }

    const histRows = await pool.query(
      `SELECT crash_point FROM aviator_rounds WHERE status='crashed' ORDER BY round_id DESC LIMIT 60`
    );
    state.history = histRows.rows.map((r) => Number(r.crash_point));
    state.roundId = maxId;
  }

  async function beginWaitingRound() {
    const nextId = state.roundId + 1;
    const cp = genCrashPoint();
    const seed = crypto.randomBytes(16).toString('hex');
    const hash = commitHashFor(nextId, cp, seed);
    const now = Date.now();
    await pool.query(
      `INSERT INTO aviator_rounds (round_id, status, crash_point, secret_seed, commit_hash, started_at)
       VALUES ($1,'waiting',$2,$3,$4,NOW())`,
      [nextId, cp, seed, hash]
    );
    state = {
      ...state,
      roundId: nextId,
      phase: 'waiting',
      crashPoint: cp,
      secretSeed: seed,
      commitHash: hash,
      phaseStartMs: now,
      flyingAtMs: 0,
      crashDurationMs: durationForCrash(cp)
    };
    await refreshRoundBets();
    lastBroadcastMs = now;
    if (onState) onState(getPublicState());
  }

  async function settleSingleCashout(betId, userId, mult, crashAtOpt) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ex = await client.query(
        `SELECT * FROM aviator_bets WHERE id = $1 AND user_id = $2 AND status = 'pending' FOR UPDATE`,
        [betId, userId]
      );
      if (!ex.rows[0]) {
        await client.query('ROLLBACK');
        return null;
      }
      const b = ex.rows[0];
      const m = round2(mult);
      const payout = round2(Number(b.stake) * m);
      await client.query(
        `UPDATE aviator_bets SET status='win', payout=$1, cashed_at=$2, crash_at=COALESCE($3, crash_at), settled_at=NOW() WHERE id=$4`,
        [payout, m, crashAtOpt || null, betId]
      );
      const u = await client.query(
        `UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance`,
        [payout, userId]
      );
      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      await client.query(
        `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after)
         VALUES ($1,$2,'win',$3,$4,$5)`,
        [txId, userId, `Aviator Cash Out (${m.toFixed(2)}×)`, payout, u.rows[0].balance]
      );
      await client.query('COMMIT');
      return { betId, payout, cashedAt: m, balance: Number(u.rows[0].balance), roundId: Number(b.round_id), panel: b.panel };
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('[aviator] cashout err:', err.message);
      return null;
    } finally {
      client.release();
    }
  }

  async function settleRemainingLosses(roundId, crashPoint) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE aviator_bets
         SET status='loss', payout=0, crash_at=$2, settled_at=NOW()
         WHERE round_id=$1 AND status='pending'`,
        [roundId, round2(crashPoint)]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('[aviator] settle loss err:', err.message);
    } finally {
      client.release();
    }
  }

  async function processAutoCashouts(curMult) {
    const { rows } = await pool.query(
      `SELECT id, user_id, auto_cash_at FROM aviator_bets
       WHERE round_id=$1 AND status='pending' AND auto_cash_at IS NOT NULL AND auto_cash_at <= $2`,
      [state.roundId, curMult]
    );
    if (!rows.length) return;
    let changed = false;
    for (const r of rows) {
      const target = Number(r.auto_cash_at);
      if (target >= 1.10 && target <= state.crashPoint && state.crashPoint > 1.00) {
        const res = await settleSingleCashout(r.id, r.user_id, target, null);
        if (res) changed = true;
      }
    }
    if (changed) await refreshRoundBets();
  }

  async function beginFlying() {
    const now = Date.now();
    state.phase = 'flying';
    state.phaseStartMs = now;
    state.flyingAtMs = now;
    await pool.query(`UPDATE aviator_rounds SET status='flying', flying_at=NOW() WHERE round_id=$1`, [state.roundId]);
    lastBroadcastMs = now;
    if (onState) onState(getPublicState());

    if (state.crashPoint <= 1.00) {
      await triggerCrash();
    }
  }

  async function triggerCrash() {
    const now = Date.now();
    // Flush any remaining auto-cashouts strictly below crashPoint (when crash > 1.00)
    if (state.crashPoint > 1.00) {
      await processAutoCashouts(state.crashPoint);
    }
    state.phase = 'crashed';
    state.phaseStartMs = now;
    await pool.query(
      `UPDATE aviator_rounds SET status='crashed', crashed_at=NOW() WHERE round_id=$1`,
      [state.roundId]
    );
    await settleRemainingLosses(state.roundId, state.crashPoint);
    state.history.unshift(state.crashPoint);
    if (state.history.length > 60) state.history.length = 60;
    await refreshRoundBets();
    lastBroadcastMs = now;
    const pub = getPublicState();
    if (onCrash) onCrash(pub);
    if (onState) onState(pub);
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const now = Date.now();
      const elapsed = now - state.phaseStartMs;
      if (state.phase === 'waiting') {
        if (elapsed >= WAIT_MS) {
          await beginFlying();
        } else if (now - lastBroadcastMs >= 1000) {
          lastBroadcastMs = now;
          if (onState) onState(getPublicState());
        }
      } else if (state.phase === 'flying') {
        const flyElapsed = now - state.flyingAtMs;
        if (flyElapsed >= state.crashDurationMs) {
          await triggerCrash();
        } else {
          const curMult = Math.min(state.crashPoint, multAtElapsed(flyElapsed));
          await processAutoCashouts(curMult);
          if (now - lastBroadcastMs >= 200) {
            lastBroadcastMs = now;
            if (onState) onState(getPublicState());
          }
        }
      } else if (state.phase === 'crashed') {
        if (elapsed >= CRASH_MS) {
          await beginWaitingRound();
        }
      }
    } catch (err) {
      console.error('[aviator] tick error:', err.message);
    } finally {
      busy = false;
    }
  }

  async function placeBet({ user, panel, stake, autoCashAt, targetRoundId }) {
    const p = Number(panel) === 2 ? 2 : 1;
    const s = round2(stake);
    if (!Number.isFinite(s) || s < 1 || s > 100000) throw new Error('Bet must be ₹1 – ₹1,00,000.');
    const autoVal = autoCashAt !== undefined && autoCashAt !== null && Number(autoCashAt) >= 1.10
      ? Math.min(MAX_MULT, round2(autoCashAt))
      : null;

    // Allow betting current round only while waiting; otherwise queue for next round
    const allowedRound = state.phase === 'waiting' ? state.roundId : state.roundId + 1;
    const rid = targetRoundId ? Number(targetRoundId) : allowedRound;
    if (rid < allowedRound || rid > state.roundId + 1) {
      throw new Error('Round already started. Place bet for next round.');
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const dup = await client.query(
        `SELECT id FROM aviator_bets WHERE user_id=$1 AND round_id=$2 AND panel=$3 AND status='pending'`,
        [user.id, rid, p]
      );
      if (dup.rows[0]) {
        await client.query('ROLLBACK');
        throw new Error('Panel already has an active bet for that round.');
      }
      const u = await client.query(
        `UPDATE users SET balance = balance - $1 WHERE id = $2 AND balance >= $1 AND blocked = FALSE RETURNING balance`,
        [s, user.id]
      );
      if (!u.rows[0]) {
        await client.query('ROLLBACK');
        throw new Error('Insufficient virtual balance.');
      }
      const betId = `av_${crypto.randomBytes(6).toString('hex')}`;
      await client.query(
        `INSERT INTO aviator_bets (id, user_id, user_name, round_id, panel, stake, auto_cash_at, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'pending')`,
        [betId, user.id, user.name, rid, p, s, autoVal]
      );
      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      await client.query(
        `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after)
         VALUES ($1,$2,'bet',$3,$4,$5)`,
        [txId, user.id, `Aviator #${rid} (Bet ${p})`, -s, u.rows[0].balance]
      );
      await client.query('COMMIT');
      if (rid === state.roundId) await refreshRoundBets();
      return {
        balance: Number(u.rows[0].balance),
        bet: {
          id: betId,
          roundId: rid,
          panel: p,
          stake: s,
          autoCashAt: autoVal,
          payout: 0,
          cashedAt: 0,
          crashAt: 0,
          status: 'pending',
          queued: rid > state.roundId,
          createdAt: Date.now()
        }
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async function cancelBet({ user, betId }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ex = await client.query(
        `SELECT * FROM aviator_bets WHERE id=$1 AND user_id=$2 AND status='pending' FOR UPDATE`,
        [betId, user.id]
      );
      if (!ex.rows[0]) {
        await client.query('ROLLBACK');
        throw new Error('Bet not found or already settled.');
      }
      const b = ex.rows[0];
      const rid = Number(b.round_id);
      if (rid < state.roundId || (rid === state.roundId && state.phase !== 'waiting')) {
        await client.query('ROLLBACK');
        throw new Error('Plane already took off — cannot cancel.');
      }
      await client.query(`UPDATE aviator_bets SET status='cancelled', settled_at=NOW() WHERE id=$1`, [betId]);
      const u = await client.query(
        `UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance`,
        [b.stake, user.id]
      );
      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      await client.query(
        `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after)
         VALUES ($1,$2,'refund',$3,$4,$5)`,
        [txId, user.id, `Aviator Cancelled (#${rid})`, Number(b.stake), u.rows[0].balance]
      );
      await client.query('COMMIT');
      if (rid === state.roundId) await refreshRoundBets();
      return { balance: Number(u.rows[0].balance), betId };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async function cashOut({ user, betId }) {
    if (state.phase !== 'flying') throw new Error('Round is not flying right now.');
    const now = Date.now();
    const flyElapsed = now - state.flyingAtMs;
    if (flyElapsed >= state.crashDurationMs) {
      throw new Error('Too late — plane already flew away!');
    }
    const { rows } = await pool.query(
      `SELECT round_id FROM aviator_bets WHERE id=$1 AND user_id=$2 AND status='pending'`,
      [betId, user.id]
    );
    if (!rows[0] || Number(rows[0].round_id) !== state.roundId) {
      throw new Error('No active bet for current flight.');
    }
    const mult = Math.min(state.crashPoint, multAtElapsed(flyElapsed));
    if (mult >= state.crashPoint && state.crashPoint <= 1.00) {
      throw new Error('Instant bust — plane flew away!');
    }
    const res = await settleSingleCashout(betId, user.id, mult, null);
    if (!res) throw new Error('Cash out failed or already settled.');
    await refreshRoundBets();
    return res;
  }

  async function start() {
    await seedHistoryIfEmpty();
    await beginWaitingRound();
    timer = setInterval(tick, 100);
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  return {
    start,
    stop,
    getPublicState,
    getHistory: () => state.history.slice(0, 60),
    placeBet,
    cancelBet,
    cashOut
  };
}

module.exports = {
  WAIT_MS,
  CRASH_MS,
  GROWTH_RATE,
  MAX_MULT,
  genCrashPoint,
  multAtElapsed,
  durationForCrash,
  commitHashFor,
  maskHandle,
  createAviatorScheduler
};
