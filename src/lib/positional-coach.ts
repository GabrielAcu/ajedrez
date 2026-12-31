import { Chess, Color } from "chess.js";
import { ReviewedMove, SavedGameRecord } from "./game-review";
import { PIECE_NAMES_ES } from "./chess-coach";

export type CoachStyle = "nene10" | "joven15" | "adulto";

export interface CoachProfileConfig {
  coach_name: string;
  coach_emoji: string;
  style: CoachStyle;
}

export const DEFAULT_COACH_CONFIG: CoachProfileConfig = {
  coach_name: "Profe Kasparov",
  coach_emoji: "🧙‍♂️",
  style: "nene10",
};

export interface RecognizedOpening {
  name: string;
  type: "Abierta" | "Semiabierta" | "Cerrada";
  masterPlanWhite: string;
  masterPlanBlack: string;
}

interface OpeningPattern {
  movesPrefix: string[]; // English SAN prefix
  opening: RecognizedOpening;
}

const OPENING_DATABASE: OpeningPattern[] = [
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
    opening: {
      name: "Apertura Italiana — Giuoco Piano",
      type: "Abierta",
      masterPlanWhite:
        "En miles de partidas maestras, las Blancas enrocan rápido, juegan c3 + d4 para dominar el centro y apuntan al punto débil f7.",
      masterPlanBlack:
        "Las Negras buscan desarrollar Cf6, enrocar corto y mantener firme el punto e5 sin dejarse encerrar.",
    },
  },
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"],
    opening: {
      name: "Apertura Italiana — Defensa de los Dos Caballos",
      type: "Abierta",
      masterPlanWhite:
        "Podés jugar tranquilo con d3 + O-O, o táctico con Cg5 atacando f7 (pero sabiendo que contra 5...Ca5 hay que tener cuidado).",
      masterPlanBlack:
        "Buscá contrajuego activo en el centro con d5 y nunca comas Cxd5? si te juegan Cg5.",
    },
  },
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "Bc4"],
    opening: {
      name: "Apertura Italiana",
      type: "Abierta",
      masterPlanWhite:
        "Tu Alfil en c4 presiona f7 y dejás listo el enroque corto. Próximo paso: enrocar y pelear el centro con c3 y d4.",
      masterPlanBlack:
        "Desarrollá tus piezas (Ac5 o Cf6), protegé f7 y prepará tu enroque cuanto antes.",
    },
  },
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "Bb5"],
    opening: {
      name: "Apertura Española (Ruy López)",
      type: "Abierta",
      masterPlanWhite:
        "La apertura favorita de los campeones mundiales: presionás al defensor de e5, enrocás y construís un centro fuerte con c3 y d4.",
      masterPlanBlack:
        "Echá al Alfil con a6, desarrollá Cf6 y Ae7, y enrocá para luchar por el centro.",
    },
  },
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "d4"],
    opening: {
      name: "Apertura Escocesa",
      type: "Abierta",
      masterPlanWhite:
        "Abrís el centro de inmediato para dar espacio a tus Alfiles y Dama. Buscá actividad rápida y enroque.",
      masterPlanBlack:
        "Comé exd4 y desarrollá rápido (Cf6 o Ac5) para no quedar atrás en espacio.",
    },
  },
  {
    movesPrefix: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6"],
    opening: {
      name: "Apertura de los Cuatro Caballos",
      type: "Abierta",
      masterPlanWhite:
        "Desarrollo súper clásico y ordenado. Sacá los Alfiles (Ab5 o Ac4) y enrocá antes de lanzar ataques.",
      masterPlanBlack:
        "Mantené la simetría con Ab4 o Ac5, enrocá y buscá romper el centro en el momento justo.",
    },
  },
  {
    movesPrefix: ["e4", "c5"],
    opening: {
      name: "Defensa Siciliana",
      type: "Semiabierta",
      masterPlanWhite:
        "Las Blancas suelen abrir con Cf3 + d4 para aprovechar su ventaja de desarrollo y atacar en el flanco de Rey.",
      masterPlanBlack:
        "Las Negras cambian un peón lateral por el peón central d4 y buscan contrajuego en la columna semiabierta c.",
    },
  },
  {
    movesPrefix: ["e4", "e6"],
    opening: {
      name: "Defensa Francesa",
      type: "Semiabierta",
      masterPlanWhite:
        "Ocupá todo el centro con d4 y aprovechá el espacio extra; el Alfil negro de c8 suele quedar encerrado.",
      masterPlanBlack:
        "Golpeá el centro blanco con d5 y c5 para liberar tus piezas.",
    },
  },
  {
    movesPrefix: ["e4", "c6"],
    opening: {
      name: "Defensa Caro-Kann",
      type: "Semiabierta",
      masterPlanWhite:
        "Dominá el centro con d4 y desarrollá con armonía; buscá actividad de piezas.",
      masterPlanBlack:
        "Sólida como una roca: jugás d5, sacás tu Alfil de c8 afuera antes de e6 y no dejás debilidades.",
    },
  },
  {
    movesPrefix: ["e4", "d5"],
    opening: {
      name: "Defensa Escandinava",
      type: "Semiabierta",
      masterPlanWhite:
        "Comé exd5 y ganá tiempos atacando a la Dama negra con Cc3 mientras desarrollás tus piezas.",
      masterPlanBlack:
        "Después de Dxd5, llevá la Dama a una casilla segura (Da5 o Dd6) y sacá rápido tus otras piezas.",
    },
  },
  {
    movesPrefix: ["d4", "d5", "c4", "dxc4"],
    opening: {
      name: "Gambito de Dama Aceptado",
      type: "Cerrada",
      masterPlanWhite:
        "No te apures por recuperar c4: ganá el centro con e3/e4 y recuperás el peón con ventaja de espacio.",
      masterPlanBlack:
        "No intentes defender c4 con ...b5?; devolvelo y desarrollá rápido con Cf6 y e6.",
    },
  },
  {
    movesPrefix: ["d4", "d5", "c4"],
    opening: {
      name: "Gambito de Dama",
      type: "Cerrada",
      masterPlanWhite:
        "Atacás el centro negro con un peón lateral. Desarrollá Cc3, Cf3 y Ag5 presionando sobre d5.",
      masterPlanBlack:
        "Sostené d5 con e6 o c6, desarrollá Cf6 y enrocá antes de abrir el centro.",
    },
  },
  {
    movesPrefix: ["d4", "d5", "Bf4"],
    opening: {
      name: "Sistema Londres",
      type: "Cerrada",
      masterPlanWhite:
        "Estructura súper sólida: armá tu pirámide d4-e3-c3, sacá Cf3, Ad3, Cbd2 y enrocá corto.",
      masterPlanBlack:
        "Peleá por el centro con c5 y Cc6 para incomodar la pirámide blanca.",
    },
  },
  {
    movesPrefix: ["e4", "e5"],
    opening: {
      name: "Apertura de Peón de Rey (1. e4 e5)",
      type: "Abierta",
      masterPlanWhite:
        "Partida abierta y táctica: sacá rápido Caballos y Alfiles hacia el centro y enrocá antes de la jugada 10.",
      masterPlanBlack:
        "Defendé e5 con piezas (Cc6), desarrollá rápido y cuidá siempre el punto f7.",
    },
  },
  {
    movesPrefix: ["d4", "d5"],
    opening: {
      name: "Apertura de Peón de Dama (1. d4 d5)",
      type: "Cerrada",
      masterPlanWhite:
        "Juego posicional: el peón de d4 ya está defendido. Buscá c4 o Af4 para construir un centro fuerte.",
      masterPlanBlack:
        "Mantené firme d5 y sacá tus piezas sin encerrar tus Alfiles.",
    },
  },
];

