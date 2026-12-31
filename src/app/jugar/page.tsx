"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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
  BOT_PROFILES,
  BotLevel,
  CoachFeedback,
  CoachSeverity,
  getBestBotMove,
  getBotProfile,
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
  ClipboardList,
  Clock,
  Flag,
  FlipVertical2,
  Lightbulb,
  List,
  Play,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

type PlayMode = "bot" | "local2p";

interface TimeControlOption {
  id: string;
  label: string;
  minutes: number;
  incrementSec: number;
}

const TIME_CONTROLS: TimeControlOption[] = [
  { id: "none", label: "∞ Sin reloj", minutes: 0, incrementSec: 0 },
  { id: "5+3", label: "⚡ 5+3", minutes: 5, incrementSec: 3 },
  { id: "10+0", label: "⏱️ 10+0", minutes: 10, incrementSec: 0 },
  { id: "10+5", label: "🏆 10+5", minutes: 10, incrementSec: 5 },
  { id: "15+10", label: "🏆 15+10", minutes: 15, incrementSec: 10 },
];

function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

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

  // Setup vs Fullscreen In-Game
  const [gameStarted, setGameStarted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>("bot");
  const [botLevel, setBotLevel] = useState<BotLevel>("elo400");
  const [chosenColor, setChosenColor] = useState<"w" | "b" | "random">("w");
  const [playerColor, setPlayerColor] = useState<Color>("w");
  const [timeControlId, setTimeControlId] = useState<string>("10+5");
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [orientation, setOrientation] = useState<Color>("w");

  // Clocks state
  const activeTc = TIME_CONTROLS.find((t) => t.id === timeControlId) || TIME_CONTROLS[0];
  const [whiteMs, setWhiteMs] = useState(10 * 60 * 1000);
  const [blackMs, setBlackMs] = useState(10 * 60 * 1000);
  const [timeoutWinner, setTimeoutWinner] = useState<Color | null>(null);

  // Board state
  const [fen, setFen] = useState(() => new Chess().fen());
  const [historyFens, setHistoryFens] = useState<string[]>([new Chess().fen()]);
  const [historySans, setHistorySans] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [hintSquares, setHintSquares] = useState<{ from: Square; to: Square } | null>(null);
  const [feedback, setFeedback] = useState<CoachFeedback | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  // Modals & sheets
  const [showOptions, setShowOptions] = useState(false);
  const [showNotationModal, setShowNotationModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [confirmAbort, setConfirmAbort] = useState(false);

  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const [savingGame, setSavingGame] = useState(false);
  const hasSavedRef = useRef(false);

  const [pendingBlunder, setPendingBlunder] = useState<{
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
    feedback: CoachFeedback;
  } | null>(null);

  const [blundersAvoided, setBlundersAvoided] = useState(0);
  const [moveCounts, setMoveCounts] = useState<Record<CoachSeverity, number>>(EMPTY_COUNTS);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, []);

  const game = new Chess(fen);
  const isGameOver = game.isGameOver() || timeoutWinner !== null;
  const turn = game.turn();

  // Live tournament clock ticker
  useEffect(() => {
    if (!gameStarted || isGameOver || activeTc.minutes === 0) return;
    const id = setInterval(() => {
      if (turn === "w") {
        setWhiteMs((ms) => {
          const next = Math.max(0, ms - 250);
          if (next === 0) setTimeoutWinner("b");
          return next;
        });
      } else {
        setBlackMs((ms) => {
          const next = Math.max(0, ms - 250);
          if (next === 0) setTimeoutWinner("w");
          return next;
        });
      }
    }, 250);
    return () => clearInterval(id);
  }, [gameStarted, isGameOver, activeTc.minutes, turn]);

  const activeBot = getBotProfile(botLevel);
  const botTitle = `${activeBot.name} (${activeBot.elo} ELO)`;

  const statusText = (() => {
    if (timeoutWinner) {
      return timeoutWinner === playerColor
        ? "⏱️ ¡Ganaste por tiempo! 🏆"
        : "⏱️ ¡Se acabó tu tiempo!";
    }
    if (game.isCheckmate()) {
      const winner = turn === "w" ? "Negras" : "Blancas";
      return `🏆 ¡Jaque Mate! Ganaron las ${winner}`;
    }
    if (game.isDraw()) return "🤝 Empate (Tablas)";
    if (botThinking) return "🤖 Pensando...";
    return turn === "w" ? "Turno de Blancas" : "Turno de Negras";
  })();

  // Only run full-game review when the Review modal is actually opened (prevents O(N^2) lag during play!)
  const reviewedMoves = useMemo(
    () => (showReviewModal ? analyzeVerboseMoves(historySans) : []),
    [showReviewModal, historySans]
  );

  const persistCurrentGame = useCallback(
    async (
      sans: string[],
      result: "win" | "loss" | "draw",
      resultReason: string
    ): Promise<string | null> => {
      if (sans.length === 0) return null;
      if (hasSavedRef.current) return savedGameId;
      hasSavedRef.current = true;

      const pgnBuilder = new Chess();
      for (const s of sans) pgnBuilder.move(s);
      const pgn = pgnBuilder.pgn();

      const opponentName = playMode === "bot" ? botTitle : "2 Jugadores";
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
              playerColor,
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
        playerColor,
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
    [botTitle, playMode, playerColor, profile, savedGameId]
  );

  // Auto-save ONCE when finished
  useEffect(() => {
    if (!isGameOver || hasSavedRef.current || historySans.length === 0) return;
    const g = new Chess(fen);
    let result: "win" | "loss" | "draw" = "draw";
    let reason = "draw";
    if (timeoutWinner) {
      reason = "timeout";
      result = timeoutWinner === playerColor ? "win" : "loss";
    } else if (g.isCheckmate()) {
      reason = "checkmate";
      const winnerColor: Color = g.turn() === "w" ? "b" : "w";
      result = winnerColor === playerColor ? "win" : "loss";
    }
    persistCurrentGame(historySans, result, reason);
  }, [isGameOver, timeoutWinner, playerColor, historySans, fen, persistCurrentGame]);

  const triggerBotMove = useCallback((currentFen: string, level: BotLevel) => {
    const checkGame = new Chess(currentFen);
    if (checkGame.isGameOver()) return;
    setBotThinking(true);

    const applyBotResult = (from: Square, to: Square, promotion?: PieceSymbol) => {
      const next = new Chess(currentFen);
      const mv = next.move({ from, to, promotion: promotion || "q" });
      if (!mv) return;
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
      setLastMove({ from: mv.from, to: mv.to });
      setHintSquares(null);
      if (activeTc.incrementSec > 0) {
        if (mv.color === "w") setWhiteMs((m) => m + activeTc.incrementSec * 1000);
        else setBlackMs((m) => m + activeTc.incrementSec * 1000);
      }
    };

    // Real Stockfish engine for 1100, 1450 and 1800 ELO Bots!
    if (level === "elo1100" || level === "elo1450" || level === "elo1800") {
      fetch("/api/bot/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fen: currentFen, level }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.from && data?.to) {
            applyBotResult(data.from as Square, data.to as Square, data.promotion);
          } else {
            const best = getBestBotMove(currentFen, level);
            if (best) applyBotResult(best.from, best.to, best.promotion);
          }
        })
        .catch(() => {
          const best = getBestBotMove(currentFen, level);
          if (best) applyBotResult(best.from, best.to, best.promotion);
        })
        .finally(() => {
          setBotThinking(false);
        });
      return;
    }

    // Fast local engine for 400 and 800 ELO Bots
    botTimeoutRef.current = setTimeout(() => {
      const best = getBestBotMove(currentFen, level);
      if (best) {
        applyBotResult(best.from, best.to, best.promotion);
      }
      setBotThinking(false);
    }, 150);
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
      setHintSquares(null);
      setPendingBlunder(null);
      if (activeTc.incrementSec > 0) {
        if (move.color === "w") setWhiteMs((m) => m + activeTc.incrementSec * 1000);
        else setBlackMs((m) => m + activeTc.incrementSec * 1000);
      }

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
        const playerWon = playMode === "bot" && move.color === playerColor;
        const prog = loadLocalProgress();
        prog.gamesPlayed += 1;
        if (playerWon) prog.gamesWon += 1;
        const updated = addXpAndTouchStreak(prog, playerWon ? 40 : 15);
        saveLocalProgress(updated);
        addCloudXp(playerWon ? 40 : 15);
        return;
      }

      if (sim.isDraw()) return;

      if (playMode === "bot" && sim.turn() !== playerColor && !sim.isGameOver()) {
        triggerBotMove(nextFen, botLevel);
      }
    },
    [
      fen,
      coachEnabled,
      playMode,
      playerColor,
      botLevel,
      activeTc.incrementSec,
      triggerBotMove,
      recordMistake,
      addCloudXp,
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

  const handleHint = () => {
    if (botThinking || isGameOver || pendingBlunder) return;
    const best = getBestBotMove(fen, "elo1450");
    if (best) {
      setHintSquares({ from: best.from, to: best.to });
    }
  };

  const handleUndo = () => {
    if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    setBotThinking(false);
    setPendingBlunder(null);
    setHintSquares(null);

    const minPlies = playMode === "bot" && playerColor === "b" ? 2 : 1;
    if (historyFens.length <= minPlies) return;
    const stepsBack =
      playMode === "bot" && historyFens.length >= minPlies + 2 && turn === playerColor
        ? 2
        : 1;
    const nextHistory = historyFens.slice(0, historyFens.length - stepsBack);
    setHistoryFens(nextHistory);
    setHistorySans((prev) => prev.slice(0, Math.max(0, prev.length - stepsBack)));
    setFen(nextHistory[nextHistory.length - 1]);
    setLastMove(null);
    setFeedback(null);
  };

  const handleReset = (backToSetup = false, startNewWithSetup = false) => {
    if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    setBotThinking(false);
    setPendingBlunder(null);
    setHintSquares(null);
    setConfirmAbort(false);
    setShowOptions(false);
    setShowNotationModal(false);
    setShowReviewModal(false);
    const initial = new Chess().fen();
    setFen(initial);
    setHistoryFens([initial]);
    setHistorySans([]);
    setLastMove(null);
    setFeedback(null);
    setBlundersAvoided(0);
    setMoveCounts(EMPTY_COUNTS);
    setSavedGameId(null);
    hasSavedRef.current = false;
    setTimeoutWinner(null);
    const initMs = activeTc.minutes * 60 * 1000;
    setWhiteMs(initMs);
    setBlackMs(initMs);

    if (backToSetup) {
      setGameStarted(false);
      return;
    }

    const nextColor: Color =
      playMode === "local2p"
        ? "w"
        : startNewWithSetup
        ? chosenColor === "random"
          ? Math.random() < 0.5
            ? "w"
            : "b"
          : chosenColor
        : playerColor;

    setPlayerColor(nextColor);
    setOrientation(nextColor);

    if (playMode === "bot" && nextColor === "b") {
      triggerBotMove(initial, botLevel);
    }
  };

  // ===================== PHASE 1: CLEAN SETUP SCREEN =====================
  if (!gameStarted) {
    return (
      <div className="space-y-5 pt-1">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Inicio
          </Link>
        </div>

        <header className="space-y-1">
          <h1 className="text-2xl font-extrabold text-white">Nueva Partida</h1>
          <p className="text-sm text-slate-300">
            Elegí cómo querés jugar. Durante la partida la pantalla queda limpia y sin distracciones.
          </p>
        </header>

        {/* Opponent Mode */}
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Modo de juego
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPlayMode("bot")}
              className={`p-4 rounded-2xl border-2 text-left space-y-1.5 transition ${
                playMode === "bot"
                  ? "bg-emerald-950/50 border-emerald-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-300"
              }`}
            >
              <Bot className="w-7 h-7 text-emerald-400" />
              <p className="text-base font-extrabold">Contra Bot</p>
              <p className="text-xs text-slate-400">3 niveles para practicar</p>
            </button>
            <button
              type="button"
              onClick={() => setPlayMode("local2p")}
              className={`p-4 rounded-2xl border-2 text-left space-y-1.5 transition ${
                playMode === "local2p"
                  ? "bg-sky-950/50 border-sky-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-300"
              }`}
            >
              <Users className="w-7 h-7 text-sky-400" />
              <p className="text-base font-extrabold">2 en este celu</p>
              <p className="text-xs text-slate-400">Turnos en el mismo tablero</p>
            </button>
          </div>
        </div>

        {/* 5 ELO Bots Selector */}
        {playMode === "bot" && (
          <div className="space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Elegí tu rival (5 niveles de ELO)
            </p>
            <div className="space-y-2">
              {BOT_PROFILES.map((bot) => {
                const selected = botLevel === bot.id;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => setBotLevel(bot.id)}
                    className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition active:scale-[0.99] ${
                      selected
                        ? "bg-slate-800/95 border-emerald-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl shrink-0">{bot.emoji}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-extrabold text-white">
                            {bot.name}
                          </span>
                          <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            {bot.elo} ELO
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                          {bot.desc}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-extrabold px-2.5 py-1 rounded-lg shrink-0 ${
                        selected
                          ? "bg-emerald-500 text-slate-950"
                          : "bg-slate-950 text-slate-400"
                      }`}
                    >
                      {bot.tier}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Color Selector when playing vs Bot */}
        {playMode === "bot" && (
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Elegí tus piezas
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "w", label: "⬜ Blancas" },
                  { id: "random", label: "🎲 Azar" },
                  { id: "b", label: "⬛ Negras" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChosenColor(c.id)}
                  className={`py-2.5 px-2 rounded-xl border-2 text-sm font-extrabold transition ${
                    chosenColor === c.id
                      ? "bg-emerald-600/25 border-emerald-400 text-white"
                      : "bg-slate-900 border-slate-800 text-slate-300"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tournament Time Control Selector */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-400" /> Reloj de torneo (min + seg por jugada)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TIME_CONTROLS.map((tc) => (
              <button
                key={tc.id}
                type="button"
                onClick={() => setTimeControlId(tc.id)}
                className={`py-2.5 px-2 rounded-xl border-2 text-xs font-extrabold transition ${
                  timeControlId === tc.id
                    ? "bg-sky-600/25 border-sky-400 text-white"
                    : "bg-slate-900 border-slate-800 text-slate-300"
                }`}
              >
                {tc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Coach Toggle */}
        <button
          type="button"
          onClick={() => setCoachEnabled((v) => !v)}
          className={`w-full p-4 rounded-2xl border-2 flex items-center justify-between text-left transition ${
            coachEnabled
              ? "bg-emerald-950/40 border-emerald-500/70"
              : "bg-slate-900 border-slate-800"
          }`}
        >
          <div className="flex items-center gap-3">
            {coachEnabled ? (
              <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0" />
            ) : (
              <ShieldOff className="w-7 h-7 text-slate-500 shrink-0" />
            )}
            <div>
              <p className="text-base font-extrabold text-white">
                Coach Anti-Errores {coachEnabled ? "Activado" : "Desactivado"}
              </p>
              <p className="text-xs text-slate-300">
                Te frena antes de colgar una pieza y califica tus jugadas.
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
              coachEnabled
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {coachEnabled ? "ON" : "OFF"}
          </span>
        </button>

        {/* Big Start Button */}
        <button
          type="button"
          onClick={() => {
            handleReset(false, true);
            setGameStarted(true);
          }}
          className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2 shadow-xl shadow-emerald-950/50 transition"
        >
          <Play className="w-6 h-6 fill-slate-950" /> Empezar partida
        </button>
      </div>
    );
  }

  // ===================== PHASE 2: DISTRACTION-FREE FULLSCREEN GAME =====================
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950">
      {/* Minimal Top Bar (Chess.com style) */}
      <header className="h-13 px-3 flex items-center justify-between border-b border-slate-900 shrink-0">
        <button
          type="button"
          onClick={() =>
            historySans.length > 0 && !isGameOver
              ? setConfirmAbort(true)
              : setGameStarted(false)
          }
          className="p-2 -ml-1 text-slate-300 hover:text-white rounded-xl"
          aria-label="Volver"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-lg">{playMode === "bot" ? activeBot.emoji : "👥"}</span>
          <span className="text-base font-extrabold text-white">
            {playMode === "bot" ? botTitle : "2 Jugadores"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowOptions(true)}
          className="p-2 -mr-1 text-slate-300 hover:text-white rounded-xl"
          aria-label="Configuración"
        >
          <Settings className="w-6 h-6" />
        </button>
      </header>

      {/* Main Centered Play Area */}
      <div className="flex-1 flex flex-col justify-center overflow-y-auto py-2 gap-2.5">
        {/* Opponent / Coach compact strip above board */}
        <div className="px-3 max-w-[520px] w-full mx-auto space-y-2">
          {coachEnabled && (pendingBlunder || feedback) ? (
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
          ) : (
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-xl">
                  {playMode === "bot" ? activeBot.emoji : "⬛"}
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white leading-tight">
                    {playMode === "bot" ? botTitle : "Negras"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {botThinking ? "Pensando jugada..." : coachEnabled ? "Coach activo" : "Modo libre"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {activeTc.minutes > 0 && (
                  <span
                    className={`font-mono text-base font-black px-3 py-1 rounded-lg border ${
                      (orientation === "w" ? blackMs : whiteMs) < 60000
                        ? "bg-rose-950 border-rose-500 text-rose-300 animate-pulse"
                        : "bg-slate-900 border-slate-700 text-white"
                    }`}
                  >
                    {formatClockMs(orientation === "w" ? blackMs : whiteMs)}
                  </span>
                )}
                {coachEnabled && blundersAvoided > 0 && (
                  <span className="text-xs font-extrabold text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-full">
                    🛡️ {blundersAvoided}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Full-Width Edge-to-Edge ChessBoard */}
        <ChessBoard
          fen={fen}
          orientation={orientation}
          edgeToEdge
          interactive={!botThinking && !isGameOver && !pendingBlunder}
          allowedColor={playMode === "bot" ? playerColor : "both"}
          lastMove={lastMove}
          hintSquares={hintSquares}
          dangerSquare={pendingBlunder?.feedback.dangerSquare ?? feedback?.dangerSquare ?? null}
          onMove={handlePlayerMove}
        />

        {/* Compact Player Strip Below Board */}
        <div className="px-3 max-w-[520px] w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/25 border border-emerald-500/40 flex items-center justify-center text-xl">
              {profile?.avatar_emoji || "♟️"}
            </div>
            <div>
              <p className="text-sm font-extrabold text-white leading-tight">
                {profile?.display_name || "Blancas"}
              </p>
              <p className="text-xs text-emerald-400 font-semibold">{statusText}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTc.minutes > 0 && (
              <span
                className={`font-mono text-base font-black px-3 py-1 rounded-lg border ${
                  (orientation === "w" ? whiteMs : blackMs) < 60000
                    ? "bg-rose-950 border-rose-500 text-rose-300 animate-pulse"
                    : turn === orientation
                    ? "bg-emerald-950 border-emerald-500 text-emerald-300"
                    : "bg-slate-900 border-slate-700 text-white"
                }`}
              >
                {formatClockMs(orientation === "w" ? whiteMs : blackMs)}
              </span>
            )}
            {historySans.length > 0 && (
              <button
                type="button"
                onClick={() => setShowNotationModal(true)}
                className="text-xs font-bold text-slate-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
              >
                📋 {historySans.length}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated 4-Button In-Game Bottom Bar (Chess.com style) */}
      <footer className="bg-slate-900/95 border-t border-slate-800 pb-safe shrink-0">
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
            onClick={() => setConfirmAbort(true)}
            className="flex flex-col items-center justify-center gap-1 text-slate-300 hover:text-rose-300 active:scale-95 transition"
          >
            <Flag className="w-6 h-6" />
            <span className="text-xs font-bold">Abortar</span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={botThinking || isGameOver}
            className="flex flex-col items-center justify-center gap-1 text-amber-300 hover:text-amber-200 disabled:opacity-40 active:scale-95 transition"
          >
            <Lightbulb className="w-6 h-6" />
            <span className="text-xs font-bold">Pista</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={historyFens.length <= 1}
            className="flex flex-col items-center justify-center gap-1 text-slate-300 hover:text-white disabled:opacity-35 active:scale-95 transition"
          >
            <RotateCcw className="w-6 h-6" />
            <span className="text-xs font-bold">Deshacer</span>
          </button>
        </div>
      </footer>

      {/* Options Bottom Sheet */}
      {showOptions && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h2 className="text-lg font-extrabold text-white">Opciones de partida</h2>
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
                onClick={() => setCoachEnabled((v) => !v)}
                className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-sm font-bold ${
                  coachEnabled
                    ? "bg-emerald-950/60 border-emerald-500/60 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {coachEnabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldOff className="w-5 h-5" />}
                Coach {coachEnabled ? "ON" : "OFF"}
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

              <button
                type="button"
                onClick={() => {
                  setOrientation((o) => (o === "w" ? "b" : "w"));
                  setShowOptions(false);
                }}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 text-sm font-bold text-slate-200"
              >
                <FlipVertical2 className="w-5 h-5 text-sky-400" />
                Girar tablero
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowOptions(false);
                  setShowNotationModal(true);
                }}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 text-sm font-bold text-slate-200"
              >
                <ClipboardList className="w-5 h-5 text-amber-400" />
                Ver Planilla
              </button>
            </div>

            {historySans.length >= 2 && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptions(false);
                    setShowReviewModal(true);
                  }}
                  className="w-full py-3 rounded-2xl bg-sky-500/20 border border-sky-500/50 text-sky-200 text-sm font-extrabold flex items-center justify-center gap-2"
                >
                  <Search className="w-4 h-4" /> Revisar jugadas buenas / malas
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
                  className="w-full py-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 text-sm font-extrabold flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  {savingGame ? "Guardando..." : "Guardar partida en mi perfil"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Abort / New Game Confirmation Modal */}
      {confirmAbort && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-5 text-center space-y-4">
            <h2 className="text-lg font-extrabold text-white">¿Qué querés hacer?</h2>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleReset(false)}
                className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
              >
                Reiniciar esta partida
              </button>
              <button
                type="button"
                onClick={() => handleReset(true)}
                className="w-full py-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 font-extrabold text-sm"
              >
                Salir y cambiar rival / nivel
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbort(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-sm"
              >
                Seguir jugando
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
            <NotationSheet englishMoves={historySans} />
          </div>
        </div>
      )}

      {/* Full Interactive Review Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto p-4 pb-10 space-y-4">
          <div className="max-w-[440px] mx-auto flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white">Revisión de jugadas</h2>
            <button
              type="button"
              onClick={() => setShowReviewModal(false)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold flex items-center gap-1"
            >
              <X className="w-4 h-4" /> Volver
            </button>
          </div>
          <GameReviewPanel
            moves={reviewedMoves}
            orientation={orientation}
            defaultFilterColor={playMode === "bot" ? playerColor : "both"}
          />
        </div>
      )}

      {/* Game Over Modal */}
      {isGameOver && !showReviewModal && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border-2 border-emerald-500 p-6 text-center space-y-4 shadow-2xl">
            <p className="text-xl font-extrabold text-white">{statusText}</p>
            <p className="text-sm text-slate-200">
              Partida guardada en tu perfil. Errores evitados:{" "}
              <strong className="text-emerald-400">{blundersAvoided}</strong> · Pésimos:{" "}
              <strong className="text-rose-400">{moveCounts.blunder}</strong>
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setShowReviewModal(true)}
                className="w-full py-3 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-base"
              >
                🔍 Revisar jugadas y errores
              </button>
              <button
                type="button"
                onClick={() => handleReset(false)}
                className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-base"
              >
                Jugar otra partida
              </button>
              <button
                type="button"
                onClick={() => handleReset(true)}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm"
              >
                Cambiar nivel / Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
