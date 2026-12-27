"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Chess, PieceSymbol, Square } from "chess.js";
import { QUEEN_PAWN_LINES, QueenPawnLine } from "@/lib/queen-pawn-data";
import { ChessBoard } from "@/components/ChessBoard";
import { toSpanishSan } from "@/lib/notation";
import {
  playChessMoveSound,
  playErrorSound,
  playSuccessSound,
} from "@/lib/chess-sounds";
import {
  addXpAndTouchStreak,
  loadLocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Info,
  Lightbulb,
  Sparkles,
} from "lucide-react";

export default function QueenPawnOpeningPage() {
  const { addCloudXp } = useAuth();
  const [activeLine, setActiveLine] = useState<QueenPawnLine | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState("");
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [movesPlayedEs, setMovesPlayedEs] = useState<string[]>([]);
  const [stepSolved, setStepSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem("ajedrez_peon_dama_done") || "[]");
    } catch {
      return [];
    }
  });

  const startLine = (line: QueenPawnLine) => {
    setActiveLine(line);
    setStepIdx(0);
    setFen(line.startFen);
    setLastMove(null);
    setMovesPlayedEs([]);
    setStepSolved(false);
    setWrongMsg(null);
    setShowHint(false);
  };

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!activeLine || stepSolved) return;
    const step = activeLine.steps[stepIdx];
    const uci = `${from}${to}`;

    const sim = new Chess(fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    if (uci === step.expectedUci) {
      playChessMoveSound({
        captured: Boolean(mv.captured),
        isCheck: sim.isCheck(),
        isCheckmate: sim.isCheckmate(),
        isCastle: mv.flags.includes("k") || mv.flags.includes("q"),
      });

      const sanEs = toSpanishSan(mv.san);
      const afterPlayerFen = sim.fen();
      setFen(afterPlayerFen);
      setLastMove({ from: mv.from, to: mv.to });
      setMovesPlayedEs((prev) => [...prev, sanEs]);
      setStepSolved(true);
      setWrongMsg(null);
      setShowHint(false);

      if (step.opponentReplyUci) {
        setTimeout(() => {
          const replyGame = new Chess(afterPlayerFen);
          const rFrom = step.opponentReplyUci!.slice(0, 2) as Square;
          const rTo = step.opponentReplyUci!.slice(2, 4) as Square;
          const rMv = replyGame.move({ from: rFrom, to: rTo, promotion: "q" });
          if (rMv) {
            playChessMoveSound({
              captured: Boolean(rMv.captured),
              isCheck: replyGame.isCheck(),
              isCheckmate: replyGame.isCheckmate(),
              isCastle: rMv.flags.includes("k") || rMv.flags.includes("q"),
            });
            setFen(replyGame.fen());
            setLastMove({ from: rMv.from, to: rMv.to });
            setMovesPlayedEs((prev) => [...prev, toSpanishSan(rMv.san)]);
          }
        }, 450);
      }

      if (stepIdx === activeLine.steps.length - 1) {
        playSuccessSound();
        if (!completedIds.includes(activeLine.id)) {
          const nextIds = [...completedIds, activeLine.id];
          setCompletedIds(nextIds);
          window.localStorage.setItem("ajedrez_peon_dama_done", JSON.stringify(nextIds));
          const prog = loadLocalProgress();
          const updated = addXpAndTouchStreak(prog, activeLine.xp);
          saveLocalProgress(updated);
          addCloudXp(activeLine.xp);
        }
      }
    } else {
      playErrorSound();
      setWrongMsg(
        `Jugaste ${toSpanishSan(mv.san)}, pero en esta línea buscamos otra jugada. ¡Probá de nuevo o tocá "Pista"!`
      );
    }
  };

  const handleNext = () => {
    if (!activeLine) return;
    if (stepIdx < activeLine.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setStepSolved(false);
      setWrongMsg(null);
      setShowHint(false);
    } else {
      setActiveLine(null);
    }
  };

  if (activeLine) {
    const step = activeLine.steps[stepIdx];
    const isLast = stepIdx === activeLine.steps.length - 1;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveLine(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-700 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Peón de Dama
          </button>
          <span className="text-sm font-extrabold text-amber-400">
            Paso {stepIdx + 1}/{activeLine.steps.length}
          </span>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300">
              {activeLine.tag}
            </span>
            <span className="text-xs font-bold text-slate-400">
              Jugás con {activeLine.playerColor === "w" ? "Blancas ⬜" : "Negras ⬛"}
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-white">{activeLine.title}</h2>
          <p className="text-base text-slate-200 leading-snug">{step.prompt}</p>
        </div>

        <ChessBoard
          key={`${activeLine.id}-${stepIdx}`}
          fen={fen}
          orientation={activeLine.playerColor}
          interactive={!stepSolved}
          allowedColor={activeLine.playerColor}
          lastMove={lastMove}
          hintSquares={showHint ? { from: step.hintFrom, to: step.hintTo } : null}
          onMove={handleMove}
        />

        {movesPlayedEs.length > 0 && (
          <div className="max-w-[440px] mx-auto rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-slate-400 uppercase">Notación:</span>
            {movesPlayedEs.map((m, idx) => (
              <span
                key={`${m}-${idx}`}
                className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 font-mono text-sm font-bold"
              >
                {m}
              </span>
            ))}
          </div>
        )}

        {!stepSolved ? (
          <div className="max-w-[440px] mx-auto flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-amber-300 flex-1 leading-snug">
              {wrongMsg || "Tocá la pieza y luego su casilla destino."}
            </p>
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-sm font-extrabold"
            >
              <Lightbulb className="w-4 h-4" /> Pista
            </button>
          </div>
        ) : (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <Sparkles className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-base font-extrabold text-emerald-200">¡Exacto!</p>
                  {step.badge && (
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950">
                      {step.badge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-emerald-50 mt-1 leading-relaxed">
                  {step.explanation}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-1.5"
            >
              {isLast ? `Completar línea (+${activeLine.xp} XP)` : "Siguiente jugada"}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/aprender"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Guía
        </Link>
        <span className="text-sm font-extrabold text-amber-400">
          {completedIds.length}/{QUEEN_PAWN_LINES.length} dominadas
        </span>
      </div>

      <header className="space-y-1.5">
        <h1 className="text-2xl font-extrabold text-white">
          👑 Apertura de Peón de Dama (1. d4)
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Gambito de Dama, Sistema Londres y las celadas más conocidas con 1. d4.
        </p>
      </header>

      {/* What kind of opening is 1. d4? */}
      <section className="rounded-2xl bg-amber-950/35 border border-amber-500/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-amber-300">
          <Info className="w-5 h-5 shrink-0" />
          <h2 className="text-base font-extrabold">¿Qué tipo de apertura es 1. d4?</h2>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">
          Es una <strong>Apertura Cerrada / Posicional</strong>. A diferencia de 1. e4 (que abre líneas rápidas y tácticas desde la jugada 3), con <strong>1. d4</strong> el peón ya nace defendido por tu Dama. Es ideal para jugar más tranquilo, construir una estructura sólida y cometer menos errores por apuro.
        </p>
      </section>

      {/* Lines List */}
      <div className="space-y-3">
        {QUEEN_PAWN_LINES.map((line) => {
          const done = completedIds.includes(line.id);
          return (
            <button
              key={line.id}
              type="button"
              onClick={() => startLine(line)}
              className={`w-full text-left rounded-2xl border p-4 active:scale-[0.98] transition flex items-center gap-3.5 ${
                done
                  ? "bg-emerald-950/30 border-emerald-500/40"
                  : "bg-slate-900 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${line.color} flex items-center justify-center text-white font-extrabold text-xl shrink-0`}
              >
                {done ? <CheckCircle2 className="w-6 h-6" /> : "👑"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
                    {line.tag}
                  </span>
                  <span className="text-xs font-extrabold text-amber-300">
                    +{line.xp} XP
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-white mt-1">
                  {line.title}
                </h3>
                <p className="text-sm text-slate-300 leading-snug">{line.subtitle}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
