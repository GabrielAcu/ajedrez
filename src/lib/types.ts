export interface Profile {
  id: string;
  username: string;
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
  draw_offer_by: string | null;
  turn: "w" | "b";
  updated_at: string;
  created_at: string;
}
