"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Chess, PieceSymbol, Square } from "chess.js";
import { ChessBoard } from "@/components/ChessBoard";
import { getBestBotMove } from "@/lib/chess-coach";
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
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";

interface EndgameDrill {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  xp: number;
  fen: string;
  tip: string;
}

const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: "end-2-torres",
    title: "1. Mate de la Escalera (2 Torres)",
    subtitle: "Empujá al Rey negro fila por fila hasta el borde",
    tag: "Esencial",
    xp: 40,
    fen: "4k3/8/8/8/8/8/R6R/4K3 w - - 0 1",
    tip: "Usá una Torre para cortar una fila y la otra para dar jaque en la fila siguiente, como subiendo una escalera.",
  },
  {
    id: "end-dama",
    title: "2. Mate de Rey + Dama vs Rey",
    subtitle: "Encerrá al Rey rival ¡cuidado con no ahogarlo!",
    tag: "Fundamental",
    xp: 50,
    fen: "4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1",
    tip: "Poné tu Dama a distancia de salto de caballo del Rey negro para llevarlo al borde, y luego acercá tu Rey para el mate.",
  },
  {
    id: "end-torre",
    title: "3. Mate de Rey + Torre vs Rey",
    subtitle: "La técnica de la caja que todo jugador de 1000+ domina",
    tag: "Torneo 🏆",
    xp: 60,
    fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1",
    tip: "Cortá al Rey negro con la Torre formando una caja cada vez más chica y acercá tu Rey enfrente del suyo (Oposición).",
  },
  {
    id: "end-peon",
    title: "4. Rey + Peón vs Rey (Coronación)",
    subtitle: "Llevá tu Rey adelante del peón para coronar seguro",
    tag: "Clave 900+",
    xp: 55,
    fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
    tip: "Tu Rey ya está adelante del peón en la fila 6: ¡siempre ganás! Acompañá el peón hasta e8, coroná Dama y dá Jaque Mate.",
  },
];

const STORAGE_KEY = "ajedrez_endgames_done";

