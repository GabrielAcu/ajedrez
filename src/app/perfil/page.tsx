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
import { loadLocalSavedGames, SavedGameRecord } from "@/lib/game-review";
import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  Flame,
  History,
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
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>([]);

  useEffect(() => {
    setProgress(loadLocalProgress());
    const localGames = loadLocalSavedGames();
    setSavedGames(localGames);

    if (profile) {
      fetch("/api/history", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data?.games) return;
          const cloud = data.games as SavedGameRecord[];
          const seenKeys = new Set(
            cloud.map((g) => `${g.source}:${g.opponentName}:${g.pgn.trim()}`)
          );
          const ids = new Set(cloud.map((g) => g.id));
          const merged = [
            ...cloud,
            ...localGames.filter(
              (l) =>
                !ids.has(l.id) &&
                !seenKeys.has(`${l.source}:${l.opponentName}:${l.pgn.trim()}`)
            ),
          ].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setSavedGames(merged);
        })
        .catch(() => {});
    }
  }, [profile]);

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

      {/* Saved Games History (Online + Bot) */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-extrabold text-white">
              Mis Partidas Guardadas ({savedGames.length})
            </h2>
          </div>
        </div>

        {savedGames.length === 0 ? (
          <p className="text-sm text-slate-400">
            Cuando termines o guardes una partida (Online o vs Bot), aparecerá acá para revisar tus jugadas buenas, malas y pésimas.
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedGames.slice(0, 15).map((g) => (
              <Link
                key={g.id}
                href={`/revisar/${g.id}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-sky-500/50 p-3.5 active:scale-[0.98] transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl shrink-0">{g.opponentEmoji || "♟️"}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white truncate">
                      vs {g.opponentName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {g.source === "online" ? "Online" : g.source === "bot" ? "Contra Bot" : "2 Jugadores"} ·{" "}
                      <span
                        className={
                          g.result === "win"
                            ? "text-emerald-400 font-bold"
                            : g.result === "loss"
                            ? "text-rose-400 font-bold"
                            : "text-sky-300 font-bold"
                        }
                      >
                        {g.result === "win" ? "Victoria" : g.result === "loss" ? "Derrota" : "Empate"}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-300 bg-sky-500/15 px-2.5 py-1.5 rounded-lg shrink-0">
                  Revisar <ChevronRight className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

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
