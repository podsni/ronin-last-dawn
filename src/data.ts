// Angka dari GDD "Ronin: Last Dawn" (docs/GDD.md) kecuali yang ditandai TUNING.

export const PLAYER_BASE = { targetCap: 5, iframes: 0.5, pickup: 2.3, radius: 0.4 } as const;
export const MISSION = { dawn: 600, bossAt: 540, hardLimit: 720, enemyCap: 150, eliteTimes: [180, 300, 420] } as const;
export const FOCUS = { max: 100, perKill: 2, perDodge: 12, dodgeCooldown: 1, window: 0.35, parryMult: 2.5, whiffMult: 1.25, parryRadius: 4.2, whiffRadius: 3.2 } as const;

// ---------- karakter ----------
export type CharId = 'bangun' | 'asyaa';
export interface CharDef {
  id: CharId; name: string; kanji: string; title: string; desc: string; weapon: string;
  hp: number; damage: number; interval: number; range: number; speed: number; crit: number; critMult: number;
  dashCd: number; dashSpeed: number; dashDmg: number;
  combo: { mult: number[]; arcDeg: number[]; range: number[]; dur: number[]; hitAt: number[]; cap: number[] };
  finisher: string; signature: UpId; stats: { power: number; speed: number; defense: number; reach: number };
  trail: number;
}
// TUNING: GDD hanya punya satu hero (Akira: HP 100, dmg 20 / 0,8 dtk). Dua gaya ini diseimbangkan di sekitar DPS itu.
export const CHARS: Record<CharId, CharDef> = {
  bangun: {
    id: 'bangun', name: 'Bangun', kanji: '岩', title: 'Sang Pedang Gunung', weapon: 'Ōdachi berat',
    desc: 'Ronin berzirah dengan ōdachi panjang. Langkahnya berat, tapi tiap tebasan membelah kerumunan.',
    hp: 125, damage: 26, interval: 0.9, range: 2.6, speed: 4.25, crit: 0.05, critMult: 1.6,
    dashCd: 2.6, dashSpeed: 12, dashDmg: 0.8,
    combo: { mult: [1, 1.1, 1.9], arcDeg: [115, 115, 170], range: [2.6, 2.6, 3.1], dur: [0.3, 0.3, 0.42], hitAt: [0.45, 0.45, 0.55], cap: [5, 5, 9] },
    finisher: 'Tebasan Gunung: hantaman ke tanah + gelombang kejut ke depan', signature: 'quake',
    stats: { power: 5, speed: 2, defense: 5, reach: 4 }, trail: 0xffc890,
  },
  asyaa: {
    id: 'asyaa', name: 'Asyaa', kanji: '風', title: 'Penari Dua Bilah', weapon: 'Dua wakizashi',
    desc: 'Pendekar lincah dengan dua bilah pendek. Serangan kilat, dash cepat, critical tinggi.',
    hp: 100, damage: 15, interval: 0.48, range: 2.15, speed: 5.1, crit: 0.12, critMult: 1.7,
    dashCd: 1.7, dashSpeed: 15, dashDmg: 1.0,
    combo: { mult: [1, 1, 1.5], arcDeg: [130, 130, 360], range: [2.15, 2.15, 2.7], dur: [0.2, 0.2, 0.34], hitAt: [0.4, 0.4, 0.5], cap: [5, 5, 9] },
    finisher: 'Tarian Angin: putaran 360° kedua bilah', signature: 'blades',
    stats: { power: 2, speed: 5, defense: 2, reach: 3 }, trail: 0x9dd9dc,
  },
};

