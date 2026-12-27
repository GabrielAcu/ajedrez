"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  analyzeFullGameFromPgn,
  loadLocalSavedGames,
  SavedGameRecord,
} from "@/lib/game-review";
import { GameReviewPanel } from "@/components/GameReviewPanel";
import { ArrowLeft } from "lucide-react";

export default function ReviewGamePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [record, setRecord] = useState<SavedGameRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    // 1. Try local saved games first (instant for local-only IDs)
    const localMatch = loadLocalSavedGames().find((g) => g.id === id);
    if (localMatch) {
      setRecord(localMatch);
      setLoading(false);
      return;
    }

    // 2. Fetch from Neon Postgres (/api/history/[id])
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
        <span className="text-sm font-extrabold text-emerald-400">
          {resultLabel}
        </span>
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

      <GameReviewPanel
        moves={reviewedMoves}
        orientation={record.playerColor}
        defaultFilterColor={record.source === "local" ? "both" : record.playerColor}
      />
    </div>
  );
}
