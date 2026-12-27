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
    const opponentId = String(body.opponentId || "");
    const mode = body.mode === "tiempo_real" ? "tiempo_real" : "turnos";
    const timeControlMinutes =
      mode === "tiempo_real" ? Math.max(1, Math.min(60, Number(body.timeControlMinutes) || 10)) : 0;
    const coachEnabled = Boolean(body.coachEnabled);
    const myColor = body.myColor === "w" || body.myColor === "b"
      ? body.myColor
      : Math.random() < 0.5
      ? "w"
      : "b";

    if (!opponentId || opponentId === userId) {
      return NextResponse.json({ error: "Rival inválido" }, { status: 400 });
    }

    const whiteId = myColor === "w" ? userId : opponentId;
    const blackId = myColor === "w" ? opponentId : userId;
    const initialMs = timeControlMinutes * 60 * 1000;

    const sql = getSql();
    const inserted = await sql`
      INSERT INTO games (
        white_id, black_id, mode, time_control_minutes,
        white_time_ms, black_time_ms, coach_enabled
      )
      VALUES (
        ${whiteId}, ${blackId}, ${mode}, ${timeControlMinutes},
        ${initialMs}, ${initialMs}, ${coachEnabled}
      )
      RETURNING *
    `;

    return NextResponse.json({ game: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("Create game error:", err);
    return NextResponse.json({ error: "No se pudo crear la partida" }, { status: 500 });
  }
}
