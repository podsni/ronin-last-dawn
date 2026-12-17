import type { DojoId } from './data';

export interface Settings { sound: boolean; vibrate: boolean; lowFlash: boolean; bigUi: boolean }
export interface SaveData {
  version: 1;
  coins: number;
  dojo: Record<DojoId, number>;
  stats: { runs: number; clears: number; bestKills: number; bestLevel: number; bestSurvival: number; fastestBoss: number };
  firstClearDone: boolean;
  claimed: string[];
  tutorialSeen: boolean;
  settings: Settings;
}

const KEY = 'ronin-last-dawn:save:v1';

export function defaults(): SaveData {
  return {
    version: 1, coins: 0,
    dojo: { body: 0, sword: 0, footwork: 0, meditation: 0 },
    stats: { runs: 0, clears: 0, bestKills: 0, bestLevel: 0, bestSurvival: 0, fastestBoss: 0 },
    firstClearDone: false, claimed: [], tutorialSeen: false,
    settings: { sound: true, vibrate: true, lowFlash: false, bigUi: false },
  };
}

export function loadSave(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...d, ...s, version: 1,
      dojo: { ...d.dojo, ...(s.dojo ?? {}) },
      stats: { ...d.stats, ...(s.stats ?? {}) },
      settings: { ...d.settings, ...(s.settings ?? {}) },
      claimed: Array.isArray(s.claimed) ? s.claimed.slice(-30) : [],
    };
  } catch {
    return d;
  }
}

export function writeSave(s: SaveData): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage penuh / private mode */ }
}
