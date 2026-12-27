"use client";

import React from "react";
import Link from "next/link";
import { LocalProgress } from "@/lib/local-progress";
import { PUZZLES } from "@/lib/puzzles-data";
import { useAuth } from "@/context/AuthContext";
import { CheckCircle2, ChevronRight, Compass, Circle } from "lucide-react";

interface RoadmapStep {
  id: string;
  title: string;
  desc: string;
  href: string;
  lessonId?: string;
  done: boolean;
}

interface RoadmapStage {
  stage: number;
  title: string;
  emoji: string;
  steps: RoadmapStep[];
}

export function LearningGuide({
  progress,
  compact = false,
  onSelectLesson,
}: {
  progress: LocalProgress;
  compact?: boolean;
  onSelectLesson?: (lessonId: string) => void;
}) {
  const { profile } = useAuth();
  const doneLessons = new Set(progress.completedLessons);
  const donePuzzles = new Set(progress.solvedPuzzles);

  const easyIds = PUZZLES.filter((p) => p.difficulty === "facil").map((p) => p.id);
  const medIds = PUZZLES.filter((p) => p.difficulty === "medio").map((p) => p.id);
  const hardIds = PUZZLES.filter((p) => p.difficulty === "dificil").map((p) => p.id);

  const easySolved = easyIds.filter((id) => donePuzzles.has(id)).length;
  const medSolved = medIds.filter((id) => donePuzzles.has(id)).length;
  const hardSolved = hardIds.filter((id) => donePuzzles.has(id)).length;

  const nextS1Lesson = !doneLessons.has("centro")
    ? "centro"
    : !doneLessons.has("desarrollo")
    ? "desarrollo"
    : "enroque";
  const nextS2Lesson = !doneLessons.has("no-colgar") ? "no-colgar" : "valores";
  const nextS3Lesson = !doneLessons.has("horquilla") ? "horquilla" : "mate-basico";

  const stages: RoadmapStage[] = [
    {
      stage: 1,
      title: "Etapa 1: Primeros Pasos",
      emoji: "🌱",
      steps: [
        {
          id: "s1-l1",
          title: "Lecciones 1 a 3 (Centro, Desarrollo y Enroque)",
          desc: "Aprendé cómo arrancar bien cualquier partida sin regalar ventaja.",
          href: `/aprender?lesson=${nextS1Lesson}`,
          lessonId: nextS1Lesson,
          done:
            doneLessons.has("centro") &&
            doneLessons.has("desarrollo") &&
            doneLessons.has("enroque"),
        },
        {
          id: "s1-p1",
          title: `Resolver 4 puzzles Fáciles (${Math.min(easySolved, 4)}/4)`,
          desc: "Entrená el ojo para ver mates en 1 y piezas gratis.",
          href: "/puzzles",
          done: easySolved >= 4,
        },
      ],
    },
    {
      stage: 2,
      title: "Etapa 2: Escudo Anti-Errores",
      emoji: "🛡️",
      steps: [
        {
          id: "s2-l2",
          title: "Lecciones 4 y 5 (No colgar piezas y Valores)",
          desc: "La regla de los 3 segundos para dejar de perder piezas por apuro.",
          href: `/aprender?lesson=${nextS2Lesson}`,
          lessonId: nextS2Lesson,
          done: doneLessons.has("no-colgar") && doneLessons.has("valores"),
        },
        {
          id: "s2-bot",
          title: "Jugar 1 partida vs Bot Principiante con Coach",
          desc: "Practicá con el escudo anti-errores prendido.",
          href: "/jugar",
          done: progress.gamesPlayed >= 1,
        },
        {
          id: "s2-p2",
          title: `Completar los 12 puzzles Fáciles (${easySolved}/12)`,
          desc: "Dominá todos los mates básicos y piezas colgadas.",
          href: "/puzzles",
          done: easySolved >= 12,
        },
      ],
    },
    {
      stage: 3,
      title: "Etapa 3: Armas Tácticas",
      emoji: "⚡",
      steps: [
        {
          id: "s3-l3",
          title: "Lecciones 6 y 7 (Horquilla y Mate Básico)",
          desc: "Aprendé a atacar 2 piezas a la vez y rematar partidas.",
          href: `/aprender?lesson=${nextS3Lesson}`,
          lessonId: nextS3Lesson,
          done: doneLessons.has("horquilla") && doneLessons.has("mate-basico"),
        },
        {
          id: "s3-p3",
          title: `Completar los 12 puzzles Medios (${medSolved}/12)`,
          desc: "Horquillas, clavadas y ataques dobles.",
          href: "/puzzles",
          done: medSolved >= 12,
        },
      ],
    },
    {
      stage: 4,
      title: "Etapa 4: Campeón Familiar",
      emoji: "🏆",
      steps: [
        {
          id: "s4-p4",
          title: `Completar los 12 puzzles Difíciles (${hardSolved}/12)`,
          desc: "Sacrificios brillantes, Mate de la Coz y defensas exactas.",
          href: "/puzzles",
          done: hardSolved >= 12,
        },
        {
          id: "s4-online",
          title: "Desafiar a la familia en Modo Online",
          desc: "Probá lo aprendido jugando partidas en vivo o por turnos.",
          href: "/online",
          done: (profile?.games_played ?? 0) >= 1 || progress.gamesWon >= 3,
        },
      ],
    },
  ];

  const allSteps = stages.flatMap((s) => s.steps);
  const nextStep = allSteps.find((s) => !s.done) || allSteps[allSteps.length - 1];
  const completedCount = allSteps.filter((s) => s.done).length;

  return (
    <section className="rounded-3xl bg-slate-900 border border-slate-800 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white leading-tight">
              Guía de Aprendizaje
            </h2>
            <p className="text-sm text-slate-400">
              Paso {completedCount} de {allSteps.length} completados
            </p>
          </div>
        </div>
      </div>

      {/* Highlighted Next Recommended Step */}
      {nextStep.lessonId && onSelectLesson ? (
        <button
          type="button"
          onClick={() => onSelectLesson(nextStep.lessonId!)}
          className="w-full text-left block rounded-2xl bg-gradient-to-r from-sky-600/25 to-emerald-600/25 border-2 border-emerald-500/60 p-4 active:scale-[0.98] transition"
        >
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2.5 py-1 rounded-full mb-1.5">
            👉 Tu siguiente paso
          </span>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-base font-extrabold text-white">{nextStep.title}</p>
              <p className="text-sm text-slate-200 mt-0.5 leading-snug">
                {nextStep.desc}
              </p>
            </div>
            <ChevronRight className="w-6 h-6 text-emerald-300 shrink-0" />
          </div>
        </button>
      ) : (
        <Link
          href={nextStep.href}
          className="block rounded-2xl bg-gradient-to-r from-sky-600/25 to-emerald-600/25 border-2 border-emerald-500/60 p-4 active:scale-[0.98] transition"
        >
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2.5 py-1 rounded-full mb-1.5">
            👉 Tu siguiente paso
          </span>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-base font-extrabold text-white">{nextStep.title}</p>
              <p className="text-sm text-slate-200 mt-0.5 leading-snug">
                {nextStep.desc}
              </p>
            </div>
            <ChevronRight className="w-6 h-6 text-emerald-300 shrink-0" />
          </div>
        </Link>
      )}

      {/* Full 4-stage roadmap when not compact */}
      {!compact && (
        <div className="space-y-4 pt-1">
          {stages.map((st) => (
            <div key={st.stage} className="space-y-2">
              <h3 className="text-base font-extrabold text-slate-100 flex items-center gap-2">
                <span>{st.emoji}</span> {st.title}
              </h3>
              <div className="space-y-2 pl-1">
                {st.steps.map((step) => {
                  const cardClass = `w-full text-left flex items-start gap-3 p-3 rounded-2xl border transition active:scale-[0.98] ${
                    step.done
                      ? "bg-emerald-950/35 border-emerald-500/40"
                      : step.id === nextStep.id
                      ? "bg-slate-800/90 border-sky-400/70"
                      : "bg-slate-950/70 border-slate-800"
                  }`;
                  const inner = (
                    <>
                      {step.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-bold leading-snug ${
                            step.done ? "text-emerald-200 line-through" : "text-white"
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="text-sm text-slate-400 mt-0.5 leading-snug">
                          {step.desc}
                        </p>
                      </div>
                    </>
                  );

                  return step.lessonId && onSelectLesson ? (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => onSelectLesson(step.lessonId!)}
                      className={cardClass}
                    >
                      {inner}
                    </button>
                  ) : (
                    <Link key={step.id} href={step.href} className={cardClass}>
                      {inner}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
