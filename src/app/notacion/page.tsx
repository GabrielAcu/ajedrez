"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Chess, Square } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { NotationSheet } from "@/components/NotationSheet";
import { normalizeNotationInput, toSpanishSan } from "@/lib/notation";
import {
  playChessMoveSound,
  playErrorSound,
  playSuccessSound,
} from "@/lib/chess-sounds";
import {
  addXpAndTouchStreak,
  loadLocalProgress,
  saveLocalProgress,
} from "@/lib/local-progress";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  Check,
  Delete,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";

interface DrillGame {
  id: string;
  title: string;
  subtitle: string;
  /** UCI moves forming a real instructional game (both White & Black!) */
  uciMoves: string[];
}

const DRILL_GAMES: DrillGame[] = [
  {
    id: "italiana-clasica",
    title: "Planilla #1: Apertura Italiana y Enroque",
    subtitle: "Anotá tus jugadas y las del rival (peones, piezas y O-O)",
    uciMoves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "e1g1", "g8f6"],
  },
  {
    id: "fegatello-planilla",
    title: "Planilla #2: Capturas y Jaques (Fegatello)",
    subtitle: "Practicá anotar capturas (x) y jaques (+)",
    uciMoves: [
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
      "f1c4",
      "g8f6",
      "f3g5",
      "d7d5",
      "e4d5",
      "f6d5",
      "g5f7",
      "e8f7",
      "d1f3",
    ],
  },
  {
    id: "mate-pastor-planilla",
    title: "Planilla #3: Jaque Mate (#)",
    subtitle: "Aprendé a anotar el remate con # en la tarjeta",
    uciMoves: ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"],
  },
];

const PIECE_KEYS = ["C", "A", "T", "D", "R", "x", "+", "#", "O-O"];
const FILE_KEYS = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANK_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8"];

