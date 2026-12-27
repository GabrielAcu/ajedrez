import { NextResponse } from "next/server";
import { Chess } from "chess.js";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: "Neon no configurado" }, { status: 503 });
  }

  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    await ensureSchema();
    const body = await request.json();
    const from = String(body.from || "");
    const to = String(body.to || "");
    const promotion = body.promotion ? String(body.promotion) : "q";
    const whiteTimeMs = Math.max(0, Number(body.whiteTimeMs) || 0);
    const blackTimeMs = Math.max(0, Number(body.blackTimeMs) || 0);

    const sql = getSql();
    const rows = await sql`SELECT * FROM games WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Partida no encontrada" }, { status: 404 });
    }

    const game = rows[0];
    if (game.status !== "active") {
      return NextResponse.json({ error: "La partida ya terminó" }, { status: 400 });
    }

    const myColor =
      game.white_id === userId ? "w" : game.black_id === userId ? "b" : null;
    if (!myColor || myColor !== game.turn) {
      return NextResponse.json({ error: "No es tu turno" }, { status: 403 });
    }

    const sim = new Chess(game.fen);
    const mv = sim.move({ from, to, promotion });
    if (!mv) {
      return NextResponse.json({ error: "Jugada ilegal" }, { status: 400 });
    }

    let status: "active" | "finished" = "active";
    let winnerId: string | null = null;
    let resultReason: string | null = null;

    if (sim.isCheckmate()) {
      status = "finished";
      winnerId = userId;
      resultReason = "checkmate";
    } else if (sim.isDraw()) {
      status = "finished";
      resultReason = "draw";
    }

    const updated = await sql`
      UPDATE games
      SET
        fen = ${sim.fen()},
        pgn = ${sim.pgn()},
        last_move_from = ${mv.from},
        last_move_to = ${mv.to},
        turn = ${sim.turn()},
        white_time_ms = ${whiteTimeMs},
        black_time_ms = ${blackTimeMs},
        status = ${status},
        winner_id = ${winnerId},
        result_reason = ${resultReason},
        draw_offer_by = NULL,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    // Update family stats & XP on game end
    if (status === "finished") {
      const loserId = userId === game.white_id ? game.black_id : game.white_id;
      if (winnerId) {
        await Promise.all([
          sql`
            UPDATE users
            SET games_played = games_played + 1, games_won = games_won + 1, xp = xp + 50
            WHERE id = ${winnerId}
          `,
          sql`
            UPDATE users
            SET games_played = games_played + 1, xp = xp + 15
            WHERE id = ${loserId}
          `,
        ]);
      } else {
        await sql`
          UPDATE users
          SET games_played = games_played + 1, xp = xp + 25
          WHERE id = ${game.white_id} OR id = ${game.black_id}
        `;
      }
    }

    return NextResponse.json({ game: updated[0] });
  } catch (err) {
    console.error("Move error:", err);
    return NextResponse.json({ error: "Error guardando la jugada" }, { status: 500 });
  }
}
