"use client";

import React from "react";
import { groupSpanishMoves } from "@/lib/notation";
import { ClipboardList } from "lucide-react";

interface NotationSheetProps {
  /** Move history in English SAN (from chess.history()) */
  englishMoves: string[];
  title?: string;
}

export function NotationSheet({
  englishMoves,
  title = "Planilla de Notación (Español)",
}: NotationSheetProps) {
  const pairs = groupSpanishMoves(englishMoves);

  return (
    <div className="max-w-[440px] mx-auto rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-sky-400" />
          <h3 className="text-sm font-extrabold text-white">{title}</h3>
        </div>
        <span className="text-xs font-bold text-slate-400">
          {englishMoves.length} jugadas
        </span>
      </div>

      {/* Quick legend */}
      <p className="text-xs text-slate-400 leading-relaxed">
        <strong className="text-slate-200">R</strong>=Rey ·{" "}
        <strong className="text-slate-200">D</strong>=Dama ·{" "}
        <strong className="text-slate-200">T</strong>=Torre ·{" "}
        <strong className="text-slate-200">A</strong>=Alfil ·{" "}
        <strong className="text-slate-200">C</strong>=Caballo ·{" "}
        <strong className="text-slate-200">x</strong>=come ·{" "}
        <strong className="text-slate-200">+</strong>=jaque ·{" "}
        <strong className="text-slate-200">#</strong>=mate
      </p>

      {pairs.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-3">
          Todavía no hay jugadas. Cuando muevan, se anotan acá automáticamente.
        </p>
      ) : (
        <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 divide-y divide-slate-800/80">
          <div className="grid grid-cols-12 px-3 py-1.5 text-xs font-extrabold uppercase text-slate-400 bg-slate-900/90 sticky top-0">
            <span className="col-span-2">#</span>
            <span className="col-span-5">Blancas</span>
            <span className="col-span-5">Negras</span>
          </div>
          {pairs.map((p, idx) => {
            const isLastRow = idx === pairs.length - 1;
            return (
              <div
                key={p.moveNumber}
                className="grid grid-cols-12 px-3 py-2 text-sm font-mono items-center"
              >
                <span className="col-span-2 text-slate-500 font-bold">
                  {p.moveNumber}.
                </span>
                <span
                  className={`col-span-5 font-bold ${
                    isLastRow && !p.black ? "text-emerald-300" : "text-white"
                  }`}
                >
                  {p.white}
                </span>
                <span
                  className={`col-span-5 font-bold ${
                    isLastRow && p.black ? "text-emerald-300" : "text-slate-200"
                  }`}
                >
                  {p.black || "—"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
