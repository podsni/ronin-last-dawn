import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Game, fmt, type Choice, type Summary, type Mode } from './game';
import { sfx } from './audio';
import { loadSave, writeSave, defaults } from './save';
import * as D from './data';

type State = 'title' | 'char' | 'map' | 'dojo' | 'settings' | 'records' | 'playing' | 'paused' | 'upgrade' | 'results';
type Quality = 'low' | 'medium' | 'high';

const app = document.getElementById('app') as HTMLDivElement;
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLDivElement;
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let save = loadSave();
sfx.enabled = save.settings.sound;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFShadowMap;

ui.innerHTML = `
<div id="hud" class="hidden">
  <div class="top">
    <div class="hpwrap"><span class="heart">♥</span><div class="bar hp"><i></i></div><span id="hpText">100/100</span></div>
    <div id="timer" title="Waktu">10:00</div>
    <button id="pauseBtn" class="icon-btn" aria-label="Pause">❚❚</button>
  </div>
  <div class="xprow"><div class="bar xp"><i></i></div><span id="lvText">LV 1</span></div>
  <div class="subrow"><span id="phaseText"></span><span id="scoreText" class="hidden"></span><span id="killText">⚔ 0</span></div>
  <canvas id="minimap" width="192" height="192"></canvas>
  <div id="bossBar" class="hidden"><div class="bname">ONI GENERAL <small>The Broken Warlord</small></div><div class="bar boss"><i></i><b></b><b></b></div></div>
  <div id="combo" class="hidden"><b>0</b><span>COMBO</span></div>
  <button id="dashBtn" aria-label="Dash"><span class="dl">DASH</span><span class="dk">疾</span></button>
  <button id="zanBtn" aria-label="Zanshin"><span class="zring"></span><span class="zl">ZANSHIN</span><span id="focusText">Fokus 0%</span></button>
  <div id="joy" class="hidden"><div class="base"></div><div class="knob"></div></div>
  <div id="joyHint" class="hidden"><div class="base"></div><span>Geser untuk bergerak</span></div>
</div>
<div id="popups"></div>
<div id="banner"></div>
<div id="streak"></div>
<div id="toast"></div>
<div id="flash"></div>
<div id="screen"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(s: string) => ui.querySelector(s) as T;
const hud = $('#hud'), screen = $('#screen'), bannerEl = $('#banner'), toastEl = $('#toast'), flashEl = $('#flash'), streakEl = $('#streak');
const hpBar = $('.bar.hp i'), xpBar = $('.bar.xp i'), bossBar = $('.bar.boss i');
const hpText = $('#hpText'), lvText = $('#lvText'), timerEl = $('#timer'), phaseText = $('#phaseText'), killText = $('#killText'), focusText = $('#focusText'), scoreText = $('#scoreText');
const zanBtn = $<HTMLButtonElement>('#zanBtn'), dashBtn = $<HTMLButtonElement>('#dashBtn'), bossWrap = $('#bossBar'), joyEl = $('#joy'), joyHint = $('#joyHint');
const comboEl = $('#combo'), comboNum = comboEl.querySelector('b') as HTMLElement;
const mini = $<HTMLCanvasElement>('#minimap'), miniCtx = mini.getContext('2d')!;
const popLayer = $('#popups');

let state: State = 'title';
let settingsFrom: State = 'title';
let choices: Choice[] = [];
let lastSummary: Summary | null = null;
let lastReward = { total: 0, lines: [] as [string, number][], records: [] as string[], achievements: [] as string[], newBest: false };

interface Pop { el: HTMLSpanElement; x: number; y: number; z: number; t: number; active: boolean }
const pops: Pop[] = [];
for (let i = 0; i < 32; i++) { const el = document.createElement('span'); el.className = 'pop'; popLayer.appendChild(el); pops.push({ el, x: 0, y: 0, z: 0, t: 0, active: false }); }
let popIdx = 0;
let bannerTimer = 0, toastTimer = 0, streakTimer = 0;

const hooks = {
  levelUp() { openUpgrade(); },
  end() { finishRun(); },
  banner(title: string, sub: string, kind: string) {
    bannerEl.className = 'show ' + kind;
    bannerEl.innerHTML = `<div class="bt">${title}</div><div class="bs">${sub}</div>`;
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => { bannerEl.className = ''; }, kind === 'boss' ? 3200 : 2400);
  },
  toast(text: string) {
    toastEl.textContent = text; toastEl.className = 'show';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastEl.className = ''; }, 4200);
  },
  flash(kind: string) {
    if (save.settings.lowFlash && kind !== 'hurt') return;
    flashEl.className = ''; void flashEl.offsetWidth; flashEl.className = 'on ' + kind + (save.settings.lowFlash ? ' low' : '');
  },
  vibrate(ms: number) { if (save.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); },
  popup(x: number, y: number, z: number, text: string, cls: string) {
    const p = pops[popIdx]; popIdx = (popIdx + 1) % pops.length;
    p.x = x + (Math.random() - 0.5) * 0.5; p.y = y; p.z = z; p.t = 0; p.active = true;
    p.el.textContent = text; p.el.className = 'pop on ' + cls;
  },
  streak(text: string) {
    streakEl.textContent = text; streakEl.className = ''; void streakEl.offsetWidth; streakEl.className = 'show';
    window.clearTimeout(streakTimer);
    streakTimer = window.setTimeout(() => { streakEl.className = ''; }, 1800);
  },
};

const game = new Game(save, hooks);
game.lowFlash = save.settings.lowFlash;

// ---------- kualitas grafis (adaptif) ----------
let quality: Quality = 'medium';
let composer: EffectComposer | null = null;
let bloom: UnrealBloomPass | null = null;
let autoUps = 0;
function startQuality(): Quality { const q = save.settings.quality; return q === 'auto' ? (touch ? 'medium' : 'high') : q; }
function applyQuality(q: Quality) {
  quality = q;
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
  const shadows = q !== 'low';
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    game.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.needsUpdate = true; }); });
  }
  game.world.setShadows(shadows, q === 'high' ? 2048 : 1024);
  game.particles.scale = q === 'low' ? 0.5 : 1;
  game.world.ambScale = q === 'low' ? 0.45 : q === 'medium' ? 0.75 : 1;
  if (q === 'high') {
    if (!composer) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(game.scene, game.camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.45, 0.9);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
  }
  resize();
}
function resize() {
  const r = app.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  if (composer && quality === 'high') { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(r.width, r.height); }
  game.resize(r.width, r.height);
  ui.style.setProperty('--s', save.settings.bigUi ? '1.18' : '1');
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
applyQuality(startQuality());
const fps = { frames: 0, t: 0, good: 0 };
function trackFps(dt: number) {
  if (save.settings.quality !== 'auto' || state !== 'playing') { fps.frames = 0; fps.t = 0; return; }
  fps.frames++; fps.t += dt;
  if (fps.t < 2) return;
  const f = fps.frames / fps.t; fps.frames = 0; fps.t = 0;
  const order: Quality[] = ['low', 'medium', 'high'];
  const i = order.indexOf(quality);
  if (f < 40 && i > 0) { applyQuality(order[i - 1]); fps.good = 0; }
  else if (f > 57 && i < order.indexOf(startQuality()) && autoUps < 1) { if (++fps.good >= 3) { autoUps++; applyQuality(order[i + 1]); fps.good = 0; } }
  else fps.good = 0;
}

// ---------- input ----------
const keys = new Set<string>();
const joy = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
const JR = 56;
window.addEventListener('keydown', (e) => {
  sfx.unlock();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (state === 'playing') {
    if (k === ' ' || k === 'j') { e.preventDefault(); game.zanshin(); }
    if (k === 'shift' || k === 'k' || k === 'l') { e.preventDefault(); game.dash(); }
    if (k === 'escape' || k === 'p') pauseGame();
  } else if (state === 'paused' && (k === 'escape' || k === 'p')) resumeGame();
  else if (state === 'upgrade' && ['1', '2', '3'].includes(k)) pick(Number(k) - 1);
  else if (state === 'title' && k === 'enter') showChar();
  else if (state === 'char' && k === 'enter') showMap();
  else if (state === 'map' && k === 'enter') startRun();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); if (state === 'playing') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pauseGame(); });

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (state !== 'playing' || joy.id !== -1) return;
  e.preventDefault();
  const r = app.getBoundingClientRect();
  joy.id = e.pointerId; joy.ox = e.clientX - r.left; joy.oy = e.clientY - r.top; joy.x = 0; joy.y = 0;
  canvas.setPointerCapture(e.pointerId);
  joyEl.classList.remove('hidden'); joyHint.classList.add('hidden');
  joyEl.style.transform = `translate(${joy.ox}px, ${joy.oy}px)`;
  (joyEl.lastElementChild as HTMLElement).style.transform = 'translate(-50%, -50%)';
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joy.id) return;
  const r = app.getBoundingClientRect();
  let dx = e.clientX - r.left - joy.ox, dy = e.clientY - r.top - joy.oy;
  const l = Math.hypot(dx, dy);
  if (l > JR) { dx *= JR / l; dy *= JR / l; }
  joy.x = dx / JR; joy.y = dy / JR;
  (joyEl.lastElementChild as HTMLElement).style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
});
const endJoy = (e: PointerEvent) => { if (e.pointerId !== joy.id) return; joy.id = -1; joy.x = 0; joy.y = 0; joyEl.classList.add('hidden'); };
canvas.addEventListener('pointerup', endJoy);
canvas.addEventListener('pointercancel', endJoy);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.target === canvas) e.preventDefault(); }, { passive: false });
const nope = (b: HTMLElement) => { b.classList.add('nope'); setTimeout(() => b.classList.remove('nope'), 250); };
zanBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); if (state === 'playing' && !game.zanshin()) nope(zanBtn); });
dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); if (state === 'playing' && !game.dash()) nope(dashBtn); });
$('#pauseBtn').addEventListener('click', () => { if (state === 'playing') pauseGame(); });

function readInput() {
  let x = 0, z = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) z -= 1;
  if (keys.has('s') || keys.has('arrowdown')) z += 1;
  if (joy.id !== -1) { const l = Math.hypot(joy.x, joy.y); if (l > 0.12) { x = joy.x; z = joy.y; } }
  game.input.x = x; game.input.z = z;
}

// ---------- layar ----------
function coins() { return `<span class="coin">◈ ${save.coins}</span>`; }
function setScreen(html: string, cls = '') { screen.className = 'show ' + cls; screen.innerHTML = html; screen.scrollTop = 0; }
function hideScreen() { screen.className = ''; screen.innerHTML = ''; }
function menuMode(view: 'title' | 'char' | 'map') { game.titleMode = true; game.menuView = view; hud.classList.add('hidden'); }

function showTitle() {
  state = 'title'; menuMode('title');
  const s = save.stats;
  setScreen(`
  <div class="panel title">
    <div class="logo"><div class="kanji">浪人</div><h1>RONIN<span>LAST DAWN</span></h1><p class="tag">One blade. Endless darkness. Survive until dawn.</p></div>
    <div class="spacer"></div>
    <button class="btn primary big" data-act="char">Main</button>
    <div class="row"><button class="btn" data-act="dojo">Dojo ${coins()}</button><button class="btn" data-act="records">Rekor</button></div>
    <button class="btn" data-act="settings">Pengaturan</button>
    <div class="records">
      <div><b>${s.clears}</b><small>Fajar diraih</small></div>
      <div><b>${save.arcade.bestScore || '—'}</b><small>Skor Arcade</small></div>
      <div><b>${s.bestKills || '—'}</b><small>Kill terbanyak</small></div>
      <div><b>${save.achievements.length}/${D.ACHIEVEMENTS.length}</b><small>Pencapaian</small></div>
    </div>
    <p class="help">${touch ? 'Geser layar untuk bergerak · Pedang menebas otomatis (kombo 3 tebasan) · DASH untuk menghindar · ZANSHIN saat fokus penuh' : 'WASD/Panah = gerak · Shift/K = Dash · Spasi/J = Zanshin · Esc/P = jeda · 1-3 = pilih upgrade'}</p>
  </div>`, 'title-screen');
}

function statBar(label: string, v: number) { return `<div class="sbar"><span>${label}</span><i>${Array.from({ length: 5 }, (_, k) => `<b class="${k < v ? 'on' : ''}"></b>`).join('')}</i></div>`; }
function showChar() {
  state = 'char'; menuMode('char');
  const c = game.char;
  const cards = (Object.values(D.CHARS) as D.CharDef[]).map((x) => `<button class="ccard ${x.id === c.id ? 'sel' : ''} ${x.id}" data-act="selchar" data-id="${x.id}"><span class="ck">${x.kanji}</span><span class="cn">${x.name}</span><span class="ct">${x.title}</span></button>`).join('');
  const sig = D.UP[c.signature];
  setScreen(`<div class="panel sheet">
    <div class="sheet-title"><small>Pilih Pendekar</small></div>
    <div class="ccards">${cards}</div>
    <div class="cinfo">
      <p class="cdesc2">${c.desc}</p>
      <div class="sbars">${statBar('Kekuatan', c.stats.power)}${statBar('Kecepatan', c.stats.speed)}${statBar('Pertahanan', c.stats.defense)}${statBar('Jangkauan', c.stats.reach)}</div>
      <div class="cline"><b>Senjata</b> ${c.weapon} · HP ${c.hp}</div>
      <div class="cline"><b>Finisher</b> ${c.finisher}</div>
      <div class="cline"><b>Jurus khas</b> ${sig.icon} ${sig.name}: ${sig.lv[0]}</div>
    </div>
    <div class="row"><button class="btn" data-act="menu">Kembali</button><button class="btn primary" data-act="map">Lanjut ›</button></div>
  </div>`, 'sheet-screen');
}
function showMap() {
  state = 'map'; menuMode('map');
  const mode = save.mode;
  const maps = D.MAP_ORDER.map((id) => { const b = D.BIOMES[id]; return `<button class="mcard ${id === game.map ? 'sel' : ''}" data-act="selmap" data-id="${id}" style="--a:${b.swatch[0]};--b:${b.swatch[1]};--c:${b.swatch[2]}"><span class="mjp">${b.jp}</span><span class="mn">${b.name}</span><span class="md">${b.desc}</span></button>`; }).join('');
  setScreen(`<div class="panel sheet">
    <div class="sheet-title"><small>Mode & Map</small></div>
    <div class="modes">
      <button class="mode ${mode === 'story' ? 'sel' : ''}" data-act="selmode" data-id="story"><b>Misi</b><small>Bertahan 10 menit, kalahkan Oni General, raih fajar</small></button>
      <button class="mode ${mode === 'arcade' ? 'sel' : ''}" data-act="selmode" data-id="arcade"><b>Arcade</b><small>Tanpa batas waktu · makin lama makin sulit · Rekor ${save.arcade.bestScore} (${fmt(save.arcade.bestTime)})</small></button>
    </div>
    <div class="mcards">${maps}</div>
    <div class="row"><button class="btn" data-act="char">‹ Kembali</button><button class="btn primary" data-act="start">Mulai · ${game.char.name}</button></div>
  </div>`, 'sheet-screen');
}

function showDojo() {
  state = 'dojo'; menuMode('title');
  const rows = D.DOJO.map((d) => {
    const lv = save.dojo[d.id]; const max = lv >= d.max; const cost = D.dojoCost(lv + 1);
    const pips = Array.from({ length: d.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    return `<div class="dojo-row"><div class="dicon">${d.icon}</div><div class="dinfo"><div class="dn">${d.name}</div><div class="dd">${d.desc}</div><div class="pips">${pips}</div></div>
      <button class="btn small ${!max && save.coins >= cost ? 'primary' : ''}" data-act="buy" data-id="${d.id}" ${max || save.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : '◈ ' + cost}</button></div>`;
  }).join('');
  setScreen(`<div class="panel"><h2>Dojo</h2><p class="sub">Latihan permanen untuk kedua pendekar. Saldo: ${coins()}</p>${rows}
    <p class="note">Reward: 1 koin per 5 kill · +50 menang Misi · +100 clear pertama · Arcade +10 per menit bertahan.</p>
    <button class="btn" data-act="menu">Kembali</button></div>`);
}

function showRecords() {
  state = 'records'; menuMode('title');
  const s = save.stats;
  const ach = D.ACHIEVEMENTS.map((a) => { const on = save.achievements.includes(a.id); return `<div class="ach ${on ? 'on' : ''}"><b>${on ? '✦' : '·'}</b><div><div class="an">${a.name}</div><div class="ad">${a.desc}</div></div></div>`; }).join('');
  setScreen(`<div class="panel"><h2>Rekor & Pencapaian</h2>
    <div class="records">
      <div><b>${s.bestSurvival ? fmt(s.bestSurvival) : '—'}</b><small>Bertahan terlama</small></div>
      <div><b>${s.bestKills || '—'}</b><small>Kill terbanyak</small></div>
      <div><b>${s.bestCombo || '—'}</b><small>Combo terbaik</small></div>
      <div><b>${s.bestLevel || '—'}</b><small>Level tertinggi</small></div>
      <div><b>${save.arcade.bestScore || '—'}</b><small>Skor Arcade</small></div>
      <div><b>${save.arcade.bestTime ? fmt(save.arcade.bestTime) : '—'}</b><small>Arcade terlama</small></div>
      <div><b>${save.wins.bangun ?? 0}</b><small>Menang · Bangun</small></div>
      <div><b>${save.wins.asyaa ?? 0}</b><small>Menang · Asyaa</small></div>
    </div>
    <div class="achs">${ach}</div>
    <button class="btn" data-act="menu">Kembali</button></div>`);
}

function settingsHtml() {
  const t = (k: 'sound' | 'vibrate' | 'lowFlash' | 'bigUi', label: string) => `<label class="toggle"><span>${label}</span><input type="checkbox" data-set="${k}" ${save.settings[k] ? 'checked' : ''}/><i></i></label>`;
  const qs: [string, string][] = [['auto', 'Auto'], ['low', 'Rendah'], ['medium', 'Sedang'], ['high', 'Tinggi']];
  const seg = `<div class="qrow"><span>Grafis</span><div class="seg">${qs.map(([v, l]) => `<button class="${save.settings.quality === v ? 'on' : ''}" data-act="quality" data-id="${v}">${l}</button>`).join('')}</div></div><p class="note small">Saat ini: ${quality === 'low' ? 'Rendah' : quality === 'medium' ? 'Sedang' : 'Tinggi (bloom)'}</p>`;
  return seg + t('sound', 'Suara') + t('vibrate', 'Getaran') + t('lowFlash', 'Efek kilatan rendah') + t('bigUi', 'UI besar');
}
function showSettings(from: State) {
  settingsFrom = from; state = 'settings';
  setScreen(`<div class="panel"><h2>Pengaturan</h2>${settingsHtml()}
    <button class="btn danger small" data-act="reset">Hapus data simpanan</button>
    <button class="btn" data-act="back">Kembali</button>
    <p class="note">Ronin: Last Dawn v2 · semua model, efek & audio dibuat prosedural.</p></div>`);
}

function startRun(char: D.CharId = game.char.id, map: D.MapId = game.map, mode: Mode = save.mode) {
  sfx.unlock(); sfx.click();
  save.char = char; save.map = map; save.mode = mode; writeSave(save);
  game.start(char, map, mode);
  hideScreen();
  hud.classList.remove('hidden');
  bossWrap.classList.add('hidden');
  scoreText.classList.toggle('hidden', mode !== 'arcade');
  state = 'playing';
  if (touch) { joyHint.classList.remove('hidden'); setTimeout(() => joyHint.classList.add('hidden'), 6000); }
  hooks.toast(touch ? 'Geser layar untuk bergerak. Pedang menebas otomatis. DASH untuk menghindar.' : 'WASD untuk bergerak. Pedang menebas otomatis. Shift = Dash, Spasi = Zanshin.');
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  const h = game.hud();
  setScreen(`<div class="panel"><h2>Jeda</h2><p class="sub">${game.char.name} · ${game.world.biome.name} · ${h.phase} · ${fmt(game.t)} · LV ${game.p.level}${h.arcade ? ' · Skor ' + h.score : ''}</p>
    <button class="btn primary" data-act="resume">Lanjutkan</button>
    ${settingsHtml()}
    <div class="buildlist">${buildHtml()}</div>
    <button class="btn danger" data-act="surrender">Menyerah</button></div>`, 'dim');
}
function resumeGame() { hideScreen(); state = 'playing'; }

function buildHtml() {
  const b = D.UPGRADES.filter((u) => (game.levels[u.id] ?? 0) > 0);
  if (!b.length) return '<small>Belum ada teknik.</small>';
  return b.map((u) => `<span class="chip"><b>${u.icon}</b>${u.name} <em>${u.id === 'moon' ? 'EVO' : 'Lv' + game.levels[u.id]}</em></span>`).join('');
}

function openUpgrade() {
  if (state !== 'playing') return;
  state = 'upgrade';
  choices = game.rollChoices();
  sfx.level();
  const cards = choices.map((c, i) => `<button class="card ${c.kind === 'Evolusi' ? 'evo' : c.kind === 'Jurus Khas' ? 'sig' : ''}" data-act="pick" data-i="${i}">
    <div class="cicon">${c.icon}</div><div class="cbody"><div class="ctop"><span class="cname">${c.name}</span><span class="ckind">${c.kind}</span></div>
    <div class="clv">${c.level === 0 ? '' : c.level === 1 ? 'Baru' : 'Level ' + c.level}</div><div class="cdesc">${c.desc}</div></div><span class="ckey">${i + 1}</span></button>`).join('');
  setScreen(`<div class="panel upgrade"><div class="lvup">Naik Level · LV ${game.p.level - game.pending + 1}</div><h2>Pilih satu teknik</h2>${cards}
    <div class="buildlist">${buildHtml()}</div></div>`, 'dim');
}
function pick(i: number) {
  if (state !== 'upgrade' || !choices[i]) return;
  sfx.click();
  game.apply(choices[i].id);
  hideScreen();
  state = 'playing';
  if (game.pending > 0) openUpgrade();
}

function finishRun() {
  const s = game.summary();
  lastSummary = s;
  const st = save.stats;
  const records: string[] = [];
  const claimed = save.claimed.includes(s.runId);
  const arcade = s.mode === 'arcade';
  const r = D.runReward(s.kills, s.win, !save.firstClearDone, arcade ? s.time / 60 : 0);
  const lines: [string, number][] = [['Kill ÷ 5', r.kills]];
  if (r.win) lines.push(['Kemenangan', r.win]);
  if (r.first) lines.push(['Clear pertama', r.first]);
  if (r.arcade) lines.push(['Menit Arcade', r.arcade]);
  if (s.bonusCoins) lines.push(['Kantong koin', s.bonusCoins]);
  const total = claimed ? 0 : lines.reduce((a, l) => a + l[1], 0);
  const newAch: string[] = [];
  let newBest = false;
  if (!claimed) {
    save.claimed = [...save.claimed, s.runId].slice(-30);
    save.coins += total;
    st.runs++;
    if (s.win) { st.clears++; save.firstClearDone = true; save.wins[s.char] = (save.wins[s.char] ?? 0) + 1; }
    if (!save.mapsPlayed.includes(s.map)) save.mapsPlayed.push(s.map);
    if (s.time > st.bestSurvival) { st.bestSurvival = s.time; records.push('Bertahan terlama'); }
    if (s.kills > st.bestKills) { st.bestKills = s.kills; records.push('Kill terbanyak'); }
    if (s.level > st.bestLevel) { st.bestLevel = s.level; records.push('Level tertinggi'); }
    if (s.bestCombo > st.bestCombo) { st.bestCombo = s.bestCombo; records.push('Combo terbaik'); }
    if (arcade) {
      if (s.score > save.arcade.bestScore) { save.arcade.bestScore = s.score; newBest = true; records.push('Skor Arcade'); }
      if (s.time > save.arcade.bestTime) save.arcade.bestTime = s.time;
    }
    const cond: Record<string, boolean> = {
      dawn: s.win && !arcade, boss: s.bossKills > 0, kill500: s.kills >= 500, combo50: s.bestCombo >= 50, parry10: s.parries >= 10, evo: s.evo,
      arcade10: arcade && s.time >= 600, both: (save.wins.bangun ?? 0) > 0 && (save.wins.asyaa ?? 0) > 0, allmaps: D.MAP_ORDER.every((m) => save.mapsPlayed.includes(m)),
    };
    for (const a of D.ACHIEVEMENTS) if (cond[a.id] && !save.achievements.includes(a.id)) { save.achievements.push(a.id); newAch.push(a.name); }
    writeSave(save);
  }
  lastReward = { total, lines, records, achievements: newAch, newBest };
  showResults();
}
function showResults() {
  const s = lastSummary; if (!s) return;
  state = 'results'; game.titleMode = false;
  hud.classList.add('hidden');
  const r = lastReward;
  const arcade = s.mode === 'arcade';
  const head = arcade
    ? `<div class="rk">${r.newBest ? '新' : '闘'}</div><h2>${r.newBest ? 'Rekor Baru!' : 'Arcade Selesai'}</h2><div class="bigscore">${s.score.toLocaleString('id-ID')}<small>skor · rekor ${save.arcade.bestScore.toLocaleString('id-ID')}</small></div>`
    : `<div class="rk">${s.win ? '暁' : '闇'}</div><h2>${s.win ? 'Fajar Telah Tiba' : 'Kegelapan Menelanmu'}</h2>`;
  setScreen(`<div class="panel results ${s.win || r.newBest ? 'win' : 'lose'}">
    ${head}
    <p class="sub">${s.reason} · ${D.CHARS[s.char].name} · ${D.BIOMES[s.map].name}</p>
    <div class="stats">
      <div><b>${fmt(arcade ? s.time : Math.min(s.time, D.MISSION.hardLimit))}</b><small>Waktu</small></div>
      <div><b>${s.kills}</b><small>Kill</small></div>
      <div><b>${s.level}</b><small>Level</small></div>
      <div><b>${s.bestCombo}</b><small>Combo</small></div>
      <div><b>${s.parries}</b><small>Tangkisan</small></div>
      <div><b>${s.bossKills}</b><small>Boss</small></div>
    </div>
    ${r.records.length ? `<div class="newrec">Rekor baru: ${r.records.join(' · ')}</div>` : ''}
    ${r.achievements.length ? `<div class="newach">✦ Pencapaian: ${r.achievements.join(' · ')}</div>` : ''}
    <div class="reward">${r.lines.filter((l) => l[1] > 0).map((l) => `<div>${l[0]} <span>+${l[1]}</span></div>`).join('')}<div class="tot">Spirit Coin <span>◈ +${r.total}</span></div></div>
    <div class="buildlist">${buildHtml()}</div>
    <button class="btn primary" data-act="again">Main Lagi</button>
    <div class="row"><button class="btn" data-act="map">Ganti Map</button><button class="btn" data-act="char">Ganti Pendekar</button></div>
    <div class="row"><button class="btn" data-act="dojo">Dojo ${coins()}</button><button class="btn" data-act="menu">Menu</button></div></div>`, 'dim');
}

ui.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  sfx.unlock();
  const act = el.dataset.act;
  if (act !== 'pick') sfx.click();
  switch (act) {
    case 'char': showChar(); break;
    case 'map': showMap(); break;
    case 'start': startRun(); break;
    case 'again': startRun(); break;
    case 'selchar': game.setChar(el.dataset.id as D.CharId); save.char = game.char.id; writeSave(save); showChar(); break;
    case 'selmap': game.setMap(el.dataset.id as D.MapId); save.map = game.map; writeSave(save); showMap(); break;
    case 'selmode': save.mode = el.dataset.id === 'arcade' ? 'arcade' : 'story'; writeSave(save); showMap(); break;
    case 'dojo': showDojo(); break;
    case 'records': showRecords(); break;
    case 'settings': showSettings(state); break;
    case 'menu': showTitle(); break;
    case 'resume': resumeGame(); break;
    case 'pick': pick(Number(el.dataset.i)); break;
    case 'surrender': game.surrender(); finishRun(); break;
    case 'quality': {
      save.settings.quality = el.dataset.id as typeof save.settings.quality; writeSave(save);
      autoUps = 0; applyQuality(startQuality());
      if (state === 'paused') { state = 'playing'; pauseGame(); } else showSettings(settingsFrom);
      break;
    }
    case 'buy': {
      const id = el.dataset.id as D.DojoId; const lv = save.dojo[id]; const def = D.DOJO.find((d) => d.id === id);
      const cost = D.dojoCost(lv + 1);
      if (def && lv < def.max && save.coins >= cost) { save.coins -= cost; save.dojo[id] = lv + 1; writeSave(save); sfx.level(); }
      showDojo(); break;
    }
    case 'reset':
      if (confirm('Hapus semua progres, koin dan rekor?')) { save = defaults(); writeSave(save); location.reload(); }
      break;
    case 'back':
      if (settingsFrom === 'results') showResults(); else showTitle();
      break;
  }
});
ui.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  const k = el.dataset.set as 'sound' | 'vibrate' | 'lowFlash' | 'bigUi' | undefined;
  if (!k) return;
  save.settings[k] = el.checked;
  writeSave(save);
  sfx.setEnabled(save.settings.sound);
  game.lowFlash = save.settings.lowFlash;
  resize();
});

// ---------- loop ----------
let last = performance.now();
let miniT = 0;
const prev: Record<string, string> = {};
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === 'playing') { readInput(); game.step(dt); }
  renderer.toneMappingExposure = game.world.biome.exposure * 1.15 * (1 + game.dawnK * 0.25);
  game.render(dt, renderer, quality === 'high' && composer ? composer : undefined);
  trackFps(dt);
  if (!hud.classList.contains('hidden')) updateHud(dt);
  for (const p of pops) {
    if (!p.active) continue;
    p.t += dt;
    if (p.t > 0.8) { p.active = false; p.el.className = 'pop'; p.el.style.opacity = '0'; continue; }
    const [x, y] = game.project(p.x, p.y + p.t * 1.4, p.z);
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${p.t < 0.1 ? 0.6 + p.t * 5 : 1})`;
    p.el.style.opacity = String(p.t < 0.5 ? 1 : 1 - (p.t - 0.5) / 0.3);
  }
}
function setText(el: HTMLElement, key: string, v: string) { if (prev[key] !== v) { prev[key] = v; el.textContent = v; } }
function updateHud(dt: number) {
  const h = game.hud();
  hpBar.style.transform = `scaleX(${Math.max(0, h.hp / h.maxHp)})`;
  xpBar.style.transform = `scaleX(${Math.min(1, h.xp / h.need)})`;
  setText(hpText, 'hp', `${Math.ceil(h.hp)}/${h.maxHp}`);
  setText(lvText, 'lv', 'LV ' + h.level);
  setText(timerEl, 'time', h.time);
  timerEl.classList.toggle('over', h.over);
  timerEl.classList.toggle('arc', h.arcade);
  setText(phaseText, 'phase', h.phase);
  setText(killText, 'kills', '⚔ ' + h.kills);
  if (h.arcade) setText(scoreText, 'score', '★ ' + h.score.toLocaleString('id-ID'));
  const f = Math.floor(h.focus);
  setText(focusText, 'focus', h.zActive ? 'AKTIF' : `Fokus ${f}%`);
  zanBtn.style.setProperty('--f', String(h.focus / 100));
  zanBtn.classList.toggle('ready', h.focus >= 100);
  zanBtn.classList.toggle('active', h.zActive);
  dashBtn.style.setProperty('--f', String(h.dash));
  dashBtn.classList.toggle('ready', h.dash >= 1);
  hpBar.parentElement!.classList.toggle('low', h.hp / h.maxHp < 0.3);
  if (h.boss >= 0) { bossWrap.classList.remove('hidden'); bossBar.style.transform = `scaleX(${h.boss})`; }
  else bossWrap.classList.add('hidden');
  if (h.combo >= 3) {
    comboEl.classList.remove('hidden');
    if (prev.combo !== String(h.combo)) { prev.combo = String(h.combo); comboNum.textContent = String(h.combo); comboEl.classList.remove('bump'); void comboEl.offsetWidth; comboEl.classList.add('bump'); }
    comboEl.style.opacity = String(Math.min(1, h.comboT / 0.8));
    comboEl.classList.toggle('hot', h.combo >= 50);
  } else comboEl.classList.add('hidden');
  miniT -= dt;
  if (miniT <= 0) { miniT = 1 / 20; game.drawMinimap(miniCtx, mini.width); }
}

document.getElementById('boot')?.remove();
showTitle();
requestAnimationFrame(frame);

// hook kecil untuk pengujian otomatis
(window as unknown as { __ronin: unknown }).__ronin = {
  game, get state() { return state; }, get quality() { return quality; }, pick, startRun, showChar, showMap, showTitle, applyQuality,
};
