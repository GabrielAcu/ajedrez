"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Chess, Color, PieceSymbol, Square } from "chess.js";
import { useAuth } from "@/context/AuthContext";
import {
  buildPlayerDna,
  CoachProfileConfig,
  CoachStyle,
  DEFAULT_COACH_CONFIG,
} from "@/lib/positional-coach";
import { loadLocalSavedGames, SavedGameRecord } from "@/lib/game-review";
import { ChessBoard } from "@/components/ChessBoard";
import { playErrorSound, playSuccessSound } from "@/lib/chess-sounds";
import { toSpanishSan } from "@/lib/notation";
import {
  ArrowLeft,
  CheckCircle2,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Target,
} from "lucide-react";

interface ContinuationStep {
  uci: string;
  sanEs: string;
  from: Square;
  to: Square;
  fenAfter: string;
}

interface PersonalMistake {
  id: string;
  fen_before: string;
  player_color: Color;
  bad_move_es: string;
  best_move_uci: string;
  best_move_es: string;
  continuation_json?: string | null;
  opponent_name: string;
  reason: string;
  solved: boolean;
}

const COACH_EMOJIS = ["🧙‍♂️", "🦉", "🦊", "👑", "🤖", "🏆"];
const LOCAL_COACH_KEY = "ajedrez_familia_coach_cfg_v1";

const QUICK_QUESTIONS = [
  "¿Qué tengo que mejorar esta semana según mis partidas?",
  "¿Cómo puedo mejorar mis posiciones en el medio juego?",
  "¿Qué errores repito más y cómo los evito?",
];

