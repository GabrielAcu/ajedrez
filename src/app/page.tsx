"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  ChevronRight,
  Flame,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEFAULT_PROGRESS, loadLocalProgress, LocalProgress } from "@/lib/local-progress";
import { LESSONS } from "@/lib/lessons-data";
import { PUZZLES } from "@/lib/puzzles-data";
import { LearningGuide } from "@/components/LearningGuide";
import { PwaInstaller } from "@/components/PwaInstaller";

const GOLDEN_RULES = [
  {
    num: "1",
    title: "Controlá el centro",
    desc: "Empezá con peones en e4 o d4 para abrir caminos a tus piezas.",
  },
  {
    num: "2",
    title: "Sacá Caballos y Alfiles",
    desc: "No saques la Dama muy temprano. Activá todas tus piezas primero.",
  },
  {
    num: "3",
    title: "Enrocá rápido",
    desc: "Escondé tu Rey antes de la jugada 10 y conectá tus Torres.",
  },
  {
    num: "4",
    title: "Regla de los 3 segundos",
    desc: "Antes de mover, mirá: ¿me comen esta pieza? ¿dejé otra sin defensa?",
  },
  {
    num: "5",
    title: "Buscá Jaques y Capturas",
    desc: "En cada turno revisá si tenés Jaque Mate o una pieza rival gratis.",
  },
];

export default function HomePage() {
  const { profile } = useAuth();
  const [progress, setProgress] = useState<LocalProgress>(DEFAULT_PROGRESS);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    setProgress(loadLocalProgress());
  }, []);

  const totalXp = Math.max(progress.xp, profile?.xp ?? 0);
  const displayName = profile?.display_name ?? "Familia";
  const avatar = profile?.avatar_emoji ?? "♟️";

  const validLessonIds = new Set(LESSONS.map((l) => l.id));
  const completedLessonsCount = Array.from(
    new Set(progress.completedLessons.filter((id) => validLessonIds.has(id)))
  ).length;

  const validPuzzleIds = new Set(PUZZLES.map((p) => p.id));
  const solvedPuzzlesCount = Array.from(
    new Set(progress.solvedPuzzles.filter((id) => validPuzzleIds.has(id)))
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between pt-1 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-3xl shadow-lg shrink-0">
            {avatar}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-slate-300 font-semibold truncate">
              ¡Hola, {displayName}!
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white truncate">
              Ajedrez en Familia
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-sm font-extrabold">
            <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
            {progress.streak}d
          </div>
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-extrabold">
            <Trophy className="w-4 h-4" />
            {totalXp}
          </div>
        </div>
      </header>

      {/* PWA One-Tap Install Banner */}
      <PwaInstaller />

      {/* Personal Coach Hub CTA */}
      <Link
        href="/coach"
        className="block rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border border-indigo-500/50 p-4 active:scale-[0.98] transition"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 text-2xl flex items-center justify-center shrink-0">
              🧙‍♂️
            </div>
            <div className="min-w-0">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                100% Personalizado
              </span>
              <h2 className="text-base font-extrabold text-white truncate">
                Tu Profesor y Puzzles de Revancha
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                Tu ADN, misión de hoy, errores propios y chat posicional
              </p>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-indigo-300 shrink-0" />
        </div>
      </Link>

      {/* Guided Learning Next Step */}
      <LearningGuide progress={progress} compact />

      {/* Main CTA: Practice vs Bot with Anti-Blunder Coach */}
      <Link
        href="/jugar"
        className="block rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 p-5 shadow-xl border border-emerald-400/30 active:scale-[0.98] transition"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-xs font-extrabold">
              <ShieldCheck className="w-4 h-4" />
              Coach Anti-Errores en vivo
            </span>
            <h2 className="text-2xl font-extrabold text-white">
              Practicar con el Coach
            </h2>
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              Jugá contra 5 Bots (de 400 a 1800 ELO) o de a 2 en este celu. Clasifica tus jugadas de Pésimo a Brillante.
            </p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Bot className="w-8 h-8 text-white" />
          </div>
        </div>
        <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-white bg-slate-950/35 px-4 py-2.5 rounded-xl">
          Jugar ahora <ChevronRight className="w-5 h-5" />
        </div>
      </Link>

      {/* Quick Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/online"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-sky-500/50"
        >
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <Swords className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-base text-white">Online (Los 3)</h3>
            <p className="text-sm text-slate-400 mt-1 leading-snug">
              En vivo o por turnos desde cada celu
            </p>
          </div>
        </Link>

        <Link
          href="/aprender"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-violet-500/50"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <span className="text-sm font-extrabold text-violet-300 bg-violet-500/15 px-2.5 py-0.5 rounded-full">
              {completedLessonsCount}/{LESSONS.length}
            </span>
          </div>
          <div>
            <h3 className="font-extrabold text-base text-white">Guía y Lecciones</h3>
            <p className="text-sm text-slate-400 mt-1 leading-snug">
              Camino paso a paso y 8 lecciones
            </p>
          </div>
        </Link>

        <Link
          href="/italiana"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-rose-500/50"
        >
          <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-2xl flex items-center justify-center">
            🇮🇹
          </div>
          <div>
            <h3 className="font-extrabold text-base text-white">Italiana y Celadas</h3>
            <p className="text-sm text-slate-400 mt-1 leading-snug">
              Fegatello, Légal, Evans y cómo no caer
            </p>
          </div>
        </Link>

        <Link
          href="/notacion"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-cyan-500/50"
        >
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 text-2xl flex items-center justify-center">
            ✍️
          </div>
          <div>
            <h3 className="font-extrabold text-base text-white">Notación y Tarjeta</h3>
            <p className="text-sm text-slate-400 mt-1 leading-snug">
              Anotá tus jugadas y las del rival
            </p>
          </div>
        </Link>

        <Link
          href="/peon-dama"
          className="col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex items-center justify-between gap-3 hover:border-amber-500/50"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-2xl flex items-center justify-center shrink-0">
              👑
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">
                Apertura de Peón de Dama (1. d4)
              </h3>
              <p className="text-sm text-slate-400 mt-0.5 leading-snug">
                Gambito de Dama, Sistema Londres y sus celadas
              </p>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
        </Link>

        <Link
          href="/puzzles"
          className="col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex items-center justify-between gap-3 hover:border-amber-500/50"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Puzzle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">
                36 Puzzles Tácticos ({solvedPuzzlesCount}/{PUZZLES.length})
              </h3>
              <p className="text-sm text-slate-400 mt-0.5 leading-snug">
                12 Fáciles, 12 Medios y 12 Difíciles con pistas
              </p>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
        </Link>
      </div>

      {/* 5 Golden Rules Cheat Sheet */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="w-full p-4 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <h3 className="font-extrabold text-base text-white">
                Los 5 Principios de Oro
              </h3>
              <p className="text-sm text-slate-400">
                Repaso rápido antes de cada partida
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-emerald-400 shrink-0">
            {showRules ? "Ocultar" : "Ver"}
          </span>
        </button>

        {showRules && (
          <div className="px-4 pb-4 space-y-3 border-t border-slate-800/80 pt-3.5">
            {GOLDEN_RULES.map((rule) => (
              <div key={rule.num} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 text-sm font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {rule.num}
                </span>
                <div>
                  <p className="text-sm font-extrabold text-white">{rule.title}</p>
                  <p className="text-sm text-slate-300 leading-relaxed">{rule.desc}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
