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

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-2xl shadow-lg shadow-emerald-950/50">
            {avatar}
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">¡Hola, {displayName}!</p>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Ajedrez en Familia
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
            <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {progress.streak}d
          </div>
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            <Trophy className="w-3.5 h-3.5" />
            {totalXp} XP
          </div>
        </div>
      </header>

      {/* Main CTA: Practice vs Bot with Anti-Blunder Coach */}
      <Link
        href="/jugar"
        className="block rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 p-5 shadow-xl shadow-emerald-950/50 border border-emerald-400/30 active:scale-[0.98] transition"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Coach Anti-Errores en vivo
            </span>
            <h2 className="text-xl font-extrabold text-white">
              Practicar con el Coach
            </h2>
            <p className="text-xs text-emerald-100/90 leading-relaxed">
              Jugá contra el Bot (3 niveles) o de a 2 en el mismo celu. El Coach te frena antes de colgar una pieza.
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Bot className="w-7 h-7 text-white" />
          </div>
        </div>
        <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-white bg-slate-950/30 px-3.5 py-2 rounded-xl">
          Jugar ahora <ChevronRight className="w-4 h-4" />
        </div>
      </Link>

      {/* Quick Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/online"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-sky-500/50"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Online (Los 3)</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              En vivo o por turnos desde cada celu
            </p>
          </div>
        </Link>

        <Link
          href="/aprender"
          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex flex-col justify-between gap-3 hover:border-violet-500/50"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold text-violet-300 bg-violet-500/15 px-2 py-0.5 rounded-full">
              {progress.completedLessons.length}/{LESSONS.length}
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Principios Básicos</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              7 lecciones interactivas paso a paso
            </p>
          </div>
        </Link>

        <Link
          href="/puzzles"
          className="col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-4 active:scale-[0.98] transition flex items-center justify-between gap-3 hover:border-amber-500/50"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Puzzle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Puzzles Tácticos</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Entrená el ojo: mates en 1, horquillas y piezas gratis ({progress.solvedPuzzles.length}/{PUZZLES.length})
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" />
        </Link>
      </div>

      {/* 5 Golden Rules Cheat Sheet */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="w-full p-4 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-sm text-white">
                Los 5 Principios de Oro
              </h3>
              <p className="text-[11px] text-slate-400">
                Repaso rápido antes de cada partida
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-emerald-400">
            {showRules ? "Ocultar" : "Ver"}
          </span>
        </button>

        {showRules && (
          <div className="px-4 pb-4 space-y-2.5 border-t border-slate-800/80 pt-3">
            {GOLDEN_RULES.map((rule) => (
              <div key={rule.num} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {rule.num}
                </span>
                <div>
                  <p className="text-xs font-bold text-white">{rule.title}</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{rule.desc}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