export function recognizeOpening(englishSans: string[]): RecognizedOpening | null {
  for (const item of OPENING_DATABASE) {
    if (englishSans.length >= item.movesPrefix.length) {
      let match = true;
      for (let i = 0; i < item.movesPrefix.length; i++) {
        if (englishSans[i] !== item.movesPrefix[i]) {
          match = false;
          break;
        }
      }
      if (match) return item.opening;
    }
  }
  return null;
}

export interface PositionalDiagnosis {
  opening: RecognizedOpening | null;
  castledBefore10: boolean;
  undevelopedMinorPiecesAtMove10: number;
  doubledPawnsCount: number;
  earlyErrors: number;
  midgameErrors: number;
  endgameErrors: number;
  mostHungPiece: string | null;
  professorTakeaways: string[];
}

/**
 * Generates a rich, human chess-professor positional diagnosis of a finished game!
 */
export function diagnoseGamePositionally(
  moves: ReviewedMove[],
  playerColor: Color,
  style: CoachStyle = "nene10"
): PositionalDiagnosis {
  const englishSans = moves.map((m) => m.sanEn);
  const opening = recognizeOpening(englishSans);

  const myMoves = moves.filter((m) => m.color === playerColor);
  let castledBefore10 = false;
  let earlyErrors = 0;
  let midgameErrors = 0;
  let endgameErrors = 0;
  const hungPieceCount: Record<string, number> = {};

  for (const m of myMoves) {
    if ((m.sanEn === "O-O" || m.sanEn === "O-O-O") && m.moveNumber <= 10) {
      castledBefore10 = true;
    }
    if (m.feedback.severity === "blunder" || m.feedback.severity === "mistake") {
      if (m.moveNumber <= 10) earlyErrors++;
      else if (m.moveNumber <= 25) midgameErrors++;
      else endgameErrors++;

      if (m.feedback.category === "hanging_piece") {
        // Infer piece from SAN initial
        const first = m.sanEn[0];
        const map: Record<string, string> = {
          Q: PIECE_NAMES_ES.q,
          R: PIECE_NAMES_ES.r,
          B: PIECE_NAMES_ES.b,
          N: PIECE_NAMES_ES.n,
        };
        const pName = map[first] || "Peón";
        hungPieceCount[pName] = (hungPieceCount[pName] || 0) + 1;
      }
    }
  }

  // Check move 10 (or final position if shorter) for undeveloped minor pieces & doubled pawns
  const snapIdx = Math.min(moves.length - 1, 19);
  let undevelopedMinorPiecesAtMove10 = 0;
  let doubledPawnsCount = 0;

  if (snapIdx >= 0) {
    const g = new Chess(moves[snapIdx].fenAfter);
    const board = g.board();
    const homeRank = playerColor === "w" ? 7 : 0;
    for (const c of [1, 2, 5, 6]) {
      const p = board[homeRank][c];
      if (p && p.color === playerColor && (p.type === "n" || p.type === "b")) {
        undevelopedMinorPiecesAtMove10++;
      }
    }

    // Count doubled pawns on final board
    const finalG = new Chess(moves[moves.length - 1].fenAfter);
    const finalBoard = finalG.board();
    for (let c = 0; c < 8; c++) {
      let pawnsInFile = 0;
      for (let r = 0; r < 8; r++) {
        const p = finalBoard[r][c];
        if (p && p.color === playerColor && p.type === "p") pawnsInFile++;
      }
      if (pawnsInFile >= 2) doubledPawnsCount += pawnsInFile - 1;
    }
  }

  const sortedHung = Object.entries(hungPieceCount).sort((a, b) => b[1] - a[1]);
  const mostHungPiece = sortedHung.length > 0 ? sortedHung[0][0] : null;

  const takeaways: string[] = [];

  if (opening) {
    takeaways.push(
      `📖 Apertura jugada: ${opening.name} (${opening.type}). ${
        playerColor === "w" ? opening.masterPlanWhite : opening.masterPlanBlack
      }`
    );
  }

  if (myMoves.length >= 8 && !castledBefore10) {
    takeaways.push(
      style === "nene10"
        ? "🏰 Tu Rey se quedó mucho tiempo en el centro. ¡Enrocá antes de la jugada 10 para esconderlo detrás de sus peones!"
        : "🏰 Seguridad del Rey: no enrocaste en las primeras 10 jugadas. En posiciones abiertas eso te expone a ataques en el centro."
    );
  } else if (castledBefore10) {
    takeaways.push("🏰 ¡Muy bien! Enrocaste a tiempo y pusiste tu Rey seguro.");
  }

  if (myMoves.length >= 10 && undevelopedMinorPiecesAtMove10 >= 2) {
    takeaways.push(
      style === "nene10"
        ? `🐴 A la jugada 10 todavía tenías ${undevelopedMinorPiecesAtMove10} piezas dormidas en la primera fila. ¡Sacá todos tus Caballos y Alfiles para jugar en equipo!`
        : `🐴 Desarrollo incompleto: a la jugada 10 quedaron ${undevelopedMinorPiecesAtMove10} piezas menores sin desarrollar. Sin sacar todas las piezas es difícil sostener el medio juego.`
    );
  }

  if (mostHungPiece) {
    takeaways.push(
      `🛡️ Ojo con tu ${mostHungPiece}: fue la pieza que más dejaste desprotegida en esta partida. Aplicá la regla de los 3 segundos antes de soltarla.`
    );
  }

  if (doubledPawnsCount >= 2) {
    takeaways.push(
      `♟️ Estructura de peones: terminaste con ${doubledPawnsCount} peones doblados. Tratá de evitar cambios que rompan tu cadena de peones sin necesidad.`
    );
  }

  if (takeaways.length === 0) {
    takeaways.push(
      "⭐ ¡Partida muy sólida! Mantuvo buena estructura y sin errores posicionales graves."
    );
  }

  return {
    opening,
    castledBefore10,
    undevelopedMinorPiecesAtMove10,
    doubledPawnsCount,
    earlyErrors,
    midgameErrors,
    endgameErrors,
    mostHungPiece,
    professorTakeaways: takeaways,
  };
}

