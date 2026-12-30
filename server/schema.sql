-- Tiranga Play · Win Go — Neon PostgreSQL Schema
-- Entertainment / virtual demo coins only (no real-money payment tables).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  uid VARCHAR(12) UNIQUE NOT NULL,
  phone VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(60) NOT NULL,
  password_hash TEXT NOT NULL,
  balance NUMERIC(14, 2) NOT NULL DEFAULT 500.00 CHECK (balance >= 0),
  invite_code VARCHAR(20) NOT NULL,
  vip INT NOT NULL DEFAULT 1,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS rounds (
  id BIGSERIAL PRIMARY KEY,
  mode INT NOT NULL CHECK (mode IN (30, 60, 180, 300)),
  slot_index BIGINT NOT NULL,
  period VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('open', 'committed', 'settled')),
  result_number SMALLINT CHECK (result_number BETWEEN 0 AND 9),
  result_size VARCHAR(8),
  result_colors TEXT[],
  secret_seed TEXT,
  commit_hash VARCHAR(64),
  committed_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  UNIQUE (mode, slot_index),
  UNIQUE (mode, period)
);

CREATE INDEX IF NOT EXISTS idx_rounds_mode_status_slot
  ON rounds (mode, status, slot_index DESC);

CREATE TABLE IF NOT EXISTS bets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode INT NOT NULL,
  period VARCHAR(32) NOT NULL,
  bet_type VARCHAR(16) NOT NULL CHECK (bet_type IN ('color', 'number', 'size')),
  selection VARCHAR(16) NOT NULL,
  unit NUMERIC(12, 2) NOT NULL,
  qty INT NOT NULL CHECK (qty >= 1),
  mult INT NOT NULL CHECK (mult >= 1),
  stake NUMERIC(14, 2) NOT NULL CHECK (stake >= 1),
  payout NUMERIC(14, 2) NOT NULL DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'win', 'loss')),
  result_number SMALLINT,
  result_size VARCHAR(8),
  result_colors TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bets_user_mode_created
  ON bets (user_id, mode, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bets_pending_lookup
  ON bets (mode, period, status) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tx_type VARCHAR(20) NOT NULL,
  label TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL,
  balance_after NUMERIC(14, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tx_user_created
  ON transactions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO game_settings (key, value)
VALUES ('app', '{"ticker":"Welcome to Tiranga Play Win Go & Aviator · Continuous server-synced rounds · Virtual demo coins only!","maintenance":false,"modesEnabled":{"30":true,"60":true,"180":true,"300":true}}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------- Aviator Server-Authoritative Tables ----------
CREATE TABLE IF NOT EXISTS aviator_rounds (
  id BIGSERIAL PRIMARY KEY,
  round_id BIGINT UNIQUE NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('waiting', 'flying', 'crashed')),
  crash_point NUMERIC(10, 2) NOT NULL,
  secret_seed TEXT NOT NULL,
  commit_hash VARCHAR(64) NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  flying_at TIMESTAMPTZ,
  crashed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_av_rounds_status_id
  ON aviator_rounds (status, round_id DESC);

CREATE TABLE IF NOT EXISTS aviator_bets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name VARCHAR(60) NOT NULL,
  round_id BIGINT NOT NULL,
  panel SMALLINT NOT NULL CHECK (panel IN (1, 2)),
  stake NUMERIC(14, 2) NOT NULL CHECK (stake >= 1),
  auto_cash_at NUMERIC(10, 2),
  payout NUMERIC(14, 2) NOT NULL DEFAULT 0,
  cashed_at NUMERIC(10, 2),
  crash_at NUMERIC(10, 2),
  status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'win', 'loss', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_av_bets_round_status
  ON aviator_bets (round_id, status);
CREATE INDEX IF NOT EXISTS idx_av_bets_user_created
  ON aviator_bets (user_id, created_at DESC);

