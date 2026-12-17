// Semua angka diambil dari GDD "Ronin: Last Dawn" (docs/GDD.md) kecuali yang ditandai TUNING.

export const PLAYER_BASE = {
  hp: 100, damage: 20, interval: 0.8, range: 2.2, arcDeg: 100, speed: 4.5,
  critChance: 0.05, critMult: 1.5, iframes: 0.5, targetCap: 5,
  pickup: 2.3, // TUNING: GDD tidak memberi radius pickup dasar
  radius: 0.4,
} as const;

export const MISSION = { dawn: 600, bossAt: 540, hardLimit: 720, enemyCap: 150, eliteTimes: [180, 300, 420] } as const;

export const FOCUS = {
  max: 100, perKill: 2, perDodge: 12, dodgeCooldown: 1, window: 0.35,
  parryMult: 2.5, whiffMult: 1.25,
  parryRadius: 4.2, whiffRadius: 3.2, // TUNING: radius area tidak disebut di GDD
} as const;

export interface EnemyDef { id: string; name: string; hp: number; dmg: number; speed: number; xp: number; cost: number; radius: number; contact: number }
// HP, damage, XP dan biaya spawn dari GDD. Kecepatan & radius adalah TUNING.
export const ENEMIES: EnemyDef[] = [
  { id: 'ashigaru', name: 'Cursed Ashigaru', hp: 35, dmg: 8, speed: 1.9, xp: 1, cost: 1, radius: 0.42, contact: 8 },
  { id: 'spirit', name: 'Hungry Spirit', hp: 20, dmg: 5, speed: 3.0, xp: 1, cost: 1, radius: 0.36, contact: 5 },
  { id: 'archer', name: 'Corrupted Archer', hp: 45, dmg: 10, speed: 2.0, xp: 3, cost: 3, radius: 0.42, contact: 5 },
  { id: 'oni', name: 'Armored Oni', hp: 150, dmg: 18, speed: 1.35, xp: 6, cost: 6, radius: 0.75, contact: 9 },
];
export const ELITE = { hpMult: 4, scale: 1.45, xp: 15 };
// TUNING: GDD tidak punya sumber heal selain Vitality; onigiri langka agar chip damage tidak menumpuk 10 menit.
export const HEAL = { amount: 25, chance: 0.012 };
// TUNING: HP musuh naik 8% per menit agar build level 20+ tetap tertantang.
export const hpScale = (t: number) => 1 + 0.08 * (t / 60);

export interface Phase { start: number; end: number; name: string; sub: string; budget: number; weights: [number, number, number, number] }
export const PHASES: Phase[] = [
  { start: 0, end: 60, name: 'The Awakening', sub: 'Bergerak dan kumpulkan energi roh', budget: 1.0, weights: [3, 1, 0, 0] },
  { start: 60, end: 180, name: 'The Gathering', sub: 'Kerumunan yokai mulai berkumpul', budget: 2.0, weights: [3, 2, 0, 0] },
  { start: 180, end: 300, name: 'The Hunt', sub: 'Pemanah terkutuk mengintai', budget: 3.0, weights: [3, 2, 1.3, 0] },
  { start: 300, end: 420, name: 'The Siege', sub: 'Armored Oni mendobrak masuk', budget: 4.5, weights: [3, 2, 1.3, 0.7] },
  { start: 420, end: 540, name: 'The Black Night', sub: 'Puncak kegelapan', budget: 6.0, weights: [3, 3, 1.5, 0.9] },
  { start: 540, end: Infinity, name: 'Oni General', sub: 'The Broken Warlord bangkit', budget: 0.5, weights: [2, 2, 0.5, 0] },
];

export const BOSS = {
  name: 'Oni General', title: 'The Broken Warlord', hp: 2500, speed: 1.9, radius: 1.3, contact: 15,
  slashDmg: 22, stompDmg: 26, slashRange: 4.8, slashArc: (120 * Math.PI) / 180, maxMinions: 4,
};

export const xpRequired = (level: number) => Math.round(6 + 3 * (level - 1) + 0.35 * (level - 1) ** 2);

export type UpId = 'crescent' | 'wind' | 'kunai' | 'sakura' | 'thunder' | 'iron' | 'focus' | 'swift' | 'magnet' | 'vitality' | 'precision' | 'moon';
export type UpKind = 'technique' | 'passive' | 'evolution';
export interface UpDef { id: UpId; name: string; icon: string; kind: UpKind; max: number; weight: number; lv: string[] }