export default function PersonalCoachPage() {
  const { profile, refreshProfile } = useAuth();
  const [tab, setTab] = useState<"adn" | "revancha" | "chat">("adn");

  const [config, setConfig] = useState<CoachProfileConfig>(DEFAULT_COACH_CONFIG);
  const [editingConfig, setEditingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const [games, setGames] = useState<SavedGameRecord[]>([]);
  const [mistakes, setMistakes] = useState<PersonalMistake[]>([]);
  const [scanning, setScanning] = useState(false);

  // Active Revenge Puzzle state
  const [activeMistake, setActiveMistake] = useState<PersonalMistake | null>(null);
  const [puzzleFen, setPuzzleFen] = useState("");
  const [puzzleSolved, setPuzzleSolved] = useState(false);
  const [puzzleHint, setPuzzleHint] = useState(false);
  const [puzzleWrong, setPuzzleWrong] = useState<string | null>(null);
  const [revengeContIdx, setRevengeContIdx] = useState<number>(-1);

  const revengeContSteps: ContinuationStep[] = useMemo(() => {
    if (!activeMistake?.continuation_json) return [];
    try {
      const parsed = JSON.parse(activeMistake.continuation_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [activeMistake]);

  // Professor Chat state
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    { role: "user" | "coach"; text: string }[]
  >([]);

  const loadAll = useCallback(async () => {
    // Load local config fallback
    try {
      const localCfg = window.localStorage.getItem(LOCAL_COACH_KEY);
      if (localCfg) setConfig(JSON.parse(localCfg));
    } catch {
      // ignore
    }

    const localGames = loadLocalSavedGames();
    setGames(localGames);

    if (profile) {
      const [cfgRes, histRes, misRes] = await Promise.all([
        fetch("/api/coach/profile", { cache: "no-store" }).catch(() => null),
        fetch("/api/history", { cache: "no-store" }).catch(() => null),
        fetch("/api/coach/mistakes", { cache: "no-store" }).catch(() => null),
      ]);

      if (cfgRes?.ok) {
        const d = await cfgRes.json();
        if (d.config) setConfig(d.config);
      }
      if (histRes?.ok) {
        const d = await histRes.json();
        if (d.games) {
          const cloud = d.games as SavedGameRecord[];
          const ids = new Set(cloud.map((g) => g.id));
          setGames([...cloud, ...localGames.filter((l) => !ids.has(l.id))]);
        }
      }
      if (misRes?.ok) {
        const d = await misRes.json();
        if (d.mistakes) setMistakes(d.mistakes);
      }
    }
  }, [profile]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const dna = useMemo(
    () => buildPlayerDna(games, config, profile?.display_name || "Campeón"),
    [games, config, profile]
  );

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      window.localStorage.setItem(LOCAL_COACH_KEY, JSON.stringify(config));
      if (profile) {
        await fetch("/api/coach/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        });
      }
      setEditingConfig(false);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleScanRecentGames = async () => {
    if (!profile || games.length === 0) return;
    setScanning(true);
    try {
      const latestWithPgn = games.filter((g) => g.pgn?.trim()).slice(0, 4);
      for (const g of latestWithPgn) {
        await fetch("/api/coach/mistakes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pgn: g.pgn,
            playerColor: g.playerColor,
            opponentName: g.opponentName,
          }),
        });
      }
      await loadAll();
    } finally {
      setScanning(false);
    }
  };

  const openRevengePuzzle = (m: PersonalMistake) => {
    setActiveMistake(m);
    setPuzzleFen(m.fen_before);
    setPuzzleSolved(false);
    setPuzzleHint(false);
    setPuzzleWrong(null);
    setRevengeContIdx(-1);
  };

  const handleRevengeMove = async (
    from: Square,
    to: Square,
    promotion?: PieceSymbol
  ) => {
    if (!activeMistake || puzzleSolved) return;
    const sim = new Chess(puzzleFen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    const uci = `${from}${to}`;
    const playedEs = toSpanishSan(mv.san);

    // Accept the best engine move OR any solid non-blunder if it avoids their old bad move
    if (uci === activeMistake.best_move_uci) {
      playSuccessSound();
      setPuzzleFen(sim.fen());
      setPuzzleSolved(true);
      setPuzzleWrong(null);

      if (profile && !activeMistake.solved) {
        await fetch("/api/coach/mistakes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "solve", mistakeId: activeMistake.id }),
        });
        setMistakes((prev) =>
          prev.map((x) => (x.id === activeMistake.id ? { ...x, solved: true } : x))
        );
        refreshProfile();
      }
    } else if (playedEs === activeMistake.bad_move_es) {
      playErrorSound();
      setPuzzleWrong(
        `¡Ojo! Esa fue exactamente la jugada mala (${activeMistake.bad_move_es}) que habías hecho antes. ¡Probá otra!`
      );
    } else {
      playErrorSound();
      setPuzzleWrong(
        `Jugaste ${playedEs}, pero hay una jugada todavía mejor (${puzzleHint ? activeMistake.best_move_es : "tocá Pista si necesitás ayuda"}).`
      );
    }
  };

  const handleAskProfessor = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt || asking) return;

    setChatHistory((prev) => [...prev, { role: "user", text: prompt }]);
    setQuestion("");
    setAsking(true);

    const latestGame = games.find((g) => g.pgn?.trim());
    const dnaContext = `Partidas analizadas: ${dna.gamesAnalyzed}, Fase más débil: ${dna.weakestPhase}, Enroque temprano: ${dna.castleRatePercent}%, Pésimos recientes: ${dna.totalBlunders}, Misión actual: ${dna.missionTitle}`;

    try {
      const res = await fetch("/api/coach/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          pgn: latestGame?.pgn || "",
          playerColor: latestGame?.playerColor || "w",
          playerName: profile?.display_name || "Jugador",
          coachName: config.coach_name,
          style: config.style,
          dnaContext,
        }),
      });
      const data = await res.json();
      setChatHistory((prev) => [
        ...prev,
        {
          role: "coach",
          text: data.reply || "No pude responder ahora, intentá de nuevo.",
        },
      ]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { role: "coach", text: "Hubo un error de conexión al consultar al Profesor." },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const pendingMistakes = mistakes.filter((m) => !m.solved);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Inicio
        </Link>
        <button
          type="button"
          onClick={() => setEditingConfig((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <Settings2 className="w-4 h-4" /> Personalizar
        </button>
      </div>

      {/* Coach Identity Card */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-950/90 via-slate-900 to-slate-900 border border-indigo-500/40 p-4 space-y-3">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-3xl shrink-0">
            {config.coach_emoji}
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
              Tu Profesor Personal ·{" "}
              {config.style === "nene10"
                ? "Modo 10 años"
                : config.style === "joven15"
                ? "Modo 15 años"
                : "Modo Adulto"}
            </span>
            <h1 className="text-xl font-extrabold text-white">{config.coach_name}</h1>
          </div>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">{dna.coachGreeting}</p>
      </section>

      {/* Personalize Coach Form */}
      {editingConfig && (
        <section className="rounded-2xl bg-slate-900 border border-emerald-500/50 p-4 space-y-3.5">
          <h2 className="text-base font-extrabold text-white">
            Configurá tu Coach personal
          </h2>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Nombre del Coach
            </label>
            <input
              type="text"
              value={config.coach_name}
              onChange={(e) =>
                setConfig((c) => ({ ...c, coach_name: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Avatar del Coach
            </label>
            <div className="grid grid-cols-6 gap-2">
              {COACH_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, coach_emoji: em }))}
                  className={`py-2 rounded-xl text-2xl border ${
                    config.coach_emoji === em
                      ? "bg-emerald-500/20 border-emerald-400"
                      : "bg-slate-950 border-slate-800"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Estilo de enseñanza
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "nene10", label: "🧒 10 años", sub: "Motivador" },
                  { id: "joven15", label: "⚡ 15 años", sub: "Táctico" },
                  { id: "adulto", label: "🧠 Adulto", sub: "Posicional" },
                ] as { id: CoachStyle; label: string; sub: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, style: s.id }))}
                  className={`p-2.5 rounded-xl border text-center ${
                    config.style === s.id
                      ? "bg-emerald-500/20 border-emerald-400 text-white"
                      : "bg-slate-950 border-slate-800 text-slate-400"
                  }`}
                >
                  <p className="text-xs font-extrabold">{s.label}</p>
                  <p className="text-[11px] opacity-80">{s.sub}</p>
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={savingConfig}
            onClick={handleSaveConfig}
            className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
          >
            {savingConfig ? "Guardando..." : "Guardar mi Coach"}
          </button>
        </section>
      )}

      {/* 3 Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800">
        <button
          type="button"
          onClick={() => setTab("adn")}
          className={`py-2.5 rounded-xl text-xs font-extrabold transition ${
            tab === "adn" ? "bg-emerald-600 text-white" : "text-slate-400"
          }`}
        >
          🧬 Mi ADN
        </button>
        <button
          type="button"
          onClick={() => setTab("revancha")}
          className={`py-2.5 rounded-xl text-xs font-extrabold transition ${
            tab === "revancha" ? "bg-emerald-600 text-white" : "text-slate-400"
          }`}
        >
          🎯 Revancha ({pendingMistakes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("chat")}
          className={`py-2.5 rounded-xl text-xs font-extrabold transition ${
            tab === "chat" ? "bg-emerald-600 text-white" : "text-slate-400"
          }`}
        >
          💬 Profesor
        </button>
      </div>

      {/* TAB 1: DNA & MISSION */}
      {tab === "adn" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-r from-emerald-950/70 to-teal-950/70 border-2 border-emerald-500/60 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-300">
              <Target className="w-5 h-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">
                Tu Misión para la próxima partida
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-white">{dna.missionTitle}</h2>
            <p className="text-sm text-emerald-50 leading-relaxed">{dna.missionDesc}</p>
            <Link
              href="/jugar"
              className="inline-block mt-1 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
            >
              Jugar con esta misión →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <p className="text-xs font-bold text-slate-400">Fase a mejorar</p>
              <p className="text-lg font-extrabold text-amber-300 mt-1">
                {dna.weakestPhase}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <p className="text-xs font-bold text-slate-400">Enroque antes jug. 10</p>
              <p className="text-lg font-extrabold text-emerald-400 mt-1">
                {dna.castleRatePercent}%
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <p className="text-xs font-bold text-slate-400">Partidas analizadas</p>
              <p className="text-lg font-extrabold text-white mt-1">
                {dna.gamesAnalyzed}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <p className="text-xs font-bold text-slate-400">Derrotas rápidas</p>
              <p className="text-lg font-extrabold text-rose-400 mt-1">
                {dna.totalBlunders}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REVENGE PUZZLES FROM OWN MISTAKES */}
      {tab === "revancha" && (
        <div className="space-y-4">
          {activeMistake ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setActiveMistake(null)}
                className="text-sm font-bold text-slate-300 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Volver a mis errores
              </button>

              <div className="rounded-2xl bg-slate-900 border border-rose-500/40 p-4 space-y-1.5">
                <span className="text-xs font-extrabold uppercase text-rose-300">
                  Revancha vs {activeMistake.opponent_name}
                </span>
                <p className="text-base font-extrabold text-white">
                  Antes jugaste <span className="text-rose-400 font-mono">{activeMistake.bad_move_es}</span>. ¡Encontrá la jugada correcta!
                </p>
                <p className="text-sm text-slate-300">{activeMistake.reason}</p>
              </div>

              <ChessBoard
                key={activeMistake.id}
                fen={
                  revengeContIdx >= 0 && revengeContSteps[revengeContIdx]
                    ? revengeContSteps[revengeContIdx].fenAfter
                    : puzzleFen
                }
                orientation={activeMistake.player_color}
                interactive={!puzzleSolved && revengeContIdx < 0}
                allowedColor={activeMistake.player_color}
                lastMove={
                  revengeContIdx >= 0 && revengeContSteps[revengeContIdx]
                    ? {
                        from: revengeContSteps[revengeContIdx].from,
                        to: revengeContSteps[revengeContIdx].to,
                      }
                    : null
                }
                hintSquares={
                  puzzleHint && revengeContIdx < 0
                    ? {
                        from: activeMistake.best_move_uci.slice(0, 2) as Square,
                        to: activeMistake.best_move_uci.slice(2, 4) as Square,
                      }
                    : null
                }
                onMove={handleRevengeMove}
              />

              {!puzzleSolved ? (
                <div className="flex items-center justify-between gap-2 max-w-[440px] mx-auto">
                  <p className="text-sm font-semibold text-amber-300 flex-1">
                    {puzzleWrong || "Mové en el tablero la mejor jugada."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPuzzleHint(true)}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-sm font-extrabold"
                  >
                    <Lightbulb className="w-4 h-4" /> Pista
                  </button>
                </div>
              ) : (
                <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 text-center space-y-3">
                  <Sparkles className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-base font-extrabold text-emerald-200">
                    ¡Error superado con {activeMistake.best_move_es}! (+25 XP)
                  </p>
                  {revengeContSteps.length > 1 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-sky-300">
                        ▶ Tocá cada jugada para ver por qué {activeMistake.best_move_es} es la mejor:
                      </p>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {revengeContSteps.map((s, idx) => (
                          <button
                            key={`${s.uci}-${idx}`}
                            type="button"
                            onClick={() => setRevengeContIdx(idx)}
                            className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold ${
                              revengeContIdx === idx
                                ? "bg-sky-400 text-slate-950"
                                : "bg-slate-900 text-sky-200 border border-sky-500/40"
                            }`}
                          >
                            {idx + 1}. {s.sanEs}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveMistake(null)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
                  >
                    Siguiente error
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-300">
                  Puzzles armados con <strong>TUS propios errores reales</strong>:
                </p>
                {profile && (
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={handleScanRecentGames}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/20 border border-sky-500/50 text-sky-200 text-xs font-extrabold"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
                    {scanning ? "Analizando..." : "Buscar errores"}
                  </button>
                )}
              </div>

              {!profile ? (
                <p className="text-sm text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  Iniciá sesión con tu cuenta familiar en <strong>Online</strong> para que tu Coach guarde tus errores reales y arme tus Puzzles de Revancha.
                </p>
              ) : mistakes.length === 0 ? (
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 text-center space-y-2.5">
                  <p className="text-sm text-slate-300">
                    Todavía no generamos puzzles de tus partidas. Tocá <strong>&quot;Buscar errores&quot;</strong> para analizar tus últimas partidas guardadas.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {mistakes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openRevengePuzzle(m)}
                      className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 active:scale-[0.98] transition ${
                        m.solved
                          ? "bg-emerald-950/25 border-emerald-500/40"
                          : "bg-slate-900 border-slate-800 hover:border-rose-500/50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-rose-300 font-mono">
                            Habías jugado {m.bad_move_es}
                          </span>
                          {m.solved && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Superado
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-white mt-0.5 truncate">
                          Partida vs {m.opponent_name}
                        </p>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-200 text-xs font-extrabold shrink-0">
                        {m.solved ? "Repasar" : "Revancha"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: POSITIONAL PROFESSOR CHAT */}
      {tab === "chat" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAskProfessor(q)}
                className="text-left text-xs font-bold px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-400 text-indigo-200"
              >
                💬 {q}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 min-h-[200px] max-h-[360px] overflow-y-auto">
            {chatHistory.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <MessageSquare className="w-8 h-8 text-indigo-400 mx-auto" />
                <p className="text-sm text-slate-300">
                  Preguntale a <strong>{config.coach_name}</strong> sobre tus aperturas, planes posicionales o qué mejorar de tu última partida.
                </p>
              </div>
            ) : (
              chatHistory.map((msg, i) => (
                <div
                  key={i}
                  className={`rounded-2xl p-3.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-emerald-600/25 border border-emerald-500/40 text-white ml-6"
                      : "bg-slate-950 border border-slate-800 text-slate-100 mr-4"
                  }`}
                >
                  {msg.role === "coach" && (
                    <span className="block text-xs font-extrabold text-indigo-300 mb-1">
                      {config.coach_emoji} {config.coach_name}
                    </span>
                  )}
                  {msg.text}
                </div>
              ))
            )}
            {asking && (
              <p className="text-xs text-indigo-300 animate-pulse">
                {config.coach_emoji} {config.coach_name} está analizando tu posición...
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskProfessor();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Preguntale a tu profesor..."
              className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="px-4 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white flex items-center justify-center"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
