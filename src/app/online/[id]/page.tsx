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
import {
  playChessMoveSound,
  playErrorSound,
  playGameEndSound,
} from "@/lib/chess-sounds";
import { ArrowLeft, Flag, FlipVertical2, Handshake, ShieldCheck } from "lucide-react";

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
  const [confirmResign, setConfirmResign] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);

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
          if (prev && prev.status === "active" && g.status === "finished") {
            playGameEndSound();
            setShowEndModal(true);
            refreshProfile();
          } else if (prev && prev.fen !== g.fen) {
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
    setConfirmResign(false);
    try {
      const res = await fetch(`/api/games/${gameRow.id}/resign`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setGameRow(data.game as OnlineGame);
        playGameEndSound();
        setShowEndModal(true);
        refreshProfile();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDrawAction = async (action: "offer" | "accept" | "decline") => {
    if (!myColor || gameRow.status !== "active" || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/games/${gameRow.id}/draw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        const data = await res.json();
        setGameRow(data.game as OnlineGame);
        if (action === "accept") {
          playGameEndSound();
          setShowEndModal(true);
          refreshProfile();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const opponentProfile = myColor === "w" ? blackProfile : whiteProfile;
  const opponentName = opponentProfile?.display_name || "tu rival";

  const endSummary = (() => {
    if (gameRow.status !== "finished") return null;
    const iWon = gameRow.winner_id === profile.id;
    if (!gameRow.winner_id || gameRow.result_reason === "draw" || gameRow.result_reason === "draw_agreed") {
      return {
        title: "🤝 ¡Partida empatada!",
        subtitle:
          gameRow.result_reason === "draw_agreed"
            ? `Acordaron tablas con ${opponentName} (+25 XP para cada uno).`
            : "La partida finalizó en tablas (+25 XP).",
        tone: "border-sky-500/70 bg-sky-950/60",
      };
    }
    if (gameRow.result_reason === "resign") {
      return iWon
        ? {
            title: `🏳️ ¡${opponentName} se rindió!`,
            subtitle: `La partida finalizó porque ${opponentName} abandonó. ¡Ganaste la partida (+40 XP) 🏆!`,
            tone: "border-emerald-500 bg-emerald-950/80",
          }
        : {
            title: "🏳️ Te rendiste",
            subtitle: `La partida finalizó por rendición. Ganó ${opponentName}. ¡A por la revancha!`,
            tone: "border-rose-500/70 bg-rose-950/70",
          };
    }
    return iWon
      ? {
          title: "🏆 ¡JAQUE MATE! Ganaste",
          subtitle: `Venciste a ${opponentName} por Jaque Mate (+50 XP).`,
          tone: "border-emerald-500 bg-emerald-950/80",
        }
      : {
          title: "♟️ Jaque Mate",
          subtitle: `${opponentName} ganó la partida por Jaque Mate. ¡Buena partida!`,
          tone: "border-amber-500/70 bg-amber-950/60",
        };
  })();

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

      {/* Incoming Draw Offer Banner */}
      {gameRow.status === "active" &&
        gameRow.draw_offer_by &&
        gameRow.draw_offer_by !== profile.id && (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-sky-950/90 border-2 border-sky-400 p-4 space-y-3 shadow-lg">
            <p className="text-base font-extrabold text-sky-100 text-center">
              🤝 ¡{opponentName} te ofrece Tablas (Empate)!
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDrawAction("accept")}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
              >
                Aceptar empate
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDrawAction("decline")}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm"
              >
                Seguir jugando
              </button>
            </div>
          </div>
        )}

      {/* Outgoing Draw Offer indicator */}
      {gameRow.status === "active" && gameRow.draw_offer_by === profile.id && (
        <div className="max-w-[440px] mx-auto rounded-xl bg-sky-950/50 border border-sky-500/40 px-3.5 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-sky-200">
            🤝 Oferta de tablas enviada a {opponentName}...
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleDrawAction("decline")}
            className="text-xs font-extrabold text-slate-300 underline"
          >
            Cancelar
          </button>
        </div>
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
      {gameRow.status === "finished" && endSummary ? (
        <div className={`rounded-2xl border-2 p-4 text-center space-y-3 ${endSummary.tone}`}>
          <p className="text-lg font-extrabold text-white">{endSummary.title}</p>
          <p className="text-sm text-slate-100 leading-relaxed">{endSummary.subtitle}</p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link
              href={`/revisar/${gameRow.id}`}
              className="px-5 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
            >
              🔍 Revisar jugadas y errores
            </Link>
            <Link
              href="/online"
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
            >
              Volver al Lobby
            </Link>
          </div>
        </div>
      ) : confirmResign ? (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-rose-950/80 border-2 border-rose-500 p-3.5 text-center space-y-2.5">
          <p className="text-sm font-extrabold text-rose-100">
            ¿Seguro que querés rendirte? Le avisaremos a {opponentName}.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmResign(false)}
              className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold"
            >
              Seguir jugando
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResign}
              className="flex-1 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-extrabold"
            >
              Sí, rendirme
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 max-w-[440px] mx-auto">
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200"
          >
            <FlipVertical2 className="w-4 h-4" /> Girar
          </button>
          <button
            type="button"
            disabled={submitting || gameRow.draw_offer_by === profile.id}
            onClick={() => handleDrawAction("offer")}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-sky-950/60 border border-sky-500/40 text-sm font-bold text-sky-200 disabled:opacity-50"
          >
            <Handshake className="w-4 h-4" /> Tablas
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmResign(true)}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-sm font-bold text-rose-300"
          >
            <Flag className="w-4 h-4" /> Rendirse
          </button>
        </div>
      )}

      {/* Modal Notification when game finishes live (e.g. opponent just resigned!) */}
      {showEndModal && endSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-5">
          <div className={`w-full max-w-sm rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl ${endSummary.tone}`}>
            <p className="text-2xl font-extrabold text-white">{endSummary.title}</p>
            <p className="text-base text-slate-100 leading-relaxed">{endSummary.subtitle}</p>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                href={`/revisar/${gameRow.id}`}
                className="w-full py-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-base"
              >
                🔍 Revisar jugadas y errores
              </Link>
              <Link
                href="/online"
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base"
              >
                Volver al Lobby Familiar
              </Link>
              <button
                type="button"
                onClick={() => setShowEndModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-200 font-bold text-sm"
              >
                Ver tablero final y planilla
              </button>
            </div>
          </div>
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
