"use client";

import React from "react";
import { CoachFeedback } from "@/lib/chess-coach";
import { AlertTriangle, CheckCircle2, Lightbulb, ShieldAlert, Sparkles, RotateCcw } from "lucide-react";

interface CoachBannerProps {
  feedback: CoachFeedback | null;
  pendingBlunder?: {
    feedback: CoachFeedback;
    onUndo: () => void;
    onConfirmAnyway: () => void;
  } | null;
}

export function CoachBanner({ feedback, pendingBlunder }: CoachBannerProps) {
  if (pendingBlunder) {
    return (
      <div className="w-full max-w-[440px] mx-auto rounded-2xl bg-rose-950/90 border-2 border-rose-500 p-3.5 shadow-lg animate-in fade-in duration-150">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold text-rose-200">
              🛑 ¡Pará un segundo! {pendingBlunder.feedback.title}
            </p>
            <p className="text-xs text-rose-100/90 mt-1 leading-relaxed">
              {pendingBlunder.feedback.message}
            </p>
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={pendingBlunder.onUndo}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Probar otra jugada
              </button>
              <button
                type="button"
                onClick={pendingBlunder.onConfirmAnyway}
                className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition"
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
      <div className="w-full max-w-[440px] mx-auto rounded-2xl bg-slate-800/70 border border-slate-700/80 p-3 flex items-center gap-3">
        <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
          <Lightbulb className="w-5 h-5" />
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          <span className="font-bold text-white">Coach activo:</span> Antes de mover, mirá siempre si alguna pieza tuya queda sin defensa.
        </p>
      </div>
    );
  }

  const styles = {
    brilliant: {
      bg: "bg-emerald-950/80 border-emerald-500/70",
      iconBg: "bg-emerald-500/20 text-emerald-300",
      title: "text-emerald-200",
      icon: <Sparkles className="w-5 h-5" />,
    },
    good: {
      bg: "bg-teal-950/70 border-teal-500/50",
      iconBg: "bg-teal-500/20 text-teal-300",
      title: "text-teal-200",
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
    tip: {
      bg: "bg-slate-800/80 border-slate-700",
      iconBg: "bg-sky-500/20 text-sky-300",
      title: "text-sky-200",
      icon: <Lightbulb className="w-5 h-5" />,
    },
    warning: {
      bg: "bg-amber-950/70 border-amber-500/60",
      iconBg: "bg-amber-500/20 text-amber-300",
      title: "text-amber-200",
      icon: <AlertTriangle className="w-5 h-5" />,
    },
    blunder: {
      bg: "bg-rose-950/80 border-rose-500/70",
      iconBg: "bg-rose-500/20 text-rose-300",
      title: "text-rose-200",
      icon: <ShieldAlert className="w-5 h-5" />,
    },
  }[feedback.severity];

  return (
    <div className={`w-full max-w-[440px] mx-auto rounded-2xl border p-3 flex items-start gap-3 ${styles.bg}`}>
      <div className={`p-2 rounded-xl shrink-0 ${styles.iconBg}`}>{styles.icon}</div>
      <div className="min-w-0">
        <p className={`text-xs font-extrabold ${styles.title}`}>{feedback.title}</p>
        <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">{feedback.message}</p>
      </div>
    </div>
  );
}
