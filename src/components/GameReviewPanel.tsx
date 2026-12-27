"use client";

import React, { useMemo, useState } from "react";
import { Chess, Color } from "chess.js";
import { CoachSeverity } from "@/lib/chess-coach";
import { countSeverities, ReviewedMove } from "@/lib/game-review";
import { ChessBoard } from "./ChessBoard";
import { CoachBanner } from "./CoachBanner";
import { ChevronLeft, ChevronRight, FilterX } from "lucide-react";

interface GameReviewPanelProps {
  moves: ReviewedMove[];
  orientation?: Color;
  defaultFilterColor?: Color | "both";
  showBoard?: boolean;
}

const SEVERITY_META: {
  key: CoachSeverity;
  badge: string;
  label: string;
  cardClass: string;
  activeClass: string;
  pillClass: string;
}[] = [
  {
    key: "brilliant",
    badge: "!!",
    label: "Brillante",
    cardClass: "bg-cyan-950/60 border-cyan-500/40 text-cyan-200",
    activeClass: "ring-2 ring-cyan-300 bg-cyan-900/80 border-cyan-300",
    pillClass: "bg-cyan-400 text-slate-950",
  },
  {
    key: "excellent",
    badge: "!",
    label: "Excelente",
    cardClass: "bg-emerald-950/60 border-emerald-500/40 text-emerald-200",
    activeClass: "ring-2 ring-emerald-300 bg-emerald-900/80 border-emerald-300",
    pillClass: "bg-emerald-400 text-slate-950",
  },
  {
    key: "good",
    badge: "✓",
    label: "Bueno",
    cardClass: "bg-teal-950/60 border-teal-500/40 text-teal-200",
    activeClass: "ring-2 ring-teal-300 bg-teal-900/80 border-teal-300",
    pillClass: "bg-teal-400 text-slate-950",
  },
  {
    key: "inaccuracy",
    badge: "?!",
    label: "Impreciso",
    cardClass: "bg-amber-950/60 border-amber-500/40 text-amber-200",
    activeClass: "ring-2 ring-amber-300 bg-amber-900/80 border-amber-300",
    pillClass: "bg-amber-400 text-slate-950",
  },
  {
    key: "mistake",
    badge: "?",
    label: "Malo",
    cardClass: "bg-orange-950/60 border-orange-500/40 text-orange-200",
    activeClass: "ring-2 ring-orange-300 bg-orange-900/80 border-orange-300",
    pillClass: "bg-orange-500 text-white",
  },
  {
    key: "blunder",
    badge: "??",
    label: "Pésimo",
    cardClass: "bg-rose-950/60 border-rose-500/40 text-rose-200",
    activeClass: "ring-2 ring-rose-300 bg-rose-900/80 border-rose-300",
    pillClass: "bg-rose-500 text-white",
  },
];

const INITIAL_FEN = new Chess().fen();