// ---------- map / bioma ----------
export type MapId = 'sakura' | 'bamboo' | 'snow' | 'volcano';
export interface BiomeDef {
  id: MapId; name: string; jp: string; desc: string; swatch: string[];
  bg: number; dawn: number; sky: number; groundLight: number; hemi: number; sun: number; sunI: number; exposure: number; fog: [number, number];
  groundA: number; groundB: number; groundC: number; path: number;
  particle: { color: number; size: number; fall: number; drift: number; count: number; glow: boolean };
}
export const BIOMES: Record<MapId, BiomeDef> = {
  sakura: { id: 'sakura', name: 'Fallen Sakura Village', jp: '桜の廃村', desc: 'Desa terbakar, lentera batu dan kelopak sakura di bawah bulan.', swatch: ['#141c28', '#e9a3b8', '#ad3c40'],
    bg: 0x111824, dawn: 0xc48a5c, sky: 0x6a7ca6, groundLight: 0x2a1f18, hemi: 1.5, sun: 0xb4c4ff, sunI: 2.4, exposure: 1.15, fog: [0.85, 2.1],
    groundA: 0x2d343c, groundB: 0x37463c, groundC: 0x1f2328, path: 0x51555f,
    particle: { color: 0xf3a9c0, size: 0.17, fall: 0.7, drift: 0.6, count: 420, glow: false } },
  bamboo: { id: 'bamboo', name: 'Bamboo Forest', jp: '竹林', desc: 'Hutan bambu berkabut, kuil kecil dan kunang-kunang roh.', swatch: ['#0c1a14', '#5d8a44', '#c8ff8a'],
    bg: 0x0d1a15, dawn: 0xb8a070, sky: 0x7aa88a, groundLight: 0x14261a, hemi: 1.5, sun: 0xc8ffd8, sunI: 2.1, exposure: 1.2, fog: [0.7, 1.75],
    groundA: 0x22382a, groundB: 0x2f4e33, groundC: 0x18281c, path: 0x4f5442,
    particle: { color: 0xd4ff8a, size: 0.13, fall: -0.18, drift: 0.5, count: 170, glow: true } },
  snow: { id: 'snow', name: 'Snowy Mountain Shrine', jp: '雪山神社', desc: 'Kuil gunung bersalju, torii merah dan badai salju tipis.', swatch: ['#1a2438', '#e6eef8', '#c0392b'],
    bg: 0x1b2638, dawn: 0xe0a890, sky: 0xa8bce4, groundLight: 0x56627a, hemi: 1.0, sun: 0xdce8ff, sunI: 1.8, exposure: 0.62, fog: [0.8, 2.0],
    groundA: 0x9eabc0, groundB: 0xbcc8d8, groundC: 0x7a889e, path: 0x6c717e,
    particle: { color: 0xffffff, size: 0.15, fall: 1.3, drift: 0.55, count: 600, glow: false } },
  volcano: { id: 'volcano', name: 'Burning Castle', jp: '炎上城', desc: 'Reruntuhan kastil terbakar, retakan lava dan bara yang naik.', swatch: ['#1a0c0a', '#ff5a1a', '#3a3030'],
    bg: 0x1c0d0a, dawn: 0xd07040, sky: 0x9a5a4a, groundLight: 0x2e0d06, hemi: 1.4, sun: 0xffa070, sunI: 2.1, exposure: 1.3, fog: [0.8, 2.0],
    groundA: 0x3a2a26, groundB: 0x4a322c, groundC: 0x221614, path: 0x56463f,
    particle: { color: 0xff8a3a, size: 0.13, fall: -0.9, drift: 0.4, count: 320, glow: true } },
};
export const MAP_ORDER: MapId[] = ['sakura', 'bamboo', 'snow', 'volcano'];

// ---------- musuh ----------
export interface EnemyDef { id: string; name: string; hp: number; dmg: number; speed: number; xp: number; cost: number; radius: number; contact: number }
// HP, damage, XP dan biaya dari GDD (Ninja/Tengu: HP & damage dari GDD, biaya/XP TUNING). Kecepatan & radius = TUNING.
export const ENEMIES: EnemyDef[] = [
  { id: 'ashigaru', name: 'Cursed Ashigaru', hp: 35, dmg: 8, speed: 1.9, xp: 1, cost: 1, radius: 0.42, contact: 8 },
  { id: 'spirit', name: 'Hungry Spirit', hp: 20, dmg: 5, speed: 3.0, xp: 1, cost: 1, radius: 0.36, contact: 5 },
  { id: 'archer', name: 'Corrupted Archer', hp: 45, dmg: 10, speed: 2.0, xp: 3, cost: 3, radius: 0.42, contact: 5 },
  { id: 'oni', name: 'Armored Oni', hp: 150, dmg: 18, speed: 1.35, xp: 6, cost: 6, radius: 0.75, contact: 9 },
  { id: 'ninja', name: 'Shadow Ninja', hp: 65, dmg: 12, speed: 2.5, xp: 4, cost: 4, radius: 0.38, contact: 6 },
  { id: 'tengu', name: 'Tengu Guardian', hp: 100, dmg: 14, speed: 1.9, xp: 5, cost: 5, radius: 0.5, contact: 7 },
];
export const ELITE = { hpMult: 4, scale: 1.45, xp: 15 };
export const HEAL = { amount: 25, chance: 0.02, perLevel: 8 }; // TUNING: v2 — drop onigiri 2% + pulih 8 HP tiap naik level
export const hpScale = (t: number) => 1 + 0.08 * (t / 60); // TUNING

