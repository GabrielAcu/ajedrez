"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { OnlineGame, Profile } from "@/lib/types";
import { AuthForm } from "@/components/AuthForm";
import {
  Clock,
  Database,
  Plus,
  RefreshCw,
  ShieldCheck,
  Swords,
  Trophy,
} from "lucide-react";

export default function OnlineLobbyPage() {
  const router = useRouter();
  const { profile, loading, isConfigured } = useAuth();

  const [players, setPlayers] = useState<Profile[]>([]);
  const [games, setGames] = useState<OnlineGame[]>([]);
  const [fetching, setFetching] = useState(false);

  // New game form
  const [showNew, setShowNew] = useState(false);
  const [opponentId, setOpponentId] = useState("");
  const [mode, setMode] = useState<"tiempo_real" | "turnos">("turnos");
  const [timeMinutes, setTimeMinutes] = useState<number>(10);
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [myColor, setMyColor] = useState<"w" | "b" | "random">("random");
  const [creating, setCreating] = useState(false);

  const loadLobby = useCallback(async () => {
    if (!profile) return;
    setFetching(true);
    try {
      const res = await fetch("/api/lobby", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.players || []) as Profile[];
      setPlayers(list);
      setGames((data.games || []) as OnlineGame[]);

      const others = list.filter((p) => p.id !== profile.id);
      if (others.length > 0 && !opponentId) {
        setOpponentId(others[0].id);
      }
    } finally {
      setFetching(false);
    }
  }, [profile, opponentId]);

  useEffect(() => {
    loadLobby();
  }, [loadLobby]);

  // Auto-refresh lobby every 6s so new challenges and turns appear automatically
  useEffect(() => {
    if (!profile) return;
    const id = setInterval(() => {
      loadLobby();
    }, 6000);
    return () => clearInterval(id);
  }, [profile, loadLobby]);

  const handleCreateGame = async () => {
    if (!profile || !opponentId) return;
    setCreating(true);
    try {
      const res = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opponentId,
          mode,
          timeControlMinutes: timeMinutes,
          coachEnabled,
          myColor,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShowNew(false);
        router.push(`/online/${data.game.id}`);
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Cargando tu cuenta familiar...
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-extrabold text-white">Online en Familia</h1>
          <p className="text-xs text-slate-400">
            Partidas en vivo o por turnos entre las 3 cuentas
          </p>
        </header>

        <div className="rounded-3xl bg-slate-900 border border-emerald-500/40 p-5 space-y-3">
          <div className="flex items-center gap-2.5 text-emerald-300">
            <Database className="w-5 h-5" />
            <h2 className="font-extrabold text-sm">Falta conectar Neon Postgres (1 minuto)</h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Para activar las 3 cuentas familiares y las partidas online, solo tenés que conectar tu base de datos <strong>Neon</strong>:
          </p>
          <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside">
            <li>En Vercel, abrí tu proyecto → <strong>Storage → Neon Postgres</strong> (o creá una gratis en <strong>neon.tech</strong>).</li>
            <li>Copiá la variable <code className="text-emerald-300">DATABASE_URL</code> en Vercel (o en <code className="text-emerald-300">.env.local</code> si probás local).</li>
            <li>¡Listo! Las tablas <code className="text-emerald-300">users</code> y <code className="text-emerald-300">games</code> se crean solas automáticamente.</li>
          </ol>
          <Link
            href="/jugar"
            className="mt-2 inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs"
          >
            Mientras tanto, jugar vs Bot o 2 en este celu
          </Link>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-extrabold text-white">Online en Familia</h1>
          <p className="text-xs text-slate-400">
            Cada uno de los 3 crea su usuario (sin mail) y puede desafiar a los demás desde el celu.
          </p>
        </header>
        <AuthForm />
      </div>
    );
  }

  const profileMap = new Map(players.map((p) => [p.id, p]));
  const otherPlayers = players.filter((p) => p.id !== profile.id);
  const activeGames = games.filter((g) => g.status === "active");
  const finishedGames = games.filter((g) => g.status === "finished").slice(0, 6);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Online en Familia</h1>
          <p className="text-sm text-slate-300">
            Conectado como {profile.avatar_emoji} {profile.display_name} (@{profile.username})
          </p>
        </div>
        <button
          type="button"
          onClick={loadLobby}
          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300"
          aria-label="Actualizar"
        >
          <RefreshCw className={`w-4 h-4 ${fetching ? "animate-spin" : ""}`} />
        </button>
      </header>

      {/* New Challenge Button / Card */}
      {!showNew ? (
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition"
        >
          <Plus className="w-5 h-5" /> Nueva partida con la familia
        </button>
      ) : (
        <div className="rounded-3xl bg-slate-900 border border-emerald-500/50 p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-emerald-400" /> Crear desafío
            </h2>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="text-xs text-slate-400"
            >
              Cancelar
            </button>
          </div>

          {otherPlayers.length === 0 ? (
            <p className="text-xs text-amber-300">
              Todavía no hay otros familiares registrados. Pediles que entren a esta web desde su celular y creen su usuario.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  ¿Contra quién jugás?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {otherPlayers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setOpponentId(p.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition ${
                        opponentId === p.id
                          ? "bg-emerald-500/20 border-emerald-400 text-white"
                          : "bg-slate-950 border-slate-800 text-slate-300"
                      }`}
                    >
                      <span className="text-xl">{p.avatar_emoji}</span>
                      <span className="text-xs font-bold truncate">{p.display_name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Ritmo de partida
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode("turnos")}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                      mode === "turnos"
                        ? "bg-sky-600 text-white border-sky-400"
                        : "bg-slate-950 text-slate-400 border-slate-800"
                    }`}
                  >
                    📩 Por turnos (sin reloj)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("tiempo_real")}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                      mode === "tiempo_real"
                        ? "bg-sky-600 text-white border-sky-400"
                        : "bg-slate-950 text-slate-400 border-slate-800"
                    }`}
                  >
                    ⚡ En vivo (con reloj)
                  </button>
                </div>
              </div>

              {mode === "tiempo_real" && (
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTimeMinutes(m)}
                      className={`py-1.5 rounded-xl text-xs font-bold border ${
                        timeMinutes === m
                          ? "bg-slate-800 text-emerald-300 border-emerald-500"
                          : "bg-slate-950 text-slate-400 border-slate-800"
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "random", label: "🎲 Azar" },
                    { id: "w", label: "⬜ Blancas" },
                    { id: "b", label: "⬛ Negras" },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMyColor(c.id)}
                    className={`py-1.5 rounded-xl text-xs font-bold border ${
                      myColor === c.id
                        ? "bg-slate-800 text-white border-slate-500"
                        : "bg-slate-950 text-slate-400 border-slate-800"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCoachEnabled((v) => !v)}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                  coachEnabled
                    ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Coach Anti-Errores (Modo Práctica)
                </span>
                <span>{coachEnabled ? "SÍ" : "NO"}</span>
              </button>

              <button
                type="button"
                disabled={creating}
                onClick={handleCreateGame}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm"
              >
                {creating ? "Creando partida..." : "¡Empezar partida!"}
              </button>
            </>
          )}
        </div>
      )}

      {/* Active Games */}
      <section className="space-y-2.5">
        <h2 className="text-base font-extrabold text-slate-100">
          Partidas Activas ({activeGames.length})
        </h2>
        {activeGames.length === 0 ? (
          <p className="text-sm text-slate-400 bg-slate-900/60 border border-slate-800 rounded-2xl p-4 text-center">
            No tenés partidas activas. ¡Tocá &quot;Nueva partida&quot; para desafiar a alguien!
          </p>
        ) : (
          activeGames.map((g) => {
            const amWhite = g.white_id === profile.id;
            const opponent = profileMap.get(amWhite ? g.black_id : g.white_id);
            const isMyTurn = (amWhite && g.turn === "w") || (!amWhite && g.turn === "b");

            return (
              <Link
                key={g.id}
                href={`/online/${g.id}`}
                className={`block rounded-2xl p-3.5 border transition active:scale-[0.98] ${
                  isMyTurn
                    ? "bg-emerald-950/40 border-emerald-500/60"
                    : "bg-slate-900 border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl">{opponent?.avatar_emoji || "♟️"}</span>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-white truncate">
                        vs {opponent?.display_name || "Familiar"}
                      </p>
                      <p className="text-sm text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {g.mode === "turnos"
                          ? "Por turnos"
                          : `En vivo (${g.time_control_minutes} min)`}
                        {g.coach_enabled ? " · 🛡️ Coach" : " · 🏆 Torneo"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold shrink-0 ${
                      isMyTurn
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {isMyTurn ? "¡TU TURNO!" : "Esperando"}
                  </span>
                </div>
              </Link>
            );
          })
        )}
      </section>

      {/* Family Leaderboard */}
      <section className="space-y-2.5">
        <h2 className="text-base font-extrabold text-slate-100 flex items-center gap-1.5">
          <Trophy className="w-5 h-5 text-amber-400" /> Tabla Familiar
        </h2>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 divide-y divide-slate-800">
          {players.map((p, idx) => (
            <div key={p.id} className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-6 text-center text-sm font-extrabold text-slate-400">
                  #{idx + 1}
                </span>
                <span className="text-2xl">{p.avatar_emoji}</span>
                <div>
                  <p className="text-base font-bold text-white">
                    {p.display_name}
                    {p.id === profile.id && (
                      <span className="ml-1.5 text-xs text-emerald-400">(Vos)</span>
                    )}
                  </p>
                  <p className="text-sm text-slate-400">
                    {p.games_won} ganadas · {p.games_played} jugadas
                  </p>
                </div>
              </div>
              <span className="text-sm font-extrabold text-amber-300 bg-amber-500/15 px-3 py-1 rounded-xl">
                {p.xp} XP
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Finished Games */}
      {finishedGames.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Últimas terminadas
          </h2>
          {finishedGames.map((g) => {
            const amWhite = g.white_id === profile.id;
            const opponent = profileMap.get(amWhite ? g.black_id : g.white_id);
            const iWon = g.winner_id === profile.id;
            const isDraw = !g.winner_id;

            return (
              <Link
                key={g.id}
                href={`/online/${g.id}`}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs"
              >
                <span className="text-slate-300 font-semibold">
                  {opponent?.avatar_emoji} vs {opponent?.display_name || "Familiar"}
                </span>
                <span
                  className={`font-bold ${
                    isDraw
                      ? "text-slate-400"
                      : iWon
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {isDraw
                    ? "Empate 🤝"
                    : iWon
                    ? g.result_reason === "resign"
                      ? "Ganaste (se rindió 🏳️)"
                      : "Ganaste 🏆"
                    : g.result_reason === "resign"
                    ? "Te rendiste 🏳️"
                    : "Perdiste"}
                </span>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
