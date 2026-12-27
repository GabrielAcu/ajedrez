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

/**
 * 6 realistic chess move classifications (Chess.com style):
 * - brilliant (!!): Rare! Only true tactical sacrifices that force mate or win decisive material.
 * - excellent (!): Checkmate, winning clean material (+3+), castling safely, or saving from mate.
 * - good (✓): Solid development, center control, safe capture, or sound move.
 * - inaccuracy (?!): Minor opening principle slip (early Queen, passive move).
 * - mistake (?): Losing a pawn cleanly (-1/-2) or slightly unfavorable trade.
 * - blunder (??): Hanging a piece (3+), missing Mate in 1, or allowing Mate in 1.
 */
export type CoachSeverity =
  | "brilliant"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type MistakeCategory =
  | "hanging_piece"
  | "bad_trade"
  | "missed_mate"
  | "early_queen"
  | "opening_principle"
  | "none";

export interface CoachFeedback {
  severity: CoachSeverity;
  badge: string;
  label: string;
  title: string;
  message: string;
  category: MistakeCategory;
  dangerSquare?: Square;
  betterMoveSan?: string;
}

const CENTER_SQUARES: Square[] = ["e4", "d4", "e5", "d5"];
const EXTENDED_CENTER: Square[] = ["c4", "c5", "f3", "c3", "f6", "c6"];

