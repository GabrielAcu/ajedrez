import { Chess, Move, PieceSymbol, Square, Color } from "chess.js";

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_NAMES_ES: Record<PieceSymbol, string> = {
  p: "Peón",
  n: "Caballo",
  b: "Alfil",
  r: "Torre",
  q: "Dama",
  k: "Rey",
};

export type CoachSeverity = "brilliant" | "good" | "tip" | "warning" | "blunder";

export type MistakeCategory =
  | "hanging_piece"
  | "bad_trade"
  | "missed_mate"
  | "early_queen"
  | "opening_principle"
  | "none";

export interface CoachFeedback {
  severity: CoachSeverity;
  title: string;
  message: string;
  category: MistakeCategory;
  dangerSquare?: Square;
  betterMoveSan?: string;
}

const CENTER_SQUARES: Square[] = ["e4", "d4", "e5", "d5"];
const EXTENDED_CENTER: Square[] = ["c4", "c5", "f3", "c3", "f6", "c6"];

/**
 * Computes static exchange / immediate capture threat for opponent on a given position.
 * Returns the worst material loss the side who just moved might suffer on the very next ply.
 */
function findWorstImmediateThreat(
  chessAfter: Chess,
  moverColor: Color
): { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null {
  const oppMoves = chessAfter.moves({ verbose: true });
  let worst: { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null = null;

  for (const m of oppMoves) {
    if (!m.captured) continue;
    const capturedVal = PIECE_VALUES[m.captured];
    const attackerVal = PIECE_VALUES[m.piece];

    // Check if the destination square is defended by moverColor after opponent captures
    const sim = new Chess(chessAfter.fen());
    sim.move(m);
    const recaptures = sim.moves({ verbose: true }).filter((r) => r.to === m.to);

    let netLoss = 0;
    if (recaptures.length === 0) {
      // Completely undefended piece!
      netLoss = capturedVal;
    } else {
      // Defended, so opponent loses their attacker if we recapture
      netLoss = capturedVal - attackerVal;
    }

    // Special case: if opponent delivers checkmate with this move
    if (sim.isCheckmate()) {
      netLoss = 100;
    }

    if (netLoss >= 1 && (!worst || netLoss > worst.loss)) {
      worst = {
        loss: netLoss,
        targetSquare: m.to,
        targetPiece: m.captured,
        attackerSan: m.san,
      };
    }
  }

  return worst;
}

/**
 * Checks if the player had a mate-in-1 available before their move.
 */
function findMateInOne(fen: string): Move | null {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  for (const m of moves) {
    game.move(m);
    if (game.isCheckmate()) {
      return m;
    }
    game.undo();
  }
  return null;
}

/**
 * Analyzes a player's move and returns kid-friendly, actionable feedback in Spanish.
 */
export function analyzeMove(
  fenBefore: string,
  move: Move,
  fenAfter: string
): CoachFeedback {
  const after = new Chess(fenAfter);
  const moverColor = move.color;
  const fullMoveNumber = parseInt(fenBefore.split(" ")[5] || "1", 10);

  // 1. Did player deliver checkmate?
  if (after.isCheckmate()) {
    return {
      severity: "brilliant",
      title: "¡JAQUE MATE! 🏆",
      message: "¡Jugada ganadora! Atrapaste al Rey rival sin escapatoria.",
      category: "none",
    };
  }

  // 2. Did player miss a Mate in 1?
  const missedMate = findMateInOne(fenBefore);
  if (missedMate) {
    return {
      severity: "blunder",
      title: "¡Tenías Jaque Mate en 1!",
      message: `Con ${missedMate.san} ganabas la partida en el acto. Siempre mirá los jaques antes de mover.`,
      category: "missed_mate",
      betterMoveSan: missedMate.san,
    };
  }

  // 3. Check if opponent now has mate in 1!
  const oppMate = findMateInOne(fenAfter);
  if (oppMate) {
    return {
      severity: "blunder",
      title: "¡Alerta de Jaque Mate!",
      message: `¡Cuidado! Después de esa jugada el rival te puede dar Jaque Mate con ${oppMate.san}. Protegé tu Rey.`,
      category: "hanging_piece",
      dangerSquare: oppMate.to,
    };
  }

  // 4. Evaluate immediate tactical loss (hanging piece or bad trade)
  const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;
  const worstThreat = findWorstImmediateThreat(after, moverColor);

  if (worstThreat) {
    const netSwing = worstThreat.loss - capturedVal;

    // Did they move a piece into a hanging square / bad trade?
    if (worstThreat.targetSquare === move.to && netSwing >= 2) {
      const pieceName = PIECE_NAMES_ES[move.piece];
      return {
        severity: "blunder",
        title: `¡Ojo! Colgaste tu ${pieceName}`,
        message: `Si movés tu ${pieceName} a ${move.to}, el rival puede capturarla (${worstThreat.attackerSan}) y perderías material. Revisá qué casillas controla el rival.`,
        category: move.captured ? "bad_trade" : "hanging_piece",
        dangerSquare: move.to,
      };
    }

    // Did they leave ANOTHER piece hanging?
    if (worstThreat.targetSquare !== move.to && worstThreat.loss >= 3 && capturedVal < worstThreat.loss) {
      const pieceName = PIECE_NAMES_ES[worstThreat.targetPiece];
      return {
        severity: "blunder",
        title: `¡Cuidado con tu ${pieceName} en ${worstThreat.targetSquare}!`,
        message: `Dejaste tu ${pieceName} sin defensa adecuada. El rival te la puede comer con ${worstThreat.attackerSan}.`,
        category: "hanging_piece",
        dangerSquare: worstThreat.targetSquare,
      };
    }

    // Smaller mistake (e.g. losing a pawn for free)
    if (netSwing >= 1 && worstThreat.targetSquare === move.to) {
      return {
        severity: "warning",
        title: "Pieza desprotegida",
        message: `Tu ${PIECE_NAMES_ES[move.piece]} en ${move.to} queda atacada. Asegurate de tener otra pieza defendiéndola.`,
        category: "hanging_piece",
        dangerSquare: move.to,
      };
    }
  }

  // 5. Praise castling!
  if (move.flags.includes("k") || move.flags.includes("q")) {
    return {
      severity: "brilliant",
      title: "¡Gran enroque! 🏰",
      message: "Principio clave cumplido: pusiste tu Rey a salvo y conectaste tus Torres.",
      category: "none",
    };
  }

  // 6. Praise winning material cleanly
  if (move.captured && capturedVal >= 3) {
    return {
      severity: "good",
      title: `¡Buena captura! (+${capturedVal})`,
      message: `Atrapaste un ${PIECE_NAMES_ES[move.captured]} rival. ¡Seguí atento a las piezas sin defensa!`,
      category: "none",
    };
  }

  // 7. Opening principles (first 8 moves)
  if (fullMoveNumber <= 8) {
    // Early Queen warning
    if (move.piece === "q" && fullMoveNumber <= 4 && !move.captured) {
      return {
        severity: "warning",
        title: "Dama muy temprano",
        message: "Principio básico: tratá de sacar primero Caballos y Alfiles antes que la Dama, así el rival no la persigue.",
        category: "early_queen",
      };
    }

    // Center control with pawns
    if (move.piece === "p" && CENTER_SQUARES.includes(move.to)) {
      return {
        severity: "good",
        title: "¡Control del centro! 🎯",
        message: "Ocupar el centro con peones les abre caminos a tus Alfiles y Dama.",
        category: "none",
      };
    }

    // Developing knights and bishops toward the center
    if ((move.piece === "n" || move.piece === "b") && (EXTENDED_CENTER.includes(move.to) || CENTER_SQUARES.includes(move.to))) {
      return {
        severity: "good",
        title: "¡Buen desarrollo! 🐴",
        message: `Sacaste tu ${PIECE_NAMES_ES[move.piece]} hacia el centro. Cuantas más piezas activas tengas, mejor.`,
        category: "none",
      };
    }
  }

  // 8. Check delivered safely
  if (after.isCheck()) {
    return {
      severity: "good",
      title: "¡Jaque! ⚡",
      message: "Pusiste presión sobre el Rey rival manteniendo tus piezas seguras.",
      category: "none",
    };
  }

  // 9. Solid normal move
  return {
    severity: "tip",
    title: "Jugada sólida",
    message: "No dejaste piezas colgadas. Preguntate siempre: ¿qué quiere hacer el rival ahora?",
    category: "none",
  };
}

// ---------- KID-FRIENDLY BOT ENGINE ----------

export type BotLevel = "principiante" | "intermedio" | "desafio";

const PAWN_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_TABLE = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

function evaluateBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === "w" ? -99999 : 99999;
  }
  if (game.isDraw()) return 0;

  let score = 0;
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const baseVal = PIECE_VALUES[piece.type] * 100;
      const idx = piece.color === "w" ? r * 8 + c : (7 - r) * 8 + c;
      let bonus = 0;
      if (piece.type === "p") bonus = PAWN_TABLE[idx];
      else if (piece.type === "n") bonus = KNIGHT_TABLE[idx];
      else if (piece.type === "b" && (r >= 2 && r <= 5 && c >= 2 && c <= 5)) bonus = 15;

      const total = baseVal + bonus;
      score += piece.color === "w" ? total : -total;
    }
  }
  return score;
}