export default function EndgamesPage() {
  const { addCloudXp } = useAuth();
  const [active, setActive] = useState<EndgameDrill | null>(null);
  const [fen, setFen] = useState("");
  const [historyFens, setHistoryFens] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [doneIds, setDoneIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startDrill = (drill: EndgameDrill) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setActive(drill);
    setFen(drill.fen);
    setHistoryFens([drill.fen]);
    setLastMove(null);
    setBotThinking(false);
  };

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (!active || botThinking) return;
    const sim = new Chess(fen);
    if (sim.isGameOver()) return;

    const mv = sim.move({ from, to, promotion: promotion || "q" });
    if (!mv) return;

    const nextFen = sim.fen();
    playChessMoveSound({
      captured: Boolean(mv.captured),
      isCheck: sim.isCheck(),
      isCheckmate: sim.isCheckmate(),
    });
    setFen(nextFen);
    setHistoryFens((prev) => [...prev, nextFen]);
    setLastMove({ from: mv.from, to: mv.to });

    if (sim.isCheckmate()) {
      playSuccessSound();
      if (!doneIds.includes(active.id)) {
        const next = [...doneIds, active.id];
        setDoneIds(next);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        const prog = loadLocalProgress();
        saveLocalProgress(addXpAndTouchStreak(prog, active.xp));
        addCloudXp(active.xp);
      }
      return;
    }

    if (sim.isDraw()) {
      playErrorSound();
      return;
    }

    // Bot replies trying to resist checkmate
    setBotThinking(true);
    timerRef.current = setTimeout(() => {
      const reply = getBestBotMove(nextFen, "elo1100");
      if (reply) {
        const afterBot = new Chess(nextFen);
        const rmv = afterBot.move(reply);
        if (rmv) {
          playChessMoveSound({ captured: Boolean(rmv.captured) });
          const botFen = afterBot.fen();
          setFen(botFen);
          setHistoryFens((prev) => [...prev, botFen]);
          setLastMove({ from: rmv.from, to: rmv.to });
        }
      }
      setBotThinking(false);
    }, 220);
  };

  const handleUndo = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setBotThinking(false);
    if (historyFens.length <= 1) return;
    const back = historyFens.length >= 3 ? 2 : 1;
    const sliced = historyFens.slice(0, historyFens.length - back);
    setHistoryFens(sliced);
    setFen(sliced[sliced.length - 1]);
    setLastMove(null);
  };

  if (active) {
    const g = new Chess(fen);
    const won = g.isCheckmate() && g.turn() === "b";
    const stalemated = g.isStalemate();
    const otherDraw = g.isDraw() && !stalemated;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActive(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-700 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" /> Finales
          </button>
          <span className="text-sm font-extrabold text-amber-300">
            +{active.xp} XP
          </span>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-1.5">
          <h2 className="text-lg font-extrabold text-white">{active.title}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">💡 {active.tip}</p>
        </div>

        <ChessBoard
          key={active.id}
          fen={fen}
          interactive={!won && !stalemated && !otherDraw && !botThinking}
          allowedColor="w"
          lastMove={lastMove}
          onMove={handleMove}
        />

        {won ? (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-4 text-center space-y-3">
            <Sparkles className="w-7 h-7 text-emerald-400 mx-auto" />
            <p className="text-lg font-extrabold text-emerald-200">
              ¡JAQUE MATE! Final dominado (+{active.xp} XP) 🏆
            </p>
            <button
              type="button"
              onClick={() => setActive(null)}
              className="px-6 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm"
            >
              Volver a Escuela de Finales
            </button>
          </div>
        ) : stalemated || otherDraw ? (
          <div className="max-w-[440px] mx-auto rounded-2xl bg-amber-950/85 border-2 border-amber-500 p-4 text-center space-y-3">
            <p className="text-base font-extrabold text-amber-200">
              {stalemated
                ? "😅 ¡Ahogaste al Rey rival (Tablas)!"
                : "🤝 Empate — ¡Probá de nuevo!"}
            </p>
            <p className="text-sm text-amber-100">
              {stalemated
                ? "El Rey negro no estaba en jaque pero no tenía ninguna casilla legal. Dejale siempre 1 casilla mientras acercás tu Rey."
                : "Te faltó precisión para rematar el final."}
            </p>
            <button
              type="button"
              onClick={() => startDrill(active)}
              className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm"
            >
              Intentar de nuevo
            </button>
          </div>
        ) : (
          <div className="max-w-[440px] mx-auto grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyFens.length <= 1}
              className="py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200 disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Deshacer
            </button>
            <button
              type="button"
              onClick={() => startDrill(active)}
              className="py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-bold text-slate-200 flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" /> Reiniciar
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/aprender"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Guía
        </Link>
        <span className="text-sm font-extrabold text-emerald-400">
          {doneIds.length}/{ENDGAME_DRILLS.length} dominados
        </span>
      </div>

      <header className="space-y-1.5">
        <h1 className="text-2xl font-extrabold text-white">
          🏁 Escuela de Finales (Jugables)
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Practicá rematar finales reales jugando contra el Bot hasta dar Jaque Mate sin ahogar al Rey rival.
        </p>
      </header>

      <div className="space-y-3">
        {ENDGAME_DRILLS.map((drill) => {
          const done = doneIds.includes(drill.id);
          return (
            <button
              key={drill.id}
              type="button"
              onClick={() => startDrill(drill)}
              className={`w-full text-left rounded-2xl border p-4 active:scale-[0.98] transition flex items-center gap-3.5 ${
                done
                  ? "bg-emerald-950/30 border-emerald-500/40"
                  : "bg-slate-900 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-xl shrink-0">
                {done ? <CheckCircle2 className="w-6 h-6" /> : "🏁"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
                    {drill.tag}
                  </span>
                  <span className="text-xs font-extrabold text-amber-300">
                    +{drill.xp} XP
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-white mt-1">
                  {drill.title}
                </h3>
                <p className="text-sm text-slate-300 leading-snug">{drill.subtitle}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