export default function NotationTrainerPage() {
  const { addCloudXp } = useAuth();
  const [gameIdx, setGameIdx] = useState(0);
  const [plyIdx, setPlyIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [completed, setCompleted] = useState(false);

  const drill = DRILL_GAMES[gameIdx];

  // Precompute board states & Spanish SAN for every move of the drill
  const steps = useMemo(() => {
    const g = new Chess();
    const list: {
      fenAfter: string;
      from: Square;
      to: Square;
      sanEn: string;
      sanEs: string;
      mover: "Blancas" | "Negras";
      captured: boolean;
      isCheck: boolean;
      isCheckmate: boolean;
      isCastle: boolean;
    }[] = [];

    for (const uci of drill.uciMoves) {
      const from = uci.slice(0, 2) as Square;
      const to = uci.slice(2, 4) as Square;
      const mv = g.move({ from, to, promotion: "q" });
      if (!mv) break;
      list.push({
        fenAfter: g.fen(),
        from: mv.from,
        to: mv.to,
        sanEn: mv.san,
        sanEs: toSpanishSan(mv.san),
        mover: mv.color === "w" ? "Blancas" : "Negras",
        captured: Boolean(mv.captured),
        isCheck: g.isCheck(),
        isCheckmate: g.isCheckmate(),
        isCastle: mv.flags.includes("k") || mv.flags.includes("q"),
      });
    }
    return list;
  }, [drill]);

  const currentStep = steps[plyIdx];
  const annotatedSoFar = steps.slice(0, completed ? steps.length : plyIdx).map((s) => s.sanEn);

  const selectDrill = (idx: number) => {
    setGameIdx(idx);
    setPlyIdx(0);
    setTyped("");
    setErrorMsg(null);
    setShowAnswer(false);
    setCompleted(false);
  };

  const handleCheck = () => {
    if (!currentStep || completed) return;
    const expected = normalizeNotationInput(currentStep.sanEs);
    const got = normalizeNotationInput(typed);

    if (got === expected) {
      playChessMoveSound({
        captured: currentStep.captured,
        isCheck: currentStep.isCheck,
        isCheckmate: currentStep.isCheckmate,
        isCastle: currentStep.isCastle,
      });
      setTyped("");
      setErrorMsg(null);
      setShowAnswer(false);

      if (plyIdx + 1 >= steps.length) {
        setCompleted(true);
        playSuccessSound();
        const prog = loadLocalProgress();
        const updated = addXpAndTouchStreak(prog, 35);
        saveLocalProgress(updated);
        addCloudXp(35);
      } else {
        setPlyIdx((p) => p + 1);
      }
    } else {
      playErrorSound();
      setErrorMsg(
        `Revisá: movieron las ${currentStep.mover} de ${currentStep.from} a ${currentStep.to}. Recordá: peón NO lleva letra, y piezas en español (C, A, T, D, R).`
      );
    }
  };

  const appendKey = (k: string) => {
    setErrorMsg(null);
    if (k === "O-O") {
      setTyped("O-O");
      return;
    }
    setTyped((prev) => (prev.length < 8 ? prev + k : prev));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/aprender"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Guía
        </Link>
        <span className="text-sm font-extrabold text-sky-400">
          Jugada {Math.min(plyIdx + 1, steps.length)}/{steps.length}
        </span>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold text-white">
          ✍️ Entrenador de Notación
        </h1>
        <p className="text-sm text-slate-300 leading-snug">
          Practicá cómo escribir en tu tarjeta de torneo tanto tus jugadas (Blancas) como las del rival (Negras).
        </p>
      </header>

      {/* Drill Selector */}
      <div className="grid grid-cols-3 gap-2">
        {DRILL_GAMES.map((d, i) => (
          <button
            key={d.id}
            type="button"
            onClick={() => selectDrill(i)}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition ${
              gameIdx === i
                ? "bg-sky-600 text-white border-sky-400"
                : "bg-slate-900 text-slate-300 border-slate-800"
            }`}
          >
            Planilla #{i + 1}
          </button>
        ))}
      </div>

      {/* Current move prompt */}
      {!completed && currentStep && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                currentStep.mover === "Blancas"
                  ? "bg-white text-slate-950"
                  : "bg-slate-700 text-white"
              }`}
            >
              Movió: {currentStep.mover} ({currentStep.mover === "Blancas" ? "Tu jugada" : "Rival"})
            </span>
            <button
              type="button"
              onClick={() => setShowAnswer(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-300"
            >
              <HelpCircle className="w-4 h-4" /> Ver respuesta
            </button>
          </div>
          <p className="text-base font-extrabold text-white">
            ¿Cómo anotás la jugada resaltada ({currentStep.from} → {currentStep.to})?
          </p>
          {showAnswer && (
            <p className="text-sm font-extrabold text-amber-300">
              Respuesta correcta: <span className="font-mono text-base">{currentStep.sanEs}</span>
            </p>
          )}
        </div>
      )}

      {/* Board showing the move highlighted */}
      {currentStep && (
        <ChessBoard
          fen={currentStep.fenAfter}
          interactive={false}
          lastMove={{ from: currentStep.from, to: currentStep.to }}
          onMove={() => {}}
        />
      )}

      {/* Custom Mobile Notation Keyboard */}
      {!completed ? (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3">
          {/* Display & Submit */}
          <div className="flex gap-2">
            <div className="flex-1 h-12 rounded-xl bg-slate-950 border-2 border-sky-500/60 flex items-center justify-center font-mono text-xl font-black text-white tracking-wider">
              {typed || <span className="text-slate-600 text-sm font-sans">Tocá las teclas...</span>}
            </div>
            <button
              type="button"
              onClick={() => setTyped((p) => p.slice(0, -1))}
              className="w-12 h-12 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center active:scale-95"
              aria-label="Borrar"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleCheck}
              className="px-4 h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center gap-1 active:scale-95"
            >
              <Check className="w-5 h-5" /> OK
            </button>
          </div>

          {errorMsg && (
            <p className="text-sm font-semibold text-rose-200 bg-rose-950/80 border border-rose-500/40 rounded-xl p-2.5">
              {errorMsg}
            </p>
          )}

          {/* Pieces & symbols row */}
          <div className="grid grid-cols-9 gap-1">
            {PIECE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => appendKey(k)}
                className="py-2.5 rounded-lg bg-sky-950/80 border border-sky-500/40 text-sky-200 font-mono font-extrabold text-sm active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>

          {/* Files a-h */}
          <div className="grid grid-cols-8 gap-1">
            {FILE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => appendKey(k)}
                className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono font-bold text-base active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>

          {/* Ranks 1-8 */}
          <div className="grid grid-cols-8 gap-1">
            {RANK_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => appendKey(k)}
                className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300 font-mono font-bold text-base active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-emerald-400 mx-auto" />
          <p className="text-lg font-extrabold text-emerald-200">
            ¡Planilla completada! (+35 XP) 🏆
          </p>
          <p className="text-sm text-emerald-50">
            Anotaste perfecto tanto las jugadas de Blancas como las de Negras.
          </p>
          <button
            type="button"
            onClick={() => selectDrill((gameIdx + 1) % DRILL_GAMES.length)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
          >
            <RotateCcw className="w-4 h-4" /> Practicar siguiente planilla
          </button>
        </div>
      )}

      {/* Live Tournament Scorecard */}
      <NotationSheet
        englishMoves={annotatedSoFar}
        title="Tu Tarjeta de Torneo (en vivo)"
      />
    </div>
  );
}
