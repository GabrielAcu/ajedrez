import { Color, Square } from "chess.js";

export interface StrategyStep {
  prompt: string;
  expectedUcis: string[];
  hintFrom: Square;
  hintTo: Square;
  opponentReplyUci?: string;
  explanation: string;
}

export interface StrategyModule {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  playerColor: Color;
  xp: number;
  startFen: string;
  bigIdea: string;
  steps: StrategyStep[];
}

export const MIDGAME_MODULES: StrategyModule[] = [
  {
    id: "mg-plan-italiana",
    title: "1. Después de la Italiana: El Plan c3 + d4",
    subtitle: "Ya enrocaste y sacaste piezas... ¿y ahora qué hacés?",
    tag: "Plan Maestro",
    color: "from-emerald-500 to-teal-600",
    playerColor: "w",
    xp: 45,
    startFen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQ1RK1 w - - 1 6",
    bigIdea:
      "En la Apertura Italiana, después de enrocar y jugar c3, tu plan de medio juego es golpear el centro con d4 para abrir columnas a tus Torres y ganar espacio.",
    steps: [
      {
        prompt: "Ya jugaste c3 y enrocaste. ¡Ejecutá el plan maestro rompiendo el centro con d4!",
        expectedUcis: ["d2d4"],
        hintFrom: "d2",
        hintTo: "d4",
        opponentReplyUci: "e5d4",
        explanation: "¡6. d4! Atacás al Alfil de c5 y al peón de e5 a la vez. Las negras comen 6... exd4.",
      },
      {
        prompt: "Recapturá en d4 con tu peón de c3 para quedar con dos peones centrales gigantes (cxd4).",
        expectedUcis: ["c3d4"],
        hintFrom: "c3",
        hintTo: "d4",
        explanation:
          "¡7. cxd4! Mirá tu posición: centro gigante (d4 + e4), atacás al Alfil de c5 con tiempo y todas tus piezas tienen caminos abiertos.",
      },
    ],
  },
  {
    id: "mg-torre-columna",
    title: "2. Torres en Columnas Abiertas",
    subtitle: "Las Torres odian chocar contra sus propios peones",
    tag: "Estrategia",
    color: "from-sky-500 to-blue-600",
    playerColor: "w",
    xp: 40,
    startFen: "r2q1rk1/ppp2ppp/2n2n2/3b4/8/2N2N2/PPP2PPP/R2Q1RK1 w - - 0 11",
    bigIdea:
      "Cuando una columna se queda sin peones (como la columna e o d), el primero en poner su Torre ahí domina el medio juego y puede invadir la fila 7.",
    steps: [
      {
        prompt: "La columna 'e' está completamente abierta (sin peones). ¡Activá tu Torre de f1 a e1!",
        expectedUcis: ["f1e1"],
        hintFrom: "f1",
        hintTo: "e1",
        explanation:
          "¡Te1! Tu Torre pasó de estar dormida detrás de peones a controlar toda la columna central 'e'.",
      },
    ],
  },
  {
    id: "mg-peor-pieza",
    title: "3. Mejorá tu Peor Pieza",
    subtitle: "El secreto de los jugadores de 1500+ cuando no hay táctica",
    tag: "Posicional",
    color: "from-violet-500 to-purple-600",
    playerColor: "w",
    xp: 40,
    startFen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 6",
    bigIdea:
      "Cuando no ves ninguna táctica inmediata, mirá tus piezas: ¿cuál está haciendo menos? Acá el Caballo de b1 y el Alfil de c1 siguen dormidos. ¡Activalos!",
    steps: [
      {
        prompt: "Tu Caballo de b1 sigue sin moverse. Sacalo hacia el centro (Cc3) para que participe en la lucha.",
        expectedUcis: ["b1c3"],
        hintFrom: "b1",
        hintTo: "c3",
        explanation:
          "¡Cc3! Ahora controla d5 y e4. Mejorar tu peor pieza es siempre un plan excelente cuando no hay táctica forzada.",
      },
    ],
  },
  {
    id: "mg-simplificar",
    title: "4. Simplificá Cuando Vas Ganando",
    subtitle: "Con ventaja de material, cambiar Damas te asegura la victoria",
    tag: "Técnica",
    color: "from-amber-500 to-orange-600",
    playerColor: "w",
    xp: 45,
    startFen: "r4rk1/ppp2ppp/2n5/3q4/3Q4/2N2N2/PPP2PPP/R4RK1 w - - 0 14",
    bigIdea:
      "Tenés un Caballo entero de ventaja (+3). El mayor error a los 900 ELO es dejar la Dama rival viva para que te arme un contraataque. ¡Cambiá Damas y ganás tranquilo!",
    steps: [
      {
        prompt: "Tenés una pieza de más. ¡Cambiá Damas ahora mismo (Dxd5) para apagar cualquier contrajuego rival!",
        expectedUcis: ["d4d5"],
        hintFrom: "d4",
        hintTo: "d5",
        explanation:
          "¡Dxd5! Sin Damas en el tablero, tu pieza de ventaja decide el final de manera súper tranquila y segura.",
      },
    ],
  },
  {
    id: "mg-profilaxis",
    title: "5. Profilaxis: Frená el Plan del Rival",
    subtitle: "Antes de atacar, preguntate: ¿qué amenaza mi rival?",
    tag: "Defensa Activa",
    color: "from-rose-500 to-pink-600",
    playerColor: "w",
    xp: 45,
    startFen: "r1b2rk1/ppp2ppp/2n5/3p4/3P2nq/2NBPN2/PPP2PPP/R2Q1RK1 w - - 2 10",
    bigIdea:
      "¡Ojo! Las negras llevaron Dama (h4) y Caballo (g4) amenazando Dxh2# (Mate en 1!). Antes de pensar en tu ataque, mirá la amenaza rival y neutralizala.",
    steps: [
      {
        prompt: "¡Alerta! El negro amenaza Dxh2#. Eliminá la amenaza avanzando h3 (o comiendo el Caballo? ¡No, el Caballo defiende h2!). Jugá h3 para echar al Caballo.",
        expectedUcis: ["h2h3"],
        hintFrom: "h2",
        hintTo: "h3",
        explanation:
          "¡h3! Frenaste el mate en h2, atacaste al Caballo invasor de g4 y le quitaste todo el veneno al ataque negro.",
      },
    ],
  },
];

