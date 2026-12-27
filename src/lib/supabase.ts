import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes("tu-proyecto");

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface Profile {
  id: string;
  display_name: string;
  avatar_emoji: string;
  xp: number;
  streak: number;
  games_played: number;
  games_won: number;
}

export interface OnlineGame {
  id: string;
  white_id: string;
  black_id: string;
  fen: string;
  pgn: string;
  last_move_from: string | null;
  last_move_to: string | null;
  mode: "tiempo_real" | "turnos";
  time_control_minutes: number;
  white_time_ms: number;
  black_time_ms: number;
  coach_enabled: boolean;
  status: "active" | "finished";
  winner_id: string | null;
  result_reason: string | null;
  turn: "w" | "b";
  updated_at: string;
  created_at: string;
}