export interface Phase { end: number; name: string; sub: string; budget: number; weights: number[] }
export const PHASES: Phase[] = [
  { end: 60, name: 'The Awakening', sub: 'Bergerak dan kumpulkan energi roh', budget: 1.0, weights: [3, 1, 0, 0, 0, 0] },
  { end: 180, name: 'The Gathering', sub: 'Kerumunan yokai mulai berkumpul', budget: 2.0, weights: [3, 2, 0, 0, 0, 0] },
  { end: 300, name: 'The Hunt', sub: 'Pemanah terkutuk mengintai', budget: 3.0, weights: [3, 2, 1.3, 0, 0, 0] },
  { end: 420, name: 'The Siege', sub: 'Armored Oni dan Shadow Ninja datang', budget: 4.5, weights: [3, 2, 1.3, 0.7, 0.4, 0] },
  { end: 540, name: 'The Black Night', sub: 'Puncak kegelapan', budget: 6.0, weights: [3, 3, 1.5, 0.9, 0.6, 0.5] },
  { end: Infinity, name: 'Oni General', sub: 'The Broken Warlord bangkit', budget: 0.5, weights: [2, 2, 0.5, 0, 0, 0] },
];

// TUNING: mode Arcade (tidak ada di GDD) — tanpa batas waktu, makin lama makin berat.
export const ARCADE = {
  budget: (t: number) => Math.min(9, 1 + t / 60),
  hp: (t: number) => 1 + 0.12 * (t / 60) + 0.25 * (t / 300) ** 2,
  dmg: (t: number) => 1 + 0.05 * (t / 60),
  weights: (t: number): number[] => [3, 2, t > 60 ? 1.3 : 0, t > 120 ? 0.8 : 0, t > 180 ? 0.6 : 0, t > 240 ? 0.5 : 0],
  eliteEvery: 70, bossEvery: 240,
  score: { kill: 10, elite: 250, boss: 3000, perSec: 2 },
};

export const BOSS = { name: 'Oni General', title: 'The Broken Warlord', hp: 2500, speed: 1.9, radius: 1.3, contact: 15, slashDmg: 22, stompDmg: 26, slashRange: 4.8, slashArc: (120 * Math.PI) / 180, maxMinions: 4 };
export const xpRequired = (level: number) => Math.round(6 + 3 * (level - 1) + 0.35 * (level - 1) ** 2);

