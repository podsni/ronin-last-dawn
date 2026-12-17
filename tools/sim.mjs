import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:4173/', { waitUntil: 'load' });
await p.waitForTimeout(1500);
for (const mode of (process.argv[2] || 'still,kite').split(',')) {
  const res = await p.evaluate((mode) => {
    const R = window.__ronin; const g = R.game;
    R.startRun();
    const log = []; const hist = {};
    const orig = g.hurtPlayer.bind(g); g.hurtPlayer = (a, pr) => { const before = g.p.hp; const r = orig(a, pr); if (g.p.hp < before) { const k = Math.round(a) + (pr ? 'p' : 'u') + '@' + Math.floor(g.t / 60); hist[k] = (hist[k] || 0) + 1; } return r; };
    let st = 'playing';
    for (let i = 0; i < 60 * 720 && !g.ending; i++) {
      if (mode === 'kite') {
        // menjauh dari pusat massa musuh terdekat, sedikit berputar
        let sx = 0, sz = 0, n = 0;
        for (const e of g.enemies) if (e.active) { const dx = g.p.x - e.x, dz = g.p.z - e.z; const d2 = dx * dx + dz * dz; if (d2 < 30) { sx += dx / (d2 + 0.1); sz += dz / (d2 + 0.1); n++; } }
        for (const a of g.arrows) if (a.active) { const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz); const sp = Math.hypot(a.vx, a.vz); if (d < 4 && (dx * a.vx + dz * a.vz) / (d * sp) > 0.9) { mx += -a.vz / sp * 3; mz += a.vx / sp * 3; threat = true; } }
        if (g.boss.active) { const dx = g.p.x - g.boss.x, dz = g.p.z - g.boss.z; const d2 = dx*dx+dz*dz; sx += dx * 4 / (d2 + 0.1); sz += dz * 4 / (d2 + 0.1); n++; }
        sx += -g.p.x * 0.01 + Math.cos(i / 200) * 0.05; sz += -g.p.z * 0.01 + Math.sin(i / 200) * 0.05;
        const l = Math.hypot(sx, sz); g.input.x = n ? sx / l : 0; g.input.z = n ? sz / l : 0;
        if (g.p.focus >= 100 && i % 30 === 0) g.zanshin();
      } else if (mode === 'fight' || mode === 'fightNA') {
        const P = g.p; let mx = 0, mz = 0;
        let ne = null, nd = 1e9;
        for (const e of g.enemies) if (e.active) { const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < nd) { nd = d; ne = e; } }
        let threat = false;
        for (const e of g.enemies) if (e.active && e.mt > 0) { const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz); if (d < 1.8) { mx += dx / d * 2; mz += dz / d * 2; threat = true; if (d < 1.3 && P.focus >= 100) g.zanshin(); } }
        for (const h of g.hazards) if (h.active && h.kind !== 'aim') { const dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz) || 0.01; if (d < h.r + 0.8) { mx += dx / d * 4; mz += dz / d * 4; threat = true; } if (h.parry && h.t > h.dur - 0.2 && d < h.r && P.focus >= 100) g.zanshin(); }
        for (const a of g.arrows) if (a.active) { const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz); const sp = Math.hypot(a.vx, a.vz); if (d < 4 && (dx * a.vx + dz * a.vz) / (d * sp) > 0.9) { mx += -a.vz / sp * 3; mz += a.vx / sp * 3; threat = true; } }
        if (g.boss.active) { const dx = P.x - g.boss.x, dz = P.z - g.boss.z, d = Math.hypot(dx, dz); if (g.boss.state === 'recover') { if (d > 3) { mx -= dx / d; mz -= dz / d; } } else if (d < 3.5) { mx += dx / d * 2; mz += dz / d * 2; threat = true; } }
        if (!threat) {
          let crowd = 0; for (const e of g.enemies) if (e.active && Math.hypot(e.x - P.x, e.z - P.z) < 3) crowd++;
          if (crowd > 5 && ne) { mx += (P.x - ne.x); mz += (P.z - ne.z); }
          else if (ne && nd < 6) { if (ne.kind === 3 && nd < 2.6) { mx += (P.x - ne.x) / nd; mz += (P.z - ne.z) / nd; } else if (nd > 1.9) { mx += (ne.x - P.x) / nd; mz += (ne.z - P.z) / nd; } }
          else { let no = null, od = 1e9; for (const h of g.heals) if (h.active && P.hp < P.maxHp - 20) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < od) { od = d; no = h; } } for (const o of g.orbs) if (o.active) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < od) { od = d; no = o; } } if (no) { mx += (no.x - P.x) / od; mz += (no.z - P.z) / od; } else if (ne) { mx += (ne.x - P.x) / nd; mz += (ne.z - P.z) / nd; } }
        }
        mx += -P.x * 0.02; mz += -P.z * 0.02;
        const l = Math.hypot(mx, mz); g.input.x = l > 0.05 ? mx / l : 0; g.input.z = l > 0.05 ? mz / l : 0;
      } else { g.input.x = 0; g.input.z = 0; }
      if (mode === 'fightNA') for (const a of g.arrows) a.active = false;
      g.step(1 / 60);
      while (g.pending > 0) {
        const c = g.rollChoices();
        const pr = (x) => { if (x.kind === 'Evolusi') return 100; const T = ['crescent','wind','kunai','sakura','thunder']; if (T.includes(x.id)) return x.level > 1 ? 50 + x.level : 30; if (x.id === 'focus') return 40; if (x.id === 'iron' || x.id === 'vitality') return 35; if (x.id === 'precision') return 33; return 10; };
        c.sort((a, b) => pr(b) - pr(a)); g.apply(c[0].id);
      }
      if (i % (60 * 60) === 0) log.push(Math.round(g.t) + 's hp' + g.p.hp + ' lv' + g.p.level + ' k' + g.kills + ' alive' + g.alive);
    }
    const s = g.summary();
    R.game.titleMode = true;
    return { mode, win: s.win, reason: s.reason, t: Math.round(g.t), kills: g.kills, lv: g.p.level, bossHp: Math.round(g.boss.hp), bossDead: g.bossDead, build: s.build.map((x) => x.name + x.level).join(','), log, hist };
  }, mode);
  console.log(JSON.stringify(res));
}
console.log('errors', errs);
await b.close();
