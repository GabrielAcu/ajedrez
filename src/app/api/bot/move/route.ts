import { NextResponse } from "next/server";
import { Chess } from "chess.js";
import { BotLevel, getBestBotMove } from "@/lib/chess-coach";

const STOCKFISH_DEPTH: Partial<Record<BotLevel, number>> = {
  elo1100: 3,
  elo1450: 7,
  elo1800: 13,
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fen = String(body.fen || "");
    const level = (body.level || "elo1800") as BotLevel;

    const game = new Chess(fen);
    if (game.isGameOver()) {
      return NextResponse.json({ move: null });
    }

    const depth = STOCKFISH_DEPTH[level];
    if (depth) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);

      try {
        const url = `https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(
          fen
        )}&depth=${depth}`;
        const res = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });
        clearTimeout(timer);

        if (res.ok) {
          const data = await res.json();
          // Example: "bestmove g7g6 ponder h5d1"
          const raw: string = data?.bestmove || "";
          const uci = raw.split(" ")[1] || "";
          if (uci.length >= 4) {
            const from = uci.slice(0, 2);
            const to = uci.slice(2, 4);
            const promotion = uci.length >= 5 ? uci[4] : "q";
            const mv = game.move({ from, to, promotion });
            if (mv) {
              return NextResponse.json({
                from: mv.from,
                to: mv.to,
                promotion: mv.promotion,
                san: mv.san,
                engine: `stockfish-d${depth}`,
              });
            }
          }
        }
      } catch {
        clearTimeout(timer);
        // Fall through to local engine if network times out
      }
    }

    // Local fallback (always instant and offline-safe)
    const fallback = getBestBotMove(fen, level);
    if (!fallback) {
      return NextResponse.json({ move: null });
    }

    return NextResponse.json({
      from: fallback.from,
      to: fallback.to,
      promotion: fallback.promotion,
      san: fallback.san,
      engine: "local",
    });
  } catch (err) {
    console.error("Bot move API error:", err);
    return NextResponse.json({ error: "Error calculando jugada" }, { status: 500 });
  }
}