// ---------- upgrade ----------
export type UpId = 'crescent' | 'wind' | 'kunai' | 'sakura' | 'thunder' | 'iron' | 'focus' | 'swift' | 'magnet' | 'vitality' | 'precision' | 'moon' | 'quake' | 'blades';
export type UpKind = 'technique' | 'passive' | 'evolution' | 'signature';
export interface UpDef { id: UpId; name: string; icon: string; kind: UpKind; max: number; weight: number; lv: string[]; char?: CharId }
export const UPGRADES: UpDef[] = [
  { id: 'crescent', name: 'Crescent Slash', icon: '月', kind: 'technique', max: 5, weight: 10, lv: ['Tebasan bulan sabit 15 damage setiap 2 detik ke arah hadap, menembus 3 musuh', 'Lebar tebasan +25%', 'Menembus 6 musuh', 'Damage +25%', 'Lebar +20%, menembus 10 musuh'] },
  { id: 'wind', name: 'Wind Blade', icon: '風', kind: 'technique', max: 5, weight: 10, lv: ['Proyektil angin 12 damage setiap 1,8 detik', 'Damage ×1,2', '2 proyektil', 'Cooldown ×0,8', 'Damage ×1,4'] },
  { id: 'kunai', name: 'Spirit Kunai', icon: '苦', kind: 'technique', max: 5, weight: 10, lv: ['Lempar 2 kunai, 8 damage per kunai setiap 2 detik', '3 kunai', 'Menembus 2 musuh', 'Damage +25%', '4 kunai, menembus 3 musuh'] },
  { id: 'sakura', name: 'Sakura Storm', icon: '桜', kind: 'technique', max: 5, weight: 9, lv: ['Area kelopak 6 damage tiap 0,5 detik selama 2 detik; cooldown 8 detik', 'Radius +20%', 'Damage +25%', 'Radius +20%', 'Radius +20%'] },
  { id: 'thunder', name: 'Thunder Draw', icon: '雷', kind: 'technique', max: 5, weight: 9, lv: ['Sambaran cepat ke musuh terdekat, 35 damage setiap 5 detik', 'Menyambar 2 musuh', 'Damage +25%', 'Menyambar 3 musuh', 'Menyambar 4 musuh'] },
  { id: 'iron', name: 'Iron Resolve', icon: '鉄', kind: 'passive', max: 5, weight: 8, lv: ['Damage masuk −8%', 'Damage masuk −12%', 'Damage masuk −16%', 'Damage masuk −20%', 'Damage masuk −24%'] },
  { id: 'focus', name: 'Focus', icon: '集', kind: 'passive', max: 5, weight: 8, lv: ['+10% damage pedang', '+20% damage pedang', '+30% damage pedang', '+40% damage pedang', '+50% damage pedang'] },
  { id: 'swift', name: 'Swift Step', icon: '速', kind: 'passive', max: 5, weight: 8, lv: ['+8% kecepatan gerak', '+16% kecepatan gerak', '+24% kecepatan gerak', '+32% kecepatan gerak', '+40% kecepatan gerak'] },
  { id: 'magnet', name: 'Spirit Magnet', icon: '磁', kind: 'passive', max: 5, weight: 7, lv: ['+20% radius pickup', '+40% radius pickup', '+60% radius pickup', '+80% radius pickup', '+100% radius pickup'] },
  { id: 'vitality', name: 'Vitality', icon: '命', kind: 'passive', max: 5, weight: 7, lv: ['+15 HP maksimum, pulihkan 15 HP', '+30 HP maksimum, pulihkan 15 HP', '+45 HP maksimum, pulihkan 15 HP', '+60 HP maksimum, pulihkan 15 HP', '+75 HP maksimum, pulihkan 15 HP'] },
  { id: 'precision', name: 'Precision', icon: '鋭', kind: 'passive', max: 5, weight: 7, lv: ['+5 poin critical chance', '+10 poin critical chance', '+15 poin critical chance', '+20 poin critical chance', '+25 poin critical chance'] },
  { id: 'moon', name: 'Moon Severance', icon: '断', kind: 'evolution', max: 1, weight: 1000, lv: ['EVOLUSI Crescent Slash: gelombang tebasan raksasa ke depan & belakang, menembus semua musuh'] },
  { id: 'quake', name: 'Gempa Bumi', icon: '地', kind: 'signature', char: 'bangun', max: 5, weight: 9, lv: ['Hentakan ōdachi ke tanah tiap 6 detik: 40 damage area + dorongan kuat', 'Damage +25%, radius +12%', 'Damage +25%, cooldown −0,3 dtk', 'Damage +25%, radius +12%', 'Damage +25%, retakan tanah kedua'] },
  { id: 'blades', name: 'Lingkar Bilah', icon: '輪', kind: 'signature', char: 'asyaa', max: 5, weight: 9, lv: ['3 bilah roh mengitari Asyaa selama 3 detik (12 damage), tiap 6 detik', '4 bilah', 'Durasi 4 detik, damage 15', '5 bilah', '6 bilah, damage 18'] },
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
export const quakeStats = (l: number) => ({ dmg: 40 * (1 + 0.25 * (l - 1)), radius: 3.2 * (1 + (l >= 4 ? 0.24 : l >= 2 ? 0.12 : 0)), cd: l >= 3 ? 5.7 : 6, double: l >= 5 });
export const bladeStats = (l: number) => ({ count: [3, 4, 4, 5, 6][Math.max(0, l - 1)], dmg: l >= 5 ? 18 : l >= 3 ? 15 : 12, dur: l >= 3 ? 4 : 3, cd: 6, radius: 1.9 });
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
export const runReward = (kills: number, win: boolean, firstClear: boolean, arcadeMinutes = 0) => ({
  kills: Math.floor(kills / 5), win: win ? 50 : 0, first: win && firstClear ? 100 : 0, arcade: Math.floor(arcadeMinutes) * 10,
});

export const STREAKS: [number, string][] = [[10, 'Tebasan Beruntun!'], [25, 'Badai Pedang!'], [50, 'Pembantaian!'], [100, 'Hyakunin-giri!'], [200, 'Dewa Pedang!']];

export interface AchDef { id: string; name: string; desc: string }
export const ACHIEVEMENTS: AchDef[] = [
  { id: 'dawn', name: 'Fajar Pertama', desc: 'Menangkan Misi 10 menit' },
  { id: 'boss', name: 'Pematah Panglima', desc: 'Kalahkan Oni General' },
  { id: 'kill500', name: 'Lima Ratus Tebasan', desc: '500 kill dalam satu run' },
  { id: 'combo50', name: 'Badai Pedang', desc: 'Combo 50 hit' },
  { id: 'parry10', name: 'Mata Zanshin', desc: '10 tangkisan dalam satu run' },
  { id: 'evo', name: 'Bulan Terbelah', desc: 'Dapatkan evolusi Moon Severance' },
  { id: 'arcade10', name: 'Tak Kenal Fajar', desc: 'Bertahan 10 menit di Arcade' },
  { id: 'both', name: 'Dua Jalan Pedang', desc: 'Menang Misi dengan Bangun dan Asyaa' },
  { id: 'allmaps', name: 'Pengembara', desc: 'Bermain di keempat map' },
];