export const DEFENSE_MODULES: StrategyModule[] = [
  {
    id: "def-caro-kann",
    title: "Contra 1. e4: Defensa Caro-Kann",
    subtitle: "1. e4 c6  2. d4 d5 — Sólida, fácil y sin trampas en f7",
    tag: "Recomendada 🛡️",
    color: "from-emerald-500 to-teal-600",
    playerColor: "b",
    xp: 45,
    startFen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    bigIdea:
      "La Caro-Kann (1... c6 seguido de 2... d5) es la defensa más recomendada para subir de 800 a 1600 ELO: bloquea la diagonal del Alfil Italiano y jamás sufrís ataques rápidos sobre f7.",
    steps: [
      {
        prompt: "Blancas jugaron 1. e4. Prepará el golpe central d5 jugando primero c6.",
        expectedUcis: ["c7c6"],
        hintFrom: "c7",
        hintTo: "c6",
        opponentReplyUci: "d2d4",
        explanation: "¡1... c6! Apoyás el avance d5 sin encerrar tu Alfil de c8. Las blancas ocupan el centro con 2. d4.",
      },
      {
        prompt: "Ahora golpeá el centro de inmediato con d5.",
        expectedUcis: ["d7d5"],
        hintFrom: "d7",
        hintTo: "d5",
        opponentReplyUci: "b1c3",
        explanation: "¡2... d5! Peleás el centro desde la jugada 2. Las blancas defienden e4 con 3. Cc3.",
      },
      {
        prompt: "Comé el peón central blanco (dxe4) para abrir diagonales a tu Alfil de c8.",
        expectedUcis: ["d5e4"],
        hintFrom: "d5",
        hintTo: "e4",
        explanation:
          "¡3... dxe4! Después sacás Af5 (antes de e6), Cd7, Cf6 y enrocás. Una estructura indestructible.",
      },
    ],
  },
  {
    id: "def-gambito-dama-declinado",
    title: "Contra 1. d4: Gambito de Dama Declinado",
    subtitle: "1. d4 d5  2. c4 e6 — Clásico, sólido y sin caos",
    tag: "Clásica 👑",
    color: "from-amber-500 to-orange-600",
    playerColor: "b",
    xp: 45,
    startFen: "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1",
    bigIdea:
      "Cuando te juegan 1. d4, respondé 1... d5 y sostené el centro con 2... e6. No te tientes a comer en c4: mantené tu peón central firme y desarrollá Cf6, Ae7 y O-O.",
    steps: [
      {
        prompt: "Blancas jugaron 1. d4. Ocupá tu parte del centro con d5.",
        expectedUcis: ["d7d5"],
        hintFrom: "d7",
        hintTo: "d5",
        opponentReplyUci: "c2c4",
        explanation: "¡1... d5! Las blancas te ofrecen el Gambito de Dama con 2. c4.",
      },
      {
        prompt: "Rechazá el gambito sosteniendo firme tu peón de d5 con e6.",
        expectedUcis: ["e7e6"],
        hintFrom: "e7",
        hintTo: "e6",
        opponentReplyUci: "b1c3",
        explanation: "¡2... e6! Si ahora comen cxd5, recapturás exd5 y mantenés un peón en el centro.",
      },
      {
        prompt: "Desarrollá tu Caballo defendiendo d5 y preparando el enroque (Cf6).",
        expectedUcis: ["g8f6"],
        hintFrom: "g8",
        hintTo: "f6",
        explanation:
          "¡3... Cf6! Posición clásica de Grandes Maestros: después jugás Ae7 y O-O con total tranquilidad.",
      },
    ],
  },
  {
    id: "def-anti-pastor",
    title: "Castigar el Mate Pastor (2. Dh5?)",
    subtitle: "Cómo destruir a cualquiera que saque la Dama en la jugada 2",
    tag: "Anti-Truco ⚡",
    color: "from-rose-500 to-pink-600",
    playerColor: "b",
    xp: 45,
    startFen: "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2",
    bigIdea:
      "Muchísimos rivales a 700–1000 ELO intentan el Mate Pastor (2. Dh5). ¡NO juegues 2... g6?? todavía porque te comen e5 con jaque y te ganan la Torre de h8! Primero defendé e5 con Cc6.",
    steps: [
      {
        prompt: "¡Cuidado! La Dama ataca e5. Primero defendé e5 desarrollando tu Caballo (Cc6).",
        expectedUcis: ["b8c6"],
        hintFrom: "b8",
        hintTo: "c6",
        opponentReplyUci: "f1c4",
        explanation: "¡2... Cc6! Defendiste e5 sin errores. Ahora las blancas apuntan a f7 con 3. Ac4.",
      },
      {
        prompt: "Ahora SÍ frená el mate en f7 y echá a la Dama blanca con g6!",
        expectedUcis: ["g7g6"],
        hintFrom: "g7",
        hintTo: "g6",
        opponentReplyUci: "h5f3",
        explanation: "¡3... g6! Bloqueaste el mate y atacaste la Dama. El rival insiste con 4. Df3.",
      },
      {
        prompt: "Frená definitivamente el mate en f7 desarrollando tu otro Caballo (Cf6)!",
        expectedUcis: ["g8f6"],
        hintFrom: "g8",
        hintTo: "f6",
        explanation:
          "¡4... Cf6! Mirá el tablero: sacaste 2 Caballos, frenaste el Mate Pastor y la Dama blanca solo estorba a sus propias piezas.",
      },
    ],
  },
];
