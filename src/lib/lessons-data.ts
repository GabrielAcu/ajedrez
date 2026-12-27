import { Square } from "chess.js";

export interface LessonStep {
  title: string;
  explanation: string;
  tip: string;
  fen: string;
  /** Accepted UCI moves like "e2e4" or "e1g1" */
  acceptedMoves: string[];
  hintFrom: Square;
  hintTo: Square;
  successMessage: string;
}

export interface Lesson {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  badge: string;
  xp: number;
  color: string;
  keyRule: string;
  steps: LessonStep[];
}

export const LESSONS: Lesson[] = [
  {
    id: "centro",
    number: 1,
    title: "Controlá el Centro",
    subtitle: "Las 4 casillas mágicas: e4, d4, e5 y d5",
    badge: "Principio #1",
    xp: 30,
    color: "from-emerald-500 to-teal-600",
    keyRule: "Empezá moviendo el peón de Rey (e4) o de Dama (d4) para ganar espacio y liberar tus piezas.",
    steps: [
      {
        title: "Tu primera jugada",
        explanation:
          "En ajedrez, el centro del tablero (e4, d4, e5, d5) es como la plaza principal de la ciudad. Si tus piezas están ahí, llegan rápido a todos lados.",
        tip: "Mové el peón frente al Rey (e2) dos casillas adelante hasta e4.",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        acceptedMoves: ["e2e4", "d2d4"],
        hintFrom: "e2",
        hintTo: "e4",
        successMessage: "¡Perfecto! Con e4 (o d4) controlás el centro y ya le abriste el camino a tu Alfil y a tu Dama.",
      },
      {
        title: "Respondé en el centro",
        explanation:
          "Si el rival juega un peón lateral que no pelea por el centro, aprovechá y ocupá el centro con tu otro peón central.",
        tip: "Avanzá el peón de d2 a d4 para tener un centro gigante.",
        fen: "rnbqkbnr/ppppppp1/7p/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
        acceptedMoves: ["d2d4"],
        hintFrom: "d2",
        hintTo: "d4",
        successMessage: "¡Excelente! Dos peones en el centro (e4 y d4) dominan medio tablero.",
      },
    ],
  },
  {
    id: "desarrollo",
    number: 2,
    title: "Sacá tus Piezas Rápido",
    subtitle: "Caballos y Alfiles antes que la Dama",
    badge: "Principio #2",
    xp: 35,
    color: "from-sky-500 to-blue-600",
    keyRule: "No juegues solo con 1 o 2 piezas. Sacá tus Caballos y Alfiles hacia el centro en las primeras jugadas.",
    steps: [
      {
        title: "Activá tu Caballo",
        explanation:
          "El Caballo en g1 no hace nada dormido atrás. En f3 defiende tu centro y ataca el peón negro de e5.",
        tip: "Llevá el Caballo de g1 a f3.",
        fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
        acceptedMoves: ["g1f3"],
        hintFrom: "g1",
        hintTo: "f3",
        successMessage: "¡Genial! Sacaste una pieza nueva y además amenazás comer el peón de e5.",
      },
      {
        title: "Sacá el Alfil hacia el centro",
        explanation:
          "Ahora que el Caballo salió, desarrollá tu Alfil de f1 a c4 o b5. Evitá sacar la Dama tan temprano porque te la van a perseguir.",
        tip: "Mové el Alfil de f1 a c4 (apuntando al punto débil f7).",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
        acceptedMoves: ["f1c4", "f1b5"],
        hintFrom: "f1",
        hintTo: "c4",
        successMessage: "¡Muy bien! Tenés Caballo y Alfil activos y además dejaste el camino libre para enrocar.",
      },
    ],
  },
  {
    id: "enroque",
    number: 3,
    title: "Enrocá y Protegé al Rey",
    subtitle: "El Rey seguro gana partidas",
    badge: "Principio #3",
    xp: 35,
    color: "from-violet-500 to-purple-600",
    keyRule: "Enrocá antes de la jugada 10. Es la única jugada donde movés 2 piezas a la vez: escondés al Rey y activás la Torre.",
    steps: [
      {
        title: "Hacé el Enroque Corto",
        explanation:
          "El Rey en el centro es un blanco fácil cuando se abre el tablero. Para enrocar, tocá tu Rey en e1 y movelo dos casillas hacia la Torre (g1).",
        tip: "Mové el Rey de e1 a g1 para hacer el enroque corto.",
        fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
        acceptedMoves: ["e1g1"],
        hintFrom: "e1",
        hintTo: "g1",
        successMessage: "¡Bravo! 🏰 Tu Rey está protegido detrás de 3 peones y tu Torre ya puede entrar en juego.",
      },
    ],
  },
  {
    id: "no-colgar",
    number: 4,
    title: "¡No Cuelgues Piezas!",
    subtitle: "La regla de los 3 segundos antes de mover",
    badge: "Anti-Errores",
    xp: 45,
    color: "from-rose-500 to-orange-500",
    keyRule: "El 80% de las partidas entre principiantes se definen por piezas gratis. Antes de soltar una pieza, mirá si te la pueden comer.",
    steps: [
      {
        title: "Comé la pieza gratis",
        explanation:
          "El rival se distrajo y dejó su Caballo en e4 sin ninguna pieza que lo defienda. ¡Mirá siempre qué dejó colgado el rival!",
        tip: "Capturá el Caballo negro en e4 con tu Caballo de c3.",
        fen: "r1bqkb1r/pppp1ppp/2n5/4p3/4n3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 5",
        acceptedMoves: ["c3e4"],
        hintFrom: "c3",
        hintTo: "e4",
        successMessage: "¡Atento! Ganaste un Caballo gratis (+3 puntos). Siempre buscá piezas rivales sin defensa.",
      },
      {
        title: "Salvá tu Dama atacada",
        explanation:
          "¡Alerta! El Caballo negro en f6 está atacando tu Dama en e4. Si no la movés ahora, te la comen gratis (perdés 9 puntos). Retirala a una casilla segura.",
        tip: "Mové tu Dama de e4 a una casilla segura como e2 o d3.",
        fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/4Q3/5N2/PPPP1PPP/RNB1KB1R w KQkq - 2 5",
        acceptedMoves: ["e4e2", "e4d3", "e4c4", "e4a4", "e4h4", "e4e3"],
        hintFrom: "e4",
        hintTo: "e2",
        successMessage: "¡Bien salvada! Por eso conviene no sacar la Dama tan temprano, y siempre revisar si está atacada.",
      },
    ],
  },
  {
    id: "valores",
    number: 5,
    title: "Valor de las Piezas",
    subtitle: "Peón=1, Caballo/Alfil=3, Torre=5, Dama=9",
    badge: "Matemática",
    xp: 40,
    color: "from-amber-500 to-yellow-600",
    keyRule: "Nunca cambies una pieza cara por una barata (ej: perder tu Torre de 5 por un Alfil de 3).",
    steps: [
      {
        title: "Elegí el mejor cambio",
        explanation:
          "Tu Alfil (vale 3) puede comer un Peón (vale 1) o una Torre (vale 5). ¡Hacé el cálculo y elegí la captura que te da más puntos!",
        tip: "Comé la Torre negra en a8 con tu Alfil de d5.",
        fen: "r3k2r/5ppp/8/3B4/8/8/PPPP1PPP/R3K2R w KQkq - 0 1",
        acceptedMoves: ["d5a8"],
        hintFrom: "d5",
        hintTo: "a8",
        successMessage: "¡Cálculo perfecto! Ganaste una Torre (5 puntos) con un Alfil (3 puntos).",
      },
    ],
  },
  {
    id: "horquilla",
    number: 6,
    title: "La Horquilla (Ataque Doble)",
    subtitle: "Atacá 2 piezas a la vez para ganar una seguro",
    badge: "Táctica",
    xp: 50,
    color: "from-cyan-500 to-indigo-600",
    keyRule: "El Caballo es el rey de los ataques dobles porque salta piezas. Si atacás al Rey y a la Dama a la vez, ¡ganás la Dama!",
    steps: [
      {
        title: "Horquilla Real de Caballo",
        explanation:
          "Buscá la casilla desde donde tu Caballo dé Jaque al Rey negro y al mismo tiempo ataque a la Torre de a8.",
        tip: "Saltá con el Caballo de d5 a c7.",
        fen: "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1",
        acceptedMoves: ["d5c7"],
        hintFrom: "d5",
        hintTo: "c7",
        successMessage: "¡BOOM! ⚡ Jaque al Rey y ataque a la Torre a la vez. El Rey tiene que moverse y en la próxima te comés la Torre gratis.",
      },
    ],
  },
  {
    id: "mate-basico",
    number: 7,
    title: "Jaque Mate Básico",
    subtitle: "El Mate del Pasillo y el Beso de la Muerte",
    badge: "Finalización",
    xp: 50,
    color: "from-fuchsia-500 to-rose-600",
    keyRule: "Cuando el Rey rival queda encerrado detrás de sus propios peones, una Torre o Dama en la última fila da Jaque Mate.",
    steps: [
      {
        title: "Mate del Pasillo",
        explanation:
          "El Rey negro está atrapado detrás de sus 3 peones (f7, g7, h7) y no tiene salida. Bajá tu Torre a la fila 8 para dar Jaque Mate.",
        tip: "Llevá la Torre de e1 hasta e8.",
        fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
        acceptedMoves: ["e1e8"],
        hintFrom: "e1",
        hintTo: "e8",
        successMessage: "¡JAQUE MATE! 🏆 Ese es el famoso Mate del Pasillo. ¡Recordá también darle aire a tu propio Rey en los finales!",
      },
      {
        title: "El Beso de la Muerte",
        explanation:
          "Tu Alfil en c4 defiende la casilla f7. Si ponés tu Dama justo adelante del Rey en f7, ¡el Rey no puede comerla ni escapar!",
        tip: "Llevá la Dama de h5 a f7.",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
        acceptedMoves: ["h5f7"],
        hintFrom: "h5",
        hintTo: "f7",
        successMessage: "¡JAQUE MATE! 🏆 Cuando la Dama ataca pegada al Rey y otra pieza la defiende, el Rey no tiene escapatoria.",
      },
    ],
  },
  {
    id: "peon-al-paso",
    number: 8,
    title: "Captura al Paso (En Passant)",
    subtitle: "La regla especial del peón que pocos principiantes conocen",
    badge: "Regla Especial",
    xp: 45,
    color: "from-teal-500 to-emerald-600",
    keyRule: "Si tu peón está en la fila 5 y un peón rival al lado avanza 2 casillas de golpe, podés comerlo 'al paso' moviendo en diagonal a la casilla que saltó (¡solo en ese turno inmediato!).",
    steps: [
      {
        title: "¿Cuándo se puede comer al paso?",
        explanation:
          "Tu peón blanco está en e5 (fila 5). El peón negro de d7 acaba de avanzar 2 casillas hasta d5 para esquivar tu ataque. Por la regla oficial de Peón al Paso, ¡podés comerlo igual yendo a d6 (exd6)!",
        tip: "Tocá tu peón en e5 y movelo en diagonal a d6 (la casilla vacía que saltó el peón negro).",
        fen: "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
        acceptedMoves: ["e5d6"],
        hintFrom: "e5",
        hintTo: "d6",
        successMessage:
          "¡Genial! Eso es Captura al Paso (exd6). Recordá: si no lo comés en el turno inmediato, después ya no se puede. ¡Esta regla ya está activa en todas las partidas de la app!",
      },
    ],
  },
];
