import { Color, Square } from "chess.js";

export interface QueenPawnStep {
  prompt: string;
  expectedUci: string;
  hintFrom: Square;
  hintTo: Square;
  opponentReplyUci?: string;
  explanation: string;
  badge?: string;
}

export interface QueenPawnLine {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  playerColor: Color;
  xp: number;
  startFen: string;
  steps: QueenPawnStep[];
}

export const QUEEN_PAWN_LINES: QueenPawnLine[] = [
  {
    id: "gambito-dama-base",
    title: "Base: El Gambito de Dama",
    subtitle: "1. d4 d5  2. c4 — Control del centro estilo campeón",
    tag: "Esencial 👑",
    color: "from-amber-500 to-orange-600",
    playerColor: "w",
    xp: 35,
    startFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    steps: [
      {
        prompt: "Jugada 1: Avanzá el peón de Dama dos casillas (d4). ¡Ya nace protegido por tu Dama!",
        expectedUci: "d2d4",
        hintFrom: "d2",
        hintTo: "d4",
        opponentReplyUci: "d7d5",
        explanation:
          "¡1. d4! A diferencia de 1. e4, el peón de d4 ya empieza defendido por la Dama. Las negras responden 1... d5.",
      },
      {
        prompt: "Jugada 2: Ofrecé el peón de c4 para atacar el centro negro (c4).",
        expectedUci: "c2c4",
        hintFrom: "c2",
        hintTo: "c4",
        opponentReplyUci: "e7e6",
        explanation:
          "¡2. c4 es el famoso Gambito de Dama! Si las negras comen (dxc4), no pueden quedarse con el peón y vos dominás todo el centro. Aquí defienden con 2... e6.",
      },
      {
        prompt: "Jugada 3: Desarrollá tu Caballo presionando el centro (Cc3).",
        expectedUci: "b1c3",
        hintFrom: "b1",
        hintTo: "c3",
        explanation:
          "¡3. Cc3! Presionás d5 y preparás un desarrollo súper sólido y ordenado.",
        badge: "Gambito de Dama",
      },
    ],
  },
  {
    id: "sistema-londres",
    title: "Sistema Londres (¡Ideal para chicos!)",
    subtitle: "1. d4 d5  2. Af4 Cf6  3. e3 — Pirámide invencible",
    tag: "Sólida 🛡️",
    color: "from-emerald-500 to-teal-600",
    playerColor: "w",
    xp: 40,
    startFen: "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2",
    steps: [
      {
        prompt: "Sacá tu Alfil de casillas oscuras ANTES de cerrar con e3 (Af4).",
        expectedUci: "c1f4",
        hintFrom: "c1",
        hintTo: "f4",
        opponentReplyUci: "g8f6",
        explanation:
          "¡2. Af4! Ese es el secreto del Sistema Londres: sacar el Alfil afuera de la cadena de peones para que no quede encerrado.",
      },
      {
        prompt: "Ahora cerrá tu pirámide protegiendo d4 y abriendo paso al otro Alfil (e3).",
        expectedUci: "e2e3",
        hintFrom: "e2",
        hintTo: "e3",
        opponentReplyUci: "e7e6",
        explanation:
          "¡3. e3! Estructura súper firme. Las negras responden 3... e6.",
      },
      {
        prompt: "Desarrollá tu Caballo de Rey hacia el centro (Cf3).",
        expectedUci: "g1f3",
        hintFrom: "g1",
        hintTo: "f3",
        explanation:
          "¡4. Cf3! Después jugás Ad3, c3, Cbd2 y O-O: es la apertura más segura para evitar errores tempranos.",
        badge: "Sistema Londres",
      },
    ],
  },
  {
    id: "celada-gambito-aceptado",
    title: "Celada #1: Castigo en el Gambito Aceptado",
    subtitle: "Si el rival intenta defender c4 con ...b5?, ¡le ganás la Torre!",
    tag: "Celada 💎",
    color: "from-cyan-500 to-blue-600",
    playerColor: "w",
    xp: 50,
    startFen: "rnbqkbnr/p1p1pppp/8/1p6/2pP4/4P3/PP3PPP/RNBQKBNR w KQkq - 0 4",
    steps: [
      {
        prompt: "Las negras comieron en c4 y jugaron 3... b5? para defenderlo. ¡Atacá ese peón con a4!",
        expectedUci: "a2a4",
        hintFrom: "a2",
        hintTo: "a4",
        opponentReplyUci: "c7c6",
        explanation: "¡4. a4! Las negras insisten en defender b5 jugando 4... c6.",
      },
      {
        prompt: "Comé en b5 para abrir la diagonal larga hacia a8 (axb5).",
        expectedUci: "a4b5",
        hintFrom: "a4",
        hintTo: "b5",
        opponentReplyUci: "c6b5",
        explanation: "¡Las negras cayeron en la celada con 5... cxb5?? dejando indefensa la diagonal h1-a8!",
      },
      {
        prompt: "¡Golpe final! Sacá tu Dama a f3 atacando directamente la Torre negra en a8 (Df3).",
        expectedUci: "d1f3",
        hintFrom: "d1",
        hintTo: "f3",
        explanation:
          "¡6. Df3! La Torre de a8 está atrapada y el negro pierde una pieza entera o la Torre. ¡Por eso en el Gambito de Dama NO conviene aferrarse al peón de c4!",
        badge: "! Excelente",
      },
    ],
  },
  {
    id: "celada-elefante",
    title: "Celada #2: La Trampa del Elefante (Negras)",
    subtitle: "Cuando el blanco es codicioso y come en d5... ¡le ganás una pieza!",
    tag: "Celada 🐘",
    color: "from-violet-500 to-purple-600",
    playerColor: "b",
    xp: 55,
    startFen: "r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6",
    steps: [
      {
        prompt: "Las blancas acaban de jugar 6. Cxd5?? creyendo que tu Caballo de f6 está clavado. ¡Comé en d5 igual (Cxd5)!",
        expectedUci: "f6d5",
        hintFrom: "f6",
        hintTo: "d5",
        opponentReplyUci: "g5d8",
        explanation: "¡6... Cxd5!! Las blancas caen en la trampa y se comen tu Dama con 7. Axd8??",
        badge: "!! Brillante",
      },
      {
        prompt: "¡La jugada ganadora! Dá jaque con tu Alfil en b4 (Ab4+).",
        expectedUci: "f8b4",
        hintFrom: "f8",
        hintTo: "b4",
        opponentReplyUci: "d1d2",
        explanation:
          "¡7... Ab4+! La única jugada legal del blanco para cubrir el jaque es entregar su Dama en d2 (8. Dd2).",
      },
      {
        prompt: "Recuperá la Dama comiendo en d2 con tu Alfil (Axd2+).",
        expectedUci: "b4d2",
        hintFrom: "b4",
        hintTo: "d2",
        explanation:
          "¡8... Axd2+! Después comés el Alfil blanco de d8 con tu Rey y quedás con una PIEZA DE MÁS limpia.",
      },
    ],
  },
  {
    id: "anti-englund",
    title: "Celada #3: Frenar el Gambito Englund",
    subtitle: "Si te juegan 1. d4 e5?! comé el peón y defendé con calma",
    tag: "Anti-Trampa ⚠️",
    color: "from-rose-500 to-pink-600",
    playerColor: "w",
    xp: 40,
    startFen: "rnbqkbnr/pppp1ppp/8/4p3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2",
    steps: [
      {
        prompt: "Las negras intentan el Gambito Englund (1... e5?!). ¡Comé ese peón gratis (dxe5)!",
        expectedUci: "d4e5",
        hintFrom: "d4",
        hintTo: "e5",
        opponentReplyUci: "b8c6",
        explanation: "¡2. dxe5! Las negras atacan el peón con 2... Cc6.",
      },
      {
        prompt: "Defendé tu peón de ventaja desarrollando una pieza (Cf3).",
        expectedUci: "g1f3",
        hintFrom: "g1",
        hintTo: "f3",
        opponentReplyUci: "d8e7",
        explanation: "¡3. Cf3! Las negras sacan la Dama temprano (3... De7) intentando tenderte trampas.",
      },
      {
        prompt: "Defendé e5 con tu Alfil de casillas oscuras (Af4).",
        expectedUci: "c1f4",
        hintFrom: "c1",
        hintTo: "f4",
        explanation:
          "¡4. Af4! Desarrollaste dos piezas, defendiste tu peón extra y no caíste en ninguna trampa del rival.",
      },
    ],
  },
];
