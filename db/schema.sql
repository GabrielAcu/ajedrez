-- ============================================================
-- AJEDREZ EN FAMILIA — Esquema de Neon Postgres
-- (La app también crea estas tablas automáticamente al iniciar,
--  pero podés ejecutarlo manualmente en Neon SQL Editor si querés)
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_emoji TEXT NOT NULL DEFAULT '♟️',
  password_hash TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 1,
  games_played INTEGER NOT NULL DEFAULT 0,
  games_won INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  white_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  black_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fen TEXT NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn TEXT NOT NULL DEFAULT '',
  last_move_from TEXT,
  last_move_to TEXT,
  mode TEXT NOT NULL DEFAULT 'turnos' CHECK (mode IN ('tiempo_real', 'turnos')),
  time_control_minutes INTEGER NOT NULL DEFAULT 0,
  white_time_ms INTEGER NOT NULL DEFAULT 0,
  black_time_ms INTEGER NOT NULL DEFAULT 0,
  coach_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished')),
  winner_id UUID REFERENCES users(id),
  result_reason TEXT,
  draw_offer_by UUID REFERENCES users(id),
  turn TEXT NOT NULL DEFAULT 'w' CHECK (turn IN ('w', 'b')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_games_white ON games(white_id);
CREATE INDEX IF NOT EXISTS idx_games_black ON games(black_id);
CREATE INDEX IF NOT EXISTS idx_games_updated ON games(updated_at DESC);

CREATE TABLE IF NOT EXISTS saved_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'bot',
  opponent_name TEXT NOT NULL,
  player_color TEXT NOT NULL DEFAULT 'w' CHECK (player_color IN ('w', 'b')),
  result TEXT NOT NULL CHECK (result IN ('win', 'loss', 'draw')),
  result_reason TEXT NOT NULL DEFAULT 'checkmate',
  pgn TEXT NOT NULL,
  moves_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_games_user ON saved_games(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS coach_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  coach_name TEXT NOT NULL DEFAULT 'Profe Kasparov',
  coach_emoji TEXT NOT NULL DEFAULT '🧙‍♂️',
  style TEXT NOT NULL DEFAULT 'nene10' CHECK (style IN ('nene10', 'joven15', 'adulto')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS personal_mistakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fen_before TEXT NOT NULL,
  player_color TEXT NOT NULL DEFAULT 'w' CHECK (player_color IN ('w', 'b')),
  bad_move_es TEXT NOT NULL,
  best_move_uci TEXT NOT NULL,
  best_move_es TEXT NOT NULL,
  continuation_json TEXT,
  opponent_name TEXT NOT NULL DEFAULT 'Rival',
  reason TEXT NOT NULL,
  solved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_personal_mistakes_user ON personal_mistakes(user_id, solved, created_at DESC);
