"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Chess, PieceSymbol, Square } from "chess.js";
import { MIDGAME_MODULES, StrategyModule } from "@/lib/strategy-data";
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
  Compass,
  Lightbulb,
  Sparkles,
} from "lucide-react";

const STORAGE_KEY = "ajedrez_midgame_done";

export default function MiddleGamePage() {
  const { addCloudXp } = useAuth();
  const [active, setActive] = useState<StrategyModule | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState("");
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [stepSolved, setStepSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [doneIds, setDoneIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const openModule = (mod: StrategyModule) => {
    setActive(mod);
    setStepIdx(0);
    setFen(mod.startFen);
    setLastMove(null);
    setStepSolved(false);
    setWrongMsg(null);
    setShowHint(false);
  };

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!active || stepSolved) return;
    const step = active.steps[stepIdx];
    const uci = `${from}${to}`;

    const sim = new Chess(fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    if (step.expectedUcis.includes(uci)) {
      playChessMoveSound({
        captured: Boolean(mv.captured),
        isCheck: sim.isCheck(),
        isCheckmate: sim.isCheckmate(),
        isCastle: mv.flags.includes("k") || mv.flags.includes("q"),
      });
      const afterFen = sim.fen();
      setFen(afterFen);
      setLastMove({ from: mv.from, to: mv.to });
      setStepSolved(true);
      setWrongMsg(null);
      setShowHint(false);

      if (step.opponentReplyUci) {
        setTimeout(() => {
          const rGame = new Chess(afterFen);
          const rMv = rGame.move({
            from: step.opponentReplyUci!.slice(0, 2) as Square,
            to: step.opponentReplyUci!.slice(2, 4) as Square,
            promotion: "q",
          });
          if (rMv) {
            playChessMoveSound({ captured: Boolean(rMv.captured) });
            setFen(rGame.fen());
            setLastMove({ from: rMv.from, to: rMv.to });
          }
        }, 420);
      }

      if (stepIdx === active.steps.length - 1) {
        playSuccessSound();
        if (!doneIds.includes(active.id)) {
          const next = [...doneIds, active.id];
          setDoneIds(next);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          const prog = loadLocalProgress();
          saveLocalProgress(addXpAndTouchStreak(prog, active.xp));
          addCloudXp(active.xp);
        }
      }
    } else {
      playErrorSound();
      setWrongMsg(
        `Jugaste ${toSpanishSan(mv.san)}. Pensá en el plan de medio juego y probá otra (o tocá Pista).`
      );
    }
  };

  const handleNext = () => {
    if (!active) return;
    if (stepIdx < active.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setStepSolved(false);
      setWrongMsg(null);
      setShowHint(false);
    } else {
      setActive(null);
    }
  };

  if (active) {
    const step = active.steps[stepIdx];
    const isLast = stepIdx === active.steps.length - 1;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActive(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-700 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Medio Juego
          </button>
          <span className="text-sm font-extrabold text-emerald-400">
            Paso {stepIdx + 1}/{active.steps.length}
          </span>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
          <span className="text-xs font-extrabold uppercase text-emerald-400">
            {active.tag}
          </span>
          <h2 className="text-lg font-extrabold text-white">{active.title}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{active.bigIdea}</p>
          <p className="text-base font-bold text-amber-200 pt-1">🎯 {step.prompt}</p>
        </div>

        <ChessBoard
          key={`${active.id}-${stepIdx}`}
          fen={fen}
          orientation={active.playerColor}
          interactive={!stepSolved}
          allowedColor={active.playerColor}
          lastMove={lastMove}
          hintSquares={showHint ? { from: step.hintFrom, to: step.hintTo } : null}
          onMove={handleMove}
        />

        {!stepSolved ? (
          <div className="max-w-[440px] mx-auto flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-amber-300 flex-1">
              {wrongMsg || "Ejecutá el plan en el tablero."}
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
              <p className="text-sm text-emerald-50 leading-relaxed">{step.explanation}</p>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-base flex items-center justify-center gap-1.5"
            >
              {isLast ? `Completar plan (+${active.xp} XP)` : "Siguiente paso"}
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
        <span className="text-sm font-extrabold text-emerald-400">
          {doneIds.length}/{MIDGAME_MODULES.length} planes
        </span>
      </div>

      <header className="space-y-1.5">
        <h1 className="text-2xl font-extrabold text-white">
          🧠 Medio Juego: ¿Y ahora qué hago?
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          El puente clave para subir de 800–900 a 1400+ ELO: cómo armar un plan real cuando terminan las primeras 5 jugadas de la apertura.
        </p>
      </header>

      {/* The 3 Questions Method */}
      <section className="rounded-2xl bg-indigo-950/45 border border-indigo-500/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-indigo-300">
          <Compass className="w-5 h-5" />
          <h2 className="text-base font-extrabold">El Método de las 3 Preguntas</h2>
        </div>
        <ol className="text-sm text-slate-200 space-y-1.5 list-decimal list-inside">
          <li><strong>¿Qué amenaza el rival?</strong> (Frenalo primero si hay peligro).</li>
          <li><strong>¿Tengo táctica?</strong> (Jaques, capturas o piezas sin defensa).</li>
          <li><strong>¿Cuál es mi peor pieza?</strong> (Activala hacia el centro o una columna abierta).</li>
        </ol>
      </section>

      <div className="space-y-3">
        {MIDGAME_MODULES.map((mod) => {
          const done = doneIds.includes(mod.id);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => openModule(mod)}
              className={`w-full text-left rounded-2xl border p-4 active:scale-[0.98] transition flex items-center gap-3.5 ${
                done
                  ? "bg-emerald-950/30 border-emerald-500/40"
                  : "bg-slate-900 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${mod.color} flex items-center justify-center text-white font-extrabold text-lg shrink-0`}
              >
                {done ? <CheckCircle2 className="w-6 h-6" /> : "🧠"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
                    {mod.tag}
                  </span>
                  <span className="text-xs font-extrabold text-amber-300">
                    +{mod.xp} XP
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-white mt-1">{mod.title}</h3>
                <p className="text-sm text-slate-300 leading-snug">{mod.subtitle}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