export function GameReviewPanel({
  moves,
  orientation = "w",
  defaultFilterColor = "both",
  showBoard = true,
}: GameReviewPanelProps) {
  const [colorScope, setColorScope] = useState<Color | "both">(defaultFilterColor);
  const [severityFilter, setSeverityFilter] = useState<CoachSeverity | null>(null);
  const [selectedPly, setSelectedPly] = useState<number>(
    moves.length > 0 ? moves.length - 1 : -1
  );

  const scopedMoves = useMemo(
    () =>
      moves.filter((m) => colorScope === "both" || m.color === colorScope),
    [moves, colorScope]
  );

  const counts = useMemo(
    () => countSeverities(moves, colorScope),
    [moves, colorScope]
  );

  const visibleList = useMemo(
    () =>
      severityFilter
        ? scopedMoves.filter((m) => m.feedback.severity === severityFilter)
        : scopedMoves,
    [scopedMoves, severityFilter]
  );

  const activeMove =
    selectedPly >= 0 && selectedPly < moves.length ? moves[selectedPly] : null;

  const handleCardClick = (sev: CoachSeverity) => {
    const matching = scopedMoves.filter((m) => m.feedback.severity === sev);
    if (matching.length === 0) return;

    if (severityFilter === sev) {
      // Cycle to next move of this severity
      const currentPos = matching.findIndex((m) => m.ply === selectedPly);
      const next = matching[(currentPos + 1) % matching.length];
      setSelectedPly(next.ply);
    } else {
      setSeverityFilter(sev);
      setSelectedPly(matching[0].ply);
    }
  };

  const stepPrev = () => {
    if (visibleList.length === 0) return;
    if (severityFilter) {
      const idx = visibleList.findIndex((m) => m.ply === selectedPly);
      const prevIdx = idx <= 0 ? visibleList.length - 1 : idx - 1;
      setSelectedPly(visibleList[prevIdx].ply);
    } else {
      setSelectedPly((p) => Math.max(0, p - 1));
    }
  };

  const stepNext = () => {
    if (visibleList.length === 0) return;
    if (severityFilter) {
      const idx = visibleList.findIndex((m) => m.ply === selectedPly);
      const nextIdx = idx < 0 || idx >= visibleList.length - 1 ? 0 : idx + 1;
      setSelectedPly(visibleList[nextIdx].ply);
    } else {
      setSelectedPly((p) => Math.min(moves.length - 1, p + 1));
    }
  };

  if (moves.length === 0) {
    return (
      <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border border-slate-800 p-4 text-center text-sm text-slate-400">
        Todavía no hay jugadas para revisar.
      </div>
    );
  }

  return (
    <div className="space-y-3.5 max-w-[440px] mx-auto">
      {/* Scope selector + instructions */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Tocá una categoría para ver las jugadas
          </p>
          <div className="flex gap-1 bg-slate-950 p-1 rounded-xl">
            {(
              [
                { id: "both", label: "Todas" },
                { id: "w", label: "⬜ Blancas" },
                { id: "b", label: "⬛ Negras" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setColorScope(opt.id);
                  setSeverityFilter(null);
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                  colorScope === opt.id
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Clickable Summary Cards */}
        <div className="grid grid-cols-3 gap-2 text-center">
          {SEVERITY_META.map((meta) => {
            const count = counts[meta.key];
            const isSelected = severityFilter === meta.key;
            return (
              <button
                key={meta.key}
                type="button"
                disabled={count === 0}
                onClick={() => handleCardClick(meta.key)}
                className={`rounded-xl border p-2.5 transition active:scale-95 disabled:opacity-40 ${
                  isSelected ? meta.activeClass : meta.cardClass
                }`}
              >
                <p className="text-lg font-black leading-none">{count}</p>
                <p className="text-xs font-extrabold mt-1">
                  {meta.badge} {meta.label}
                </p>
              </button>
            );
          })}
        </div>

        {severityFilter && (
          <button
            type="button"
            onClick={() => setSeverityFilter(null)}
            className="w-full py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <FilterX className="w-4 h-4" /> Mostrar todas las jugadas ({scopedMoves.length})
          </button>
        )}
      </div>

      {/* Selected move header + Coach explanation */}
      {activeMove && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-sm font-extrabold text-white">
              Jugada {activeMove.moveNumber} ({activeMove.color === "w" ? "Blancas" : "Negras"}):{" "}
              <span className="font-mono text-emerald-300">{activeMove.sanEs}</span>
            </span>
            <span className="text-xs font-bold text-slate-400">
              {activeMove.from} → {activeMove.to}
            </span>
          </div>

          <CoachBanner feedback={activeMove.feedback} />
        </div>
      )}

      {/* Interactive Replay Board */}
      {showBoard && (
        <>
          <ChessBoard
            fen={activeMove ? activeMove.fenAfter : INITIAL_FEN}
            orientation={orientation}
            interactive={false}
            lastMove={
              activeMove ? { from: activeMove.from, to: activeMove.to } : null
            }
            dangerSquare={activeMove?.feedback.dangerSquare ?? null}
            onMove={() => {}}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={stepPrev}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-extrabold text-slate-100 active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" /> Anterior
            </button>
            <button
              type="button"
              onClick={stepNext}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-extrabold text-slate-100 active:scale-95"
            >
              Siguiente <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      {/* Clickable Move List */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
          {severityFilter
            ? `Jugadas filtradas (${visibleList.length})`
            : `Todas las jugadas (${visibleList.length})`}
        </p>
        <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
          {visibleList.map((m) => {
            const meta = SEVERITY_META.find((s) => s.key === m.feedback.severity)!;
            const isCurrent = m.ply === selectedPly;
            return (
              <button
                key={m.ply}
                type="button"
                onClick={() => setSelectedPly(m.ply)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-sm font-mono font-bold transition ${
                  isCurrent
                    ? "bg-white text-slate-950 border-white scale-105"
                    : "bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-600"
                }`}
              >
                <span className="text-xs opacity-70">
                  {m.moveNumber}
                  {m.color === "w" ? "." : "..."}
                </span>
                <span>{m.sanEs}</span>
                <span
                  className={`text-[11px] font-black px-1.5 py-0.5 rounded-md ${meta.pillClass}`}
                >
                  {meta.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
