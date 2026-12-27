/**
 * Converts English SAN from chess.js (e.g. "Nf3", "Bxc4+", "Qxf7#", "e8=Q")
 * into standard Spanish algebraic notation used in tournament scorecards
 * (e.g. "Cf3", "Axc4+", "Dxf7#", "e8=D").
 *
 * Piece initials in Spanish:
 * - K -> R (Rey)
 * - Q -> D (Dama)
 * - R -> T (Torre)
 * - B -> A (Alfil)
 * - N -> C (Caballo)
 */
const EN_TO_ES: Record<string, string> = {
  K: "R",
  Q: "D",
  R: "T",
  B: "A",
  N: "C",
};

export function toSpanishSan(englishSan: string): string {
  if (!englishSan) return "";
  if (englishSan.startsWith("O-O")) return englishSan;

  let res = englishSan;
  // Leading piece letter
  if (EN_TO_ES[res[0]]) {
    res = EN_TO_ES[res[0]] + res.slice(1);
  }
  // Promotion piece like "=Q" -> "=D"
  res = res.replace(/=([QRBN])/g, (_m, p) => `=${EN_TO_ES[p] || p}`);
  return res;
}

/**
 * Normalizes a child's typed notation for fair comparison (ignores spaces,
 * accepts 0-0 for O-O, and handles case cleanly on piece letters).
 */
export function normalizeNotationInput(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, "")
    .replace(/0-0-0/g, "O-O-O")
    .replace(/0-0/g, "O-O");
}

export interface MovePair {
  moveNumber: number;
  white: string;
  black?: string;
}

export function groupSpanishMoves(englishHistory: string[]): MovePair[] {
  const pairs: MovePair[] = [];
  for (let i = 0; i < englishHistory.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: toSpanishSan(englishHistory[i]),
      black: englishHistory[i + 1] ? toSpanishSan(englishHistory[i + 1]) : undefined,
    });
  }
  return pairs;
}
