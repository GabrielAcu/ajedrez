import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function POST(
  _request: Request,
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
    const sql = getSql();
    const rows = await sql`SELECT * FROM games WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Partida no encontrada" }, { status: 404 });
    }

    const game = rows[0];
    if (game.status !== "active") {
      return NextResponse.json({ game });
    }
    if (game.white_id !== userId && game.black_id !== userId) {
      return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
    }

    const winnerId = game.white_id === userId ? game.black_id : game.white_id;
    const updated = await sql`
      UPDATE games
      SET status = 'finished', winner_id = ${winnerId}, result_reason = 'resign', updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    await Promise.all([
      sql`
        UPDATE users
        SET games_played = games_played + 1, games_won = games_won + 1, xp = xp + 40
        WHERE id = ${winnerId}
      `,
      sql`
        UPDATE users
        SET games_played = games_played + 1, xp = xp + 10
        WHERE id = ${userId}
      `,
    ]);

    return NextResponse.json({ game: updated[0] });
  } catch (err) {
    console.error("Resign error:", err);
    return NextResponse.json({ error: "Error al rendirse" }, { status: 500 });
  }
}
