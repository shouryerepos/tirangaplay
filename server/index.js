/* =====================================================================
   Tiranga Play · Win Go — Express + Neon PostgreSQL API & SSE Server
   Virtual demo coins only — no real-money payment gateways.
   ===================================================================== */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const engine = require('./engine');
const aviatorEngine = require('./aviator-engine');

const PORT = Number(process.env.PORT) || 4000;
const DATABASE_URL = process.env.DATABASE_URL;
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '';

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Set your Neon PostgreSQL connection string in .env or Render env vars.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: /localhost|127\.0\.0\.1/.test(DATABASE_URL) ? false : { rejectUnauthorized: false },
  max: 10
});

const app = express();
app.use(express.json({ limit: '64kb' }));

const allowedOrigins = CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (!allowedOrigins.length || allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return cb(null, true);
    }
    return cb(null, false);
  }
}));

// ---------- Security Helpers ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}
function verifyPassword(password, stored) {
  const [salt, hex] = String(stored || '').split(':');
  if (!salt || !hex) return false;
  const candidate = crypto.scryptSync(String(password), salt, 32);
  const expected = Buffer.from(hex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}
function publicUser(u) {
  return {
    id: u.id,
    uid: u.uid,
    phone: u.phone,
    name: u.name,
    balance: Number(u.balance),
    inviteCode: u.invite_code,
    vip: u.vip
  };
}
async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  await pool.query('INSERT INTO sessions (token, user_id, expires_at) VALUES ($1,$2,$3)', [token, userId, exp]);
  return token;
}
async function requireAuth(req, res, next) {
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  const { rows } = await pool.query(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = $1 AND s.expires_at > NOW()`,
    [token]
  );
  if (!rows[0]) return res.status(401).json({ error: 'Session expired. Please log in again.' });
  req.user = rows[0];
  next();
}
function requireAdmin(req, res, next) {
  if (!ADMIN_API_KEY) return res.status(503).json({ error: 'Admin API is disabled (ADMIN_API_KEY not configured).' });
  const key = req.headers['x-admin-key'] || '';
  const a = Buffer.from(String(key));
  const b = Buffer.from(String(ADMIN_API_KEY));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ error: 'Forbidden.' });
  }
  next();
}
function parseMode(raw) {
  const m = Number(raw);
  return engine.MODE_MAP[m] ? m : 30;
}

// ---------- SSE Stream Clients ----------
const sseClients = new Set();
const avSseClients = new Set();
let latestWingoState = null;

function broadcastSSE(event, data) {
  if (event === 'state') latestWingoState = data;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try { res.write(payload); } catch { sseClients.delete(res); }
  }
}
function broadcastAvSSE(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of avSseClients) {
    try { res.write(payload); } catch { avSseClients.delete(res); }
  }
}

const scheduler = engine.createScheduler(pool, {
  onState: (data) => broadcastSSE('state', data),
  onReveal: (data) => broadcastSSE('reveal', data)
});

const aviator = aviatorEngine.createAviatorScheduler(pool, {
  onState: (data) => broadcastAvSSE('state', data),
  onCrash: (data) => broadcastAvSSE('crash', data),
  onBets: (data) => broadcastAvSSE('bets', data)
});

// ---------- Public Health & Stream ----------
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'tiranga-play-api', games: ['wingo', 'aviator'], serverTime: Date.now() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/wingo/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  sseClients.add(res);
  try {
    const snap = latestWingoState || {
      serverTime: Date.now(),
      modes: await Promise.all(engine.MODES.map((m) => scheduler.buildModeState(m.id)))
    };
    res.write(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
  } catch { /* next tick will push */ }
  req.on('close', () => sseClients.delete(res));
});

app.get('/api/aviator/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  avSseClients.add(res);
  try {
    res.write(`event: state\ndata: ${JSON.stringify(aviator.getPublicState())}\n\n`);
  } catch { /* ignore */ }
  req.on('close', () => avSseClients.delete(res));
});

// ---------- Auth ----------
app.post('/api/auth/register', async (req, res) => {
  try {
    const phone = String(req.body.phone || '').trim();
    const name = String(req.body.name || '').trim() || `PLAYER${phone.slice(-4)}`;
    const password = String(req.body.password || '');
    if (phone.length < 6 || password.length < 4) {
      return res.status(400).json({ error: 'Enter a valid phone and password (min 4 chars).' });
    }
    const id = `u_${crypto.randomBytes(6).toString('hex')}`;
    const uid = String(crypto.randomInt(1000000, 9999999));
    const inviteCode = `WG${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { rows } = await pool.query(
      `INSERT INTO users (id, uid, phone, name, password_hash, balance, invite_code)
       VALUES ($1,$2,$3,$4,$5,500.00,$6) RETURNING *`,
      [id, uid, phone, name, hashPassword(password), inviteCode]
    );
    const token = await createSession(rows[0].id);
    res.status(201).json({ token, user: publicUser(rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Phone number already registered.' });
    res.status(500).json({ error: 'Registration failed.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const { rows } = await pool.query('SELECT * FROM users WHERE phone = $1', [phone]);
    if (!rows[0] || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid phone or password.' });
    }
    const token = await createSession(rows[0].id);
    res.json({ token, user: publicUser(rows[0]) });
  } catch {
    res.status(500).json({ error: 'Login failed.' });
  }
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// ---------- Virtual Demo Wallet ----------
app.post('/api/wallet/demo-topup', requireAuth, async (req, res) => {
  const amt = Math.round(Number(req.body.amount) * 100) / 100;
  const note = String(req.body.note || '').trim().slice(0, 60);
  if (!Number.isFinite(amt) || amt < 10 || amt > 50000) {
    return res.status(400).json({ error: 'Enter ₹10 – ₹50,000 virtual demo coins.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await client.query('UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance', [amt, req.user.id]);
    const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
    await client.query(
      `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after) VALUES ($1,$2,'deposit',$3,$4,$5)`,
      [txId, req.user.id, note ? `Demo Top-Up (${note})` : 'Virtual Demo Top-Up', amt, u.rows[0].balance]
    );
    await client.query('COMMIT');
    res.json({ balance: Number(u.rows[0].balance) });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Demo top-up failed.' });
  } finally {
    client.release();
  }
});

app.post('/api/wallet/demo-vault', requireAuth, async (req, res) => {
  const amt = Math.round(Number(req.body.amount) * 100) / 100;
  const label = String(req.body.label || 'Demo Vault').trim().slice(0, 60);
  if (!Number.isFinite(amt) || amt < 10) return res.status(400).json({ error: 'Minimum amount is ₹10.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await client.query(
      'UPDATE users SET balance = balance - $1 WHERE id = $2 AND balance >= $1 RETURNING balance',
      [amt, req.user.id]
    );
    if (!u.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient virtual balance.' });
    }
    const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
    await client.query(
      `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after) VALUES ($1,$2,'withdraw',$3,$4,$5)`,
      [txId, req.user.id, `Demo Vault (${label})`, -amt, u.rows[0].balance]
    );
    await client.query('COMMIT');
    res.json({ balance: Number(u.rows[0].balance) });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Demo vault transfer failed.' });
  } finally {
    client.release();
  }
});

// ---------- Win Go Endpoints ----------
app.get('/api/wingo/state', async (req, res) => {
  try {
    const mode = parseMode(req.query.mode);
    const state = await scheduler.buildModeState(mode);
    res.json({ ...state, serverTime: Date.now() });
  } catch {
    res.status(500).json({ error: 'Failed to load state.' });
  }
});

app.get('/api/wingo/history', async (req, res) => {
  try {
    const mode = parseMode(req.query.mode);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 10));
    const page = Math.max(1, Number(req.query.page) || 1);
    const cnt = await pool.query(`SELECT COUNT(*)::int AS c FROM rounds WHERE mode = $1 AND status = 'settled'`, [mode]);
    const total = Math.min(500, cnt.rows[0].c);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(totalPages, page);
    const offset = (safePage - 1) * limit;
    const { rows } = await pool.query(
      `SELECT * FROM rounds WHERE mode = $1 AND status = 'settled' ORDER BY slot_index DESC LIMIT $2 OFFSET $3`,
      [mode, limit, offset]
    );
    res.json({ items: rows.map(engine.formatRoundRow), page: safePage, totalPages, total });
  } catch {
    res.status(500).json({ error: 'Failed to load history.' });
  }
});

app.get('/api/wingo/chart', async (req, res) => {
  try {
    const mode = parseMode(req.query.mode);
    const limit = Math.max(1, Math.min(30, Number(req.query.limit) || 10));
    const page = Math.max(1, Number(req.query.page) || 1);
    const recent = await pool.query(
      `SELECT * FROM rounds WHERE mode = $1 AND status = 'settled' ORDER BY slot_index DESC LIMIT 500`,
      [mode]
    );
    const formatted = recent.rows.map(engine.formatRoundRow);
    const stats = engine.computeStats(formatted);
    const totalPages = Math.max(1, Math.ceil(formatted.length / limit));
    const safePage = Math.min(totalPages, page);
    const start = (safePage - 1) * limit;
    res.json({ stats, items: formatted.slice(start, start + limit), page: safePage, totalPages, total: formatted.length });
  } catch {
    res.status(500).json({ error: 'Failed to load chart.' });
  }
});

app.get('/api/wingo/my-history', requireAuth, async (req, res) => {
  try {
    const mode = parseMode(req.query.mode);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 10));
    const page = Math.max(1, Number(req.query.page) || 1);
    const cnt = await pool.query(`SELECT COUNT(*)::int AS c FROM bets WHERE user_id = $1 AND mode = $2`, [req.user.id, mode]);
    const total = cnt.rows[0].c;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(totalPages, page);
    const offset = (safePage - 1) * limit;
    const { rows } = await pool.query(
      `SELECT * FROM bets WHERE user_id = $1 AND mode = $2 ORDER BY created_at DESC LIMIT $3 OFFSET $4`,
      [req.user.id, mode, limit, offset]
    );
    res.json({
      items: rows.map((b) => ({
        id: b.id,
        mode: b.mode,
        period: b.period,
        type: b.bet_type,
        selection: b.selection,
        unit: Number(b.unit),
        qty: b.qty,
        mult: b.mult,
        stake: Number(b.stake),
        payout: Number(b.payout),
        status: b.status,
        resultNumber: b.result_number,
        resultSize: b.result_size,
        resultColors: b.result_colors,
        createdAt: new Date(b.created_at).getTime()
      })),
      page: safePage,
      totalPages,
      total
    });
  } catch {
    res.status(500).json({ error: 'Failed to load bet history.' });
  }
});

app.post('/api/wingo/bet', requireAuth, async (req, res) => {
  const mode = parseMode(req.body.mode);
  const type = String(req.body.type || '').toLowerCase();
  const selection = String(req.body.selection ?? '').toLowerCase();
  const unit = Number(req.body.unit);
  const qty = Math.floor(Number(req.body.qty));
  const mult = Math.floor(Number(req.body.mult));

  if (!['color', 'number', 'size'].includes(type)) return res.status(400).json({ error: 'Invalid bet type.' });
  if (type === 'color' && !['green', 'red', 'violet'].includes(selection)) return res.status(400).json({ error: 'Invalid color.' });
  if (type === 'size' && !['big', 'small'].includes(selection)) return res.status(400).json({ error: 'Invalid size.' });
  if (type === 'number' && !/^[0-9]$/.test(selection)) return res.status(400).json({ error: 'Invalid number.' });
  if (![1, 10, 100, 1000].includes(unit) || qty < 1 || qty > 999 || ![1, 5, 10, 20, 50, 100].includes(mult)) {
    return res.status(400).json({ error: 'Invalid stake formula.' });
  }
  const stake = Math.round(unit * qty * mult * 100) / 100;
  if (stake < 1 || stake > 100000) return res.status(400).json({ error: 'Bet must be between ₹1 and ₹1,00,000.' });

  const nowSec = Math.floor(Date.now() / 1000);
  const slotIndex = Math.floor(nowSec / mode);
  const secondsLeft = Math.max(0, (slotIndex + 1) * mode - nowSec);
  if (secondsLeft <= engine.LOCK_SECONDS) {
    return res.status(409).json({ error: 'Betting is locked for the last 5 seconds.' });
  }
  const period = engine.periodForIndex(mode, slotIndex);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await client.query(
      `UPDATE users SET balance = balance - $1 WHERE id = $2 AND balance >= $1 AND blocked = FALSE RETURNING balance`,
      [stake, req.user.id]
    );
    if (!u.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient balance or account paused.' });
    }
    const betId = `bet_${crypto.randomBytes(6).toString('hex')}`;
    await client.query(
      `INSERT INTO bets (id, user_id, mode, period, bet_type, selection, unit, qty, mult, stake)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [betId, req.user.id, mode, period, type, selection, unit, qty, mult, stake]
    );
    const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
    await client.query(
      `INSERT INTO transactions (id, user_id, tx_type, label, amount, balance_after)
       VALUES ($1,$2,'bet',$3,$4,$5)`,
      [txId, req.user.id, `WinGo ${engine.MODE_MAP[mode].short} · ${type} ${selection}`, -stake, u.rows[0].balance]
    );
    await client.query('COMMIT');
    res.status(201).json({
      balance: Number(u.rows[0].balance),
      bet: { id: betId, mode, period, type, selection, unit, qty, mult, stake, payout: 0, status: 'pending', createdAt: Date.now() }
    });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to place bet.' });
  } finally {
    client.release();
  }
});

// ---------- Aviator Endpoints ----------
app.get('/api/aviator/state', (req, res) => {
  res.json(aviator.getPublicState());
});

app.get('/api/aviator/history', (req, res) => {
  res.json({ items: aviator.getHistory() });
});

app.get('/api/aviator/my-bets', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM aviator_bets WHERE user_id = $1 AND status != 'cancelled' ORDER BY created_at DESC LIMIT 60`,
      [req.user.id]
    );
    res.json({
      items: rows.map((b) => ({
        id: b.id,
        roundId: Number(b.round_id),
        panel: b.panel,
        stake: Number(b.stake),
        autoCashAt: b.auto_cash_at !== null ? Number(b.auto_cash_at) : null,
        payout: Number(b.payout || 0),
        cashedAt: b.cashed_at !== null ? Number(b.cashed_at) : 0,
        crashAt: b.crash_at !== null ? Number(b.crash_at) : 0,
        status: b.status,
        createdAt: new Date(b.created_at).getTime()
      }))
    });
  } catch {
    res.status(500).json({ error: 'Failed to load Aviator bets.' });
  }
});

app.post('/api/aviator/bet', requireAuth, async (req, res) => {
  try {
    const result = await aviator.placeBet({
      user: req.user,
      panel: req.body.panel,
      stake: req.body.stake,
      autoCashAt: req.body.autoCashAt,
      targetRoundId: req.body.roundId
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to place Aviator bet.' });
  }
});

app.post('/api/aviator/cancel', requireAuth, async (req, res) => {
  try {
    const result = await aviator.cancelBet({ user: req.user, betId: String(req.body.betId || '') });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to cancel bet.' });
  }
});

app.post('/api/aviator/cashout', requireAuth, async (req, res) => {
  try {
    const result = await aviator.cashOut({ user: req.user, betId: String(req.body.betId || '') });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Cash out failed.' });
  }
});

// ---------- Env-Gated Foundation Routes for Future Separate Admin Dashboard ----------
// (Read-only overview, user demo balances & settings — fair server-side crypto RNG only.)
app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  const [uCnt, rCnt, bCnt] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS c FROM users'),
    pool.query(`SELECT COUNT(*)::int AS c FROM rounds WHERE status = 'settled'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM bets WHERE status = 'pending'`)
  ]);
  const modes = await Promise.all(engine.MODES.map((m) => scheduler.buildModeState(m.id)));
  res.json({ users: uCnt.rows[0].c, settledRounds: rCnt.rows[0].c, pendingBets: bCnt.rows[0].c, modes, aviator: aviator.getPublicState() });
});

app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const { rows } = await pool.query('SELECT id, uid, phone, name, balance, vip, blocked, created_at FROM users ORDER BY created_at DESC LIMIT 100');
  res.json({ users: rows });
});

app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
  const cur = await pool.query(`SELECT value FROM game_settings WHERE key = 'app'`);
  const next = { ...(cur.rows[0]?.value || {}), ...(req.body || {}) };
  await pool.query(
    `INSERT INTO game_settings (key, value, updated_at) VALUES ('app', $1::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()`,
    [JSON.stringify(next)]
  );
  res.json({ settings: next });
});

// ---------- Boot ----------
async function boot() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  await scheduler.start();
  await aviator.start();
  app.listen(PORT, () => console.log(`Tiranga Play Server (Win Go + Aviator) listening on :${PORT}`));
}

boot().catch((err) => {
  console.error('Boot failed:', err);
  process.exit(1);
});
