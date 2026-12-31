"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  isSoundEnabled,
  playChessMoveSound,
  playErrorSound,
  playGameEndSound,
  setSoundEnabled,
} from "@/lib/chess-sounds";
import {
  ArrowLeft,
  ClipboardList,
  Flag,
  FlipVertical2,
  Handshake,
  List,
  Settings,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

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
  const submittingRef = useRef(false);
  const [soundOn, setSoundOn] = useState(true);

  const [confirmResign, setConfirmResign] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showNotationModal, setShowNotationModal] = useState(false);

  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [pendingBlunder, setPendingBlunder] = useState<{
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
    feedback: CoachFeedback;
  } | null>(null);

  const [whiteClock, setWhiteClock] = useState(0);
  const [blackClock, setBlackClock] = useState(0);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  const fetchGame = useCallback(async () => {
    if (!gameId || submittingRef.current) return;
    try {
      const res = await fetch(`/api/games/${gameId}`, { cache: "no-store" });
      if (!res.ok || submittingRef.current) return;
      const data = await res.json();
      const g = data.game as OnlineGame;
      setGameRow((prev) => {
        if (!prev || prev.fen !== g.fen || prev.status !== g.status || prev.draw_offer_by !== g.draw_offer_by) {
          if (prev && prev.status === "active" && g.status === "finished") {
            playGameEndSound();
            setShowEndModal(true);
            refreshProfile();
          } else if (prev && prev.fen !== g.fen) {
            playChessMoveSound({});
          }
          setWhiteClock(g.white_time_ms);
          setBlackClock(g.black_time_ms);
          return g;
        }
        return prev;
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
  }, [gameId, profile, orientationInitialized, refreshProfile]);

  useEffect(() => {
    fetchGame();
  }, [fetchGame]);

  const fetchGameRef = useRef(fetchGame);
  fetchGameRef.current = fetchGame;

  // Fast 1.2s stable polling while game is active (never resets timer on every move)
  const isActive = gameRow?.status === "active";
  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => {
      fetchGameRef.current();
    }, 1200);
    return () => clearInterval(id);
  }, [isActive]);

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
      <div className="fixed inset-0 bg-slate-950 flex items-center justify-center text-base text-slate-400">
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
    if (!myColor || submittingRef.current) return;

    // 1. Optimistic UI: update the board IMMEDIATELY in 0ms!
    const previousRow = gameRow;
    const sim = new Chess(gameRow.fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    submittingRef.current = true;
    setSubmitting(true);
    setPendingBlunder(null);
    if (gameRow.coach_enabled && fb) setFeedback(fb);

    const optimisticStatus =
      sim.isCheckmate() || sim.isDraw() ? "finished" : "active";
    const optimisticWinner = sim.isCheckmate() ? profile.id : null;
    const optimisticReason = sim.isCheckmate()
      ? "checkmate"
      : sim.isDraw()
      ? "draw"
      : null;

    setGameRow({
      ...gameRow,
      fen: sim.fen(),
      pgn: sim.pgn(),
      last_move_from: mv.from,
      last_move_to: mv.to,
      turn: sim.turn(),
      white_time_ms: whiteClock,
      black_time_ms: blackClock,
      draw_offer_by: null,
      status: optimisticStatus,
      winner_id: optimisticWinner,
      result_reason: optimisticReason,
    });

    if (optimisticStatus === "finished") {
      setShowEndModal(true);
    }

    // 2. Persist to Neon Postgres in background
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
          setShowEndModal(true);
          refreshProfile();
        }
      } else {
        // Revert if server rejected
        setGameRow(previousRow);
      }
    } catch {
      setGameRow(previousRow);
    } finally {
      submittingRef.current = false;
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
    if (
      !gameRow.winner_id ||
      gameRow.result_reason === "draw" ||
      gameRow.result_reason === "draw_agreed"
    ) {
      return {
        title: "🤝 ¡Partida empatada!",
        subtitle:
          gameRow.result_reason === "draw_agreed"
            ? `Acordaron tablas con ${opponentName} (+25 XP para cada uno).`
            : "La partida finalizó en tablas (+25 XP).",
        tone: "border-sky-500/70 bg-sky-950/80",
      };
    }
    if (gameRow.result_reason === "resign") {
      return iWon
        ? {
            title: `🏳️ ¡${opponentName} se rindió!`,
            subtitle: `La partida finalizó porque ${opponentName} abandonó. ¡Ganaste (+40 XP) 🏆!`,
            tone: "border-emerald-500 bg-emerald-950/85",
          }
        : {
            title: "🏳️ Te rendiste",
            subtitle: `La partida finalizó por rendición. Ganó ${opponentName}.`,
            tone: "border-rose-500/70 bg-rose-950/80",
          };
    }
    return iWon
      ? {
          title: "🏆 ¡JAQUE MATE! Ganaste",
          subtitle: `Venciste a ${opponentName} por Jaque Mate (+50 XP).`,
          tone: "border-emerald-500 bg-emerald-950/85",
        }
      : {
          title: "♟️ Jaque Mate",
          subtitle: `${opponentName} ganó la partida por Jaque Mate.`,
          tone: "border-amber-500/70 bg-amber-950/80",
        };
  })();

  const topProfile = orientation === "w" ? blackProfile : whiteProfile;
  const bottomProfile = orientation === "w" ? whiteProfile : blackProfile;
  const topClock = orientation === "w" ? blackClock : whiteClock;
  const bottomClock = orientation === "w" ? whiteClock : blackClock;
  const topTurn = orientation === "w" ? gameRow.turn === "b" : gameRow.turn === "w";
  const bottomTurn = orientation === "w" ? gameRow.turn === "w" : gameRow.turn === "b";

  const englishMoves = (() => {
    if (!gameRow.pgn) return [];
    try {
      const pgnGame = new Chess();
      pgnGame.loadPgn(gameRow.pgn);
      return pgnGame.history();
    } catch {
      return [];
    }
  })();

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950">
      {/* Minimal Top Bar */}
      <header className="h-13 px-3 flex items-center justify-between border-b border-slate-900 shrink-0">
        <Link
          href="/online"
          className="p-2 -ml-1 text-slate-300 hover:text-white rounded-xl"
          aria-label="Volver al lobby"
        >
          <ArrowLeft className="w-6 h-6" />
        </Link>

        <span className="text-sm font-extrabold text-white flex items-center gap-1.5">
          {gameRow.coach_enabled ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Práctica Online
            </>
          ) : (
            "🏆 Torneo Familiar"
          )}
        </span>

        <button
          type="button"
          onClick={() => setShowOptions(true)}
          className="p-2 -mr-1 text-slate-300 hover:text-white rounded-xl"
          aria-label="Opciones"
        >
          <Settings className="w-6 h-6" />
        </button>
      </header>

      {/* Main Centered Play Area */}
      <div className="flex-1 flex flex-col justify-center overflow-y-auto py-2 gap-2.5">
        {/* Top Opponent Strip */}
        <div className="px-3 max-w-[520px] w-full mx-auto space-y-2">
          <div
            className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
              topTurn && gameRow.status === "active"
                ? "bg-emerald-950/40 border-emerald-500/60"
                : "bg-slate-900/90 border-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{topProfile?.avatar_emoji || "♟️"}</span>
              <span className="text-base font-extrabold text-white">
                {topProfile?.display_name || "Rival"}
              </span>
            </div>
            {gameRow.time_control_minutes > 0 && (
              <span className="font-mono text-base font-black text-white bg-slate-950 px-3 py-1 rounded-lg">
                {formatClock(topClock)}
              </span>
            )}
          </div>

          {/* Incoming Draw Offer */}
          {gameRow.status === "active" &&
            gameRow.draw_offer_by &&
            gameRow.draw_offer_by !== profile.id && (
              <div className="rounded-2xl bg-sky-950/90 border-2 border-sky-400 p-3.5 space-y-2.5">
                <p className="text-sm font-extrabold text-sky-100 text-center">
                  🤝 ¡{opponentName} te ofrece Tablas!
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDrawAction("accept")}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
                  >
                    Aceptar
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDrawAction("decline")}
                    className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm"
                  >
                    Rechazar
                  </button>
                </div>
              </div>
            )}

          {gameRow.status === "active" && gameRow.draw_offer_by === profile.id && (
            <div className="rounded-xl bg-sky-950/50 border border-sky-500/40 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-sky-200">
                🤝 Oferta de tablas enviada...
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

          {/* Coach banner only when active & speaking */}
          {gameRow.coach_enabled && (pendingBlunder || feedback) && (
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
        </div>

        {/* Edge-to-Edge ChessBoard */}
        <ChessBoard
          fen={gameRow.fen}
          orientation={orientation}
          edgeToEdge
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

        {/* Bottom Player Strip */}
        <div className="px-3 max-w-[520px] w-full mx-auto">
          <div
            className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
              bottomTurn && gameRow.status === "active"
                ? "bg-emerald-950/40 border-emerald-500/60"
                : "bg-slate-900/90 border-slate-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{bottomProfile?.avatar_emoji || "♟️"}</span>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-white">
                  {bottomProfile?.display_name || "Vos"}
                </span>
                {isMyTurn && (
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                    TU TURNO
                  </span>
                )}
              </div>
            </div>
            {gameRow.time_control_minutes > 0 && (
              <span className="font-mono text-base font-black text-white bg-slate-950 px-3 py-1 rounded-lg">
                {formatClock(bottomClock)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated 4-Button In-Game Bottom Bar */}
      <footer className="bg-slate-900/95 border-t border-slate-800 pb-safe shrink-0">
        {gameRow.status === "finished" ? (
          <div className="max-w-lg mx-auto grid grid-cols-2 gap-2 p-3">
            <Link
              href={`/revisar/${gameRow.id}`}
              className="py-3 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm text-center"
            >
              🔍 Revisar jugadas
            </Link>
            <Link
              href="/online"
              className="py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm text-center"
            >
              Volver al Lobby
            </Link>
          </div>
        ) : (
          <div className="max-w-lg mx-auto grid grid-cols-4 h-[70px]">
            <button
              type="button"
              onClick={() => setShowOptions(true)}
              className="flex flex-col items-center justify-center gap-1 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <List className="w-6 h-6" />
              <span className="text-xs font-bold">Opciones</span>
            </button>

            <button
              type="button"
              disabled={submitting || gameRow.draw_offer_by === profile.id}
              onClick={() => handleDrawAction("offer")}
              className="flex flex-col items-center justify-center gap-1 text-sky-300 hover:text-sky-200 disabled:opacity-40 active:scale-95 transition"
            >
              <Handshake className="w-6 h-6" />
              <span className="text-xs font-bold">Tablas</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmResign(true)}
              className="flex flex-col items-center justify-center gap-1 text-rose-300 hover:text-rose-200 disabled:opacity-40 active:scale-95 transition"
            >
              <Flag className="w-6 h-6" />
              <span className="text-xs font-bold">Rendirse</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotationModal(true)}
              className="flex flex-col items-center justify-center gap-1 text-slate-300 hover:text-white active:scale-95 transition"
            >
              <ClipboardList className="w-6 h-6" />
              <span className="text-xs font-bold">Planilla</span>
            </button>
          </div>
        )}
      </footer>

      {/* Options Modal */}
      {showOptions && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">Opciones</h2>
              <button
                type="button"
                onClick={() => setShowOptions(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setOrientation((o) => (o === "w" ? "b" : "w"));
                  setShowOptions(false);
                }}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 text-sm font-bold text-slate-200"
              >
                <FlipVertical2 className="w-5 h-5 text-sky-400" /> Girar tablero
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !soundOn;
                  setSoundOn(next);
                  setSoundEnabled(next);
                }}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 text-sm font-bold text-slate-200"
              >
                {soundOn ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-500" />}
                Sonido {soundOn ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resign Confirmation Modal */}
      {confirmResign && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-rose-950/90 border-2 border-rose-500 p-5 text-center space-y-4">
            <p className="text-base font-extrabold text-rose-100">
              ¿Seguro que querés rendirte? Le avisaremos a {opponentName}.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResign(false)}
                className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-200 text-sm font-bold"
              >
                Seguir jugando
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleResign}
                className="flex-1 py-3 rounded-xl bg-rose-500 text-white text-sm font-extrabold"
              >
                Sí, rendirme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notation Sheet Modal */}
      {showNotationModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowNotationModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold flex items-center gap-1.5"
              >
                <X className="w-4 h-4" /> Cerrar
              </button>
            </div>
            <NotationSheet englishMoves={englishMoves} />
          </div>
        </div>
      )}

      {/* Modal Notification when game finishes live */}
      {showEndModal && endSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-5">
          <div
            className={`w-full max-w-sm rounded-3xl border-2 p-6 text-center space-y-4 shadow-2xl ${endSummary.tone}`}
          >
            <p className="text-2xl font-extrabold text-white">{endSummary.title}</p>
            <p className="text-base text-slate-100 leading-relaxed">
              {endSummary.subtitle}
            </p>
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
                Ver tablero final
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
