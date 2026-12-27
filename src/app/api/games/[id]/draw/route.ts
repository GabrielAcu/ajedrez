import { NextResponse } from "next/server";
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
    const action = String(body.action || "");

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

    if (action === "offer") {
      const updated = await sql`
        UPDATE games
        SET draw_offer_by = ${userId}, updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json({ game: updated[0] });
    }

    if (action === "decline") {
      const updated = await sql`
        UPDATE games
        SET draw_offer_by = NULL, updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json({ game: updated[0] });
    }

    if (action === "accept") {
      if (!game.draw_offer_by || game.draw_offer_by === userId) {
        return NextResponse.json(
          { error: "No hay una oferta de tablas del rival para aceptar" },
          { status: 400 }
        );
      }

      const updated = await sql`
        UPDATE games
        SET
          status = 'finished',
          winner_id = NULL,
          result_reason = 'draw_agreed',
          draw_offer_by = NULL,
          updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;

      await sql`
        UPDATE users
        SET games_played = games_played + 1, xp = xp + 25
        WHERE id = ${game.white_id} OR id = ${game.black_id}
      `;

      return NextResponse.json({ game: updated[0] });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (err) {
    console.error("Draw action error:", err);
    return NextResponse.json({ error: "Error procesando tablas" }, { status: 500 });
  }
}
