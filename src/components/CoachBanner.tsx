"use client";

import React from "react";
import { CoachFeedback, CoachSeverity } from "@/lib/chess-coach";
import { Lightbulb, RotateCcw, ShieldAlert } from "lucide-react";

interface CoachBannerProps {
  feedback: CoachFeedback | null;
  pendingBlunder?: {
    feedback: CoachFeedback;
    onUndo: () => void;
    onConfirmAnyway: () => void;
  } | null;
}

const SEVERITY_STYLES: Record<
  CoachSeverity,
  { container: string; badgeBg: string; titleColor: string }
> = {
  brilliant: {
    container: "bg-cyan-950/90 border-cyan-400",
    badgeBg: "bg-cyan-400 text-slate-950",
    titleColor: "text-cyan-200",
  },
  excellent: {
    container: "bg-emerald-950/85 border-emerald-500",
    badgeBg: "bg-emerald-400 text-slate-950",
    titleColor: "text-emerald-200",
  },
  good: {
    container: "bg-teal-950/75 border-teal-500/60",
    badgeBg: "bg-teal-400 text-slate-950",
    titleColor: "text-teal-200",
  },
  inaccuracy: {
    container: "bg-amber-950/80 border-amber-400/70",
    badgeBg: "bg-amber-400 text-slate-950",
    titleColor: "text-amber-200",
  },
  mistake: {
    container: "bg-orange-950/85 border-orange-500",
    badgeBg: "bg-orange-500 text-white",
    titleColor: "text-orange-200",
  },
  blunder: {
    container: "bg-rose-950/90 border-rose-500",
    badgeBg: "bg-rose-500 text-white",
    titleColor: "text-rose-200",
  },
};

export function CoachBanner({ feedback, pendingBlunder }: CoachBannerProps) {
  if (pendingBlunder) {
    return (
      <div className="w-full max-w-[440px] mx-auto rounded-2xl bg-rose-950/95 border-2 border-rose-500 p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500 text-white font-black text-base flex items-center justify-center shrink-0">
            ??
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-extrabold text-rose-100 leading-snug">
              🛑 ¡Pará un segundo! {pendingBlunder.feedback.title}
            </p>
            <p className="text-sm text-rose-100/90 mt-1 leading-relaxed">
              {pendingBlunder.feedback.message}
            </p>
            <div className="flex gap-2 mt-3.5">
              <button
                type="button"
                onClick={pendingBlunder.onUndo}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 text-slate-950 font-extrabold text-sm transition"
              >
                <RotateCcw className="w-4 h-4" />
                Probar otra
              </button>
              <button
                type="button"
                onClick={pendingBlunder.onConfirmAnyway}
                className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition"
              >
                Jugar igual
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!feedback) {
    return (
      <div className="w-full max-w-[440px] mx-auto rounded-2xl bg-slate-800/80 border border-slate-700 p-3.5 flex items-center gap-3">
        <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
          <Lightbulb className="w-5 h-5" />
        </div>
        <p className="text-sm text-slate-200 leading-snug">
          <span className="font-extrabold text-white">Coach activo:</span> Antes de mover, mirá si alguna pieza queda sin defensa.
        </p>
      </div>
    );
  }

  const st = SEVERITY_STYLES[feedback.severity];

  return (
    <div
      className={`w-full max-w-[440px] mx-auto rounded-2xl border-2 p-3.5 flex items-start gap-3 ${st.container}`}
    >
      <div
        className={`w-10 h-10 rounded-xl font-black text-base flex items-center justify-center shrink-0 ${st.badgeBg}`}
        title={feedback.label}
      >
        {feedback.badge}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${st.badgeBg}`}
          >
            {feedback.label}
          </span>
          <p className={`text-sm font-extrabold ${st.titleColor}`}>{feedback.title}</p>
        </div>
        <p className="text-sm text-slate-100 mt-1 leading-relaxed">{feedback.message}</p>
      </div>
    </div>
  );
}
