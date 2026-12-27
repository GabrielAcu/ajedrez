"use client";

import React, { useEffect, useState } from "react";
import { Chess, PieceSymbol, Square } from "chess.js";
import { ChessPuzzle, PUZZLES, PuzzleDifficulty } from "@/lib/puzzles-data";
import { ChessBoard } from "@/components/ChessBoard";
import { playErrorSound, playSuccessSound } from "@/lib/chess-sounds";
import {
  addXpAndTouchStreak,
  DEFAULT_PROGRESS,
  loadLocalProgress,
  LocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from "lucide-react";

export default function PuzzlesPage() {
  const { addCloudXp } = useAuth();
  const [progress, setProgress] = useState<LocalProgress>(DEFAULT_PROGRESS);
  const [filter, setFilter] = useState<PuzzleDifficulty>("facil");
  const [activeIdx, setActiveIdx] = useState(0);

  const filtered = PUZZLES.filter((p) => p.difficulty === filter);
  const puzzle: ChessPuzzle = filtered[activeIdx] || filtered[0];

  const [fen, setFen] = useState(puzzle.fen);
  const [solved, setSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setProgress(loadLocalProgress());
  }, []);

  useEffect(() => {
    setFen(puzzle.fen);
    setSolved(false);
    setWrongMsg(null);
    setShowHint(false);
  }, [puzzle.id, puzzle.fen]);

  const solvedSet = new Set(progress.solvedPuzzles);
  const countSolved = (diff: PuzzleDifficulty) =>
    PUZZLES.filter((p) => p.difficulty === diff && solvedSet.has(p.id)).length;

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (solved) return;
    const sim = new Chess(fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    const uciFull = `${from}${to}${promotion || ""}`;
    const uciShort = `${from}${to}`;

    if (puzzle.solution.includes(uciFull) || puzzle.solution.includes(uciShort)) {
      playSuccessSound();
      setFen(sim.fen());
      setSolved(true);
      setWrongMsg(null);
      setShowHint(false);

      const current = loadLocalProgress();
      if (!current.solvedPuzzles.includes(puzzle.id)) {
        current.solvedPuzzles.push(puzzle.id);
        const updated = addXpAndTouchStreak(current, puzzle.xp);
        saveLocalProgress(updated);
        setProgress(updated);
        addCloudXp(puzzle.xp);
      }
    } else {
      playErrorSound();
      setWrongMsg(`Casi... ${mv.san} no es la mejor jugada. ¡Intentá otra vez!`);
    }
  };

  const handleNext = () => {
    setActiveIdx((i) => (i + 1) % filtered.length);
  };

  const handlePrev = () => {
    setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
  };

  const alreadyDone = solvedSet.has(puzzle.id);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Puzzles Tácticos</h1>
          <p className="text-sm text-slate-300">
            Resueltos: {PUZZLES.filter((p) => solvedSet.has(p.id)).length}/{PUZZLES.length} (12 por nivel)
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-sm font-extrabold shrink-0">
          +{puzzle.xp} XP
        </span>
      </header>

      {/* Difficulty tabs with per-level progress */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: "facil", label: "🟢 Fácil" },
            { id: "medio", label: "🟡 Medio" },
            { id: "dificil", label: "🔴 Difícil" },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFilter(f.id);
              setActiveIdx(0);
            }}
            className={`py-2.5 px-2 rounded-xl text-sm font-extrabold border transition flex flex-col items-center gap-0.5 ${
              filter === f.id
                ? "bg-emerald-600 text-white border-emerald-400"
                : "bg-slate-900 text-slate-300 border-slate-800"
            }`}
          >
            <span>{f.label}</span>
            <span className="text-xs opacity-90">{countSolved(f.id)}/12</span>
          </button>
        ))}
      </div>

      {/* Puzzle Header Card */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-slate-800 text-sky-300">
            {puzzle.theme}
          </span>
          <div className="flex items-center gap-2">
            {alreadyDone && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Resuelto
              </span>
            )}
            <span className="text-xs font-bold text-slate-400">
              {activeIdx + 1} / {filtered.length}
            </span>
          </div>
        </div>
        <h2 className="text-lg font-extrabold text-white">
          #{activeIdx + 1} · {puzzle.title}
        </h2>
        <p className="text-base text-slate-200 leading-snug">{puzzle.prompt}</p>
      </div>

      {/* Board */}
      <ChessBoard
        fen={fen}
        interactive={!solved}
        allowedColor="w"
        hintSquares={showHint ? { from: puzzle.hintFrom, to: puzzle.hintTo } : null}
        onMove={handleMove}
      />

      {/* Feedback / Controls */}
      {!solved ? (
        <div className="max-w-[440px] mx-auto space-y-2.5">
          {wrongMsg && (
            <p className="text-sm font-bold text-rose-200 bg-rose-950/80 border border-rose-500/50 rounded-xl px-3.5 py-2.5">
              {wrongMsg}
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="flex items-center justify-center gap-1 py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-sm font-bold"
            >
              <ChevronLeft className="w-4 h-4" /> Ant.
            </button>
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-sm font-extrabold"
            >
              <Lightbulb className="w-4 h-4" /> Pista
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center justify-center gap-1 py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-sm font-bold"
            >
              Sig. <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-base font-extrabold text-emerald-200">¡Correcto! 🎉</p>
              <p className="text-sm text-emerald-50 mt-1 leading-relaxed">
                {puzzle.explanation}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFen(puzzle.fen);
                setSolved(false);
              }}
              className="py-3 px-4 rounded-xl bg-slate-900 text-slate-200 text-sm font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Repetir
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-1.5"
            >
              Siguiente <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
