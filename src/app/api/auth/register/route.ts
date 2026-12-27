import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";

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
    const rawUsername = String(body.username || "").trim().toLowerCase();
    const displayName = String(body.displayName || "").trim();
    const password = String(body.password || "");
    const avatarEmoji = String(body.avatarEmoji || "♟️").trim() || "♟️";

    if (!/^[a-z0-9_]{3,20}$/.test(rawUsername)) {
      return NextResponse.json(
        { error: "El usuario debe tener entre 3 y 20 letras/números (sin espacios)." },
        { status: 400 }
      );
    }
    if (displayName.length < 2 || displayName.length > 30) {
      return NextResponse.json(
        { error: "Escribí un nombre visible de 2 a 30 caracteres." },
        { status: 400 }
      );
    }
    if (password.length < 4) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 4 caracteres." },
        { status: 400 }
      );
    }

    const sql = getSql();
    const existing = await sql`SELECT id FROM users WHERE username = ${rawUsername}`;
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya existe. Elegí otro." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const inserted = await sql`
      INSERT INTO users (username, display_name, avatar_emoji, password_hash)
      VALUES (${rawUsername}, ${displayName}, ${avatarEmoji}, ${passwordHash})
      RETURNING id, username, display_name, avatar_emoji, xp, streak, games_played, games_won
    `;

    const profile = inserted[0];
    await setSessionCookie(profile.id);

    return NextResponse.json({ profile }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "No se pudo crear la cuenta. Revisá la conexión con Neon." },
      { status: 500 }
    );
  }
}
