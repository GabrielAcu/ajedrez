"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Chess, Color, PieceSymbol, Square } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachBanner } from "@/components/CoachBanner";
import { NotationSheet } from "@/components/NotationSheet";
import { GameReviewPanel } from "@/components/GameReviewPanel";
import {
  analyzeVerboseMoves,
  saveLocalGameRecord,
  SavedGameRecord,
} from "@/lib/game-review";
import {
  isSoundEnabled,
  playChessMoveSound,
  playErrorSound,
  setSoundEnabled,
} from "@/lib/chess-sounds";
import {
  analyzeMove,
  BotLevel,
  CoachFeedback,
  CoachSeverity,
  getBestBotMove,
} from "@/lib/chess-coach";
import {
  addXpAndTouchStreak,
  loadLocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  Bot,
  FlipVertical2,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Users,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";

type PlayMode = "bot" | "local2p";

const EMPTY_COUNTS: Record<CoachSeverity, number> = {
  brilliant: 0,
  excellent: 0,
  good: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
};

export default function PlayPracticePage() {
  const router = useRouter();
  const { profile, addCloudXp } = useAuth();
  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const [savingGame, setSavingGame] = useState(false);
  const [showInlineReview, setShowInlineReview] = useState(false);

  const [playMode, setPlayMode] = useState<PlayMode>("bot");
  const [botLevel, setBotLevel] = useState<BotLevel>("principiante");
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [orientation, setOrientation] = useState<Color>("w");

  const [fen, setFen] = useState(() => new Chess().fen());
  const [historyFens, setHistoryFens] = useState<string[]>([new Chess().fen()]);
  const [historySans, setHistorySans] = useState<string[]>([]);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  const [pendingBlunder, setPendingBlunder] = useState<{
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
    feedback: CoachFeedback;
  } | null>(null);

  const [blundersAvoided, setBlundersAvoided] = useState(0);
  const [moveCounts, setMoveCounts] = useState<Record<CoachSeverity, number>>(EMPTY_COUNTS);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const game = new Chess(fen);
  const isGameOver = game.isGameOver();
  const turn = game.turn();

  const statusText = (() => {
    if (game.isCheckmate()) {
      const winner = turn === "w" ? "Negras" : "Blancas";
      return `🏆 ¡Jaque Mate! Ganaron las ${winner}`;
    }
    if (game.isDraw()) return "🤝 Empate (Tablas)";
    if (botThinking) return "🤖 El Bot está pensando...";
    return turn === "w" ? "Turno de Blancas" : "Turno de Negras";
  })();

  const triggerBotMove = useCallback((currentFen: string, level: BotLevel) => {
    const checkGame = new Chess(currentFen);
    if (checkGame.isGameOver()) return;
    setBotThinking(true);
    botTimeoutRef.current = setTimeout(() => {
      const best = getBestBotMove(currentFen, level);
      if (best) {
        const next = new Chess(currentFen);
        const mv = next.move(best);
        const nextFen = next.fen();
        playChessMoveSound({
          captured: Boolean(mv.captured),
          isCheck: next.isCheck(),
          isCheckmate: next.isCheckmate(),
          isCastle: mv.flags.includes("k") || mv.flags.includes("q"),
        });
        setFen(nextFen);
        setHistoryFens((prev) => [...prev, nextFen]);
        setHistorySans((prev) => [...prev, mv.san]);
        setLastMove({ from: best.from, to: best.to });
      }
      setBotThinking(false);
    }, 450);
  }, []);

  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, []);

  const reviewedMoves = useMemo(
    () => analyzeVerboseMoves(historySans),
    [historySans]
  );

  const persistCurrentGame = useCallback(
    async (
      sans: string[],
      result: "win" | "loss" | "draw",
      resultReason: string
    ): Promise<string | null> => {
      if (sans.length === 0) return null;
      const pgnBuilder = new Chess();
      for (const s of sans) pgnBuilder.move(s);
      const pgn = pgnBuilder.pgn();

      const botLabel =
        botLevel === "principiante"
          ? "Bot Fácil"
          : botLevel === "intermedio"
          ? "Bot Medio"
          : "Bot Difícil";
      const opponentName = playMode === "bot" ? botLabel : "2 Jugadores";
      const source = playMode === "bot" ? "bot" : "local";

      let finalId = `local-${Date.now()}`;
      if (profile) {
        try {
          const res = await fetch("/api/history", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              source,
              opponentName,
              playerColor: "w",
              result,
              resultReason,
              pgn,
              movesCount: sans.length,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.id) finalId = data.id;
          }
        } catch {
          // fallback to local id
        }
      }

      const rec: SavedGameRecord = {
        id: finalId,
        source,
        opponentName,
        opponentEmoji: source === "bot" ? "🤖" : "👥",
        playerColor: "w",
        result,
        resultReason,
        pgn,
        movesCount: sans.length,
        createdAt: new Date().toISOString(),
      };
      saveLocalGameRecord(rec);
      setSavedGameId(finalId);
      return finalId;
    },
    [botLevel, playMode, profile]
  );

  // Auto-save whenever a Bot or 2-player game finishes (including if the Bot checkmates!)
  useEffect(() => {
    if (!isGameOver || savedGameId || historySans.length === 0) return;
    const g = new Chess(fen);
    let result: "win" | "loss" | "draw" = "draw";
    let reason = "draw";
    if (g.isCheckmate()) {
      reason = "checkmate";
      result = g.turn() === "b" ? "win" : "loss";
    }
    persistCurrentGame(historySans, result, reason);
  }, [isGameOver, savedGameId, historySans, fen, persistCurrentGame]);

  const recordMistake = useCallback((fb: CoachFeedback) => {
    if (fb.category === "none") return;
    const prog = loadLocalProgress();
    prog.mistakes[fb.category] = (prog.mistakes[fb.category] || 0) + 1;
    saveLocalProgress(prog);
  }, []);

  const commitMove = useCallback(
    (
      from: Square,
      to: Square,
      promotion: PieceSymbol | undefined,
      precomputedFeedback: CoachFeedback | null
    ) => {
      const sim = new Chess(fen);
      const move = sim.move({ from, to, promotion: promotion || "q" });
      if (!move) return;

      const nextFen = sim.fen();
      playChessMoveSound({
        captured: Boolean(move.captured),
        isCheck: sim.isCheck(),
        isCheckmate: sim.isCheckmate(),
        isCastle: move.flags.includes("k") || move.flags.includes("q"),
      });
      setFen(nextFen);
      setHistoryFens((prev) => [...prev, nextFen]);
      setHistorySans((prev) => [...prev, move.san]);
      setLastMove({ from: move.from, to: move.to });
      setPendingBlunder(null);

      if (coachEnabled && precomputedFeedback) {
        setFeedback(precomputedFeedback);
        setMoveCounts((prev) => ({
          ...prev,
          [precomputedFeedback.severity]: prev[precomputedFeedback.severity] + 1,
        }));
        if (
          precomputedFeedback.severity === "blunder" ||
          precomputedFeedback.severity === "mistake"
        ) {
          recordMistake(precomputedFeedback);
        }
      }

      if (sim.isCheckmate()) {
        const updatedSans = [...historySans, move.san];
        const playerWon = playMode === "bot" && move.color === "w";
        const prog = loadLocalProgress();
        prog.gamesPlayed += 1;
        if (playerWon) prog.gamesWon += 1;
        const updated = addXpAndTouchStreak(prog, playerWon ? 40 : 15);
        saveLocalProgress(updated);
        addCloudXp(playerWon ? 40 : 15);
        persistCurrentGame(updatedSans, playerWon ? "win" : "loss", "checkmate");
        return;
      }

      if (sim.isDraw()) {
        const updatedSans = [...historySans, move.san];
        persistCurrentGame(updatedSans, "draw", "draw");
        return;
      }

      if (playMode === "bot" && sim.turn() === "b" && !sim.isGameOver()) {
        triggerBotMove(nextFen, botLevel);
      }
    },
    [
      fen,
      historySans,
      coachEnabled,
      playMode,
      botLevel,
      triggerBotMove,
      recordMistake,
      addCloudXp,
      persistCurrentGame,
    ]
  );

  const handlePlayerMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (botThinking || isGameOver || pendingBlunder) return;

    const sim = new Chess(fen);
    const move = sim.move({ from, to, promotion: promotion || "q" });
    if (!move) return;

    const fb = analyzeMove(fen, move, sim.fen());

    if (coachEnabled && fb.severity === "blunder") {
      playErrorSound();
      setPendingBlunder({ from, to, promotion, feedback: fb });
      return;
    }

    commitMove(from, to, promotion, fb);
  };

  const handleUndo = () => {
    if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    setBotThinking(false);
    setPendingBlunder(null);

    if (historyFens.length <= 1) return;
    const stepsBack = playMode === "bot" && historyFens.length >= 3 && turn === "w" ? 2 : 1;
    const nextHistory = historyFens.slice(0, historyFens.length - stepsBack);
    setHistoryFens(nextHistory);
    setHistorySans((prev) => prev.slice(0, Math.max(0, prev.length - stepsBack)));
    setFen(nextHistory[nextHistory.length - 1]);
    setLastMove(null);
    setFeedback(null);
  };

  const handleReset = () => {
    if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    setBotThinking(false);
    setPendingBlunder(null);
    const initial = new Chess().fen();
    setFen(initial);
    setHistoryFens([initial]);
    setHistorySans([]);
    setLastMove(null);
    setFeedback(null);
    setBlundersAvoided(0);
    setMoveCounts(EMPTY_COUNTS);
    setSavedGameId(null);
    setShowInlineReview(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 hover:text-white py-2 px-3 rounded-xl bg-slate-900 border border-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> Inicio
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              setSoundEnabled(next);
            }}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200"
            aria-label={soundOn ? "Silenciar sonidos" : "Activar sonidos"}
          >
            {soundOn ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-500" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setCoachEnabled((v) => !v);
              setPendingBlunder(null);
            }}
            className={`inline-flex items-center gap-1.5 text-sm font-extrabold py-2 px-3.5 rounded-xl border transition ${
              coachEnabled
                ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300"
                : "bg-slate-900 border-slate-700 text-slate-400"
            }`}
          >
            {coachEnabled ? (
              <>
                <ShieldCheck className="w-4 h-4" /> Coach ON
              </>
            ) : (
              <>
                <ShieldOff className="w-4 h-4" /> Coach OFF
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setPlayMode("bot");
            handleReset();
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-extrabold border transition ${
            playMode === "bot"
              ? "bg-emerald-600 text-white border-emerald-500"
              : "bg-slate-900 text-slate-300 border-slate-800"
          }`}
        >
          <Bot className="w-4 h-4" /> Contra Bot
        </button>
        <button
          type="button"
          onClick={() => {
            setPlayMode("local2p");
            handleReset();
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-extrabold border transition ${
            playMode === "local2p"
              ? "bg-sky-600 text-white border-sky-500"
              : "bg-slate-900 text-slate-300 border-slate-800"
          }`}
        >
          <Users className="w-4 h-4" /> 2 en este celu
        </button>
      </div>

      {playMode === "bot" && (
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "principiante", label: "🌱 Fácil" },
              { id: "intermedio", label: "⚡ Medio" },
              { id: "desafio", label: "🔥 Difícil" },
            ] as { id: BotLevel; label: string }[]
          ).map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => {
                setBotLevel(lvl.id);
                handleReset();
              }}
              className={`py-2 px-2 rounded-xl text-sm font-bold border transition ${
                botLevel === lvl.id
                  ? "bg-slate-800 text-emerald-300 border-emerald-500/70"
                  : "bg-slate-900/60 text-slate-300 border-slate-800"
              }`}
            >
              {lvl.label}
            </button>
          ))}
        </div>
      )}

      {/* Status Bar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800">
        <span className="text-sm font-extrabold text-white">{statusText}</span>
        {coachEnabled && (
          <span className="text-xs font-extrabold text-emerald-400">
            🛡️ Evitados: {blundersAvoided}
          </span>
        )}
      </div>

      {/* Live Coach Feedback or Blunder Shield */}
      {coachEnabled && (
        <CoachBanner
          feedback={feedback}
          pendingBlunder={
            pendingBlunder
              ? {
                  feedback: pendingBlunder.feedback,
                  onUndo: () => {
                    setPendingBlunder(null);
                    setBlundersAvoided((c) => c + 1);
                  },
                  onConfirmAnyway: () => {
                    commitMove(
                      pendingBlunder.from,
                      pendingBlunder.to,
                      pendingBlunder.promotion,
                      pendingBlunder.feedback
                    );
                  },
                }
              : null
          }
        />
      )}

      {/* Chess Board */}
      <ChessBoard
        fen={fen}
        orientation={orientation}
        interactive={!botThinking && !isGameOver && !pendingBlunder}
        allowedColor={playMode === "bot" ? "w" : "both"}
        lastMove={lastMove}
        dangerSquare={pendingBlunder?.feedback.dangerSquare ?? feedback?.dangerSquare ?? null}
        onMove={handlePlayerMove}
      />

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-2 max-w-[440px] mx-auto">
        <button
          type="button"
          onClick={handleUndo}
          disabled={historyFens.length <= 1}
          className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200 disabled:opacity-40 active:scale-95 transition"
        >
          <RotateCcw className="w-4 h-4" /> Atrás
        </button>
        <button
          type="button"
          onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
          className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200 active:scale-95 transition"
        >
          <FlipVertical2 className="w-4 h-4" /> Girar
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200 active:scale-95 transition"
        >
          <RefreshCw className="w-4 h-4" /> Nueva
        </button>
      </div>

      {/* Post-game quick summary */}
      {isGameOver && (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border-2 border-emerald-500/60 p-4 text-center space-y-2.5">
          <p className="text-lg font-extrabold text-white">{statusText}</p>
          <p className="text-sm text-slate-200">
            Partida guardada en tu perfil. Errores evitados:{" "}
            <strong className="text-emerald-400">{blundersAvoided}</strong> · Pésimos:{" "}
            <strong className="text-rose-400">{moveCounts.blunder}</strong>
          </p>
          <div className="flex gap-2 justify-center pt-1">
            {savedGameId && (
              <Link
                href={`/revisar/${savedGameId}`}
                className="px-4 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm"
              >
                🔍 Revisar errores
              </Link>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
            >
              Jugar otra
            </button>
          </div>
        </div>
      )}

      {/* Save & Review button even mid-game */}
      {historySans.length >= 2 && !isGameOver && (
        <div className="max-w-[440px] mx-auto flex gap-2">
          <button
            type="button"
            onClick={() => setShowInlineReview((v) => !v)}
            className="flex-1 py-2.5 rounded-xl bg-slate-900 border border-sky-500/40 text-sky-300 text-sm font-extrabold"
          >
            {showInlineReview ? "Ocultar análisis" : "🔍 Ver jugadas buenas/malas"}
          </button>
          <button
            type="button"
            disabled={savingGame}
            onClick={async () => {
              setSavingGame(true);
              const id = await persistCurrentGame(historySans, "draw", "saved");
              setSavingGame(false);
              if (id) router.push(`/revisar/${id}`);
            }}
            className="py-2.5 px-4 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-sm font-extrabold"
          >
            {savingGame ? "Guardando..." : "💾 Guardar"}
          </button>
        </div>
      )}

      {/* Interactive Review Panel (clickable Brillante / Excelente / Malo / Pésimo!) */}
      {(showInlineReview || isGameOver) && reviewedMoves.length > 0 && (
        <GameReviewPanel
          moves={reviewedMoves}
          orientation={orientation}
          defaultFilterColor={playMode === "bot" ? "w" : "both"}
        />
      )}

      {/* Live Spanish Tournament Notation Sheet */}
      <NotationSheet englishMoves={historySans} />

      {/* Quick clickable summary shortcut when inline review is closed */}
      {coachEnabled && !showInlineReview && !isGameOver && (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border border-slate-800 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Resumen de tus jugadas (tocá para ver)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInlineReview(true)}
            className="w-full grid grid-cols-3 gap-2 text-center"
          >
            <div className="rounded-xl bg-cyan-950/60 border border-cyan-500/40 p-2">
              <p className="text-base font-black text-cyan-300">{moveCounts.brilliant}</p>
              <p className="text-xs font-bold text-cyan-200">!! Brillante</p>
            </div>
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/40 p-2">
              <p className="text-base font-black text-emerald-300">{moveCounts.excellent}</p>
              <p className="text-xs font-bold text-emerald-200">! Excelente</p>
            </div>
            <div className="rounded-xl bg-teal-950/60 border border-teal-500/40 p-2">
              <p className="text-base font-black text-teal-300">{moveCounts.good}</p>
              <p className="text-xs font-bold text-teal-200">✓ Bueno</p>
            </div>
            <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 p-2">
              <p className="text-base font-black text-amber-300">{moveCounts.inaccuracy}</p>
              <p className="text-xs font-bold text-amber-200">?! Impreciso</p>
            </div>
            <div className="rounded-xl bg-orange-950/60 border border-orange-500/40 p-2">
              <p className="text-base font-black text-orange-300">{moveCounts.mistake}</p>
              <p className="text-xs font-bold text-orange-200">? Malo</p>
            </div>
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-2">
              <p className="text-base font-black text-rose-300">{moveCounts.blunder}</p>
              <p className="text-xs font-bold text-rose-200">?? Pésimo</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
