import './style.css';
import * as THREE from 'three';
import { Game, fmt, type Choice, type Summary } from './game';
import { sfx } from './audio';
import { loadSave, writeSave, defaults } from './save';
import * as D from './data';

type State = 'title' | 'dojo' | 'settings' | 'playing' | 'paused' | 'upgrade' | 'results';

const app = document.getElementById('app') as HTMLDivElement;
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLDivElement;
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

let save = loadSave();
sfx.enabled = save.settings.sound;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.6 : 1.5));

ui.innerHTML = `
<div id="hud" class="hidden">
  <div class="top">
    <div class="hpwrap"><span class="heart">♥</span><div class="bar hp"><i></i></div><span id="hpText">100/100</span></div>
    <div id="timer" title="Menuju fajar">10:00</div>
    <button id="pauseBtn" class="icon-btn" aria-label="Pause">❚❚</button>
  </div>
  <div class="xprow"><div class="bar xp"><i></i></div><span id="lvText">LV 1</span></div>
  <div class="subrow"><span id="phaseText"></span><span id="killText">⚔ 0</span></div>
  <div id="bossBar" class="hidden"><div class="bname">ONI GENERAL <small>The Broken Warlord</small></div><div class="bar boss"><i></i><b></b><b></b></div></div>
  <button id="zanBtn" aria-label="Zanshin"><span class="zring"></span><span class="zl">ZANSHIN</span><span id="focusText">Fokus 0%</span></button>
  <div id="joy" class="hidden"><div class="base"></div><div class="knob"></div></div>
  <div id="joyHint" class="hidden"><div class="base"></div><span>Geser untuk bergerak</span></div>
</div>
<div id="popups"></div>
<div id="banner"></div>
<div id="toast"></div>
<div id="flash"></div>
<div id="screen"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(s: string) => ui.querySelector(s) as T;
const hud = $('#hud'), screen = $('#screen'), bannerEl = $('#banner'), toastEl = $('#toast'), flashEl = $('#flash');
const hpBar = $('.bar.hp i'), xpBar = $('.bar.xp i'), bossBar = $('.bar.boss i');
const hpText = $('#hpText'), lvText = $('#lvText'), timerEl = $('#timer'), phaseText = $('#phaseText'), killText = $('#killText'), focusText = $('#focusText');
const zanBtn = $<HTMLButtonElement>('#zanBtn'), bossWrap = $('#bossBar'), joyEl = $('#joy'), joyHint = $('#joyHint');
const popLayer = $('#popups');

let state: State = 'title';
let settingsFrom: State = 'title';
let choices: Choice[] = [];
let lastSummary: Summary | null = null;
let lastReward = { kills: 0, win: 0, first: 0, bonus: 0, total: 0, records: [] as string[] };

// ---------- popups (angka damage) ----------
interface Pop { el: HTMLSpanElement; x: number; y: number; z: number; t: number; active: boolean }
const pops: Pop[] = [];
for (let i = 0; i < 28; i++) { const el = document.createElement('span'); el.className = 'pop'; popLayer.appendChild(el); pops.push({ el, x: 0, y: 0, z: 0, t: 0, active: false }); }
let popIdx = 0;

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
    p.x = x; p.y = y; p.z = z; p.t = 0; p.active = true;
    p.el.textContent = text; p.el.className = 'pop on ' + cls;
  },
};
let bannerTimer = 0, toastTimer = 0;

const game = new Game(save, hooks);
game.lowFlash = save.settings.lowFlash;

function resize() {
  const r = app.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  game.resize(r.width, r.height);
  ui.style.setProperty('--s', save.settings.bigUi ? '1.18' : '1');
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ---------- input ----------
const keys = new Set<string>();
const joy = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
const JR = 56;
window.addEventListener('keydown', (e) => {
  sfx.unlock();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (state === 'playing') {
    if (k === ' ' || k === 'j' || k === 'k' || k === 'shift') { e.preventDefault(); game.zanshin(); }
    if (k === 'escape' || k === 'p') pauseGame();
  } else if (state === 'paused' && (k === 'escape' || k === 'p')) resumeGame();
  else if (state === 'upgrade' && ['1', '2', '3'].includes(k)) pick(Number(k) - 1);
  else if (state === 'title' && k === 'enter') startRun();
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

zanBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); if (state === 'playing' && !game.zanshin()) zanBtn.classList.add('nope'), setTimeout(() => zanBtn.classList.remove('nope'), 250); });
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
function setScreen(html: string, cls = '') { screen.className = 'show ' + cls; screen.innerHTML = html; }
function hideScreen() { screen.className = ''; screen.innerHTML = ''; }

function showTitle() {
  state = 'title'; game.titleMode = true;
  hud.classList.add('hidden');
  const s = save.stats;
  setScreen(`
  <div class="panel title">
    <div class="logo"><div class="kanji">浪人</div><h1>RONIN<span>LAST DAWN</span></h1><p class="tag">One blade. Endless darkness. Survive until dawn.</p></div>
    <div class="spacer"></div>
    <div class="mission"><div class="ml">Bab 1 · Fallen Sakura Village</div><div class="ms">Bertahan 10 menit hingga fajar & kalahkan Oni General</div></div>
    <button class="btn primary" data-act="start">Mulai Misi</button>
    <div class="row"><button class="btn" data-act="dojo">Dojo ${coins()}</button><button class="btn" data-act="settings">Pengaturan</button></div>
    <div class="records">
      <div><b>${s.bestSurvival ? fmt(s.bestSurvival) : '—'}</b><small>Bertahan terlama</small></div>
      <div><b>${s.bestKills || '—'}</b><small>Kill terbanyak</small></div>
      <div><b>${s.bestLevel || '—'}</b><small>Level tertinggi</small></div>
      <div><b>${s.clears}</b><small>Fajar diraih</small></div>
    </div>
    <p class="help">${touch ? 'Sentuh & geser di mana saja untuk bergerak · Katana menebas otomatis · Tombol ZANSHIN saat fokus penuh' : 'WASD / Panah = bergerak · Spasi / J = Zanshin · Esc / P = pause · 1-3 = pilih upgrade'}</p>
  </div>`, 'title-screen');
}

function showDojo() {
  state = 'dojo';
  const rows = D.DOJO.map((d) => {
    const lv = save.dojo[d.id]; const max = lv >= d.max; const cost = D.dojoCost(lv + 1);
    const pips = Array.from({ length: d.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    return `<div class="dojo-row"><div class="dicon">${d.icon}</div><div class="dinfo"><div class="dn">${d.name}</div><div class="dd">${d.desc}</div><div class="pips">${pips}</div></div>
      <button class="btn small ${!max && save.coins >= cost ? 'primary' : ''}" data-act="buy" data-id="${d.id}" ${max || save.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : '◈ ' + cost}</button></div>`;
  }).join('');
  setScreen(`<div class="panel"><h2>Dojo</h2><p class="sub">Latihan permanen dengan Spirit Coin. Saldo: ${coins()}</p>${rows}
    <p class="note">Reward run: 1 koin per 5 kill · +50 jika menang · +100 clear pertama.</p>
    <button class="btn" data-act="back">Kembali</button></div>`);
}

function settingsHtml() {
  const t = (k: keyof typeof save.settings, label: string) => `<label class="toggle"><span>${label}</span><input type="checkbox" data-set="${k}" ${save.settings[k] ? 'checked' : ''}/><i></i></label>`;
  return t('sound', 'Suara') + t('vibrate', 'Getaran') + t('lowFlash', 'Efek kilatan rendah') + t('bigUi', 'UI besar');
}
function showSettings(from: State) {
  settingsFrom = from; state = 'settings';
  setScreen(`<div class="panel"><h2>Pengaturan</h2>${settingsHtml()}
    <button class="btn danger small" data-act="reset">Hapus data simpanan</button>
    <button class="btn" data-act="back">Kembali</button>
    <p class="note">Ronin: Last Dawn · prototipe web dari GDD v0.1. Semua visual & audio dibuat prosedural.</p></div>`);
}

function startRun() {
  sfx.unlock(); sfx.click();
  game.start();
  hideScreen();
  hud.classList.remove('hidden');
  bossWrap.classList.add('hidden');
  state = 'playing';
  if (touch) { joyHint.classList.remove('hidden'); setTimeout(() => joyHint.classList.add('hidden'), 6000); }
  hooks.toast(touch ? 'Geser layar untuk bergerak. Katana menebas otomatis musuh terdekat.' : 'WASD/Panah untuk bergerak. Katana menebas otomatis. Spasi = Zanshin.');
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  setScreen(`<div class="panel"><h2>Jeda</h2><p class="sub">${game.hud().phase} · ${fmt(game.t)} berlalu · LV ${game.p.level}</p>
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
  const cards = choices.map((c, i) => `<button class="card ${c.kind === 'Evolusi' ? 'evo' : ''}" data-act="pick" data-i="${i}">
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
  const r = D.runReward(s.kills, s.win, !save.firstClearDone);
  const bonus = s.bonusCoins;
  const total = claimed ? 0 : r.kills + r.win + r.first + bonus;
  if (!claimed) {
    save.claimed = [...save.claimed, s.runId].slice(-30);
    save.coins += total;
    st.runs++;
    if (s.win) { st.clears++; save.firstClearDone = true; }
    if (s.time > st.bestSurvival) { st.bestSurvival = s.time; records.push('Bertahan terlama'); }
    if (s.kills > st.bestKills) { st.bestKills = s.kills; records.push('Kill terbanyak'); }
    if (s.level > st.bestLevel) { st.bestLevel = s.level; records.push('Level tertinggi'); }
    save.tutorialSeen = true;
    writeSave(save);
  }
  lastReward = { ...r, bonus, total, records };
  showResults();
}
function showResults() {
  const s = lastSummary; if (!s) return;
  state = 'results';
  hud.classList.add('hidden');
  const r = lastReward;
  setScreen(`<div class="panel results ${s.win ? 'win' : 'lose'}">
    <div class="rk">${s.win ? '暁' : '闇'}</div>
    <h2>${s.win ? 'Fajar Telah Tiba' : 'Kegelapan Menelanmu'}</h2>
    <p class="sub">${s.reason}</p>
    <div class="stats">
      <div><b>${fmt(Math.min(s.time, D.MISSION.hardLimit))}</b><small>Waktu</small></div>
      <div><b>${s.kills}</b><small>Kill</small></div>
      <div><b>${s.level}</b><small>Level</small></div>
      <div><b>${s.parries}</b><small>Tangkisan</small></div>
    </div>
    ${r.records.length ? `<div class="newrec">Rekor baru: ${r.records.join(' · ')}</div>` : ''}
    <div class="reward"><div>Kill ÷ 5 <span>+${r.kills}</span></div>${r.win ? `<div>Kemenangan <span>+${r.win}</span></div>` : ''}${r.first ? `<div>Clear pertama <span>+${r.first}</span></div>` : ''}${r.bonus ? `<div>Kantong koin <span>+${r.bonus}</span></div>` : ''}<div class="tot">Spirit Coin <span>◈ +${r.total}</span></div></div>
    <div class="buildlist">${buildHtml()}</div>
    <button class="btn primary" data-act="start">Main Lagi</button>
    <div class="row"><button class="btn" data-act="dojo">Dojo ${coins()}</button><button class="btn" data-act="menu">Menu</button></div></div>`, 'dim');
}

// delegasi klik
ui.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  sfx.unlock();
  const act = el.dataset.act;
  if (act !== 'pick') sfx.click();
  switch (act) {
    case 'start': startRun(); break;
    case 'dojo': showDojo(); break;
    case 'settings': showSettings(state); break;
    case 'menu': showTitle(); break;
    case 'resume': resumeGame(); break;
    case 'pick': pick(Number(el.dataset.i)); break;
    case 'surrender': game.surrender(); finishRun(); break;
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
      if (state === 'settings' && settingsFrom === 'results') showResults();
      else showTitle();
      break;
  }
});
ui.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  const k = el.dataset.set as keyof typeof save.settings | undefined;
  if (!k) return;
  save.settings[k] = el.checked;
  writeSave(save);
  sfx.setEnabled(save.settings.sound);
  game.lowFlash = save.settings.lowFlash;
  resize();
});

// ---------- loop ----------
let last = performance.now();
let hudT = 0;
const prev = { hp: '', lv: '', time: '', phase: '', kills: '', focus: '' };
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === 'playing') { readInput(); game.step(dt); }
  game.render(dt, renderer);
  if (!hud.classList.contains('hidden')) updateHud(dt);
  // popups
  for (const p of pops) {
    if (!p.active) continue;
    p.t += dt;
    if (p.t > 0.8) { p.active = false; p.el.className = 'pop'; continue; }
    const [x, y] = game.project(p.x, p.y + p.t * 1.4, p.z);
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${p.t < 0.1 ? 0.6 + p.t * 4 : 1})`;
    p.el.style.opacity = String(p.t < 0.5 ? 1 : 1 - (p.t - 0.5) / 0.3);
  }
}
function setText(el: HTMLElement, key: keyof typeof prev, v: string) { if (prev[key] !== v) { prev[key] = v; el.textContent = v; } }
function updateHud(dt: number) {
  const h = game.hud();
  hpBar.style.transform = `scaleX(${Math.max(0, h.hp / h.maxHp)})`;
  xpBar.style.transform = `scaleX(${Math.min(1, h.xp / h.need)})`;
  hudT -= dt;
  setText(hpText, 'hp', `${Math.ceil(h.hp)}/${h.maxHp}`);
  setText(lvText, 'lv', 'LV ' + h.level);
  setText(timerEl, 'time', h.time);
  timerEl.classList.toggle('over', h.over);
  setText(phaseText, 'phase', h.phase);
  setText(killText, 'kills', '⚔ ' + h.kills);
  const f = Math.floor(h.focus);
  setText(focusText, 'focus', h.zActive ? 'AKTIF' : `Fokus ${f}%`);
  zanBtn.style.setProperty('--f', String(h.focus / 100));
  zanBtn.classList.toggle('ready', h.focus >= 100);
  zanBtn.classList.toggle('active', h.zActive);
  hpBar.parentElement!.classList.toggle('low', h.hp / h.maxHp < 0.3);
  if (h.boss >= 0) { bossWrap.classList.remove('hidden'); bossBar.style.transform = `scaleX(${h.boss})`; }
  else bossWrap.classList.add('hidden');
}

document.getElementById('boot')?.remove();
showTitle();
requestAnimationFrame(frame);

// hook kecil untuk pengujian otomatis
(window as unknown as { __ronin: unknown }).__ronin = { game, get state() { return state; }, pick, startRun };
