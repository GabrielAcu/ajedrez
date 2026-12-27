import { Color, Square } from "chess.js";

export interface ItalianDrillStep {
  prompt: string;
  /** Expected player move in UCI, e.g. "f1c4" */
  expectedUci: string;
  hintFrom: Square;
  hintTo: Square;
  /** Optional automatic opponent response after player plays the right move */
  opponentReplyUci?: string;
  explanation: string;
  badge?: string;
}

export interface ItalianLine {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  playerColor: Color;
  xp: number;
  startFen: string;
  summary: string;
  steps: ItalianDrillStep[];
}

export const ITALIAN_VIDEO_URL = "https://youtu.be/VjV9785iPO0?si=yJ9T9QtUXrQc6BzC";

export const ITALIAN_LINES: ItalianLine[] = [
  {
    id: "italiana-base",
    title: "La Base de la Apertura Italiana",
    subtitle: "1. e4 e5  2. Cf3 Cc6  3. Ac4",
    tag: "Esencial",
    color: "from-emerald-500 to-teal-600",
    playerColor: "w",
    xp: 35,
    startFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    summary:
      "La apertura más jugada hoy en día: desarrollás rápido, controlás el centro y apuntás directo al punto más débil del rival (f7).",
    steps: [
      {
        prompt: "Jugada 1: Ocupá el centro con tu peón de Rey (e4).",
        expectedUci: "e2e4",
        hintFrom: "e2",
        hintTo: "e4",
        opponentReplyUci: "e7e5",
        explanation: "¡Bien! 1. e4 controla el centro y abre paso al Alfil y la Dama. Las negras responden 1... e5.",
      },
      {
        prompt: "Jugada 2: Desarrollá tu Caballo atacando el peón de e5 (Cf3).",
        expectedUci: "g1f3",
        hintFrom: "g1",
        hintTo: "f3",
        opponentReplyUci: "b8c6",
        explanation: "¡Excelente! 2. Cf3 desarrolla con amenaza. Las negras defienden e5 con 2... Cc6.",
      },
      {
        prompt: "Jugada 3: ¡El toque Italiano! Llevá tu Alfil a c4 apuntando a f7 (Ac4).",
        expectedUci: "f1c4",
        hintFrom: "f1",
        hintTo: "c4",
        explanation:
          "¡Esa es la Apertura Italiana (3. Ac4)! La casilla f7 solo está defendida por el Rey negro. Además ya dejaste listo el enroque.",
        badge: "Apertura Italiana",
      },
    ],
  },
  {
    id: "celada-fegatello",
    title: "Celada #1: Ataque Fegatello",
    subtitle: "El famoso sacrificio brillante Cxf7!! (Fried Liver)",
    tag: "Celada 💎",
    color: "from-cyan-500 to-blue-600",
    playerColor: "w",
    xp: 50,
    startFen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    summary:
      "Cuando las negras juegan 3... Cf6, podés atacar f7 con 4. Cg5. Si caen en 5... Cxd5?, ¡sacrificás el Caballo en f7 para destruir su Rey!",
    steps: [
      {
        prompt: "Las negras jugaron 3... Cf6. Atacá f7 con tu Caballo (Cg5).",
        expectedUci: "f3g5",
        hintFrom: "f3",
        hintTo: "g5",
        opponentReplyUci: "d7d5",
        explanation: "¡4. Cg5! Ahora amenazás f7 con Alfil y Caballo a la vez. Las negras bloquean la diagonal con 4... d5.",
      },
      {
        prompt: "Capturá el peón en d5 con tu peón de e4 (exd5).",
        expectedUci: "e4d5",
        hintFrom: "e4",
        hintTo: "d5",
        opponentReplyUci: "f6d5",
        explanation: "¡Las negras cayeron en la celada con 5... Cxd5?! Ahora viene el sacrificio brillante.",
      },
      {
        prompt: "¡SACRIFICIO BRILLANTE (!!)! Comé el peón de f7 con tu Caballo (Cxf7).",
        expectedUci: "g5f7",
        hintFrom: "g5",
        hintTo: "f7",
        opponentReplyUci: "e8f7",
        explanation: "¡6. Cxf7!! Sacrificás el Caballo para sacar al Rey negro al medio del tablero.",
        badge: "!! Brillante",
      },
      {
        prompt: "Rematá la celada: dá jaque con la Dama atacando al Rey y al Caballo clavado en d5 (Df3+).",
        expectedUci: "d1f3",
        hintFrom: "d1",
        hintTo: "f3",
        explanation:
          "¡7. Df3+! Ataque doble demoledor: el Rey está en jaque y el Caballo de d5 está atacado por Dama y Alfil.",
      },
    ],
  },
  {
    id: "anti-fegatello",
    title: "Anti-Celada: Defendete del Fegatello",
    subtitle: "Cómo NO caer cuando te juegan Cg5 (con Negras)",
    tag: "Defensa 🛡️",
    color: "from-violet-500 to-purple-600",
    playerColor: "b",
    xp: 45,
    startFen: "r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5",
    summary:
      "Si jugás con Negras y te hacen 4. Cg5 d5 5. exd5, ¡NUNCA comas con el Caballo (Cxd5?)! Jugá 5... Ca5 para atacar al Alfil.",
    steps: [
      {
        prompt: "Juegan Negras: ¡NO comas en d5! Saltá con tu Caballo de c6 a a5 para atacar al Alfil de c4 (Ca5).",
        expectedUci: "c6a5",
        hintFrom: "c6",
        hintTo: "a5",
        opponentReplyUci: "c4b5",
        explanation: "¡5... Ca5! Esquivaste la celada y ahora echás al Alfil peligroso. Las blancas dan jaque con 6. Ab5+.",
      },
      {
        prompt: "Bloqueá el jaque con tu peón de c7 a c6 (c6).",
        expectedUci: "c7c6",
        hintFrom: "c7",
        hintTo: "c6",
        explanation:
          "¡6... c6! Te defendiste perfecto: no perdiste el Rey y tus piezas salen rapidísimo al ataque.",
      },
    ],
  },
  {
    id: "celada-blackburne",
    title: "Celada #2: La trampa de Blackburne",
    subtitle: "Cuando el rival regala e5 con 3... Cd4?! ¡No seas codicioso!",
    tag: "Anti-Trampa ⚠️",
    color: "from-amber-500 to-orange-600",
    playerColor: "w",
    xp: 45,
    startFen: "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    summary:
      "Si el rival juega 3... Cd4?! parece que regaló el peón de e5, pero si comés 4. Cxe5? viene 4... Dg5! atacando todo. ¡Castigalo comiendo el Caballo!",
    steps: [
      {
        prompt: "¡Cuidado! Si comés e5 (Cxe5?) caés en Dg5!. Mejor cambiá el Caballo invasor de d4 (Cxd4).",
        expectedUci: "f3d4",
        hintFrom: "f3",
        hintTo: "d4",
        opponentReplyUci: "e5d4",
        explanation: "¡4. Cxd4! Desarmaste por completo la trampa. Ahora las negras tienen peones doblados.",
      },
      {
        prompt: "Ahora poné tu Rey a salvo haciendo el Enroque Corto (O-O).",
        expectedUci: "e1g1",
        hintFrom: "e1",
        hintTo: "g1",
        explanation:
          "¡5. O-O! Rey seguro, piezas activas y el rival perdió tiempos intentando una trampa falsa.",
      },
    ],
  },
  {
    id: "celada-legal",
    title: "Celada #3: El Mate de Légal",
    subtitle: "Sacrificio de Dama para dar Mate con 2 Caballos y Alfil",
    tag: "Celada 💎",
    color: "from-rose-500 to-pink-600",
    playerColor: "w",
    xp: 55,
    startFen: "rn1qkbnr/ppp2ppp/3p4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 2 5",
    summary:
      "El Alfil negro clavó tu Caballo en f3. Pero si el negro es codicioso y come tu Dama... ¡le das Jaque Mate en 2 jugadas!",
    steps: [
      {
        prompt: "¡SACRIFICIO BRILLANTE (!!)! Mové el Caballo clavado y comé el peón de e5 (Cxe5).",
        expectedUci: "f3e5",
        hintFrom: "f3",
        hintTo: "e5",
        opponentReplyUci: "g4d1",
        explanation: "¡5. Cxe5!! El rival se tentó y se comió tu Dama con 5... Axd1?? ¡Cayó en el Mate de Légal!",
        badge: "!! Brillante",
      },
      {
        prompt: "Dá jaque en el punto débil f7 con tu Alfil Italiano (Axf7+).",
        expectedUci: "c4f7",
        hintFrom: "c4",
        hintTo: "f7",
        opponentReplyUci: "e8e7",
        explanation: "¡6. Axf7+! El Rey negro tiene una única casilla: 6... Re7.",
      },
      {
        prompt: "¡Rematá el Mate de Légal con tu Caballo de c3 (Cd5#)!",
        expectedUci: "c3d5",
        hintFrom: "c3",
        hintTo: "d5",
        explanation:
          "¡7. Cd5# JAQUE MATE! 🏆 Sacrificaste la Dama y ganaste con Alfil y dos Caballos.",
      },
    ],
  },
  {
    id: "gambito-evans",
    title: "Gambito Evans en la Italiana",
    subtitle: "Sacrificá el peón b4 para dominar el centro a toda velocidad",
    tag: "Ataque ⚡",
    color: "from-indigo-500 to-sky-600",
    playerColor: "w",
    xp: 45,
    startFen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    summary:
      "Contra 3... Ac5, el Gambito Evans (4. b4!) ofrece un peón lateral para ganar tiempos atacando al Alfil y construir un centro gigante.",
    steps: [
      {
        prompt: "Ofrecé el peón lateral atacando al Alfil negro de c5 (b4).",
        expectedUci: "b2b4",
        hintFrom: "b2",
        hintTo: "b4",
        opponentReplyUci: "c5b4",
        explanation: "¡4. b4! Las negras aceptan el gambito con 4... Axb4.",
      },
      {
        prompt: "Atacá al Alfil con c3 y prepará d4 (c3).",
        expectedUci: "c2c3",
        hintFrom: "c2",
        hintTo: "c3",
        opponentReplyUci: "b4a5",
        explanation: "¡5. c3! Ganás otro tiempo sobre el Alfil (5... Aa5).",
      },
      {
        prompt: "¡Golpeá el centro con d4 (d4)!",
        expectedUci: "d2d4",
        hintFrom: "d2",
        hintTo: "d4",
        explanation:
          "¡6. d4! Por solo un peón conseguiste un centro enorme, desarrollo rápido y ataque directo al Rey.",
      },
    ],
  },
];
