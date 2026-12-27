import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { SavedGameRecord } from "@/lib/game-review";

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

    // 1. Check saved_games (Bot / Local)
    const saved = await sql`
      SELECT * FROM saved_games
      WHERE id = ${id} AND user_id = ${userId}
      LIMIT 1
    `;
    if (saved.length > 0) {
      const s = saved[0];
      const record: SavedGameRecord = {
        id: s.id,
        source: s.source === "local" ? "local" : "bot",
        opponentName: s.opponent_name,
        opponentEmoji: s.source === "local" ? "👥" : "🤖",
        playerColor: s.player_color === "b" ? "b" : "w",
        result: s.result,
        resultReason: s.result_reason || "finished",
        pgn: s.pgn || "",
        movesCount: Number(s.moves_count) || 0,
        createdAt: s.created_at,
      };
      return NextResponse.json({ game: record });
    }

    // 2. Check online games
    const online = await sql`
      SELECT * FROM games
      WHERE id = ${id} AND (white_id = ${userId} OR black_id = ${userId})
      LIMIT 1
    `;
    if (online.length > 0) {
      const g = online[0];
      const amWhite = g.white_id === userId;
      const oppId = amWhite ? g.black_id : g.white_id;
      const oppRows = await sql`
        SELECT display_name, avatar_emoji FROM users WHERE id = ${oppId} LIMIT 1
      `;
      const opp = oppRows[0];
      const result: "win" | "loss" | "draw" = !g.winner_id
        ? "draw"
        : g.winner_id === userId
        ? "win"
        : "loss";

      const record: SavedGameRecord = {
        id: g.id,
        source: "online",
        opponentName: opp?.display_name || "Familiar",
        opponentEmoji: opp?.avatar_emoji || "♟️",
        playerColor: amWhite ? "w" : "b",
        result,
        resultReason: g.result_reason || "finished",
        pgn: g.pgn || "",
        movesCount: g.pgn ? g.pgn.trim().split(/\s+/).length : 0,
        createdAt: g.updated_at || g.created_at,
      };
      return NextResponse.json({ game: record });
    }

    return NextResponse.json({ error: "Partida no encontrada" }, { status: 404 });
  } catch (err) {
    console.error("History [id] GET error:", err);
    return NextResponse.json({ error: "Error cargando partida" }, { status: 500 });
  }
}
