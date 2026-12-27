import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ configured: false, profile: null });
  }

  try {
    await ensureSchema();
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ configured: true, profile: null });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, username, display_name, avatar_emoji, xp, streak, games_played, games_won
      FROM users
      WHERE id = ${userId}
      LIMIT 1
    `;

    return NextResponse.json({
      configured: true,
      profile: rows[0] || null,
    });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json({ configured: true, profile: null });
  }
}
