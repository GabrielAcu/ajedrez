"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Chess, PieceSymbol, Square } from "chess.js";
import { LESSONS, Lesson } from "@/lib/lessons-data";
import { ChessBoard } from "@/components/ChessBoard";
import { LearningGuide } from "@/components/LearningGuide";
import { playErrorSound, playSuccessSound } from "@/lib/chess-sounds";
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

const VALID_LESSON_IDS = new Set(LESSONS.map((l) => l.id));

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
  }, [activeLesson]);

  // Open lesson directly if navigated via ?lesson=<id>
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const lessonId = params.get("lesson");
    if (lessonId) {
      const found = LESSONS.find((l) => l.id === lessonId);
      if (found) {
        openLesson(found);
      }
    }
  }, []);

  const completedSet = new Set(
    progress.completedLessons.filter((id) => VALID_LESSON_IDS.has(id))
  );

  const markLessonCompleted = (lesson: Lesson) => {
    const current = loadLocalProgress();
    const cleaned = Array.from(
      new Set(current.completedLessons.filter((id) => VALID_LESSON_IDS.has(id)))
    );
    if (!cleaned.includes(lesson.id)) {
      cleaned.push(lesson.id);
      current.completedLessons = cleaned;
      const updated = addXpAndTouchStreak(current, lesson.xp);
      saveLocalProgress(updated);
      setProgress(updated);
      addCloudXp(lesson.xp);
    } else {
      current.completedLessons = cleaned;
      saveLocalProgress(current);
      setProgress({ ...current });
    }
  };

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
      playSuccessSound();
      setFen(sim.fen());
      setStepSolved(true);
      setWrongMsg(null);
      setShowHint(false);

      if (stepIdx === activeLesson.steps.length - 1) {
        markLessonCompleted(activeLesson);
      }
    } else {
      playErrorSound();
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
      // Belt-and-suspenders: ensure lesson is recorded before closing
      markLessonCompleted(activeLesson);
      setActiveLesson(null);
    }
  };

  if (activeLesson) {
    const step = activeLesson.steps[stepIdx];
    const isLast = stepIdx === activeLesson.steps.length - 1;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-700 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Lecciones
          </button>
          <span className="text-sm font-extrabold text-emerald-400">
            Paso {stepIdx + 1} de {activeLesson.steps.length}
          </span>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            {activeLesson.badge} · {activeLesson.title}
          </span>
          <h2 className="text-xl font-extrabold text-white">{step.title}</h2>
          <p className="text-base text-slate-200 leading-relaxed">{step.explanation}</p>
        </div>

        <ChessBoard
          key={`${activeLesson.id}-${stepIdx}`}
          fen={fen}
          interactive={!stepSolved}
          allowedColor="w"
          hintSquares={showHint ? { from: step.hintFrom, to: step.hintTo } : null}
          onMove={handleMove}
        />

        {!stepSolved && (
          <div className="flex items-center justify-between gap-3 max-w-[440px] mx-auto">
            <p className="text-sm text-amber-300 font-semibold flex-1 leading-snug">
              {wrongMsg ? wrongMsg : `🎯 ${step.tip}`}
            </p>
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-sm font-extrabold"
            >
              <Lightbulb className="w-4 h-4" /> Pista
            </button>
          </div>
        )}

        {stepSolved && (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <Sparkles className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-extrabold text-emerald-200">
                  ¡Excelente jugada!
                </p>
                <p className="text-sm text-emerald-50 mt-1 leading-relaxed">
                  {step.successMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNextStep}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-1.5"
            >
              {isLast ? `Completar lección (+${activeLesson.xp} XP)` : "Siguiente paso"}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold text-white">Guía y Principios Básicos</h1>
        <p className="text-sm text-slate-300">
          Seguí el camino paso a paso para aprender sin perderte y dejar de colgar piezas.
        </p>
      </header>

      {/* Full Guided Learning Roadmap */}
      <LearningGuide
        progress={progress}
        onSelectLesson={(lessonId) => {
          const found = LESSONS.find((l) => l.id === lessonId);
          if (found) openLesson(found);
        }}
      />

      {/* Complete Academy Modules (Unified inside Guide!) */}
      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-white">Academia Completa (En Español)</h2>
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/medio-juego"
            className="col-span-2 rounded-2xl bg-gradient-to-br from-indigo-950/80 to-slate-900 border-2 border-indigo-500/50 p-4 active:scale-[0.98] transition flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">🧠</span>
              <div>
                <span className="text-[11px] font-extrabold uppercase text-indigo-300">
                  Clave para 900+ ELO
                </span>
                <h3 className="font-extrabold text-base text-white">
                  Medio Juego: ¿Y ahora qué hago?
                </h3>
                <p className="text-sm text-slate-300 mt-0.5 leading-snug">
                  Planes después de la apertura, columnas abiertas y simplificación
                </p>
              </div>
            </div>
            <ChevronRight className="w-6 h-6 text-indigo-300 shrink-0" />
          </Link>

          <Link
            href="/italiana"
            className="rounded-2xl bg-gradient-to-br from-rose-950/70 to-slate-900 border border-rose-500/40 p-4 active:scale-[0.98] transition"
          >
            <span className="text-2xl">🇮🇹</span>
            <h3 className="font-extrabold text-base text-white mt-2">Italiana y Celadas</h3>
            <p className="text-sm text-slate-300 mt-0.5 leading-snug">
              Fegatello, Légal, Evans
            </p>
          </Link>

          <Link
            href="/peon-dama"
            className="rounded-2xl bg-gradient-to-br from-amber-950/60 to-slate-900 border border-amber-500/40 p-4 active:scale-[0.98] transition"
          >
            <span className="text-2xl">👑</span>
            <h3 className="font-extrabold text-base text-white mt-2">Peón de Dama</h3>
            <p className="text-sm text-slate-300 mt-0.5 leading-snug">
              Gambito, Londres y celadas
            </p>
          </Link>

          <Link
            href="/defensas"
            className="rounded-2xl bg-gradient-to-br from-sky-950/70 to-slate-900 border border-sky-500/40 p-4 active:scale-[0.98] transition"
          >
            <span className="text-2xl">🛡️</span>
            <h3 className="font-extrabold text-base text-white mt-2">Defensas Negras</h3>
            <p className="text-sm text-slate-300 mt-0.5 leading-snug">
              Caro-Kann, Gambito y Anti-Pastor
            </p>
          </Link>

          <Link
            href="/finales"
            className="rounded-2xl bg-gradient-to-br from-emerald-950/70 to-slate-900 border border-emerald-500/40 p-4 active:scale-[0.98] transition"
          >
            <span className="text-2xl">🏁</span>
            <h3 className="font-extrabold text-base text-white mt-2">Finales Jugables</h3>
            <p className="text-sm text-slate-300 mt-0.5 leading-snug">
              Practicá mates vs Bot
            </p>
          </Link>

          <Link
            href="/notacion"
            className="col-span-2 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900 border border-slate-700 p-4 active:scale-[0.98] transition flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">✍️</span>
              <div>
                <h3 className="font-extrabold text-base text-white">Notación y Tarjeta de Torneo</h3>
                <p className="text-sm text-slate-300 mt-0.5 leading-snug">
                  Practicá anotar tus jugadas y las del rival
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
          </Link>
        </div>
      </div>

      {/* Course Progress Bar */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex justify-between text-sm font-extrabold mb-2">
            <span className="text-slate-200">Lecciones completadas</span>
            <span className="text-emerald-400">
              {completedSet.size}/{LESSONS.length}
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{
                width: `${(completedSet.size / LESSONS.length) * 100}%`,
              }}
            />
          </div>
        </div>
        <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
      </div>

      {/* Lessons List */}
      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-white">Las 8 Lecciones Interactivas</h2>
        {LESSONS.map((lesson) => {
          const done = completedSet.has(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => openLesson(lesson)}
              className={`w-full text-left rounded-2xl border p-4 active:scale-[0.98] transition flex items-center gap-3.5 ${
                done
                  ? "bg-emerald-950/30 border-emerald-500/40"
                  : "bg-slate-900 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div
                className={`w-13 h-13 rounded-2xl bg-gradient-to-br ${lesson.color} flex items-center justify-center text-white font-extrabold text-xl shrink-0 shadow-md`}
              >
                {done ? <CheckCircle2 className="w-7 h-7" /> : lesson.number}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
                    {lesson.badge}
                  </span>
                  <span className="text-xs font-extrabold text-amber-300">
                    +{lesson.xp} XP
                  </span>
                  {done && (
                    <span className="text-xs font-extrabold text-emerald-400">
                      ✓ Lista
                    </span>
                  )}
                </div>
                <h3 className="font-extrabold text-base text-white mt-1">
                  {lesson.title}
                </h3>
                <p className="text-sm text-slate-300 leading-snug">{lesson.subtitle}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
