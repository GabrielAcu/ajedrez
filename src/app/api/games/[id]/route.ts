import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function GET(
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
    if (game.white_id !== userId && game.black_id !== userId) {
      return NextResponse.json({ error: "Sin acceso a esta partida" }, { status: 403 });
    }

    const profiles = await sql`
      SELECT id, username, display_name, avatar_emoji, xp, streak, games_played, games_won
      FROM users
      WHERE id = ${game.white_id} OR id = ${game.black_id}
    `;

    const whiteProfile = profiles.find((p) => p.id === game.white_id) || null;
    const blackProfile = profiles.find((p) => p.id === game.black_id) || null;

    return NextResponse.json({ game, whiteProfile, blackProfile });
  } catch (err) {
    console.error("Get game error:", err);
    return NextResponse.json({ error: "Error cargando la partida" }, { status: 500 });
  }
}
