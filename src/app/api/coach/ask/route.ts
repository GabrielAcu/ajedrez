import { NextResponse } from "next/server";
import { analyzeFullGameFromPgn } from "@/lib/game-review";
import {
  CoachStyle,
  diagnoseGamePositionally,
  recognizeOpening,
} from "@/lib/positional-coach";
import { getBestBotMove } from "@/lib/chess-coach";
import { toSpanishSan } from "@/lib/notation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = String(body.question || "").trim();
    const pgn = String(body.pgn || "");
    const fen = String(body.fen || "");
    const playerColor = body.playerColor === "b" ? "b" : "w";
    const playerName = String(body.playerName || "Jugador");
    const coachName = String(body.coachName || "Profe Kasparov");
    const style: CoachStyle =
      body.style === "joven15" || body.style === "adulto" ? body.style : "nene10";
    const dnaContext = String(body.dnaContext || "");

    // 1. Compute 100% verified chess facts using our engine
    const reviewed = pgn ? analyzeFullGameFromPgn(pgn) : [];
    const opening = reviewed.length > 0 ? recognizeOpening(reviewed.map((m) => m.sanEn)) : null;
    const diagnosis =
      reviewed.length > 0
        ? diagnoseGamePositionally(reviewed, playerColor, style)
        : null;

    let bestMoveText = "";
    if (fen) {
      const best = getBestBotMove(fen, "elo1450");
      if (best) {
        bestMoveText = toSpanishSan(best.san);
      }
    }

    const verifiedFacts = [
      opening
        ? `Apertura reconocida: ${opening.name} (${opening.type}). Plan típico de maestros: ${
            playerColor === "w" ? opening.masterPlanWhite : opening.masterPlanBlack
          }`
        : "",
      diagnosis
        ? `Diagnóstico posicional: ${diagnosis.professorTakeaways.join(" | ")}`
        : "",
      bestMoveText
        ? `Mejor jugada verificada por el motor en la posición actual: ${bestMoveText}`
        : "",
      dnaContext ? `Historial del jugador: ${dnaContext}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    // 2. If GEMINI_API_KEY is configured, ask Gemini Flash to explain like a real human chess professor!
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const toneGuide =
        style === "nene10"
          ? "Hablale a un niño de 10 años de Argentina (usá 'vos', tono cálido, motivador, simple, máximo 3 párrafos cortos, sin tecnicismos pesados)."
          : style === "joven15"
          ? "Hablale a un adolescente de 15 años de Argentina (usá 'vos', tono cercano, táctico, claro y desafiante, máximo 3 párrafos)."
          : "Hablale a un adulto de Argentina (usá 'vos', enfoque posicional y estratégico claro, máximo 3 párrafos).";

      const systemPrompt = `Sos ${coachName}, un profesor personal de ajedrez para ${playerName}. ${toneGuide}
Tu trabajo es explicar el POR QUÉ posicional y estratégico (como un maestro sentado frente al tablero, explicando planes que se jugaron en miles de partidas maestras), NO dar evaluaciones numéricas frías.
Usá EXCLUSIVAMENTE los hechos verificados por el motor de abajo (NUNCA inventes jugadas ilegales):
${verifiedFacts}`;

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${systemPrompt}\n\nPregunta de ${playerName}: ${
                      question || "¿Qué puedo mejorar en esta posición y qué plan debería seguir?"
                    }`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.6,
              maxOutputTokens: 450,
            },
          }),
        }
      );

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const reply =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        if (reply) {
          return NextResponse.json({ reply, aiPowered: true });
        }
      }
    }

    // 3. Smart built-in Positional Professor fallback (works 100% free without API key!)
    const lines: string[] = [];
    if (opening) {
      lines.push(
        `📖 **${opening.name}** (${opening.type}): ${
          playerColor === "w" ? opening.masterPlanWhite : opening.masterPlanBlack
        }`
      );
    }
    if (bestMoveText) {
      lines.push(
        `🎯 En esta posición exacta, la jugada más fuerte según el cálculo es **${bestMoveText}**. Buscá siempre qué pieza mejora su actividad o qué casilla central pasás a controlar.`
      );
    }
    if (diagnosis && diagnosis.professorTakeaways.length > 0) {
      lines.push(diagnosis.professorTakeaways.slice(0, 3).join("\n\n"));
    }
    if (lines.length === 0) {
      lines.push(
        style === "nene10"
          ? `¡Hola ${playerName}! Recordá siempre el plan de los maestros: 1) Peones al centro, 2) Sacar Caballos y Alfiles, 3) Enrocar antes de la jugada 10 y 4) Revisar 3 segundos antes de soltar una pieza.`
          : `Plan posicional base para ${playerName}: dominá el centro, conectá tus Torres enrocando temprano, poné tus piezas en casillas activas y evitá dejar piezas sin defensa.`
      );
    }

    return NextResponse.json({
      reply: lines.join("\n\n"),
      aiPowered: false,
    });
  } catch (err) {
    console.error("Coach ask error:", err);
    return NextResponse.json(
      { error: "No pude consultar al Profesor en este momento." },
      { status: 500 }
    );
  }
}
