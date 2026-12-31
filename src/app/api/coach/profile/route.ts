import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { DEFAULT_COACH_CONFIG } from "@/lib/positional-coach";

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ config: DEFAULT_COACH_CONFIG });
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ config: DEFAULT_COACH_CONFIG });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT coach_name, coach_emoji, style
      FROM coach_profiles
      WHERE user_id = ${userId}
      LIMIT 1
    `;
    return NextResponse.json({
      config: rows[0] || DEFAULT_COACH_CONFIG,
    });
  } catch {
    return NextResponse.json({ config: DEFAULT_COACH_CONFIG });
  }
}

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
    const coachName = String(body.coach_name || "Profe Kasparov").trim().slice(0, 30);
    const coachEmoji = String(body.coach_emoji || "🧙‍♂️").trim().slice(0, 8);
    const style =
      body.style === "joven15" || body.style === "adulto" ? body.style : "nene10";

    const sql = getSql();
    const rows = await sql`
      INSERT INTO coach_profiles (user_id, coach_name, coach_emoji, style, updated_at)
      VALUES (${userId}, ${coachName}, ${coachEmoji}, ${style}, NOW())
      ON CONFLICT (user_id) DO UPDATE
      SET coach_name = EXCLUDED.coach_name,
          coach_emoji = EXCLUDED.coach_emoji,
          style = EXCLUDED.style,
          updated_at = NOW()
      RETURNING coach_name, coach_emoji, style
    `;
    return NextResponse.json({ config: rows[0] });
  } catch (err) {
    console.error("Coach profile POST error:", err);
    return NextResponse.json({ error: "Error guardando perfil del Coach" }, { status: 500 });
  }
}
