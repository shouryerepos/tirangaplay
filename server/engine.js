/* =====================================================================
   Server-Authoritative Continuous Win Go Engine
   - Wall-clock UTC synced modes: 30s, 60s, 180s, 300s
   - Betting locks at 5s remaining (LOCK_SECONDS = 5)
   - Server generates & commits SHA-256 hash using crypto.randomInt(0,10)
     at 3s remaining (COMMIT_SECONDS = 3) — HIDDEN from players until 0s!
   - Reveals & settles all pending bets atomically inside PG transaction @0s
   - Catches up automatically after restarts / sleep so balls never stop.
   ===================================================================== */
const crypto = require('crypto');

const MODES = [
  { id: 30, code: '10005', short: '30sec', label: 'WinGo 30sec' },
  { id: 60, code: '10001', short: '1Min', label: 'WinGo 1Min' },
  { id: 180, code: '10002', short: '3Min', label: 'WinGo 3Min' },
  { id: 300, code: '10003', short: '5Min', label: 'WinGo 5Min' }
];
const MODE_MAP = Object.fromEntries(MODES.map((m) => [m.id, m]));
const LOCK_SECONDS = 5;
const COMMIT_SECONDS = 3;
const PAYOUTS = { color: 1.96, greenFive: 1.45, violet: 4.5, number: 8.3, size: 1.95 };
const HISTORY_SEED = 500;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function wingoMeta(n) {
  const num = Math.max(0, Math.min(9, Number(n) || 0));
  const isBig = num >= 5;
  let colors = [];
  let ball = '';
  if (num === 0) { colors = ['red', 'violet']; ball = 'red-violet'; }
  else if (num === 5) { colors = ['green', 'violet']; ball = 'green-violet'; }
  else if (num % 2 === 1) { colors = ['green']; ball = 'green'; }
  else { colors = ['red']; ball = 'red'; }
  return { number: num, size: isBig ? 'Big' : 'Small', colors, ball };
}

function periodForIndex(modeSec, slotIndex) {
  const m = MODE_MAP[Number(modeSec)] || MODES[0];
  const startMs = slotIndex * modeSec * 1000;
  const d = new Date(startMs);
  const dayStartSec = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000);
  const seqToday = Math.floor((slotIndex * modeSec - dayStartSec) / modeSec) + 1;
  const stamp = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `${stamp}${m.code}${String(seqToday).padStart(5, '0')}`;
}

function settleBet(bet, resultNum) {
  const meta = wingoMeta(resultNum);
  const stake = Number(bet.stake);
  const betType = bet.bet_type || bet.type;
  const sel = String(bet.selection).toLowerCase();
  if (betType === 'color') {
    if (sel === 'violet') return meta.colors.includes('violet') ? round2(stake * PAYOUTS.violet) : 0;
    if (sel === 'green' && meta.number === 5) return round2(stake * PAYOUTS.greenFive);
    return meta.colors.includes(sel) ? round2(stake * PAYOUTS.color) : 0;
  }
  if (betType === 'number') return Number(sel) === meta.number ? round2(stake * PAYOUTS.number) : 0;
  if (betType === 'size') return sel === meta.size.toLowerCase() ? round2(stake * PAYOUTS.size) : 0;
  return 0;
}

function commitHashFor(mode, period, num, seedHex) {
  return crypto.createHash('sha256').update(`${mode}:${period}:${num}:${seedHex}`).digest('hex');
}

function computeStats(rows) {
  const sample = rows.slice(0, 100);
  const missing = Array(10).fill(0);
  const freq = Array(10).fill(0);
  const maxCons = Array(10).fill(0);
  const curCons = Array(10).fill(0);
  const avgGap = Array(10).fill(0);

  for (let d = 0; d <= 9; d++) {
    let gap = 0;
    for (let i = 0; i < sample.length; i++) {
      if (Number(sample[i].number) === d) break;
      gap++;
    }
    missing[d] = gap;
  }
  for (const r of [...sample].reverse()) {
    const n = Number(r.number);
    freq[n]++;
    for (let d = 0; d <= 9; d++) {
      if (n === d) {
        curCons[d]++;
        if (curCons[d] > maxCons[d]) maxCons[d] = curCons[d];
      } else {
        curCons[d] = 0;
      }
    }
  }
  for (let d = 0; d <= 9; d++) {
    avgGap[d] = freq[d] > 0 ? Math.max(1, Math.round((sample.length - freq[d]) / freq[d])) : sample.length;
  }
  return { count: sample.length, missing, avgGap, freq, maxCons };
}