function findWorstImmediateThreat(
  chessAfter: Chess
): { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null {
  const oppMoves = chessAfter.moves({ verbose: true });
  let worst: { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null = null;

  for (const m of oppMoves) {
    if (!m.captured) continue;
    const capturedVal = PIECE_VALUES[m.captured];
    const attackerVal = PIECE_VALUES[m.piece];

    const sim = new Chess(chessAfter.fen());
    sim.move(m);
    const recaptures = sim.moves({ verbose: true }).filter((r) => r.to === m.to);

    let netLoss = 0;
    if (recaptures.length === 0) {
      netLoss = capturedVal;
    } else {
      netLoss = capturedVal - attackerVal;
    }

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
 * Checks if a move is a TRUE brilliant sacrifice:
 * The moved piece (value >= 3) can be captured by the opponent with net material loss on that ply,
 * YET if opponent captures it, the mover immediately has Checkmate in 1 or wins back strictly more material (e.g. +3 or more).
 */
function isTrueBrilliantSacrifice(move: Move, after: Chess): boolean {
  const movedVal = PIECE_VALUES[move.piece];
  if (movedVal < 3) return false; // Sacrificing a pawn isn't auto-brilliant

  const oppCapturesOfMoved = after
    .moves({ verbose: true })
    .filter((m) => m.to === move.to && Boolean(m.captured));

  if (oppCapturesOfMoved.length === 0) return false;

  // Check if opponent capturing our piece actually walks into a forced mate-in-1 or huge tactical win
  let allCapturesPunished = true;
  let hasGenuineSacrifice = false;

  for (const cap of oppCapturesOfMoved) {
    const sim = new Chess(after.fen());
    sim.move(cap);

    // Did opponent win material on the capture itself (meaning we truly offered a sacrifice)?
    const recaptures = sim.moves({ verbose: true }).filter((r) => r.to === move.to);
    const attackerVal = PIECE_VALUES[cap.piece];
    const immediateGainForOpp = recaptures.length === 0 ? movedVal : movedVal - attackerVal;

    if (immediateGainForOpp >= 2) {
      hasGenuineSacrifice = true;
    }

    // Now check if after opponent takes, we have Checkmate in 1!
    const ourMate = findMateInOne(sim.fen());
    if (ourMate) continue;

    // Or check if we win a much bigger piece (like their Queen) with check!
    const ourMoves = sim.moves({ verbose: true });
    let winsHuge = false;
    for (const reply of ourMoves) {
      if (reply.captured && PIECE_VALUES[reply.captured] >= movedVal + 2) {
        const sim2 = new Chess(sim.fen());
        sim2.move(reply);
        if (sim2.isCheckmate() || !findWorstImmediateThreat(sim2)) {
          winsHuge = true;
          break;
        }
      }
    }
    if (!winsHuge) {
      allCapturesPunished = false;
      break;
    }
  }

  return hasGenuineSacrifice && allCapturesPunished;
}

/**
 * Analyzes a player's move with strict, educational 6-tier classifications in Spanish.
 */
export function analyzeMove(
  fenBefore: string,
  move: Move,
  fenAfter: string
): CoachFeedback {
  const after = new Chess(fenAfter);
  const fullMoveNumber = parseInt(fenBefore.split(" ")[5] || "1", 10);
  const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;

  // 1. Delivered Checkmate -> Excellent (not auto-brilliant unless it was a sac before)
  if (after.isCheckmate()) {
    return {
      severity: "excellent",
      badge: "!",
      label: "Excelente",
      title: "¡JAQUE MATE! 🏆",
      message: "¡Jugada excelente! Atrapaste al Rey rival sin ninguna escapatoria.",
      category: "none",
    };
  }

  // 2. Missed Mate in 1 -> Blunder (Pésimo)
  const missedMate = findMateInOne(fenBefore);
  if (missedMate) {
    return {
      severity: "blunder",
      badge: "??",
      label: "Pésimo",
      title: "¡Tenías Jaque Mate en 1!",
      message: `Con ${missedMate.san} ganabas la partida ahora mismo. Siempre revisá todos los jaques antes de mover.`,
      category: "missed_mate",
      betterMoveSan: missedMate.san,
    };
  }

  // 3. Allowed Opponent Mate in 1 -> Blunder (Pésimo)
  const oppMate = findMateInOne(fenAfter);
  if (oppMate) {
    return {
      severity: "blunder",
      badge: "??",
      label: "Pésimo",
      title: "¡Peligro de Jaque Mate!",
      message: `Después de esa jugada el rival te puede dar Jaque Mate con ${oppMate.san}. Protegé tu Rey.`,
      category: "hanging_piece",
      dangerSquare: oppMate.to,
    };
  }

  // 4. Check for TRUE Brilliant Sacrifice (!!) BEFORE marking it as a blunder!
  if (isTrueBrilliantSacrifice(move, after)) {
    return {
      severity: "brilliant",
      badge: "!!",
      label: "Brillante",
      title: "¡SACRIFICIO BRILLANTE! 💎",
      message: `¡Increíble táctica! Ofreciste tu ${PIECE_NAMES_ES[move.piece]} porque si el rival la come, queda atrapado en una red ganadora.`,
      category: "none",
    };
  }

  // 5. Evaluate immediate material threats (Blunder vs Mistake)
  const worstThreat = findWorstImmediateThreat(after);
  if (worstThreat) {
    const netSwing = worstThreat.loss - capturedVal;

    // Moved a valuable piece into a losing square -> Blunder (??)
    if (worstThreat.targetSquare === move.to && netSwing >= 3) {
      const pieceName = PIECE_NAMES_ES[move.piece];
      return {
        severity: "blunder",
        badge: "??",
        label: "Pésimo",
        title: `¡Error grave! Colgaste tu ${pieceName}`,
        message: `Si dejás tu ${pieceName} en ${move.to}, el rival la come (${worstThreat.attackerSan}) y perdés mucho material.`,
        category: move.captured ? "bad_trade" : "hanging_piece",
        dangerSquare: move.to,
      };
    }

    // Left ANOTHER valuable piece hanging -> Blunder (??)
    if (worstThreat.targetSquare !== move.to && worstThreat.loss >= 3 && capturedVal < worstThreat.loss) {
      const pieceName = PIECE_NAMES_ES[worstThreat.targetPiece];
      return {
        severity: "blunder",
        badge: "??",
        label: "Pésimo",
        title: `¡Dejaste tu ${pieceName} en ${worstThreat.targetSquare} colgada!`,
        message: `El rival te puede comer esa pieza gratis con ${worstThreat.attackerSan}. Defendela o movela.`,
        category: "hanging_piece",
        dangerSquare: worstThreat.targetSquare,
      };
    }

    // Lost 1-2 points (e.g., hanging a pawn or bad exchange) -> Mistake (?)
    if (netSwing >= 1) {
      const pieceName = PIECE_NAMES_ES[worstThreat.targetPiece];
      return {
        severity: "mistake",
        badge: "?",
        label: "Malo",
        title: `Error: perdés tu ${pieceName}`,
        message: `Tu ${pieceName} en ${worstThreat.targetSquare} queda sin defensa suficiente (${worstThreat.attackerSan}).`,
        category: move.captured ? "bad_trade" : "hanging_piece",
        dangerSquare: worstThreat.targetSquare,
      };
    }
  }

  // 6. Castling safely -> Excellent (!)
  if (move.flags.includes("k") || move.flags.includes("q")) {
    return {
      severity: "excellent",
      badge: "!",
      label: "Excelente",
      title: "¡Enroque excelente! 🏰",
      message: "Pusiste tu Rey a salvo detrás de sus peones y activaste la Torre.",
      category: "none",
    };
  }

  // 7. Winning clean material (+3 or more) -> Excellent (!)
  if (move.captured && capturedVal >= 3) {
    return {
      severity: "excellent",
      badge: "!",
      label: "Excelente",
      title: `¡Excelente captura! (+${capturedVal})`,
      message: `Atrapaste un ${PIECE_NAMES_ES[move.captured]} rival sin perder nada a cambio.`,
      category: "none",
    };
  }

  // 8. Opening principles (first 8 moves)
  if (fullMoveNumber <= 8) {
    if (move.piece === "q" && fullMoveNumber <= 4 && !move.captured) {
      return {
        severity: "inaccuracy",
        badge: "?!",
        label: "Imprecisión",
        title: "Dama muy temprano",
        message: "Principio básico: sacá primero Caballos y Alfiles antes que la Dama para que el rival no la persiga.",
        category: "early_queen",
      };
    }

    // Edge pawn moves like a3/h3/a6/h6 in the very first 3 moves
    if (
      move.piece === "p" &&
      fullMoveNumber <= 3 &&
      (move.to.startsWith("a") || move.to.startsWith("h"))
    ) {
      return {
        severity: "inaccuracy",
        badge: "?!",
        label: "Imprecisión",
        title: "Peón lateral en la apertura",
        message: "En las primeras jugadas conviene pelear por el centro (e4/d4) y desarrollar piezas.",
        category: "opening_principle",
      };
    }

    if (move.piece === "p" && CENTER_SQUARES.includes(move.to)) {
      return {
        severity: "good",
        badge: "✓",
        label: "Bueno",
        title: "¡Buen control del centro! 🎯",
        message: "Ocupar el centro con peones les abre caminos a tus Alfiles y Dama.",
        category: "none",
      };
    }

    if (
      (move.piece === "n" || move.piece === "b") &&
      (EXTENDED_CENTER.includes(move.to) || CENTER_SQUARES.includes(move.to))
    ) {
      return {
        severity: "good",
        badge: "✓",
        label: "Bueno",
        title: "¡Buen desarrollo! 🐴",
        message: `Activaste tu ${PIECE_NAMES_ES[move.piece]} hacia el centro. ¡Seguí sacando tus otras piezas!`,
        category: "none",
      };
    }
  }

  // 9. Safe check -> Good
  if (after.isCheck()) {
    return {
      severity: "good",
      badge: "✓",
      label: "Bueno",
      title: "¡Buen jaque! ⚡",
      message: "Pusiste presión sobre el Rey rival manteniendo tus piezas protegidas.",
      category: "none",
    };
  }

  // 10. Normal sound move -> Good
  return {
    severity: "good",
    badge: "✓",
    label: "Bueno",
    title: "Jugada correcta",
    message: "No dejaste piezas colgadas. Ahora mirá qué amenaza el rival en su turno.",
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
      else if (piece.type === "b" && r >= 2 && r <= 5 && c >= 2 && c <= 5) bonus = 15;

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
  moves.sort(
    (a, b) =>
      (b.captured ? PIECE_VALUES[b.captured] : 0) -
      (a.captured ? PIECE_VALUES[a.captured] : 0)
  );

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

  if (level === "principiante") {
    if (Math.random() < 0.45) {
      return moves[Math.floor(Math.random() * moves.length)];
    }
  }

  const isMaximizing = game.turn() === "w";
  const depth = level === "principiante" ? 1 : level === "intermedio" ? 2 : 3;

  let bestMove = moves[0];
  let bestVal = isMaximizing ? -Infinity : Infinity;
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
