import type { CharId, DojoId, MapId } from './data';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Settings { sound: boolean; vibrate: boolean; lowFlash: boolean; bigUi: boolean; quality: Quality }
export interface SaveData {
  version: 2;
  coins: number;
  dojo: Record<DojoId, number>;
  stats: { runs: number; clears: number; bestKills: number; bestLevel: number; bestSurvival: number; bestCombo: number };
  arcade: { bestScore: number; bestTime: number };
  firstClearDone: boolean;
  claimed: string[];
  achievements: string[];
  wins: Partial<Record<CharId, number>>;
  mapsPlayed: string[];
  char: CharId; map: MapId; mode: 'story' | 'arcade';
  settings: Settings;
}

const KEY = 'ronin-last-dawn:save:v1';

export function defaults(): SaveData {
  return {
    version: 2, coins: 0,
    dojo: { body: 0, sword: 0, footwork: 0, meditation: 0 },
    stats: { runs: 0, clears: 0, bestKills: 0, bestLevel: 0, bestSurvival: 0, bestCombo: 0 },
    arcade: { bestScore: 0, bestTime: 0 },
    firstClearDone: false, claimed: [], achievements: [], wins: {}, mapsPlayed: [],
    char: 'bangun', map: 'sakura', mode: 'story',
    settings: { sound: true, vibrate: true, lowFlash: false, bigUi: false, quality: 'auto' },
  };
}

export function loadSave(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...d, ...s, version: 2,
      dojo: { ...d.dojo, ...(s.dojo ?? {}) },
      stats: { ...d.stats, ...(s.stats ?? {}) },
      arcade: { ...d.arcade, ...(s.arcade ?? {}) },
      settings: { ...d.settings, ...(s.settings ?? {}) },
      claimed: Array.isArray(s.claimed) ? s.claimed.slice(-30) : [],
      achievements: Array.isArray(s.achievements) ? s.achievements : [],
      mapsPlayed: Array.isArray(s.mapsPlayed) ? s.mapsPlayed : [],
      wins: s.wins ?? {},
      char: s.char === 'asyaa' ? 'asyaa' : 'bangun',
      map: s.map && ['sakura', 'bamboo', 'snow', 'volcano'].includes(s.map) ? s.map : 'sakura',
      mode: s.mode === 'arcade' ? 'arcade' : 'story',
    };
  } catch {
    return d;
  }
}

export function writeSave(s: SaveData): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage penuh / private mode */ }
}
