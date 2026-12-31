"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  analyzeFullGameFromPgn,
  loadLocalSavedGames,
  SavedGameRecord,
} from "@/lib/game-review";
import {
  CoachProfileConfig,
  DEFAULT_COACH_CONFIG,
  diagnoseGamePositionally,
} from "@/lib/positional-coach";
import { GameReviewPanel } from "@/components/GameReviewPanel";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, BookOpen, MessageSquare, Sparkles } from "lucide-react";

export default function ReviewGamePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { profile } = useAuth();

  const [record, setRecord] = useState<SavedGameRecord | null>(null);
  const [coachConfig, setCoachConfig] = useState<CoachProfileConfig>(DEFAULT_COACH_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [professorNote, setProfessorNote] = useState<string | null>(null);
  const [askingProf, setAskingProf] = useState(false);
  const [extractedMsg, setExtractedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    fetch("/api/coach/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.config) setCoachConfig(d.config);
      })
      .catch(() => {});

    const localMatch = loadLocalSavedGames().find((g) => g.id === id);
    if (localMatch) {
      setRecord(localMatch);
      setLoading(false);
      return;
    }

    fetch(`/api/history/${id}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("No se encontró la partida");
        const data = await res.json();
        setRecord(data.game as SavedGameRecord);
      })
      .catch((err) => {
        setError(err.message || "Error cargando la partida");
      })
      .finally(() => setLoading(false));
  }, [id]);

  const reviewedMoves = useMemo(
    () => (record ? analyzeFullGameFromPgn(record.pgn) : []),
    [record]
  );

  const diagnosis = useMemo(
    () =>
      record && reviewedMoves.length > 0
        ? diagnoseGamePositionally(reviewedMoves, record.playerColor, coachConfig.style)
        : null,
    [record, reviewedMoves, coachConfig.style]
  );

  const handleAskProfessorOnGame = async () => {
    if (!record || askingProf) return;
    setAskingProf(true);
    try {
      const res = await fetch("/api/coach/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question:
            "Explicame como un profesor qué apertura jugamos, qué fue lo más importante a mejorar en mis posiciones y qué plan debería practicar.",
          pgn: record.pgn,
          playerColor: record.playerColor,
          playerName: profile?.display_name || "Jugador",
          coachName: coachConfig.coach_name,
          style: coachConfig.style,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setProfessorNote(data.reply);
      }
    } finally {
      setAskingProf(false);
    }
  };

  const handleExtractMistakes = async () => {
    if (!record || !profile) return;
    const res = await fetch("/api/coach/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pgn: record.pgn,
        playerColor: record.playerColor,
        opponentName: record.opponentName,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setExtractedMsg(
        data.added > 0
          ? `✅ Se guardaron ${data.added} errores en tus Puzzles de Revancha (en Tu Coach).`
          : "✅ Tus errores de esta partida ya estaban guardados (o jugaste sin errores graves)."
      );
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-base text-slate-400">
        Analizando todas las jugadas de la partida...
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="space-y-4 py-10 text-center">
        <p className="text-base font-bold text-rose-300">
          {error || "No se encontró la partida."}
        </p>
        <Link
          href="/perfil"
          className="inline-block px-5 py-3 rounded-xl bg-slate-800 text-white font-bold text-sm"
        >
          Volver al Perfil
        </Link>
      </div>
    );
  }

  const resultLabel =
    record.result === "win"
      ? "🏆 Victoria"
      : record.result === "loss"
      ? "Derrota"
      : "🤝 Empate";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/perfil"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Perfil
        </Link>
        <span className="text-sm font-extrabold text-emerald-400">{resultLabel}</span>
      </div>

      <header className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-3xl">{record.opponentEmoji || "♟️"}</span>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-white truncate">
              Revisión vs {record.opponentName}
            </h1>
            <p className="text-sm text-slate-400">
              Jugaste con {record.playerColor === "w" ? "Blancas ⬜" : "Negras ⬛"} ·{" "}
              {reviewedMoves.length} jugadas
            </p>
          </div>
        </div>
      </header>

      {/* Positional Professor Diagnosis Card */}
      {diagnosis && (
        <section className="max-w-[440px] mx-auto rounded-2xl bg-indigo-950/50 border border-indigo-500/40 p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{coachConfig.coach_emoji}</span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                Análisis Posicional · {coachConfig.coach_name}
              </p>
              {diagnosis.opening && (
                <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                  {diagnosis.opening.name}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {diagnosis.professorTakeaways.map((tip, i) => (
              <p
                key={i}
                className="text-sm text-slate-100 leading-relaxed bg-slate-950/60 rounded-xl p-3 border border-slate-800/80"
              >
                {tip}
              </p>
            ))}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={askingProf}
              onClick={handleAskProfessorOnGame}
              className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-sm flex items-center justify-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4" />
              {askingProf
                ? "Consultando al Profesor..."
                : `Pedirle explicación completa a ${coachConfig.coach_name}`}
            </button>

            {profile && (
              <button
                type="button"
                onClick={handleExtractMistakes}
                className="w-full py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> Convertir mis errores en Puzzles de Revancha
              </button>
            )}
          </div>

          {extractedMsg && (
            <p className="text-xs font-bold text-emerald-300">{extractedMsg}</p>
          )}

          {professorNote && (
            <div className="rounded-xl bg-slate-950 border border-indigo-400/50 p-3.5 text-sm text-slate-100 leading-relaxed whitespace-pre-line">
              {professorNote}
            </div>
          )}
        </section>
      )}

      <GameReviewPanel
        moves={reviewedMoves}
        orientation={record.playerColor}
        coachConfig={coachConfig}
        defaultFilterColor={record.source === "local" ? "both" : record.playerColor}
      />
    </div>
  );
}
