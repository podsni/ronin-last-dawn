// Simulasi keseimbangan headless: node tools/sim.mjs <char> <mode> <bot> [url]   bot = still | kite | fight
import { chromium } from 'playwright-core';
const [char = 'bangun', mode = 'story', bot = 'fight', url = 'http://localhost:4173/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url, { waitUntil: 'load' });
await p.waitForTimeout(1500);
const res = await p.evaluate(([char, mode, bot]) => {
  const R = window.__ronin; const g = R.game;
  R.startRun(char, 'sakura', mode);
  const hurt = {}; const log = [];
  const orig = g.hurtPlayer.bind(g);
  g.hurtPlayer = (a, pr) => { const before = g.p.hp; const r = orig(a, pr); if (g.p.hp < before) { const k = Math.round(a) + (pr ? 'p' : 'u'); hurt[k] = (hurt[k] || 0) + (before - g.p.hp); } return r; };
  const limit = mode === 'arcade' ? 60 * 1500 : 60 * 720;
  for (let i = 0; i < limit && !g.ending; i++) {
    const P = g.p; let mx = 0, mz = 0, threat = false;
    if (bot !== 'still') {
      let ne = null, nd = 1e9;
      for (const e of g.enemies) if (e.active) { const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < nd) { nd = d; ne = e; } }
      for (const e of g.enemies) if (e.active && (e.mt > 0 || (e.kind === 4 && e.state >= 1))) { const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 0.01; if (d < (e.kind === 4 ? 7.5 : 1.8)) { if (e.kind === 4) { const a = e.ad; mx += Math.cos(a) * 3; mz += -Math.sin(a) * 3; } else { mx += dx / d * 2; mz += dz / d * 2; } threat = true; } }
      for (const h of g.hazards) if (h.active && (h.kind === 'slam' || h.kind === 'bossSlash' || h.kind === 'bossStomp')) { const dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz) || 0.01; if (d < h.r + 0.8) { mx += dx / d * 4; mz += dz / d * 4; threat = true; if (h.t > h.dur - 0.25 && d < h.r) { if (h.parry && P.focus >= 100) g.zanshin(); else g.dash(); } } }
      for (const a of g.shots) if (a.active) { const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz); const sp = Math.hypot(a.vx, a.vz); if (d < 5 && (dx * a.vx + dz * a.vz) / (d * sp) > 0.85) { mx += -a.vz / sp * 3; mz += a.vx / sp * 3; threat = true; if (d < 1.6) { if (a.parry && P.focus >= 100) g.zanshin(); else g.dash(); } } }
      if (g.boss.active) { const dx = P.x - g.boss.x, dz = P.z - g.boss.z, d = Math.hypot(dx, dz); if (g.boss.state === 'recover') { if (d > 3) { mx -= dx / d; mz -= dz / d; } } else if (d < 3.8) { mx += dx / d * 2; mz += dz / d * 2; threat = true; } }
      if (!threat && P.hp < P.maxHp * 0.75) { for (const h of g.heals) if (h.active) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < 9) { mx += (h.x - P.x) / d * 2; mz += (h.z - P.z) / d * 2; threat = true; break; } } }
      if (!threat) {
        let crowd = 0; for (const e of g.enemies) if (e.active && Math.hypot(e.x - P.x, e.z - P.z) < 3) crowd++;
        if (bot === 'kite' || crowd > 6) { if (ne) { mx += (P.x - ne.x) / nd; mz += (P.z - ne.z) / nd; } mx += Math.cos(i / 240) * 0.4; mz += Math.sin(i / 240) * 0.4; }
        else if (ne && nd < 7) { if (ne.kind === 3 && nd < 2.6) { mx += (P.x - ne.x) / nd; mz += (P.z - ne.z) / nd; } else if (nd > 1.8) { mx += (ne.x - P.x) / nd; mz += (ne.z - P.z) / nd; } }
        else { let no = null, od = 1e9; for (const h of g.heals) if (h.active && P.hp < P.maxHp - 15) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < od) { od = d; no = h; } } for (const o of g.orbs) if (o.active) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < od) { od = d; no = o; } } if (no) { mx += (no.x - P.x) / od; mz += (no.z - P.z) / od; } else if (ne) { mx += (ne.x - P.x) / nd; mz += (ne.z - P.z) / nd; } }
      }
    }
    const l = Math.hypot(mx, mz); g.input.x = l > 0.05 ? mx / l : 0; g.input.z = l > 0.05 ? mz / l : 0;
    g.step(1 / 60);
    while (g.pending > 0) {
      const c = g.rollChoices();
      const pr = (x) => { if (x.kind === 'Evolusi') return 100; if (x.kind === 'Jurus Khas') return 60 + x.level; const T = ['crescent', 'wind', 'kunai', 'sakura', 'thunder']; if (T.includes(x.id)) return x.level > 1 ? 50 + x.level : 30; if (x.id === 'focus') return 40; if (x.id === 'iron' || x.id === 'vitality') return 35; if (x.id === 'precision') return 33; return 10; };
      c.sort((a, b) => pr(b) - pr(a)); g.apply(c[0].id);
    }
    if (i % (60 * 60) === 0) log.push(Math.round(g.t) + 's hp' + Math.round(g.p.hp) + ' lv' + g.p.level + ' k' + g.kills + ' alive' + g.alive);
  }
  const s = g.summary();
  return { char, mode, bot, win: s.win, reason: s.reason, t: Math.round(g.t), kills: g.kills, lv: g.p.level, score: s.score, bestCombo: s.bestCombo, bossKills: s.bossKills, bossHp: Math.round(g.boss.hp), build: s.build.map((x) => x.name + x.level).join(','), log, hurt };
}, [char, mode, bot]);
console.log(JSON.stringify(res));
console.log('errors', errs);
await b.close();