function minimax(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean
): number {
  if (depth === 0 || game.isGameOver()) {
    return evaluateBoard(game);
  }

  const moves = game.moves({ verbose: true });
  // Order captures first for faster alpha-beta pruning
  moves.sort((a, b) => (b.captured ? PIECE_VALUES[b.captured] : 0) - (a.captured ? PIECE_VALUES[a.captured] : 0));

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = minimax(game, depth - 1, alpha, beta, false);
      game.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = minimax(game, depth - 1, alpha, beta, true);
      game.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function getBestBotMove(fen: string, level: BotLevel): Move | null {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Beginner: 45% random legal move, 55% 1-ply greedy so kids can win and practice
  if (level === "principiante") {
    if (Math.random() < 0.45) {
      return moves[Math.floor(Math.random() * moves.length)];
    }
  }

  const isMaximizing = game.turn() === "w";
  const depth = level === "principiante" ? 1 : level === "intermedio" ? 2 : 3;

  let bestMove = moves[0];
  let bestVal = isMaximizing ? -Infinity : Infinity;

  // Shuffle slightly so the bot doesn't play the exact same game every time
  const shuffled = [...moves].sort(() => Math.random() - 0.5);

  for (const move of shuffled) {
    game.move(move);
    const val = minimax(game, depth - 1, -Infinity, Infinity, !isMaximizing);
    game.undo();

    if (isMaximizing) {
      if (val > bestVal) {
        bestVal = val;
        bestMove = move;
      }
    } else {
      if (val < bestVal) {
        bestVal = val;
        bestMove = move;
      }
    }
  }

  return bestMove;
}
