import { NextResponse } from "next/server";
import { ensureSchema, getSql, isDbConfigured } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth";
import { SavedGameRecord } from "@/lib/game-review";

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({ games: [] });
  }

  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const [onlineRows, savedRows, usersRows] = await Promise.all([
      sql`
        SELECT *
        FROM games
        WHERE (white_id = ${userId} OR black_id = ${userId}) AND status = 'finished'
        ORDER BY updated_at DESC
        LIMIT 30
      `,
      sql`
        SELECT *
        FROM saved_games
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 30
      `,
      sql`SELECT id, display_name, avatar_emoji FROM users`,
    ]);

    const userMap = new Map(
      usersRows.map((u) => [
        u.id as string,
        { name: u.display_name as string, emoji: u.avatar_emoji as string },
      ])
    );

    const onlineMapped: SavedGameRecord[] = onlineRows.map((g) => {
      const amWhite = g.white_id === userId;
      const oppId = amWhite ? g.black_id : g.white_id;
      const opp = userMap.get(oppId);
      const result: "win" | "loss" | "draw" = !g.winner_id
        ? "draw"
        : g.winner_id === userId
        ? "win"
        : "loss";

      return {
        id: g.id,
        source: "online",
        opponentName: opp?.name || "Familiar",
        opponentEmoji: opp?.emoji || "♟️",
        playerColor: amWhite ? "w" : "b",
        result,
        resultReason: g.result_reason || "finished",
        pgn: g.pgn || "",
        movesCount: g.pgn ? g.pgn.trim().split(/\s+/).length : 0,
        createdAt: g.updated_at || g.created_at,
      };
    });

    const savedMapped: SavedGameRecord[] = savedRows.map((s) => ({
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
    }));

    const combined = [...onlineMapped, ...savedMapped].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ games: combined });
  } catch (err) {
    console.error("History GET error:", err);
    return NextResponse.json({ error: "Error cargando historial" }, { status: 500 });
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
    const source = body.source === "local" ? "local" : "bot";
    const opponentName = String(body.opponentName || "Bot").slice(0, 40);
    const playerColor = body.playerColor === "b" ? "b" : "w";
    const result =
      body.result === "win" || body.result === "loss" ? body.result : "draw";
    const resultReason = String(body.resultReason || "finished").slice(0, 30);
    const pgn = String(body.pgn || "");
    const movesCount = Math.max(0, Number(body.movesCount) || 0);

    const sql = getSql();
    const inserted = await sql`
      INSERT INTO saved_games (
        user_id, source, opponent_name, player_color, result, result_reason, pgn, moves_count
      )
      VALUES (
        ${userId}, ${source}, ${opponentName}, ${playerColor}, ${result}, ${resultReason}, ${pgn}, ${movesCount}
      )
      RETURNING *
    `;

    return NextResponse.json({ id: inserted[0].id, game: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("History POST error:", err);
    return NextResponse.json({ error: "Error guardando partida" }, { status: 500 });
  }
}
