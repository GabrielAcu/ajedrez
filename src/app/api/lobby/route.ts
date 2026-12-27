import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: "Neon no configurado" }, { status: 503 });
  }

  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const [players, games] = await Promise.all([
      sql`
        SELECT id, username, display_name, avatar_emoji, xp, streak, games_played, games_won
        FROM users
        ORDER BY xp DESC, games_won DESC
      `,
      sql`
        SELECT *
        FROM games
        WHERE white_id = ${userId} OR black_id = ${userId}
        ORDER BY updated_at DESC
        LIMIT 30
      `,
    ]);

    return NextResponse.json({ players, games });
  } catch (err) {
    console.error("Lobby error:", err);
    return NextResponse.json({ error: "Error cargando el lobby" }, { status: 500 });
  }
}
