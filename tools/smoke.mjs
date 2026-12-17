import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || '/workspace/ronin-shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
const p = await ctx.newPage();
const logs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await p.goto(url, { waitUntil: 'load', timeout: 60000 });
await p.waitForTimeout(3500);
await p.screenshot({ path: out + '/01-title.png' });
await p.tap('[data-act="start"]');
await p.waitForTimeout(500);
const cdp = await ctx.newCDPSession(p);
const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
let shotLevel = false, shotCombat = false;
const t0 = Date.now();
let ups = 0;
await touch('touchStart', 195, 600);
let ang = 0;
while (Date.now() - t0 < 22000) {
  const st = await p.evaluate(() => window.__ronin.state);
  if (st === 'upgrade') {
    await touch('touchEnd');
    if (!shotLevel) { await p.waitForTimeout(400); await p.screenshot({ path: out + '/03-levelup.png' }); shotLevel = true; }
    await p.tap('.card'); ups++;
    await p.waitForTimeout(150);
    await touch('touchStart', 195, 600);
    continue;
  }
  ang += 0.35;
  await touch('touchMove', 195 + Math.cos(ang) * 50, 600 + Math.sin(ang) * 50);
  await p.waitForTimeout(120);
  if (!shotCombat && Date.now() - t0 > 15000 && (await p.evaluate(() => window.__ronin.state)) === 'playing') { await p.screenshot({ path: out + '/02-combat.png' }); shotCombat = true; }
}
await touch('touchEnd');
const info = await p.evaluate(() => { const g = window.__ronin.game; return { state: window.__ronin.state, t: g.t.toFixed(1), kills: g.kills, level: g.p.level, hp: g.p.hp, alive: g.alive, levels: Object.entries(g.levels).filter(([, v]) => v > 0) }; });
console.log('after play', JSON.stringify(info), 'upgrades picked', ups);
// lompat ke fase boss untuk memeriksa boss + HUD
await p.evaluate(() => { const g = window.__ronin.game; g.t = 536; g.p.hp = g.p.maxHp = 400; });
const t1 = Date.now();
await touch('touchStart', 195, 600);
while (Date.now() - t1 < 9000) {
  const st = await p.evaluate(() => window.__ronin.state);
  if (st === 'upgrade') { await touch('touchEnd'); await p.tap('.card'); await p.waitForTimeout(100); await touch('touchStart', 195, 600); continue; }
  ang += 0.3; await touch('touchMove', 195 + Math.cos(ang) * 40, 600 + Math.sin(ang) * 40); await p.waitForTimeout(120);
}
await touch('touchEnd');
await p.screenshot({ path: out + '/04-boss.png' });
const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
const info2 = await p.evaluate(() => { const g = window.__ronin.game; return { state: window.__ronin.state, t: g.t.toFixed(1), boss: g.boss.active, bossHp: Math.round(g.boss.hp), alive: g.alive }; });
console.log('boss phase', JSON.stringify(info2), 'fps(swiftshader)', fps);
// kill boss + finish at dawn → victory screen
await p.evaluate(() => { const g = window.__ronin.game; g.boss.hp = 1; g.t = 598; });
await p.waitForTimeout(500);
await p.evaluate(() => { const g = window.__ronin.game; if (g.boss.active) { g.damage(-1, 999, 1, false, 0); } });
await p.waitForTimeout(7000);
console.log('end state', await p.evaluate(() => window.__ronin.state));
await p.screenshot({ path: out + '/05-result.png' });
console.log('LOGS:\n' + logs.slice(0, 30).join('\n'));
await b.close();
