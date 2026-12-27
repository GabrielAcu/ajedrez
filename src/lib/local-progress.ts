export interface MistakeStats {
  hanging_piece: number;
  bad_trade: number;
  missed_mate: number;
  early_queen: number;
  opening_principle: number;
}

export interface LocalProgress {
  xp: number;
  streak: number;
  lastActiveDate: string | null;
  completedLessons: string[];
  solvedPuzzles: string[];
  gamesPlayed: number;
  gamesWon: number;
  mistakes: MistakeStats;
}

const STORAGE_KEY = "ajedrez_familia_progress_v1";

export const DEFAULT_PROGRESS: LocalProgress = {
  xp: 0,
  streak: 1,
  lastActiveDate: null,
  completedLessons: [],
  solvedPuzzles: [],
  gamesPlayed: 0,
  gamesWon: 0,
  mistakes: {
    hanging_piece: 0,
    bad_trade: 0,
    missed_mate: 0,
    early_queen: 0,
    opening_principle: 0,
  },
};

function cloneDefaultProgress(): LocalProgress {
  return {
    ...DEFAULT_PROGRESS,
    completedLessons: [],
    solvedPuzzles: [],
    mistakes: { ...DEFAULT_PROGRESS.mistakes },
  };
}

export function loadLocalProgress(): LocalProgress {
  if (typeof window === "undefined") return cloneDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultProgress();
    const parsed = JSON.parse(raw);
    return {
      ...cloneDefaultProgress(),
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons)
        ? [...parsed.completedLessons]
        : [],
      solvedPuzzles: Array.isArray(parsed.solvedPuzzles)
        ? [...parsed.solvedPuzzles]
        : [],
      mistakes: { ...DEFAULT_PROGRESS.mistakes, ...(parsed.mistakes || {}) },
    };
  } catch {
    return cloneDefaultProgress();
  }
}

export function saveLocalProgress(progress: LocalProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function addXpAndTouchStreak(current: LocalProgress, xpDelta: number): LocalProgress {
  const today = new Date().toISOString().slice(0, 10);
  let streak = current.streak;
  if (current.lastActiveDate !== today) {
    if (current.lastActiveDate) {
      const prev = new Date(current.lastActiveDate);
      const curr = new Date(today);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      streak = diffDays === 1 ? current.streak + 1 : 1;
    } else {
      streak = 1;
    }
  }
  const updated: LocalProgress = {
    ...current,
    xp: current.xp + xpDelta,
    streak,
    lastActiveDate: today,
  };
  saveLocalProgress(updated);
  return updated;
}
