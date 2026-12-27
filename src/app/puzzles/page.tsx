"use client";

import React, { useEffect, useState } from "react";
import { Chess, PieceSymbol, Square } from "chess.js";
import { ChessPuzzle, PUZZLES, PuzzleDifficulty } from "@/lib/puzzles-data";
import { ChessBoard } from "@/components/ChessBoard";
import {
  addXpAndTouchStreak,
  DEFAULT_PROGRESS,
  loadLocalProgress,
  LocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import { CheckCircle2, ChevronRight, Lightbulb, RotateCcw, Sparkles } from "lucide-react";

export default function PuzzlesPage() {
  const { addCloudXp } = useAuth();
  const [progress, setProgress] = useState<LocalProgress>(DEFAULT_PROGRESS);
  const [filter, setFilter] = useState<"todos" | PuzzleDifficulty>("todos");
  const [activeIdx, setActiveIdx] = useState(0);

  const filtered = PUZZLES.filter((p) => filter === "todos" || p.difficulty === filter);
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

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (solved) return;
    const sim = new Chess(fen);
    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    const uciFull = `${from}${to}${promotion || ""}`;
    const uciShort = `${from}${to}`;

    if (puzzle.solution.includes(uciFull) || puzzle.solution.includes(uciShort)) {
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
      setWrongMsg(`Casi... ${mv.san} no es la mejor jugada. ¡Intentá otra vez!`);
    }
  };

  const handleNext = () => {
    setActiveIdx((i) => (i + 1) % filtered.length);
  };

  const alreadyDone = progress.solvedPuzzles.includes(puzzle.id);

  return (
    <div className="space-y-3.5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Puzzles Tácticos</h1>
          <p className="text-xs text-slate-400">
            Resueltos: {progress.solvedPuzzles.length}/{PUZZLES.length}
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
          +{puzzle.xp} XP
        </span>
      </header>

      {/* Difficulty filter */}
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { id: "todos", label: "Todos" },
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
            className={`py-1.5 rounded-xl text-[11px] font-bold border transition ${
              filter === f.id
                ? "bg-emerald-600 text-white border-emerald-500"
                : "bg-slate-900 text-slate-400 border-slate-800"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Puzzle Header Card */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-sky-300">
              {puzzle.theme}
            </span>
            {alreadyDone && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Resuelto
              </span>
            )}
          </div>
          <h2 className="text-sm font-extrabold text-white mt-1">
            #{activeIdx + 1} · {puzzle.title}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">{puzzle.prompt}</p>
        </div>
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
        <div className="max-w-[440px] mx-auto space-y-2">
          {wrongMsg && (
            <p className="text-xs font-semibold text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-xl px-3 py-2">
              {wrongMsg}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold"
            >
              <Lightbulb className="w-4 h-4" /> Ver pista
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold"
            >
              Saltar <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border border-emerald-500 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-extrabold text-emerald-200">¡Correcto! 🎉</p>
              <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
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
              className="py-2.5 px-3 rounded-xl bg-slate-900 text-slate-300 text-xs font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Repetir
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              Siguiente puzzle <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
