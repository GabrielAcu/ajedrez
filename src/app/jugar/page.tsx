"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Chess, Color, PieceSymbol, Square } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { CoachBanner } from "@/components/CoachBanner";
import {
  analyzeMove,
  BotLevel,
  CoachFeedback,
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
} from "lucide-react";
import Link from "next/link";

type PlayMode = "bot" | "local2p";

export default function PlayPracticePage() {
  const { addCloudXp } = useAuth();

  const [playMode, setPlayMode] = useState<PlayMode>("bot");
  const [botLevel, setBotLevel] = useState<BotLevel>("principiante");
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [orientation, setOrientation] = useState<Color>("w");

  const [fen, setFen] = useState(() => new Chess().fen());
  const [historyFens, setHistoryFens] = useState<string[]>([new Chess().fen()]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  // Blunder shield pending state
  const [pendingBlunder, setPendingBlunder] = useState<{
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
    feedback: CoachFeedback;
  } | null>(null);

  const [blundersAvoided, setBlundersAvoided] = useState(0);
  const [blundersMade, setBlundersMade] = useState(0);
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

  const triggerBotMove = useCallback(
    (currentFen: string, level: BotLevel) => {
      const checkGame = new Chess(currentFen);
      if (checkGame.isGameOver()) return;
      setBotThinking(true);
      botTimeoutRef.current = setTimeout(() => {
        const best = getBestBotMove(currentFen, level);
        if (best) {
          const next = new Chess(currentFen);
          next.move(best);
          const nextFen = next.fen();
          setFen(nextFen);
          setHistoryFens((prev) => [...prev, nextFen]);
          setLastMove({ from: best.from, to: best.to });
        }
        setBotThinking(false);
      }, 450);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, []);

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
      setFen(nextFen);
      setHistoryFens((prev) => [...prev, nextFen]);
      setLastMove({ from: move.from, to: move.to });
      setPendingBlunder(null);

      if (coachEnabled && precomputedFeedback) {
        setFeedback(precomputedFeedback);
        if (precomputedFeedback.severity === "blunder") {
          setBlundersMade((c) => c + 1);
          recordMistake(precomputedFeedback);
        }
      }

      // Check game end rewards
      if (sim.isCheckmate()) {
        const playerWon = playMode === "bot" && move.color === "w";
        const prog = loadLocalProgress();
        prog.gamesPlayed += 1;
        if (playerWon) prog.gamesWon += 1;
        const updated = addXpAndTouchStreak(prog, playerWon ? 40 : 15);
        saveLocalProgress(updated);
        addCloudXp(playerWon ? 40 : 15);
        return;
      }

      if (playMode === "bot" && sim.turn() === "b" && !sim.isGameOver()) {
        triggerBotMove(nextFen, botLevel);
      }
    },
    [fen, coachEnabled, playMode, botLevel, triggerBotMove, recordMistake, addCloudXp]
  );

  const handlePlayerMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (botThinking || isGameOver || pendingBlunder) return;

    const sim = new Chess(fen);
    const move = sim.move({ from, to, promotion: promotion || "q" });
    if (!move) return;

    const fb = analyzeMove(fen, move, sim.fen());

    // Blunder shield! Stop the player before committing a big mistake
    if (coachEnabled && fb.severity === "blunder") {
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
    // In bot mode, undo 2 plies (bot + player) so it's player's turn again
    const stepsBack = playMode === "bot" && historyFens.length >= 3 && turn === "w" ? 2 : 1;
    const nextHistory = historyFens.slice(0, historyFens.length - stepsBack);
    setHistoryFens(nextHistory);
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
    setLastMove(null);
    setFeedback(null);
    setBlundersAvoided(0);
    setBlundersMade(0);
  };

  return (
    <div className="space-y-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white py-1.5 px-2.5 rounded-xl bg-slate-900 border border-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> Inicio
        </Link>

        <button
          type="button"
          onClick={() => {
            setCoachEnabled((v) => !v);
            setPendingBlunder(null);
          }}
          className={`inline-flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-xl border transition ${
            coachEnabled
              ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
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

      {/* Mode & Bot Level Selector */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setPlayMode("bot");
            handleReset();
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition ${
            playMode === "bot"
              ? "bg-emerald-600 text-white border-emerald-500"
              : "bg-slate-900 text-slate-400 border-slate-800"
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
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition ${
            playMode === "local2p"
              ? "bg-sky-600 text-white border-sky-500"
              : "bg-slate-900 text-slate-400 border-slate-800"
          }`}
        >
          <Users className="w-4 h-4" /> 2 en este celu
        </button>
      </div>

      {playMode === "bot" && (
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "principiante", label: "🌱 Principiante" },
              { id: "intermedio", label: "⚡ Intermedio" },
              { id: "desafio", label: "🔥 Desafío" },
            ] as { id: BotLevel; label: string }[]
          ).map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => {
                setBotLevel(lvl.id);
                handleReset();
              }}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition ${
                botLevel === lvl.id
                  ? "bg-slate-800 text-emerald-300 border-emerald-500/60"
                  : "bg-slate-900/60 text-slate-400 border-slate-800"
              }`}
            >
              {lvl.label}
            </button>
          ))}
        </div>
      )}

      {/* Status Bar */}
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900 border border-slate-800">
        <span className="text-xs font-bold text-white">{statusText}</span>
        {coachEnabled && (
          <span className="text-[11px] font-semibold text-emerald-400">
            🛡️ Errores evitados: {blundersAvoided}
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
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 disabled:opacity-40 active:scale-95 transition"
        >
          <RotateCcw className="w-4 h-4" /> Deshacer
        </button>
        <button
          type="button"
          onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 active:scale-95 transition"
        >
          <FlipVertical2 className="w-4 h-4" /> Girar
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 active:scale-95 transition"
        >
          <RefreshCw className="w-4 h-4" /> Reiniciar
        </button>
      </div>

      {/* Post-game quick summary */}
      {isGameOver && (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border border-emerald-500/50 p-4 text-center space-y-2">
          <p className="text-base font-extrabold text-white">{statusText}</p>
          <p className="text-xs text-slate-300">
            Errores evitados gracias al Coach: <strong className="text-emerald-400">{blundersAvoided}</strong> · Errores cometidos: <strong className="text-rose-400">{blundersMade}</strong>
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
          >
            Jugar otra partida
          </button>
        </div>
      )}
    </div>
  );
}
