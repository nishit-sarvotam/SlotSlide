import type { SavedGameData } from './types';

const STORAGE_KEY = 'slotslide_progress_v1';

const DEFAULT_DATA: SavedGameData = {
  unlockedLevel: 1,
  levels: {},
  muted: false,
};

export function loadSavedData(): SavedGameData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SavedGameData>;
    return {
      unlockedLevel: typeof parsed.unlockedLevel === 'number' ? Math.max(1, Math.min(5, parsed.unlockedLevel)) : 1,
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_DATA, levels: {} };
  }
}

export function saveGameData(data: SavedGameData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordLevelWin(
  data: SavedGameData,
  levelId: number,
  stars: number,
  moves: number,
  timeSec: number,
  totalLevels: number
): SavedGameData {
  const prev = data.levels[levelId];
  const next: SavedGameData = {
    ...data,
    unlockedLevel: Math.min(totalLevels, Math.max(data.unlockedLevel, levelId + 1)),
    levels: {
      ...data.levels,
      [levelId]: {
        completed: true,
        stars: Math.max(prev?.stars ?? 0, stars),
        bestMoves: prev ? Math.min(prev.bestMoves, moves) : moves,
        bestTimeSec: prev ? Math.min(prev.bestTimeSec, timeSec) : timeSec,
      },
    },
  };
  saveGameData(next);
  return next;
}
