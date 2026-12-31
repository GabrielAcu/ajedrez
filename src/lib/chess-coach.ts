import { Chess, Move, PieceSymbol, Square } from "chess.js";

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

/**
 * Fast 1-ply immediate threat scan using move()/undo() on a single Chess instance (no cloning!).
 */
function findWorstImmediateThreat(
  gameAfter: Chess
): { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null {
  const oppMoves = gameAfter.moves({ verbose: true });
  let worst: { loss: number; targetSquare: Square; targetPiece: PieceSymbol; attackerSan: string } | null = null;

  for (const m of oppMoves) {
    if (!m.captured) continue;
    const capturedVal = PIECE_VALUES[m.captured];
    const attackerVal = PIECE_VALUES[m.piece];

    gameAfter.move(m);
    let netLoss = 0;
    if (gameAfter.isCheckmate()) {
      netLoss = 100;
    } else {
      const recaptures = gameAfter.moves({ verbose: true });
      const canRecapture = recaptures.some((r) => r.to === m.to);
      netLoss = canRecapture ? capturedVal - attackerVal : capturedVal;
    }
    gameAfter.undo();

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
 * Fast mate-in-1 check reusing a single Chess instance.
 */
function findMateInOne(game: Chess): Move | null {
  const moves = game.moves({ verbose: true });
  for (const m of moves) {
    // Only checks can be checkmate — quick pre-filter using SAN suffix '+' or '#'
    if (!m.san.includes("#") && !m.san.includes("+")) continue;
    if (m.san.includes("#")) return m;
  }
  return null;
}

/**
 * Checks if a move is a TRUE brilliant sacrifice using move()/undo() (no expensive cloning).
 */
function isTrueBrilliantSacrifice(move: Move, after: Chess): boolean {
  const movedVal = PIECE_VALUES[move.piece];
  if (movedVal < 3) return false;

  const oppCapturesOfMoved = after
    .moves({ verbose: true })
    .filter((m) => m.to === move.to && Boolean(m.captured));

  if (oppCapturesOfMoved.length === 0) return false;

  let allCapturesPunished = true;
  let hasGenuineSacrifice = false;

  for (const cap of oppCapturesOfMoved) {
    after.move(cap);

    const ourMoves = after.moves({ verbose: true });
    const canRecapture = ourMoves.some((r) => r.to === move.to);
    const immediateGainForOpp = canRecapture
      ? movedVal - PIECE_VALUES[cap.piece]
      : movedVal;

    if (immediateGainForOpp >= 2) {
      hasGenuineSacrifice = true;
    }

    // Check if we have immediate checkmate in 1!
    const hasMate = ourMoves.some((r) => r.san.includes("#"));
    if (hasMate) {
      after.undo();
      continue;
    }

    // Or check if we win a strictly bigger piece safely
    let winsHuge = false;
    for (const reply of ourMoves) {
      if (reply.captured && PIECE_VALUES[reply.captured] >= movedVal + 2) {
        winsHuge = true;
        break;
      }
    }

    after.undo();
    if (!winsHuge) {
      allCapturesPunished = false;
      break;
    }
  }

  return hasGenuineSacrifice && allCapturesPunished;
}

export function analyzeMove(
  fenBefore: string,
  move: Move,
  fenAfter: string
): CoachFeedback {
  const after = new Chess(fenAfter);
  const fullMoveNumber = parseInt(fenBefore.split(" ")[5] || "1", 10);
  const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;

  // 1. Delivered Checkmate -> Excellent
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

  // 2. Missed Mate in 1 -> Blunder
  const before = new Chess(fenBefore);
  const missedMate = findMateInOne(before);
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

  // 3. Allowed Opponent Mate in 1 -> Blunder
  const oppMate = findMateInOne(after);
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

  // 4. TRUE Brilliant Sacrifice (!!)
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

  // 5. Evaluate immediate threats
  const worstThreat = findWorstImmediateThreat(after);
  if (worstThreat) {
    const netSwing = worstThreat.loss - capturedVal;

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

    if (
      worstThreat.targetSquare !== move.to &&
      worstThreat.loss >= 3 &&
      capturedVal < worstThreat.loss
    ) {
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

  // 6. Castling safely -> Excellent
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

  // 7. Winning clean material (+3+) -> Excellent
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

  // 8. Opening principles
  if (fullMoveNumber <= 8) {
    if (move.piece === "q" && fullMoveNumber <= 4 && !move.captured) {
      return {
        severity: "inaccuracy",
        badge: "?!",
        label: "Imprecisión",
        title: "Dama muy temprano",
        message:
          "Principio básico: sacá primero Caballos y Alfiles antes que la Dama para que el rival no la persiga.",
        category: "early_queen",
      };
    }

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
        message:
          "En las primeras jugadas conviene pelear por el centro (e4/d4) y desarrollar piezas.",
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

  return {
    severity: "good",
    badge: "✓",
    label: "Bueno",
    title: "Jugada correcta",
    message: "No dejaste piezas colgadas. Ahora mirá qué amenaza el rival en su turno.",
    category: "none",
  };
}

// ---------- FAST TIME-BUDGETED BOT ENGINE ----------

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
  isMaximizing: boolean,
  deadline: number
): number {
  if (depth === 0 || game.isGameOver() || Date.now() > deadline) {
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
      const ev = minimax(game, depth - 1, alpha, beta, false, deadline);
      game.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha || Date.now() > deadline) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = minimax(game, depth - 1, alpha, beta, true, deadline);
      game.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha || Date.now() > deadline) break;
    }
    return minEval;
  }
}

/**
 * Time-budgeted bot search so mobile devices NEVER freeze!
 */
export function getBestBotMove(fen: string, level: BotLevel): Move | null {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Instant mate-in-1 check
  for (const m of moves) {
    if (m.san.includes("#")) return m;
  }

  if (level === "principiante" && Math.random() < 0.45) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const isMaximizing = game.turn() === "w";
  const maxDepth = level === "principiante" ? 1 : level === "intermedio" ? 2 : 3;
  // Strict mobile time budget: max 120ms (easy), 220ms (medium), 380ms (hard)
  const budgetMs = level === "principiante" ? 120 : level === "intermedio" ? 220 : 380;
  const deadline = Date.now() + budgetMs;

  // Sort captures first + slight shuffle for variety
  const ordered = [...moves]
    .sort(() => Math.random() - 0.5)
    .sort(
      (a, b) =>
        (b.captured ? PIECE_VALUES[b.captured] : 0) -
        (a.captured ? PIECE_VALUES[a.captured] : 0)
    );

  let bestMove = ordered[0];

  // Iterative deepening: depth 1 finishes in ~5ms, then tries deeper within budget
  for (let depth = 1; depth <= maxDepth; depth++) {
    let iterBest = ordered[0];
    let iterBestVal = isMaximizing ? -Infinity : Infinity;
    let completed = true;

    for (const move of ordered) {
      if (Date.now() > deadline) {
        completed = false;
        break;
      }
      game.move(move);
      const val = minimax(game, depth - 1, -Infinity, Infinity, !isMaximizing, deadline);
      game.undo();

      if (isMaximizing ? val > iterBestVal : val < iterBestVal) {
        iterBestVal = val;
        iterBest = move;
      }
    }

    if (completed || depth === 1) {
      bestMove = iterBest;
    }
    if (Date.now() > deadline) break;
  }

  return bestMove;
}
