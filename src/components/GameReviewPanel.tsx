"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Chess, Color, Square } from "chess.js";
import { CoachSeverity } from "@/lib/chess-coach";
import { countSeverities, ReviewedMove } from "@/lib/game-review";
import { CoachProfileConfig, DEFAULT_COACH_CONFIG } from "@/lib/positional-coach";
import { ChessBoard } from "./ChessBoard";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";

interface ContinuationStep {
  uci: string;
  sanEs: string;
  from: Square;
  to: Square;
  fenAfter: string;
}

interface DeepAnalysis {
  isBookMove: boolean;
  openingName: string | null;
  masterGames: number;
  evalAfter: number | null;
  mateAfter: number | null;
  bestMoveUci: string | null;
  bestMoveEs: string | null;
  bestContinuation: ContinuationStep[];
  playedContinuation: ContinuationStep[];
}

interface GameReviewPanelProps {
  moves: ReviewedMove[];
  orientation?: Color;
  defaultFilterColor?: Color | "both";
  coachConfig?: CoachProfileConfig;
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

function formatEval(evalNum: number | null, mate: number | null): string | null {
  if (mate !== null) return mate > 0 ? `+M${mate}` : `-M${Math.abs(mate)}`;
  if (evalNum === null) return null;
  const sign = evalNum > 0 ? "+" : "";
  return `${sign}${evalNum.toFixed(2)}`;
}

export function GameReviewPanel({
  moves,
  orientation = "w",
  defaultFilterColor = "both",
  coachConfig = DEFAULT_COACH_CONFIG,
  showBoard = true,
}: GameReviewPanelProps) {
  const [colorScope, setColorScope] = useState<Color | "both">(defaultFilterColor);
  const [severityFilter, setSeverityFilter] = useState<CoachSeverity | null>(null);
  const [selectedPly, setSelectedPly] = useState<number>(moves.length > 0 ? 0 : -1);

  // Unified Stockfish + Lichess Masters analysis cache per ply
  const analysisCacheRef = useRef<Map<number, DeepAnalysis>>(new Map());
  const [deepAnalysis, setDeepAnalysis] = useState<DeepAnalysis | null>(null);
  const [loadingDeep, setLoadingDeep] = useState(false);

  // Interactive Continuation Player state ("best" = Stockfish best line, "punish" = how opponent punishes played move)
  const [contMode, setContMode] = useState<"none" | "best" | "punish">("none");
  const [contIdx, setContIdx] = useState(0);

  const scopedMoves = useMemo(
    () => moves.filter((m) => colorScope === "both" || m.color === colorScope),
    [moves, colorScope]
  );

  const counts = useMemo(
    () => countSeverities(moves, colorScope),
    [moves, colorScope]
  );

  // Accuracy % score (Chess.com style: weighted by move quality)
  const accuracyPercent = useMemo(() => {
    const total = scopedMoves.length;
    if (total === 0) return 100;
    const score =
      counts.brilliant * 100 +
      counts.excellent * 98 +
      counts.good * 88 +
      counts.inaccuracy * 65 +
      counts.mistake * 35 +
      counts.blunder * 5;
    return Math.min(100, Math.max(0, Math.round(score / total)));
  }, [counts, scopedMoves.length]);

  const visibleList = useMemo(
    () =>
      severityFilter
        ? scopedMoves.filter((m) => m.feedback.severity === severityFilter)
        : scopedMoves,
    [scopedMoves, severityFilter]
  );

  const activeMove =
    selectedPly >= 0 && selectedPly < moves.length ? moves[selectedPly] : null;

  // Fetch Stockfish + Lichess Masters Book info for the selected move (cached!)
  useEffect(() => {
    setContMode("none");
    setContIdx(0);
    if (!activeMove) {
      setDeepAnalysis(null);
      return;
    }

    const cached = analysisCacheRef.current.get(activeMove.ply);
    if (cached) {
      setDeepAnalysis(cached);
      setLoadingDeep(false);
      return;
    }

    let cancelled = false;
    setLoadingDeep(true);
    setDeepAnalysis(null);

    fetch("/api/coach/analyze-position", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fenBefore: activeMove.fenBefore,
        fenAfter: activeMove.fenAfter,
        playedUci: `${activeMove.from}${activeMove.to}`,
        moveNumber: activeMove.moveNumber,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DeepAnalysis | null) => {
        if (cancelled || !data) return;
        analysisCacheRef.current.set(activeMove.ply, data);
        setDeepAnalysis(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDeep(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeMove]);

  const activeContSteps =
    contMode === "best"
      ? deepAnalysis?.bestContinuation || []
      : contMode === "punish"
      ? deepAnalysis?.playedContinuation || []
      : [];

  const activeContStep =
    contMode !== "none" && activeContSteps[contIdx] ? activeContSteps[contIdx] : null;

  const displayedFen = activeContStep
    ? activeContStep.fenAfter
    : activeMove
    ? activeMove.fenAfter
    : INITIAL_FEN;

  const displayedLastMove = activeContStep
    ? { from: activeContStep.from, to: activeContStep.to }
    : activeMove
    ? { from: activeMove.from, to: activeMove.to }
    : null;

  const handleCardClick = (sev: CoachSeverity) => {
    const matching = scopedMoves.filter((m) => m.feedback.severity === sev);
    if (matching.length === 0) return;

    if (severityFilter === sev) {
      const currentPos = matching.findIndex((m) => m.ply === selectedPly);
      const next = matching[(currentPos + 1) % matching.length];
      setSelectedPly(next.ply);
    } else {
      setSeverityFilter(sev);
      setSelectedPly(matching[0].ply);
    }
  };

  const stepPrev = () => {
    if (contMode !== "none") {
      if (contIdx > 0) setContIdx((i) => i - 1);
      else setContMode("none");
      return;
    }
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
    if (contMode !== "none") {
      if (contIdx < activeContSteps.length - 1) setContIdx((i) => i + 1);
      else setContMode("none");
      return;
    }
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

  const evalLabel = deepAnalysis
    ? formatEval(deepAnalysis.evalAfter, deepAnalysis.mateAfter)
    : null;

  const isBook = Boolean(deepAnalysis?.isBookMove);

  return (
    <div className="space-y-3.5 max-w-[440px] mx-auto">
      {/* Unified Professor Speech Bubble (Chess.com Review Style!) */}
      {activeMove && (
        <div className="flex items-start gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/50 flex items-center justify-center text-2xl shrink-0 mt-0.5">
            {coachConfig.coach_emoji}
          </div>
          <div className="flex-1 rounded-2xl bg-slate-900 border-2 border-slate-700 p-3.5 space-y-1.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {isBook ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-700/80 text-amber-100 border border-amber-500/60">
                    <BookOpen className="w-3.5 h-3.5" /> Jugada de libro
                  </span>
                ) : (
                  <span
                    className={`text-xs font-black px-2 py-0.5 rounded-md ${
                      SEVERITY_META.find((s) => s.key === activeMove.feedback.severity)
                        ?.pillClass || "bg-slate-700 text-white"
                    }`}
                  >
                    {activeMove.feedback.badge} {activeMove.feedback.label}
                  </span>
                )}
                <span className="font-mono text-sm font-black text-white">
                  {activeMove.moveNumber}
                  {activeMove.color === "w" ? "." : "..."} {activeMove.sanEs}
                </span>
              </div>

              {evalLabel && (
                <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-emerald-300">
                  {evalLabel}
                </span>
              )}
            </div>

            {contMode !== "none" && activeContStep ? (
              <div className="space-y-1">
                <p className="text-xs font-extrabold uppercase text-sky-300">
                  {contMode === "best"
                    ? `▶ Continuación de la mejor jugada (${contIdx + 1}/${activeContSteps.length})`
                    : `⚡ Cómo te castiga el rival (${contIdx + 1}/${activeContSteps.length})`}
                </p>
                <div className="flex flex-wrap gap-1">
                  {activeContSteps.map((s, idx) => (
                    <button
                      key={`${s.uci}-${idx}`}
                      type="button"
                      onClick={() => setContIdx(idx)}
                      className={`px-2 py-0.5 rounded-md font-mono text-xs font-bold ${
                        idx === contIdx
                          ? "bg-sky-400 text-slate-950"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {s.sanEs}
                    </button>
                  ))}
                </div>
              </div>
            ) : isBook ? (
              <p className="text-sm text-slate-100 leading-snug">
                <strong>{deepAnalysis?.openingName || "Teoría de aperturas"}</strong> — jugada teórica vista en{" "}
                <strong className="text-amber-300">
                  {deepAnalysis?.masterGames.toLocaleString("es-AR")} partidas de maestros
                </strong>
                . ¡Muy bien!
              </p>
            ) : (
              <div className="space-y-1">
                <p className="text-sm text-slate-100 leading-snug">
                  {activeMove.feedback.message}
                </p>
                {deepAnalysis?.bestMoveEs &&
                  deepAnalysis.bestMoveUci !== `${activeMove.from}${activeMove.to}` && (
                    <p className="text-xs font-bold text-sky-300">
                      💡 Mejor según Stockfish:{" "}
                      <span className="font-mono text-sm">{deepAnalysis.bestMoveEs}</span>
                      {deepAnalysis.openingName ? ` · ${deepAnalysis.openingName}` : ""}
                    </p>
                  )}
                {loadingDeep && (
                  <p className="text-xs text-slate-400">
                    Consultando Stockfish y libro de maestros...
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Replay Board */}
      {showBoard && (
        <>
          <ChessBoard
            fen={displayedFen}
            orientation={orientation}
            interactive={false}
            lastMove={displayedLastMove}
            dangerSquare={
              contMode === "none" ? activeMove?.feedback.dangerSquare ?? null : null
            }
            onMove={() => {}}
          />

          {/* Continuation Action Bar (Chess.com style: Ver mejor / Ver castigo / Siguiente!) */}
          <div className="space-y-2">
            {contMode !== "none" ? (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={stepPrev}
                  className="py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-bold text-white flex items-center justify-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Ant.
                </button>
                <button
                  type="button"
                  onClick={() => setContMode("none")}
                  className="py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-xs font-extrabold text-amber-200 flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-4 h-4" /> Partida
                </button>
                <button
                  type="button"
                  onClick={stepNext}
                  className="py-2.5 rounded-xl bg-sky-500 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-1"
                >
                  Sig. <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!deepAnalysis?.bestContinuation?.length}
                    onClick={() => {
                      setContMode("best");
                      setContIdx(0);
                    }}
                    className="py-2.5 px-3 rounded-xl bg-sky-500/20 border border-sky-500/50 text-sky-200 disabled:opacity-40 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-4 h-4" /> Ver mejor continuación
                  </button>
                  <button
                    type="button"
                    disabled={!deepAnalysis?.playedContinuation?.length}
                    onClick={() => {
                      setContMode("punish");
                      setContIdx(0);
                    }}
                    className="py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 disabled:opacity-40 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Zap className="w-4 h-4" /> Ver respuesta rival
                  </button>
                </div>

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
                    className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold active:scale-95"
                  >
                    Siguiente <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* 6 Clickable Summary Cards */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Precisión:
            </p>
            <span className="text-sm font-black px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/50 text-emerald-300">
              {accuracyPercent}%
            </span>
          </div>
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
                  colorScope === opt.id ? "bg-emerald-600 text-white" : "text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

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
            <FilterX className="w-4 h-4" /> Mostrar todas ({scopedMoves.length})
          </button>
        )}
      </div>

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
            const cachedBook = analysisCacheRef.current.get(m.ply)?.isBookMove;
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
                  className={`text-[11px] font-black px-1.5 py-0.5 rounded-md ${
                    cachedBook ? "bg-amber-700 text-amber-100" : meta.pillClass
                  }`}
                >
                  {cachedBook ? "📖" : meta.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
