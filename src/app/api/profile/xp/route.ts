import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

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
    const xpDelta = Math.min(200, Math.max(0, Number(body.xpDelta) || 0));

    const sql = getSql();
    const rows = await sql`
      UPDATE users
      SET xp = xp + ${xpDelta}
      WHERE id = ${userId}
      RETURNING id, username, display_name, avatar_emoji, xp, streak, games_played, games_won
    `;

    return NextResponse.json({ profile: rows[0] || null });
  } catch (err) {
    console.error("Add XP error:", err);
    return NextResponse.json({ error: "Error actualizando XP" }, { status: 500 });
  }
}
