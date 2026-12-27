"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { AuthForm } from "@/components/AuthForm";
import {
  DEFAULT_PROGRESS,
  loadLocalProgress,
  LocalProgress,
} from "@/lib/local-progress";
import { LESSONS } from "@/lib/lessons-data";
import { PUZZLES } from "@/lib/puzzles-data";
import {
  AlertTriangle,
  BookOpen,
  Flame,
  LogOut,
  Puzzle,
  Trophy,
} from "lucide-react";

const MISTAKE_LABELS: {
  key: keyof LocalProgress["mistakes"];
  label: string;
  tip: string;
}[] = [
  {
    key: "hanging_piece",
    label: "Piezas colgadas (sin defensa)",
    tip: "Repasá la Lección 4: Regla de los 3 segundos.",
  },
  {
    key: "bad_trade",
    label: "Malos cambios de piezas",
    tip: "Repasá la Lección 5: Valor de cada pieza.",
  },
  {
    key: "missed_mate",
    label: "Jaque Mate en 1 perdido",
    tip: "Practicá los Puzzles fáciles de Mate en 1.",
  },
  {
    key: "early_queen",
    label: "Sacar la Dama muy temprano",
    tip: "Repasá la Lección 2: Caballos y Alfiles primero.",
  },
];

export default function ProfilePage() {
  const { profile, isConfigured, signOut } = useAuth();
  const [progress, setProgress] = useState<LocalProgress>(DEFAULT_PROGRESS);

  useEffect(() => {
    setProgress(loadLocalProgress());
  }, []);

  const totalXp = Math.max(progress.xp, profile?.xp ?? 0);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-3xl shadow-lg">
            {profile?.avatar_emoji || "♟️"}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">
              {profile?.display_name || "Jugador Local"}
            </h1>
            <p className="text-sm text-slate-300">
              {profile ? `@${profile.username}` : "Progreso guardado en este celular"}
            </p>
          </div>
        </div>
        {profile && (
          <button
            type="button"
            onClick={signOut}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-rose-400"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <Trophy className="w-6 h-6 text-amber-400 mb-1.5" />
          <p className="text-2xl font-extrabold text-white">{totalXp}</p>
          <p className="text-sm text-slate-300">Puntos XP totales</p>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <Flame className="w-6 h-6 text-orange-400 mb-1.5" />
          <p className="text-2xl font-extrabold text-white">{progress.streak} días</p>
          <p className="text-sm text-slate-300">Racha de práctica</p>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <BookOpen className="w-6 h-6 text-violet-400 mb-1.5" />
          <p className="text-2xl font-extrabold text-white">
            {Array.from(new Set(progress.completedLessons.filter((id) => LESSONS.some((l) => l.id === id)))).length}/{LESSONS.length}
          </p>
          <p className="text-sm text-slate-300">Lecciones completas</p>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <Puzzle className="w-6 h-6 text-sky-400 mb-1.5" />
          <p className="text-2xl font-extrabold text-white">
            {Array.from(new Set(progress.solvedPuzzles.filter((id) => PUZZLES.some((p) => p.id === id)))).length}/{PUZZLES.length}
          </p>
          <p className="text-sm text-slate-300">Puzzles resueltos</p>
        </div>
      </div>

      {/* Mistake Tracker */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-extrabold text-white">
            ¿Qué errores podemos mejorar?
          </h2>
        </div>
        <p className="text-sm text-slate-300">
          El Coach registra los errores más comunes en tus partidas para saber qué practicar:
        </p>

        <div className="space-y-2.5">
          {MISTAKE_LABELS.map((item) => {
            const count = progress.mistakes[item.key] || 0;
            return (
              <div
                key={item.key}
                className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-100">{item.label}</p>
                  <p className="text-sm text-slate-400 mt-0.5">{item.tip}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-sm font-extrabold shrink-0 ${
                    count > 0
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-emerald-500/15 text-emerald-400"
                  }`}
                >
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        <Link
          href="/aprender"
          className="block w-full text-center py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-sm font-extrabold"
        >
          Ir a la Guía de Aprendizaje
        </Link>
      </section>

      {/* Account login if Neon configured & not logged in */}
      {isConfigured && !profile && (
        <section className="space-y-2">
          <h2 className="text-sm font-extrabold text-white">
            Conectá tu cuenta familiar
          </h2>
          <AuthForm />
        </section>
      )}
    </div>
  );
}
