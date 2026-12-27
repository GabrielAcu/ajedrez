"use client";

import React, { useEffect, useState } from "react";
import { Chess, PieceSymbol, Square } from "chess.js";
import { LESSONS, Lesson } from "@/lib/lessons-data";
import { ChessBoard } from "@/components/ChessBoard";
import {
  addXpAndTouchStreak,
  DEFAULT_PROGRESS,
  loadLocalProgress,
  LocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Sparkles,
  Trophy,
} from "lucide-react";

export default function LearnPage() {
  const { addCloudXp } = useAuth();
  const [progress, setProgress] = useState<LocalProgress>(DEFAULT_PROGRESS);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState("");
  const [stepSolved, setStepSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setProgress(loadLocalProgress());
  }, []);

  const openLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
    setStepIdx(0);
    setFen(lesson.steps[0].fen);
    setStepSolved(false);
    setWrongMsg(null);
    setShowHint(false);
  };

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!activeLesson || stepSolved) return;
    const step = activeLesson.steps[stepIdx];
    const uci = `${from}${to}${promotion ? promotion : ""}`;
    const uciShort = `${from}${to}`;

    const sim = new Chess(fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    if (step.acceptedMoves.includes(uci) || step.acceptedMoves.includes(uciShort)) {
      setFen(sim.fen());
      setStepSolved(true);
      setWrongMsg(null);
      setShowHint(false);

      // If last step of lesson, mark complete & award XP
      if (stepIdx === activeLesson.steps.length - 1) {
        const current = loadLocalProgress();
        if (!current.completedLessons.includes(activeLesson.id)) {
          current.completedLessons.push(activeLesson.id);
          const updated = addXpAndTouchStreak(current, activeLesson.xp);
          saveLocalProgress(updated);
          setProgress(updated);
          addCloudXp(activeLesson.xp);
        }
      }
    } else {
      setWrongMsg(
        `Esa jugada (${mv.san}) no es la que buscamos ahora. ¡Probá de nuevo o tocá "Pista"!`
      );
    }
  };

  const handleNextStep = () => {
    if (!activeLesson) return;
    if (stepIdx < activeLesson.steps.length - 1) {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      setFen(activeLesson.steps[nextIdx].fen);
      setStepSolved(false);
      setWrongMsg(null);
      setShowHint(false);
    } else {
      setActiveLesson(null);
    }
  };

  if (activeLesson) {
    const step = activeLesson.steps[stepIdx];
    const isLast = stepIdx === activeLesson.steps.length - 1;

    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Lecciones
          </button>
          <span className="text-xs font-bold text-emerald-400">
            Paso {stepIdx + 1} de {activeLesson.steps.length}
          </span>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            {activeLesson.badge} · {activeLesson.title}
          </span>
          <h2 className="text-base font-extrabold text-white">{step.title}</h2>
          <p className="text-xs text-slate-300 leading-relaxed">{step.explanation}</p>
        </div>

        <ChessBoard
          fen={fen}
          interactive={!stepSolved}
          allowedColor="w"
          hintSquares={showHint ? { from: step.hintFrom, to: step.hintTo } : null}
          onMove={handleMove}
        />

        {!stepSolved && (
          <div className="flex items-center justify-between gap-2 max-w-[440px] mx-auto">
            <p className="text-xs text-amber-300 font-medium flex-1">
              {wrongMsg ? wrongMsg : `🎯 ${step.tip}`}
            </p>
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold"
            >
              <Lightbulb className="w-4 h-4" /> Pista
            </button>
          </div>
        )}

        {stepSolved && (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border border-emerald-500 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-extrabold text-emerald-200">
                  ¡Excelente jugada!
                </p>
                <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
                  {step.successMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNextStep}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              {isLast ? `Completar lección (+${activeLesson.xp} XP)` : "Siguiente paso"}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold text-white">Principios Básicos</h1>
        <p className="text-xs text-slate-400">
          7 lecciones cortas e interactivas para dejar de cometer los errores más comunes.
        </p>
      </header>

      {/* Progress Bar */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex justify-between text-xs font-bold mb-1.5">
            <span className="text-slate-300">Progreso del curso</span>
            <span className="text-emerald-400">
              {progress.completedLessons.length}/{LESSONS.length}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{
                width: `${(progress.completedLessons.length / LESSONS.length) * 100}%`,
              }}
            />
          </div>
        </div>
        <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
      </div>

      {/* Lessons List */}
      <div className="space-y-3">
        {LESSONS.map((lesson) => {
          const done = progress.completedLessons.includes(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => openLesson(lesson)}
              className="w-full text-left rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 p-4 active:scale-[0.98] transition flex items-center gap-3.5"
            >
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${lesson.color} flex items-center justify-center text-white font-extrabold text-lg shrink-0 shadow-md`}
              >
                {done ? <CheckCircle2 className="w-6 h-6" /> : lesson.number}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {lesson.badge}
                  </span>
                  <span className="text-[11px] font-bold text-amber-400">
                    +{lesson.xp} XP
                  </span>
                </div>
                <h3 className="font-bold text-sm text-white mt-1 truncate">
                  {lesson.title}
                </h3>
                <p className="text-[11px] text-slate-400 truncate">{lesson.subtitle}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
