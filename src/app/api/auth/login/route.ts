import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: "Base de datos Neon no configurada (falta DATABASE_URL)." },
      { status: 503 }
    );
  }

  try {
    await ensureSchema();
    const body = await request.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    const sql = getSql();
    const rows = await sql`
      SELECT id, username, display_name, avatar_emoji, password_hash, xp, streak, games_played, games_won
      FROM users
      WHERE username = ${username}
      LIMIT 1
    `;

    if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const { password_hash: _ignored, ...profile } = rows[0];
    void _ignored;
    await setSessionCookie(profile.id);

    return NextResponse.json({ profile });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Error al iniciar sesión." },
      { status: 500 }
    );
  }
}
