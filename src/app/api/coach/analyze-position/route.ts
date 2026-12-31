import { NextResponse } from "next/server";
import { Chess, Square } from "chess.js";
import { toSpanishSan } from "@/lib/notation";

export interface ContinuationStep {
  uci: string;
  sanEs: string;
  from: Square;
  to: Square;
  fenAfter: string;
}

function buildContinuationSteps(startFen: string, uciLine: string[], maxSteps = 5): ContinuationStep[] {
  const g = new Chess(startFen);
  const steps: ContinuationStep[] = [];
  for (const uci of uciLine.slice(0, maxSteps)) {
    if (!uci || uci.length < 4) break;
    try {
      const mv = g.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length >= 5 ? uci[4] : "q",
      });
      if (!mv) break;
      steps.push({
        uci,
        sanEs: toSpanishSan(mv.san),
        from: mv.from,
        to: mv.to,
        fenAfter: g.fen(),
      });
    } catch {
      break;
    }
  }
  return steps;
}

async function fetchStockfish(fen: string, depth = 12) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(fen)}&depth=${depth}`,
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    const bestRaw = String(data.bestmove || "").split(" ")[1] || "";
    const contRaw = String(data.continuation || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return {
      evaluation: typeof data.evaluation === "number" ? data.evaluation : null,
      mate: typeof data.mate === "number" ? data.mate : null,
      bestUci: bestRaw,
      continuationUcis: contRaw.length > 0 ? contRaw : bestRaw ? [bestRaw] : [],
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchLichessBook(fenBefore: string, playedUci: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fenBefore)}`,
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const moves = Array.isArray(data?.moves) ? data.moves : [];
    const match = moves.find((m: { uci?: string }) => m.uci === playedUci);
    if (!match) {
      return {
        isBookMove: false,
        openingName: data?.opening?.name || null,
        masterGames: 0,
      };
    }
    const total = (match.white || 0) + (match.draws || 0) + (match.black || 0);
    return {
      isBookMove: total >= 15,
      openingName: match.opening?.name || data?.opening?.name || null,
      masterGames: total,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

/**
 * Unified Chess Professor analysis endpoint:
 * - Lichess Masters Opening Explorer (detects ANY book opening move in chess history)
 * - Real Stockfish depth 12 (true best move, evaluation, and full 5-move continuations!)
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fenBefore = String(body.fenBefore || "");
    const fenAfter = String(body.fenAfter || "");
    const playedUci = String(body.playedUci || "");
    const moveNumber = Number(body.moveNumber) || 1;

    if (!fenBefore) {
      return NextResponse.json({ error: "Falta fenBefore" }, { status: 400 });
    }

    // Run Stockfish (before & after) + Lichess Masters (for opening phase) in parallel!
    const [sfBefore, sfAfter, book] = await Promise.all([
      fetchStockfish(fenBefore, 12),
      fenAfter ? fetchStockfish(fenAfter, 11) : Promise.resolve(null),
      moveNumber <= 14 && playedUci
        ? fetchLichessBook(fenBefore, playedUci)
        : Promise.resolve(null),
    ]);

    const bestContinuation = sfBefore
      ? buildContinuationSteps(fenBefore, sfBefore.continuationUcis, 5)
      : [];

    const playedContinuation =
      sfAfter && fenAfter
        ? buildContinuationSteps(fenAfter, sfAfter.continuationUcis, 4)
        : [];

    return NextResponse.json({
      isBookMove: Boolean(book?.isBookMove),
      openingName: book?.openingName || null,
      masterGames: book?.masterGames || 0,
      evalBefore: sfBefore?.evaluation ?? null,
      mateBefore: sfBefore?.mate ?? null,
      evalAfter: sfAfter?.evaluation ?? null,
      mateAfter: sfAfter?.mate ?? null,
      bestMoveUci: sfBefore?.bestUci || null,
      bestMoveEs: bestContinuation[0]?.sanEs || null,
      bestContinuation,
      playedContinuation,
    });
  } catch (err) {
    console.error("Analyze position error:", err);
    return NextResponse.json({ error: "Error analizando posición" }, { status: 500 });
  }
}
