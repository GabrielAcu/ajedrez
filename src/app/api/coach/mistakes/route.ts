import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { analyzeFullGameFromPgn } from "@/lib/game-review";
import { getBestBotMove } from "@/lib/chess-coach";
import { toSpanishSan } from "@/lib/notation";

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
 * Extracts up to 3 worst mistakes from a finished PGN and stores them as personal Revenge Puzzles!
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

    // Action 1: Mark a personal mistake as solved!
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

    // Action 2: Extract mistakes from a PGN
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
      // Avoid duplicates by fen_before
      const exists = await sql`
        SELECT id FROM personal_mistakes
        WHERE user_id = ${userId} AND fen_before = ${m.fenBefore}
        LIMIT 1
      `;
      if (exists.length > 0) continue;

      const best = getBestBotMove(m.fenBefore, "elo1100");
      if (!best) continue;
      const bestUci = `${best.from}${best.to}`;
      if (bestUci === `${m.from}${m.to}`) continue;

      await sql`
        INSERT INTO personal_mistakes (
          user_id, fen_before, player_color, bad_move_es, best_move_uci, best_move_es, opponent_name, reason
        )
        VALUES (
          ${userId}, ${m.fenBefore}, ${playerColor}, ${m.sanEs}, ${bestUci}, ${toSpanishSan(best.san)}, ${opponentName}, ${m.feedback.message}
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