export const UPGRADES: UpDef[] = [
  { id: 'crescent', name: 'Crescent Slash', icon: '月', kind: 'technique', max: 5, weight: 10, lv: ['Tebasan bulan sabit 15 damage setiap 2 detik ke arah hadap, menembus 3 musuh', 'Lebar tebasan +25%', 'Menembus 6 musuh', 'Damage +25%', 'Lebar +20%, menembus 10 musuh'] },
  { id: 'wind', name: 'Wind Blade', icon: '風', kind: 'technique', max: 5, weight: 10, lv: ['Proyektil angin 12 damage setiap 1,8 detik', 'Damage ×1,2', '2 proyektil', 'Cooldown ×0,8', 'Damage ×1,4'] },
  { id: 'kunai', name: 'Spirit Kunai', icon: '苦', kind: 'technique', max: 5, weight: 10, lv: ['Lempar 2 kunai, 8 damage per kunai setiap 2 detik', '3 kunai', 'Menembus 2 musuh', 'Damage +25%', '4 kunai, menembus 3 musuh'] },
  { id: 'sakura', name: 'Sakura Storm', icon: '桜', kind: 'technique', max: 5, weight: 9, lv: ['Area kelopak 6 damage tiap 0,5 detik selama 2 detik; cooldown 8 detik', 'Radius +20%', 'Damage +25%', 'Radius +20%', 'Radius +20%'] },
  { id: 'thunder', name: 'Thunder Draw', icon: '雷', kind: 'technique', max: 5, weight: 9, lv: ['Sambaran cepat ke musuh terdekat, 35 damage setiap 5 detik', 'Menyambar 2 musuh', 'Damage +25%', 'Menyambar 3 musuh', 'Menyambar 4 musuh'] },
  { id: 'iron', name: 'Iron Resolve', icon: '鉄', kind: 'passive', max: 5, weight: 8, lv: ['Damage masuk −8%', 'Damage masuk −12%', 'Damage masuk −16%', 'Damage masuk −20%', 'Damage masuk −24%'] },
  { id: 'focus', name: 'Focus', icon: '集', kind: 'passive', max: 5, weight: 8, lv: ['+10% damage katana', '+20% damage katana', '+30% damage katana', '+40% damage katana', '+50% damage katana'] },
  { id: 'swift', name: 'Swift Step', icon: '速', kind: 'passive', max: 5, weight: 8, lv: ['+8% kecepatan gerak', '+16% kecepatan gerak', '+24% kecepatan gerak', '+32% kecepatan gerak', '+40% kecepatan gerak'] },
  { id: 'magnet', name: 'Spirit Magnet', icon: '磁', kind: 'passive', max: 5, weight: 7, lv: ['+20% radius pickup', '+40% radius pickup', '+60% radius pickup', '+80% radius pickup', '+100% radius pickup'] },
  { id: 'vitality', name: 'Vitality', icon: '命', kind: 'passive', max: 5, weight: 7, lv: ['+15 HP maksimum, pulihkan 15 HP', '+30 HP maksimum, pulihkan 15 HP', '+45 HP maksimum, pulihkan 15 HP', '+60 HP maksimum, pulihkan 15 HP', '+75 HP maksimum, pulihkan 15 HP'] },
  { id: 'precision', name: 'Precision', icon: '鋭', kind: 'passive', max: 5, weight: 7, lv: ['+5 poin critical chance', '+10 poin critical chance', '+15 poin critical chance', '+20 poin critical chance', '+25 poin critical chance'] },
  { id: 'moon', name: 'Moon Severance', icon: '断', kind: 'evolution', max: 1, weight: 1000, lv: ['EVOLUSI Crescent Slash: gelombang tebasan raksasa ke depan & belakang, menembus semua musuh'] },
];
export const UP = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpId, UpDef>;
export const ACTIVE: UpId[] = ['crescent', 'wind', 'kunai', 'sakura', 'thunder'];
export const MAX_ACTIVE = 4;

export const crescentStats = (l: number) => ({ dmg: l >= 4 ? 18.75 : 15, cd: 2, width: l >= 5 ? 1.5 : l >= 2 ? 1.25 : 1, pierce: l >= 5 ? 10 : l >= 3 ? 6 : 3 });
export const MOON = { dmg: 45, cd: 1.6, width: 2.2, pierce: 999 };
export const windStats = (l: number) => ({ dmg: 12 * (l >= 5 ? 1.4 : l >= 2 ? 1.2 : 1), cd: 1.8 * (l >= 4 ? 0.8 : 1), count: l >= 3 ? 2 : 1, speed: 10, pierce: 2 });
export const kunaiStats = (l: number) => ({ dmg: l >= 4 ? 10 : 8, cd: 2, count: l >= 5 ? 4 : l >= 2 ? 3 : 2, pierce: l >= 5 ? 3 : l >= 3 ? 2 : 1 });
export const sakuraStats = (l: number) => ({ dmg: l >= 3 ? 7.5 : 6, tick: 0.5, dur: 2, cd: 8, radius: 2.4 * [1, 1.2, 1.2, 1.44, 1.728][Math.max(0, l - 1)] });
export const thunderStats = (l: number) => ({ dmg: l >= 3 ? 43.75 : 35, cd: 5, targets: [1, 2, 2, 3, 4][Math.max(0, l - 1)] });
export const IRON = [0, 0.08, 0.12, 0.16, 0.2, 0.24];
export const CAPS = { speedBonus: 0.5, crit: 0.6, dr: 0.8 };

export type DojoId = 'body' | 'sword' | 'footwork' | 'meditation';
export interface DojoDef { id: DojoId; name: string; icon: string; desc: string; max: number }
export const DOJO: DojoDef[] = [
  { id: 'body', name: 'Body Training', icon: '体', desc: '+5 HP per level', max: 5 },
  { id: 'sword', name: 'Sword Training', icon: '剣', desc: '+3% damage dasar per level', max: 5 },
  { id: 'footwork', name: 'Footwork', icon: '足', desc: '+2% kecepatan per level', max: 5 },
  { id: 'meditation', name: 'Meditation', icon: '禅', desc: '+5 fokus saat memulai run', max: 5 },
];
export const dojoCost = (newLevel: number) => 50 * newLevel * newLevel;
export const runReward = (kills: number, win: boolean, firstClear: boolean) => ({
  kills: Math.floor(kills / 5), win: win ? 50 : 0, first: win && firstClear ? 100 : 0,
});
