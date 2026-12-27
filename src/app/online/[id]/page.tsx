"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Chess, Color, PieceSymbol, Square } from "chess.js";
import { useAuth } from "@/context/AuthContext";
import { OnlineGame, Profile } from "@/lib/types";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachBanner } from "@/components/CoachBanner";
import { NotationSheet } from "@/components/NotationSheet";
import { analyzeMove, CoachFeedback } from "@/lib/chess-coach";
import { playChessMoveSound, playErrorSound } from "@/lib/chess-sounds";
import { ArrowLeft, Flag, FlipVertical2, ShieldCheck } from "lucide-react";

function formatClock(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function OnlineGameRoomPage() {
  const params = useParams<{ id: string }>();
  const gameId = params?.id;
  const { profile, refreshProfile } = useAuth();

  const [gameRow, setGameRow] = useState<OnlineGame | null>(null);
  const [whiteProfile, setWhiteProfile] = useState<Profile | null>(null);
  const [blackProfile, setBlackProfile] = useState<Profile | null>(null);
  const [orientation, setOrientation] = useState<Color>("w");
  const [orientationInitialized, setOrientationInitialized] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [pendingBlunder, setPendingBlunder] = useState<{
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
    feedback: CoachFeedback;
  } | null>(null);

  const [whiteClock, setWhiteClock] = useState(0);
  const [blackClock, setBlackClock] = useState(0);

  const fetchGame = useCallback(async () => {
    if (!gameId) return;
    try {
      const res = await fetch(`/api/games/${gameId}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const g = data.game as OnlineGame;
      setGameRow((prev) => {
        if (!prev || prev.fen !== g.fen || prev.status !== g.status) {
          if (prev && prev.fen !== g.fen) {
            playChessMoveSound({});
          }
          setWhiteClock(g.white_time_ms);
          setBlackClock(g.black_time_ms);
        }
        return g;
      });
      setWhiteProfile(data.whiteProfile || null);
      setBlackProfile(data.blackProfile || null);

      if (profile && !orientationInitialized) {
        setOrientation(g.black_id === profile.id ? "b" : "w");
        setOrientationInitialized(true);
      }
    } catch {
      // ignore transient network errors
    }
  }, [gameId, profile, orientationInitialized]);

  useEffect(() => {
    fetchGame();
  }, [fetchGame]);

  // Poll every 2.5s while game is active so opponent's move arrives smoothly
  useEffect(() => {
    if (!gameRow || gameRow.status !== "active") return;
    const id = setInterval(() => {
      fetchGame();
    }, 2500);
    return () => clearInterval(id);
  }, [gameRow, fetchGame]);

  // Live countdown ticker when real-time clock is active
  useEffect(() => {
    if (
      !gameRow ||
      gameRow.status !== "active" ||
      gameRow.time_control_minutes === 0
    ) {
      return;
    }

    const interval = setInterval(() => {
      if (gameRow.turn === "w") {
        setWhiteClock((ms) => Math.max(0, ms - 1000));
      } else {
        setBlackClock((ms) => Math.max(0, ms - 1000));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [gameRow]);

  if (!gameRow || !profile) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Cargando partida online...
      </div>
    );
  }

  const myColor: Color | null =
    gameRow.white_id === profile.id
      ? "w"
      : gameRow.black_id === profile.id
      ? "b"
      : null;

  const isMyTurn = gameRow.status === "active" && myColor === gameRow.turn;

  const commitOnlineMove = async (
    from: Square,
    to: Square,
    promotion: PieceSymbol | undefined,
    fb: CoachFeedback | null
  ) => {
    if (!myColor || submitting) return;
    setSubmitting(true);
    setPendingBlunder(null);
    if (gameRow.coach_enabled && fb) setFeedback(fb);

    try {
      const res = await fetch(`/api/games/${gameRow.id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to,
          promotion: promotion || "q",
          whiteTimeMs: whiteClock,
          blackTimeMs: blackClock,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setGameRow(data.game as OnlineGame);
        if (data.game.status === "finished") {
          refreshProfile();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!isMyTurn || pendingBlunder || submitting) return;
    const sim = new Chess(gameRow.fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    const fb = analyzeMove(gameRow.fen, mv, sim.fen());
    if (gameRow.coach_enabled && fb.severity === "blunder") {
      playErrorSound();
      setPendingBlunder({ from, to, promotion, feedback: fb });
      return;
    }

    playChessMoveSound({
      captured: Boolean(mv.captured),
      isCheck: sim.isCheck(),
      isCheckmate: sim.isCheckmate(),
      isCastle: mv.flags.includes("k") || mv.flags.includes("q"),
    });
    commitOnlineMove(from, to, promotion, fb);
  };

  const handleResign = async () => {
    if (!myColor || gameRow.status !== "active" || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/games/${gameRow.id}/resign`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setGameRow(data.game as OnlineGame);
        refreshProfile();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const topProfile = orientation === "w" ? blackProfile : whiteProfile;
  const bottomProfile = orientation === "w" ? whiteProfile : blackProfile;
  const topClock = orientation === "w" ? blackClock : whiteClock;
  const bottomClock = orientation === "w" ? whiteClock : blackClock;
  const topTurn = orientation === "w" ? gameRow.turn === "b" : gameRow.turn === "w";
  const bottomTurn = orientation === "w" ? gameRow.turn === "w" : gameRow.turn === "b";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Link
          href="/online"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Volver
        </Link>
        <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
          {gameRow.coach_enabled ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Modo Práctica
            </>
          ) : (
            "🏆 Modo Torneo"
          )}
        </span>
      </div>

      {/* Top Player Bar */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
          topTurn && gameRow.status === "active"
            ? "bg-emerald-950/40 border-emerald-500/60"
            : "bg-slate-900 border-slate-800"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xl">{topProfile?.avatar_emoji || "♟️"}</span>
          <span className="text-sm font-bold text-white">
            {topProfile?.display_name || "Rival"}
          </span>
        </div>
        {gameRow.time_control_minutes > 0 && (
          <span className="font-mono text-sm font-extrabold text-white bg-slate-950 px-2.5 py-1 rounded-lg">
            {formatClock(topClock)}
          </span>
        )}
      </div>

      {/* Coach Banner */}
      {gameRow.coach_enabled && (
        <CoachBanner
          feedback={feedback}
          pendingBlunder={
            pendingBlunder
              ? {
                  feedback: pendingBlunder.feedback,
                  onUndo: () => setPendingBlunder(null),
                  onConfirmAnyway: () =>
                    commitOnlineMove(
                      pendingBlunder.from,
                      pendingBlunder.to,
                      pendingBlunder.promotion,
                      pendingBlunder.feedback
                    ),
                }
              : null
          }
        />
      )}

      {/* Board */}
      <ChessBoard
        fen={gameRow.fen}
        orientation={orientation}
        interactive={isMyTurn && !pendingBlunder && !submitting}
        allowedColor={myColor || "w"}
        lastMove={
          gameRow.last_move_from && gameRow.last_move_to
            ? {
                from: gameRow.last_move_from as Square,
                to: gameRow.last_move_to as Square,
              }
            : null
        }
        dangerSquare={pendingBlunder?.feedback.dangerSquare ?? null}
        onMove={handleMove}
      />

      {/* Bottom Player Bar */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
          bottomTurn && gameRow.status === "active"
            ? "bg-emerald-950/40 border-emerald-500/60"
            : "bg-slate-900 border-slate-800"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xl">{bottomProfile?.avatar_emoji || "♟️"}</span>
          <div>
            <span className="text-sm font-bold text-white">
              {bottomProfile?.display_name || "Vos"}
            </span>
            {isMyTurn && (
              <span className="ml-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                TU TURNO
              </span>
            )}
          </div>
        </div>
        {gameRow.time_control_minutes > 0 && (
          <span className="font-mono text-sm font-extrabold text-white bg-slate-950 px-2.5 py-1 rounded-lg">
            {formatClock(bottomClock)}
          </span>
        )}
      </div>

      {/* Controls / Finished Banner */}
      {gameRow.status === "finished" ? (
        <div className="rounded-2xl bg-slate-900 border border-emerald-500/60 p-4 text-center space-y-2">
          <p className="text-base font-extrabold text-white">
            {!gameRow.winner_id
              ? "🤝 ¡Partida empatada!"
              : gameRow.winner_id === profile.id
              ? "🏆 ¡Ganaste la partida! (+50 XP)"
              : "Buena partida — ¡A por la revancha!"}
          </p>
          <Link
            href="/online"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs"
          >
            Volver al Lobby Familiar
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 max-w-[440px] mx-auto">
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200"
          >
            <FlipVertical2 className="w-4 h-4" /> Girar tablero
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleResign}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs font-bold text-rose-300"
          >
            <Flag className="w-4 h-4" /> Rendirse
          </button>
        </div>
      )}
      {/* Live Spanish Tournament Notation Sheet */}
      <NotationSheet
        englishMoves={(() => {
          if (!gameRow.pgn) return [];
          try {
            const pgnGame = new Chess();
            pgnGame.loadPgn(gameRow.pgn);
            return pgnGame.history();
          } catch {
            return [];
          }
        })()}
      />
    </div>
  );
}
