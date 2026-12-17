// Smoke test v2: layar menu, 2 pendekar × 2 mode × 4 bioma, iPhone 390x844 (touch via CDP)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || '/workspace/ronin-shots/v2';
const playMs = Number(process.argv[4] || 14000);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
const forceQ = process.argv[5];
if (forceQ) await ctx.addInitScript((q) => { try { localStorage.setItem('ronin-last-dawn:save:v1', JSON.stringify({ settings: { quality: q } })); } catch {} }, forceQ);
const p = await ctx.newPage();
const logs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await p.goto(url, { waitUntil: 'load', timeout: 60000 });
await p.waitForTimeout(3000);
console.log('quality', await p.evaluate(() => window.__ronin.quality));
await p.screenshot({ path: out + '/01-title.png' });
await p.tap('[data-act="char"]'); await p.waitForTimeout(1600);
await p.screenshot({ path: out + '/02-char-bangun.png' });
await p.tap('[data-act="selchar"][data-id="asyaa"]'); await p.waitForTimeout(1600);
await p.screenshot({ path: out + '/03-char-asyaa.png' });
await p.tap('[data-act="selchar"][data-id="bangun"]'); await p.waitForTimeout(300);
await p.tap('[data-act="map"]'); await p.waitForTimeout(400);
await p.tap('[data-act="selmode"][data-id="story"]'); await p.waitForTimeout(200);
await p.tap('[data-act="selmap"][data-id="sakura"]'); await p.waitForTimeout(1500);
await p.screenshot({ path: out + '/04-map-select.png' });
const cdp = await ctx.newCDPSession(p);
const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
let ang = 0;
async function play(ms, tag, opts = {}) {
  const t0 = Date.now(); let shots = 0, dashes = 0, ups = 0;
  await touch('touchStart', 195, 600);
  while (Date.now() - t0 < ms) {
    const st = await p.evaluate(() => window.__ronin.state);
    if (st === 'upgrade') { await touch('touchEnd'); await p.tap('.card'); ups++; await p.waitForTimeout(120); await touch('touchStart', 195, 600); continue; }
    if (st !== 'playing') break;
    ang += 0.3;
    await touch('touchMove', 195 + Math.cos(ang) * 50, 600 + Math.sin(ang) * 50);
    await p.waitForTimeout(90);
    if (Date.now() - t0 > ms * 0.45 && dashes < 2 && Math.random() < 0.08) { await p.tap('#dashBtn'); dashes++; }
    if (opts.shot && Date.now() - t0 > ms * 0.55 && shots < 1) {
      const sw = await p.evaluate(() => { const g = window.__ronin.game; return g.p.swingT > 0.03 && g.alive > 3; });
      if (sw) { await p.screenshot({ path: out + '/' + opts.shot }); shots++; }
    }
  }
  await touch('touchEnd');
  if (opts.shot && !shots) await p.screenshot({ path: out + '/' + opts.shot });
  const info = await p.evaluate(() => { const g = window.__ronin.game; return { state: window.__ronin.state, char: g.char.id, map: g.map, mode: g.mode, t: +g.t.toFixed(1), kills: g.kills, lv: g.p.level, hp: Math.round(g.p.hp), alive: g.alive, combo: g.bestCombo, score: g.score, x: +g.p.x.toFixed(1), z: +g.p.z.toFixed(1), q: window.__ronin.quality }; });
  console.log(tag, JSON.stringify(info), 'ups', ups, 'dash', dashes);
  return info;
}
// Run 1: via UI — Bangun · Sakura · Misi
await p.tap('[data-act="start"]'); await p.waitForTimeout(400);
await play(playMs, 'bangun/sakura/story', { shot: '05-combat-sakura-bangun.png' });
// boss + kemenangan
await p.evaluate(() => { const g = window.__ronin.game; g.t = 537; g.p.hp = g.p.maxHp = 600; });
await play(7000, 'bangun/sakura/boss', { shot: '06-boss-sakura.png' });
await p.evaluate(() => { const g = window.__ronin.game; g.p.focus = 100; });
await p.tap('#zanBtn'); await p.waitForTimeout(300);
await p.evaluate(() => { const g = window.__ronin.game; g.t = 598; if (g.boss.active) g.damage(-1, 99999, 1, false, 0); });
for (let k = 0; k < 40 && (await p.evaluate(() => window.__ronin.state)) !== 'results'; k++) await p.waitForTimeout(500);
console.log('story end state', await p.evaluate(() => window.__ronin.state));
await p.screenshot({ path: out + '/07-result-story.png' });
const runs = [['asyaa', 'bamboo', 'story', '08-combat-bamboo-asyaa.png'], ['bangun', 'snow', 'arcade', '09-combat-snow-bangun-arcade.png'], ['asyaa', 'volcano', 'arcade', '10-combat-volcano-asyaa-arcade.png']];
for (const [c, m, mode, shot] of runs) {
  await p.evaluate(([c, m, mode]) => window.__ronin.startRun(c, m, mode), [c, m, mode]);
  await p.waitForTimeout(300);
  await play(playMs, c + '/' + m + '/' + mode, { shot });
}
// Arcade lanjut: lompat ke menit 4 (boss + elite) lalu HUD
await p.evaluate(() => { const g = window.__ronin.game; g.t = 238; g.p.hp = g.p.maxHp = 900; });
await play(9000, 'asyaa/volcano/arcade-late', { shot: '11-arcade-hud.png' });
await p.evaluate(() => { const g = window.__ronin.game; g.p.inv = 0; g.p.zT = 0; g.hurtPlayer(99999, false); });
for (let k = 0; k < 40 && (await p.evaluate(() => window.__ronin.state)) !== 'results'; k++) await p.waitForTimeout(500);
console.log('arcade end state', await p.evaluate(() => window.__ronin.state));
await p.screenshot({ path: out + '/12-result-arcade.png' });
const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
console.log('fps(swiftshader, menu)', fps);
console.log('LOGS(' + logs.length + '):\n' + logs.slice(0, 30).join('\n'));
await b.close();
