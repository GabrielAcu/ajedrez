import { NextResponse } from "next/server";
import { Chess } from "chess.js";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { analyzeFullGameFromPgn } from "@/lib/game-review";
import { toSpanishSan } from "@/lib/notation";

async function getStockfishBestAndLine(fen: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(fen)}&depth=12`,
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    const bestUci = String(data.bestmove || "").split(" ")[1] || "";
    const contUcis = String(data.continuation || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);
    if (bestUci.length < 4) return null;

    const g = new Chess(fen);
    const steps: { uci: string; sanEs: string; from: string; to: string; fenAfter: string }[] = [];
    for (const uci of contUcis.length > 0 ? contUcis : [bestUci]) {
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
    }
    if (steps.length === 0) return null;
    return {
      bestUci: steps[0].uci.slice(0, 4),
      bestEs: steps[0].sanEs,
      steps,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ mistakes: [] });
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT *
      FROM personal_mistakes
      WHERE user_id = ${userId}
      ORDER BY solved ASC, created_at DESC
      LIMIT 20
    `;
    return NextResponse.json({ mistakes: rows });
  } catch (err) {
    console.error("Mistakes GET error:", err);
    return NextResponse.json({ error: "Error cargando puzzles de revancha" }, { status: 500 });
  }
}

/**
 * Extracts real mistakes from a finished PGN and verifies the true best move + 5-move continuation with Stockfish!
 */
export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: "Neon no configurado" }, { status: 503 });
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    await ensureSchema();
    const body = await request.json();

    if (body.action === "solve" && body.mistakeId) {
      const sql = getSql();
      await sql`
        UPDATE personal_mistakes
        SET solved = TRUE
        WHERE id = ${body.mistakeId} AND user_id = ${userId}
      `;
      await sql`UPDATE users SET xp = xp + 25 WHERE id = ${userId}`;
      return NextResponse.json({ ok: true });
    }

    const pgn = String(body.pgn || "");
    const playerColor = body.playerColor === "b" ? "b" : "w";
    const opponentName = String(body.opponentName || "Rival").slice(0, 40);

    const reviewed = analyzeFullGameFromPgn(pgn);
    const badMoves = reviewed
      .filter(
        (m) =>
          m.color === playerColor &&
          (m.feedback.severity === "blunder" || m.feedback.severity === "mistake")
      )
      .slice(0, 3);

    const sql = getSql();
    let added = 0;

    for (const m of badMoves) {
      const exists = await sql`
        SELECT id FROM personal_mistakes
        WHERE user_id = ${userId} AND fen_before = ${m.fenBefore}
        LIMIT 1
      `;
      if (exists.length > 0) continue;

      // Use REAL Stockfish depth 12 so we NEVER suggest a blunder like Tg1!
      const sf = await getStockfishBestAndLine(m.fenBefore);
      if (!sf) continue;
      if (sf.bestUci === `${m.from}${m.to}`) continue;

      await sql`
        INSERT INTO personal_mistakes (
          user_id, fen_before, player_color, bad_move_es, best_move_uci, best_move_es, continuation_json, opponent_name, reason
        )
        VALUES (
          ${userId}, ${m.fenBefore}, ${playerColor}, ${m.sanEs}, ${sf.bestUci}, ${sf.bestEs}, ${JSON.stringify(sf.steps)}, ${opponentName}, ${m.feedback.message}
        )
      `;
      added++;
    }

    return NextResponse.json({ added });
  } catch (err) {
    console.error("Mistakes POST error:", err);
    return NextResponse.json({ error: "Error procesando errores personales" }, { status: 500 });
  }
}
