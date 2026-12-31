import { neon } from "@neondatabase/serverless";

export function isDbConfigured(): boolean {
  const url = process.env.DATABASE_URL || "";
  return Boolean(url) && !url.includes("ep-tu-proyecto");
}

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL no está configurada");
  }
  return neon(url);
}

let schemaInitialized = false;

/**
 * Ensures the `users` and `games` tables exist in Neon Postgres.
 * Runs once per serverless instance cold start.
 */
export async function ensureSchema(): Promise<void> {
  if (schemaInitialized) return;
  const sql = getSql();

  await sql`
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
    )
  `;

  await sql`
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
    )
  `;

  await sql`
    ALTER TABLE games
    ADD COLUMN IF NOT EXISTS draw_offer_by UUID REFERENCES users(id)
  `;

  await sql`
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
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS coach_profiles (
      user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      coach_name TEXT NOT NULL DEFAULT 'Profe Kasparov',
      coach_emoji TEXT NOT NULL DEFAULT '🧙‍♂️',
      style TEXT NOT NULL DEFAULT 'nene10' CHECK (style IN ('nene10', 'joven15', 'adulto')),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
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
    )
  `;

  await sql`
    ALTER TABLE personal_mistakes
    ADD COLUMN IF NOT EXISTS continuation_json TEXT
  `;

  schemaInitialized = true;
}
