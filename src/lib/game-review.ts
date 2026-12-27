import { Chess, Color, Square } from "chess.js";
import { analyzeMove, CoachFeedback, CoachSeverity } from "./chess-coach";
import { toSpanishSan } from "./notation";

export interface ReviewedMove {
  ply: number; // 0-based index
  moveNumber: number; // 1, 1, 2, 2...
  color: Color;
  sanEn: string;
  sanEs: string;
  from: Square;
  to: Square;
  fenBefore: string;
  fenAfter: string;
  feedback: CoachFeedback;
}

export type SeverityCounts = Record<CoachSeverity, number>;

export interface SavedGameRecord {
  id: string;
  source: "online" | "bot" | "local";
  opponentName: string;
  opponentEmoji?: string;
  playerColor: Color;
  result: "win" | "loss" | "draw";
  resultReason: string;
  pgn: string;
  movesCount: number;
  createdAt: string;
  counts?: SeverityCounts;
}

export function emptyCounts(): SeverityCounts {
  return {
    brilliant: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

/**
 * Replays a PGN (or list of English SAN moves) from the start position
 * and runs the Coach analyzer on every single move.
 */
export function analyzeFullGameFromPgn(pgn: string): ReviewedMove[] {
  const loader = new Chess();
  if (!pgn || !pgn.trim()) return [];
  try {
    loader.loadPgn(pgn);
  } catch {
    return [];
  }
  const verboseMoves = loader.history({ verbose: true });
  return analyzeVerboseMoves(verboseMoves.map((m) => m.san));
}

export function analyzeVerboseMoves(englishSans: string[]): ReviewedMove[] {
  const replay = new Chess();
  const reviewed: ReviewedMove[] = [];

  for (let i = 0; i < englishSans.length; i++) {
    const fenBefore = replay.fen();
    const mv = replay.move(englishSans[i]);
    if (!mv) break;
    const fenAfter = replay.fen();
    const feedback = analyzeMove(fenBefore, mv, fenAfter);

    reviewed.push({
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: mv.color,
      sanEn: mv.san,
      sanEs: toSpanishSan(mv.san),
      from: mv.from,
      to: mv.to,
      fenBefore,
      fenAfter,
      feedback,
    });
  }

  return reviewed;
}

export function countSeverities(
  moves: ReviewedMove[],
  filterColor?: Color | "both"
): SeverityCounts {
  const counts = emptyCounts();
  for (const m of moves) {
    if (filterColor && filterColor !== "both" && m.color !== filterColor) continue;
    counts[m.feedback.severity] += 1;
  }
  return counts;
}

// ---------- LocalStorage fallback for saved bot/local games ----------

const LOCAL_GAMES_KEY = "ajedrez_familia_saved_games_v1";

export function loadLocalSavedGames(): SavedGameRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalGameRecord(record: SavedGameRecord): void {
  if (typeof window === "undefined") return;
  try {
    const existing = loadLocalSavedGames().filter((g) => g.id !== record.id);
    const updated = [record, ...existing].slice(0, 40);
    window.localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
}