export interface PlayerDnaSummary {
  gamesAnalyzed: number;
  weakestPhase: "Apertura" | "Medio juego" | "Final" | "Equilibrado";
  castleRatePercent: number;
  totalBlunders: number;
  totalMistakes: number;
  missionTitle: string;
  missionDesc: string;
  coachGreeting: string;
}

/**
 * Ultra-fast Player DNA computation (< 5ms on any phone — NEVER runs heavy per-move analysis!).
 */
export function buildPlayerDna(
  games: SavedGameRecord[],
  config: CoachProfileConfig,
  playerName: string
): PlayerDnaSummary {
  const recent = games.filter((g) => g.pgn && g.pgn.trim().length > 0).slice(0, 8);
  let castledCount = 0;
  let earlyQueenCount = 0;
  let shortLosses = 0;
  let longGames = 0;

  for (const g of recent) {
    try {
      const loader = new Chess();
      loader.loadPgn(g.pgn);
      const hist = loader.history();
      const myStartIdx = g.playerColor === "w" ? 0 : 1;

      let castled = false;
      for (let i = myStartIdx; i < hist.length; i += 2) {
        const moveNum = Math.floor(i / 2) + 1;
        const san = hist[i];
        if ((san === "O-O" || san === "O-O-O") && moveNum <= 10) {
          castled = true;
        }
        if (moveNum <= 4 && san.startsWith("Q") && !san.includes("x")) {
          earlyQueenCount++;
        }
      }
      if (castled) castledCount++;
      if (g.result === "loss" && hist.length <= 24) shortLosses++;
      if (hist.length >= 46) longGames++;
    } catch {
      // ignore malformed pgn
    }
  }

  const gamesAnalyzed = recent.length;
  const castleRatePercent =
    gamesAnalyzed > 0 ? Math.round((castledCount / gamesAnalyzed) * 100) : 0;

  let weakestPhase: PlayerDnaSummary["weakestPhase"] = "Equilibrado";
  if (gamesAnalyzed > 0) {
    if (shortLosses >= 2 || earlyQueenCount >= 2 || castleRatePercent < 50) {
      weakestPhase = "Apertura";
    } else if (longGames >= 2) {
      weakestPhase = "Final";
    } else {
      weakestPhase = "Medio juego";
    }
  }

  // Pick ONE laser-focused Mission for the next game
  let missionTitle = "Regla de los 3 segundos";
  let missionDesc = "Jugá tu próxima partida sin dejar ninguna pieza sin defensa.";

  if (gamesAnalyzed >= 1 && castleRatePercent < 60) {
    missionTitle = "Enroque temprano 🏰";
    missionDesc = "En tu próxima partida, enrocá antes de la jugada 10 para proteger tu Rey.";
  } else if (weakestPhase === "Apertura") {
    missionTitle = "Apertura ordenada 🎯";
    missionDesc = "Sacá tus Caballos y Alfiles antes de la jugada 8 sin sacar la Dama temprano.";
  } else if (weakestPhase === "Medio juego") {
    missionTitle = "Atención táctica ⚡";
    missionDesc = "En cada turno del medio juego buscá 1) Jaques, 2) Capturas, 3) Piezas rivales sin defensa.";
  }

  const coachGreeting =
    config.style === "nene10"
      ? `¡Hola ${playerName}! Soy ${config.coach_name}. Vamos paso a paso: hoy nos enfocamos en una sola misión para jugar cada vez mejor.`
      : config.style === "joven15"
      ? `¡Buenas ${playerName}! Soy ${config.coach_name}. Analicé tus últimas partidas para que subas tu nivel táctico y posicional.`
      : `Hola ${playerName}, soy ${config.coach_name}. Revisé tu historial para detectar patrones posicionales y planes de mejora.`;

  return {
    gamesAnalyzed,
    weakestPhase,
    castleRatePercent,
    totalBlunders: shortLosses,
    totalMistakes: earlyQueenCount,
    missionTitle,
    missionDesc,
    coachGreeting,
  };
}