function formatRoundRow(r) {
  const meta = wingoMeta(r.result_number);
  return {
    period: r.period,
    slotIndex: Number(r.slot_index),
    number: meta.number,
    size: meta.size,
    colors: meta.colors,
    ball: meta.ball,
    commitHash: r.commit_hash,
    closedAt: r.settled_at ? new Date(r.settled_at).getTime() : Date.now()
  };
}

function createScheduler(pool, { onState, onReveal }) {
  let timer = null;
  let busy = false;

  async function seedHistoryIfEmpty(mode) {
    const curSlot = Math.floor(Date.now() / 1000 / mode);
    const { rows } = await pool.query('SELECT MAX(slot_index) AS max_slot FROM rounds WHERE mode = $1', [mode]);
    const maxSlot = rows[0] && rows[0].max_slot !== null ? Number(rows[0].max_slot) : null;
    if (maxSlot !== null) return;

    const lastSettled = curSlot - 1;
    const values = [];
    const params = [];
    let p = 1;
    for (let s = lastSettled - HISTORY_SEED + 1; s <= lastSettled; s++) {
      const period = periodForIndex(mode, s);
      const num = crypto.randomInt(0, 10);
      const meta = wingoMeta(num);
      const seedHex = crypto.randomBytes(12).toString('hex');
      const hash = commitHashFor(mode, period, num, seedHex);
      const settledAt = new Date((s + 1) * mode * 1000);
      values.push(`($${p++},$${p++},$${p++},'settled',$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++})`);
      params.push(mode, s, period, num, meta.size, meta.colors, seedHex, hash, settledAt, settledAt);
    }
    await pool.query(
      `INSERT INTO rounds (mode, slot_index, period, status, result_number, result_size, result_colors, secret_seed, commit_hash, committed_at, settled_at)
       VALUES ${values.join(',')}
       ON CONFLICT (mode, slot_index) DO NOTHING`,
      params
    );
  }

  async function commitRoundIfNeeded(mode, slotIndex, period) {
    const num = crypto.randomInt(0, 10);
    const meta = wingoMeta(num);
    const seedHex = crypto.randomBytes(16).toString('hex');
    const hash = commitHashFor(mode, period, num, seedHex);
    await pool.query(
      `INSERT INTO rounds (mode, slot_index, period, status, result_number, result_size, result_colors, secret_seed, commit_hash, committed_at)
       VALUES ($1,$2,$3,'committed',$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (mode, slot_index) DO NOTHING`,
      [mode, slotIndex, period, num, meta.size, meta.colors, seedHex, hash]
    );
  }

  async function settleSlotAtomic(mode, slotIndex) {
    const period = periodForIndex(mode, slotIndex);
    const client = await pool.connect();
    let settledRound = null;
    try {
      await client.query('BEGIN');
      // Ensure a committed row exists for this slot
      const ex = await client.query(
        'SELECT * FROM rounds WHERE mode = $1 AND slot_index = $2 FOR UPDATE',
        [mode, slotIndex]
      );
      let row = ex.rows[0];
      if (!row) {
        const num = crypto.randomInt(0, 10);
        const meta = wingoMeta(num);
        const seedHex = crypto.randomBytes(16).toString('hex');
        const hash = commitHashFor(mode, period, num, seedHex);
        const ins = await client.query(
          `INSERT INTO rounds (mode, slot_index, period, status, result_number, result_size, result_colors, secret_seed, commit_hash, committed_at, settled_at)
           VALUES ($1,$2,$3,'settled',$4,$5,$6,$7,$8,NOW(),NOW())
           RETURNING *`,
          [mode, slotIndex, period, num, meta.size, meta.colors, seedHex, hash]
        );
        row = ins.rows[0];
      } else if (row.status !== 'settled') {
        const upd = await client.query(
          `UPDATE rounds SET status = 'settled', settled_at = NOW() WHERE id = $1 RETURNING *`,
          [row.id]
        );
        row = upd.rows[0];
      } else {
        await client.query('COMMIT');
        return null;
      }

      const meta = wingoMeta(row.result_number);
      const pending = await client.query(
        `SELECT * FROM bets WHERE mode = $1 AND period = $2 AND status = 'pending' FOR UPDATE`,
        [mode, row.period]
      );
      for (const bet of pending.rows) {
        const payout = settleBet(bet, meta.number);
        const st = payout > 0 ? 'win' : 'loss';
        await client.query(
          `UPDATE bets SET status = $1, payout = $2, result_number = $3, result_size = $4, result_colors = $5, settled_at = NOW() WHERE id = $6`,
          [st, payout, meta.number, meta.size, meta.colors, bet.id]
        );
        if (payout > 0) {
          const u = await client.query(
            `UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance`,
            [payout, bet.user_id]
          );
          const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
          await client.query(
            `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after)
             VALUES ($1,$2,'win',$3,$4,$5)`,
            [txId, bet.user_id, `WinGo ${MODE_MAP[mode].short} Win · ${row.period.slice(-5)}`, payout, u.rows[0].balance]
          );
        }
      }

      await client.query('COMMIT');
      settledRound = formatRoundRow(row);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`[engine] settle failed mode=${mode} slot=${slotIndex}:`, err.message);
    } finally {
      client.release();
    }
    return settledRound;
  }

  async function buildModeState(mode) {
    const nowSec = Math.floor(Date.now() / 1000);
    const slotIndex = Math.floor(nowSec / mode);
    const secondsLeft = Math.max(0, (slotIndex + 1) * mode - nowSec);
    const period = periodForIndex(mode, slotIndex);

    // Only expose commit_hash — NEVER result_number — while open/committed!
    const cur = await pool.query(
      'SELECT status, commit_hash FROM rounds WHERE mode = $1 AND slot_index = $2',
      [mode, slotIndex]
    );
    const lastRes = await pool.query(
      `SELECT * FROM rounds WHERE mode = $1 AND status = 'settled' ORDER BY slot_index DESC LIMIT 5`,
      [mode]
    );
    return {
      mode,
      period,
      secondsLeft,
      locked: secondsLeft <= LOCK_SECONDS,
      committed: Boolean(cur.rows[0] && cur.rows[0].status === 'committed'),
      commitHash: cur.rows[0] ? cur.rows[0].commit_hash : null,
      last5: lastRes.rows.map(formatRoundRow)
    };
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const states = [];
      for (const m of MODES) {
        const curSlot = Math.floor(nowSec / m.id);
        const secondsLeft = Math.max(0, (curSlot + 1) * m.id - nowSec);
        const prevSlot = curSlot - 1;

        // Catch up any missed settled slots (capped to 100 per tick for fast wake-up)
        const { rows } = await pool.query(
          `SELECT MAX(slot_index) AS max_s FROM rounds WHERE mode = $1 AND status = 'settled'`,
          [m.id]
        );
        const maxSettled = rows[0] && rows[0].max_s !== null ? Number(rows[0].max_s) : prevSlot - 1;
        const startCatch = Math.max(maxSettled + 1, prevSlot - 99);
        for (let s = startCatch; s <= prevSlot; s++) {
          const revealed = await settleSlotAtomic(m.id, s);
          if (revealed && s === prevSlot && onReveal) {
            onReveal({ mode: m.id, round: revealed });
          }
        }

        // At <= 3s left, commit hidden random draw result on the server (not exposed to players!)
        if (secondsLeft <= COMMIT_SECONDS) {
          await commitRoundIfNeeded(m.id, curSlot, periodForIndex(m.id, curSlot));
        }

        states.push(await buildModeState(m.id));
      }
      if (onState) onState({ serverTime: Date.now(), modes: states });
    } catch (err) {
      console.error('[engine] tick error:', err.message);
    } finally {
      busy = false;
    }
  }

  async function start() {
    for (const m of MODES) await seedHistoryIfEmpty(m.id);
    await tick();
    timer = setInterval(tick, 1000);
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  return { start, stop, buildModeState, settleSlotAtomic, tick };
}

module.exports = {
  MODES,
  MODE_MAP,
  LOCK_SECONDS,
  COMMIT_SECONDS,
  PAYOUTS,
  wingoMeta,
  periodForIndex,
  settleBet,
  commitHashFor,
  computeStats,
  formatRoundRow,
  createScheduler
};
