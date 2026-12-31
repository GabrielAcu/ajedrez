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

function findMateInOne(game: Chess): Move | null {
  const moves = game.moves({ verbose: true });
  for (const m of moves) {
    if (m.san.includes("#")) return m;
  }
  return null;
}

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

    const hasMate = ourMoves.some((r) => r.san.includes("#"));
    if (hasMate) {
      after.undo();
      continue;
    }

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

// ---------- 5 ELO BOT PROFILES (400 ELO → 1800 ELO) ----------

export type BotLevel = "elo400" | "elo800" | "elo1100" | "elo1450" | "elo1800";

export interface BotProfile {
  id: BotLevel;
  name: string;
  elo: number;
  emoji: string;
  tier: string;
  desc: string;
  maxDepth: number;
  budgetMs: number;
  randomChance: number;
  useQuiescence: boolean;
  useOpeningBook: boolean;
}

export const BOT_PROFILES: BotProfile[] = [
  {
    id: "elo400",
    name: "Tito",
    elo: 400,
    emoji: "🌱",
    tier: "Principiante",
    desc: "Comete descuidos para que practiques ver piezas gratis.",
    maxDepth: 1,
    budgetMs: 100,
    randomChance: 0.42,
    useQuiescence: false,
    useOpeningBook: false,
  },
  {
    id: "elo800",
    name: "Leo",
    elo: 800,
    emoji: "🦊",
    tier: "Aficionado",
    desc: "Come piezas colgadas y busca jaques simples.",
    maxDepth: 2,
    budgetMs: 160,
    randomChance: 0.14,
    useQuiescence: false,
    useOpeningBook: false,
  },
  {
    id: "elo1100",
    name: "Sofi",
    elo: 1100,
    emoji: "⚡",
    tier: "Club",
    desc: "Desarrolla bien, enroca rápido y castiga errores.",
    maxDepth: 2,
    budgetMs: 260,
    randomChance: 0.03,
    useQuiescence: true,
    useOpeningBook: true,
  },
  {
    id: "elo1450",
    name: "Bruno",
    elo: 1450,
    emoji: "🔥",
    tier: "Avanzado",
    desc: "Fuerte en táctica: ve horquillas, clavadas y combinaciones.",
    maxDepth: 3,
    budgetMs: 420,
    randomChance: 0,
    useQuiescence: true,
    useOpeningBook: true,
  },
  {
    id: "elo1800",
    name: "Maestro Magnus",
    elo: 1800,
    emoji: "👑",
    tier: "Maestro",
    desc: "Aperturas reales, cálculo profundo y táctica implacable.",
    maxDepth: 4,
    budgetMs: 650,
    randomChance: 0,
    useQuiescence: true,
    useOpeningBook: true,
  },
];

export function getBotProfile(level: BotLevel): BotProfile {
  return BOT_PROFILES.find((b) => b.id === level) || BOT_PROFILES[0];
}

// Compact opening book (keyed by FEN piece placement + turn) for strong principled play
const OPENING_BOOK: Record<string, string[]> = {
  // Replies as Black to 1. e4
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b": ["e7e5", "c7c5", "e7e6"],
  // Replies to 1. d4
  "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b": ["d7d5", "g8f6"],
  // 1. e4 e5 2. Nf3
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b": ["b8c6", "g8f6"],
  // Italian 1. e4 e5 2. Nf3 Nc6 3. Bc4
  "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b": ["f8c5", "g8f6"],
  // Anti-Fried Liver 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5
  "r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b": ["d7d5"],
  // Anti-Fried Liver 5. exd5 -> Na5! (never falls for Nxd5?)
  "r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b": ["c6a5"],
  // Ruy Lopez 1. e4 e5 2. Nf3 Nc6 3. Bb5
  "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b": ["a7a6", "g8f6"],
  // Scholar's Mate defense 1. e4 e5 2. Qh5
  "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b": ["b8c6"],
  // Scholar's Mate defense 1. e4 e5 2. Qh5 Nc6 3. Bc4
  "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b": ["g7g6"],
  // Queen's Gambit 1. d4 d5 2. c4
  "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b": ["e7e6", "c7c6"],
  // London System 1. d4 d5 2. Bf4
  "rnbqkbnr/ppp1pppp/8/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR b": ["g8f6", "c7c5"],
  // Sicilian 1. e4 c5 2. Nf3
  "rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b": ["d7d6", "b8c6", "e7e6"],
};

// Piece-Square Tables (from White's perspective, rank 8 -> rank 1)
const PST_PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -30, 5, 12, 18, 18, 12, 5, -30,
  -30, 5, 18, 24, 24, 18, 5, -30,
  -30, 5, 18, 24, 24, 18, 5, -30,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 8, 14, 14, 8, 6, -10,
  -10, 0, 12, 14, 14, 12, 0, -10,
  -10, 10, 10, 12, 12, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const PST_ROOK = [
  0, 0, 0, 5, 5, 0, 0, 0,
  5, 12, 12, 12, 12, 12, 12, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 5, 10, 10, 5, 0, 0,
];

const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 6, 6, 6, 6, 0, -10,
  -5, 0, 6, 6, 6, 6, 0, -5,
  0, 0, 6, 6, 6, 6, 0, -5,
  -10, 5, 6, 6, 6, 6, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const PST_KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 35, 10, 0, 0, 10, 35, 20,
];

const MATERIAL_CP: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

function evaluateBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === "w" ? -99999 : 99999;
  }
  if (game.isDraw()) return 0;

  let score = 0;
  let wBishops = 0;
  let bBishops = 0;
  const board = game.board();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = MATERIAL_CP[piece.type];
      const idx = piece.color === "w" ? r * 8 + c : (7 - r) * 8 + c;
      let pst = 0;
      switch (piece.type) {
        case "p":
          pst = PST_PAWN[idx];
          break;
        case "n":
          pst = PST_KNIGHT[idx];
          break;
        case "b":
          pst = PST_BISHOP[idx];
          if (piece.color === "w") wBishops++;
          else bBishops++;
          break;
        case "r":
          pst = PST_ROOK[idx];
          break;
        case "q":
          pst = PST_QUEEN[idx];
          break;
        case "k":
          pst = PST_KING_MID[idx];
          break;
      }
      const total = base + pst;
      score += piece.color === "w" ? total : -total;
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) score += 35;
  if (bBishops >= 2) score -= 35;

  return score;
}

function moveOrderScore(m: Move): number {
  let s = 0;
  if (m.captured) {
    // MVV-LVA: prefer capturing valuable piece with cheaper piece
    s += 10 * MATERIAL_CP[m.captured] - MATERIAL_CP[m.piece];
  }
  if (m.promotion) s += 800;
  if (m.san.includes("+")) s += 45;
  if (m.flags.includes("k") || m.flags.includes("q")) s += 40;
  return s;
}

/**
 * Quiescence search: resolves tactical captures at the leaf nodes so the 1450 and 1800 ELO bots
 * NEVER suffer from the horizon effect or hang pieces in tactical exchanges!
 */
function quiesce(
  game: Chess,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  deadline: number,
  qDepth = 0
): number {
  const standPat = evaluateBoard(game);
  if (qDepth >= 4 || Date.now() > deadline || game.isGameOver()) {
    return standPat;
  }

  if (isMaximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const captures = game
      .moves({ verbose: true })
      .filter((m) => Boolean(m.captured) || Boolean(m.promotion))
      .sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

    for (const m of captures) {
      if (Date.now() > deadline) break;
      game.move(m);
      const score = quiesce(game, alpha, beta, false, deadline, qDepth + 1);
      game.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;

    const captures = game
      .moves({ verbose: true })
      .filter((m) => Boolean(m.captured) || Boolean(m.promotion))
      .sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

    for (const m of captures) {
      if (Date.now() > deadline) break;
      game.move(m);
      const score = quiesce(game, alpha, beta, true, deadline, qDepth + 1);
      game.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function minimax(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  deadline: number,
  useQuiescence: boolean
): number {
  if (game.isGameOver()) {
    if (game.isCheckmate()) {
      // Prefer faster checkmates
      return game.turn() === "w" ? -90000 - depth * 100 : 90000 + depth * 100;
    }
    return 0;
  }
  if (depth === 0 || Date.now() > deadline) {
    return useQuiescence
      ? quiesce(game, alpha, beta, isMaximizing, deadline)
      : evaluateBoard(game);
  }

  const moves = game.moves({ verbose: true });
  moves.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      game.move(move);
      const ev = minimax(game, depth - 1, alpha, beta, false, deadline, useQuiescence);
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
      const ev = minimax(game, depth - 1, alpha, beta, true, deadline, useQuiescence);
      game.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha || Date.now() > deadline) break;
    }
    return minEval;
  }
}

export function getBestBotMove(fen: string, level: BotLevel): Move | null {
  const profile = getBotProfile(level);
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (moves.length === 0) return null;

  // 1. Instant checkmate in 1
  for (const m of moves) {
    if (m.san.includes("#")) return m;
  }

  // 2. Opening book for 1100+ ELO bots
  if (profile.useOpeningBook) {
    const parts = fen.split(" ");
    const bookKey = `${parts[0]} ${parts[1]}`;
    const bookOptions = OPENING_BOOK[bookKey];
    if (bookOptions && bookOptions.length > 0) {
      const pick = bookOptions[Math.floor(Math.random() * bookOptions.length)];
      const match = moves.find((m) => `${m.from}${m.to}` === pick);
      if (match) return match;
    }
  }

  // 3. Controlled human-like mistake rate for lower ELO bots
  if (profile.randomChance > 0 && Math.random() < profile.randomChance) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const isMaximizing = game.turn() === "w";
  const deadline = Date.now() + profile.budgetMs;

  // For 800+ ELO, filter out any move that allows an immediate Mate in 1!
  let candidateMoves = moves;
  if (profile.elo >= 800) {
    const safeMoves = moves.filter((m) => {
      game.move(m);
      const oppHasMate = game.moves({ verbose: true }).some((r) => r.san.includes("#"));
      game.undo();
      return !oppHasMate;
    });
    if (safeMoves.length > 0) {
      candidateMoves = safeMoves;
    }
  }

  const ordered = [...candidateMoves]
    .sort(() => Math.random() - 0.5)
    .sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

  let bestMove = ordered[0];

  // Iterative deepening with principal variation move-ordering
  for (let depth = 1; depth <= profile.maxDepth; depth++) {
    let iterBest = ordered[0];
    let iterBestVal = isMaximizing ? -Infinity : Infinity;
    let completed = true;

    for (const move of ordered) {
      if (Date.now() > deadline) {
        completed = false;
        break;
      }
      game.move(move);
      const val = minimax(
        game,
        depth - 1,
        -Infinity,
        Infinity,
        !isMaximizing,
        deadline,
        profile.useQuiescence
      );
      game.undo();

      if (isMaximizing ? val > iterBestVal : val < iterBestVal) {
        iterBestVal = val;
        iterBest = move;
      }
    }

    if (completed || depth === 1) {
      bestMove = iterBest;
      // Put best move first for next deeper iteration (huge alpha-beta speedup!)
      const bestIdx = ordered.indexOf(bestMove);
      if (bestIdx > 0) {
        ordered.splice(bestIdx, 1);
        ordered.unshift(bestMove);
      }
    }
    if (Date.now() > deadline) break;
  }

  return bestMove;
}
