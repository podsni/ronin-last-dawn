import * as THREE from 'three';
import { part, merge, box, cyl, cone, sph, litMat, glowMat } from './geo';
import type { CharId } from './data';

export interface Rig {
  char: CharId; root: THREE.Group; body: THREE.Group; hips: THREE.Group; torso: THREE.Group; head: THREE.Group;
  uArmL: THREE.Group; lArmL: THREE.Group; uArmR: THREE.Group; lArmR: THREE.Group;
  thighL: THREE.Group; shinL: THREE.Group; thighR: THREE.Group; shinR: THREE.Group;
  wR: THREE.Group; wL: THREE.Group | null;
  tipR: THREE.Object3D; baseR: THREE.Object3D; tipL: THREE.Object3D | null; baseL: THREE.Object3D | null;
  cloth: THREE.Group[]; hair: THREE.Group[]; mat: THREE.MeshLambertMaterial; light: THREE.PointLight; shadow: THREE.Mesh;
}

function pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; parent.add(g); return g;
}
function mesh(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; g.add(m); return m;
}
const bladeMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });

function chain(parent: THREE.Object3D, x: number, y: number, z: number, n: number, len: number, w: number, d: number, colors: number[], mat: THREE.Material, taper = 0.85): THREE.Group[] {
  const out: THREE.Group[] = [];
  let p: THREE.Object3D = parent;
  let ww = w;
  for (let i = 0; i < n; i++) {
    const g = pivot(p, i === 0 ? x : 0, i === 0 ? y : -len, i === 0 ? z : 0);
    mesh(g, part(box(ww, len, d), colors[i % colors.length], [0, -len / 2, 0]), mat, i < 2);
    out.push(g); p = g; ww *= taper;
  }
  return out;
}

function buildBangun(): Rig {
  const mat = litMat(), gm = glowMat();
  const SK = 0xc8956a, HAK = 0x1d2030, ARM = 0x30353f, GOLD = 0xd8a85c, RED = 0xad3c40, IRON = 0x434955;
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  const hips = pivot(body, 0, 0.95, 0);
  mesh(hips, merge([
    part(box(0.48, 0.2, 0.3), HAK, [0, 0.02, 0]),
    part(cyl(0.27, 0.42, 0.52, 8), HAK, [0, -0.22, 0]),
    part(box(0.52, 0.11, 0.35), RED, [0, 0.12, 0]),
    part(box(0.2, 0.3, 0.04), IRON, [-0.15, -0.14, 0.21], [0.15, 0, 0]),
    part(box(0.2, 0.3, 0.04), IRON, [0.15, -0.14, 0.21], [0.15, 0, 0]),
    part(box(0.2, 0.3, 0.04), IRON, [-0.2, -0.14, -0.18], [-0.15, 0, 0]),
    part(box(0.2, 0.3, 0.04), IRON, [0.2, -0.14, -0.18], [-0.15, 0, 0]),
  ]), mat);
  const leg = (x: number) => {
    const thigh = pivot(hips, x, -0.06, 0);
    mesh(thigh, part(box(0.19, 0.46, 0.21), HAK, [0, -0.23, 0]), mat);
    const shin = pivot(thigh, 0, -0.46, 0);
    mesh(shin, merge([part(box(0.15, 0.44, 0.16), 0x2a2620, [0, -0.22, 0]), part(box(0.17, 0.24, 0.18), IRON, [0, -0.14, 0.02]), part(box(0.15, 0.07, 0.28), 0xe0d8c8, [0, -0.45, 0.05])]), mat);
    return { thigh, shin };
  };
  const LL = leg(0.13), LR = leg(-0.13);
  const torso = pivot(hips, 0, 0.12, 0);
  mesh(torso, merge([
    part(box(0.56, 0.56, 0.35), ARM, [0, 0.3, 0]),
    part(box(0.58, 0.05, 0.37), GOLD, [0, 0.08, 0]),
    part(box(0.58, 0.05, 0.37), GOLD, [0, 0.4, 0]),
    part(box(0.38, 0.22, 0.05), IRON, [0, 0.26, 0.19]),
    part(box(0.06, 0.2, 0.02), RED, [0, 0.26, 0.22]),
    part(box(0.15, 0.12, 0.15), SK, [0, 0.62, 0]),
    part(box(0.26, 0.34, 0.33), IRON, [-0.39, 0.48, 0], [0, 0, -0.38]),
    part(box(0.26, 0.34, 0.33), IRON, [0.39, 0.48, 0], [0, 0, 0.38]),
    part(box(0.27, 0.04, 0.34), GOLD, [-0.45, 0.33, 0], [0, 0, -0.38]),
    part(box(0.27, 0.04, 0.34), GOLD, [0.45, 0.33, 0], [0, 0, 0.38]),
    part(box(0.1, 0.5, 0.06), 0x241a14, [0.12, 0.25, -0.22], [0, 0, 0.5]),
  ]), mat);
  const head = pivot(torso, 0, 0.68, 0);
  mesh(head, merge([
    part(box(0.25, 0.28, 0.26), SK, [0, 0.14, 0]),
    part(box(0.27, 0.1, 0.28), 0x111111, [0, 0.31, -0.01]),
    part(box(0.27, 0.16, 0.06), 0x111111, [0, 0.2, -0.13]),
    part(cyl(0.045, 0.06, 0.16, 6), 0x111111, [0, 0.4, -0.07], [-0.7, 0, 0]),
    part(box(0.22, 0.11, 0.09), 0x1a1410, [0, 0.03, 0.1]),
    part(box(0.28, 0.05, 0.29), RED, [0, 0.24, 0]),
    part(box(0.05, 0.025, 0.02), 0x111111, [-0.06, 0.17, 0.135]),
    part(box(0.05, 0.025, 0.02), 0x111111, [0.06, 0.17, 0.135]),
    part(box(0.09, 0.02, 0.02), 0x111111, [-0.06, 0.205, 0.135], [0, 0, 0.2]),
    part(box(0.09, 0.02, 0.02), 0x111111, [0.06, 0.205, 0.135], [0, 0, -0.2]),
  ]), mat);
  const arm = (x: number) => {
    const u = pivot(torso, x, 0.52, 0);
    mesh(u, part(box(0.16, 0.33, 0.16), 0x262a35, [0, -0.16, 0]), mat);
    const l = pivot(u, 0, -0.33, 0);
    mesh(l, merge([part(box(0.14, 0.3, 0.14), IRON, [0, -0.15, 0]), part(box(0.15, 0.05, 0.15), GOLD, [0, -0.04, 0]), part(box(0.12, 0.1, 0.12), SK, [0, -0.33, 0])]), mat);
    return { u, l };
  };
  const AR = arm(-0.34), AL = arm(0.34);
  const wR = pivot(AR.l, 0, -0.34, 0);
  mesh(wR, merge([part(box(0.05, 0.4, 0.05), 0x2a1a14, [0, 0.07, 0]), part(cyl(0.11, 0.11, 0.03, 8), GOLD, [0, -0.14, 0]), part(box(0.08, 1.5, 0.025), 0xdde5ee, [0, -0.9, 0]), part(cone(0.04, 0.12, 4), 0xdde5ee, [0, -1.7, 0], [Math.PI, 0, 0])]), bladeMat());
  mesh(wR, part(box(0.02, 1.45, 0.03), 0xffb070, [0.045, -0.9, 0]), gm, false);
  const tipR = pivot(wR, 0, -1.7, 0), baseR = pivot(wR, 0, -0.25, 0);
  const cloth = chain(torso, 0, 0.56, -0.2, 3, 0.27, 0.48, 0.03, [RED, 0x8f2a30], mat, 0.92);
  const hair = chain(head, 0.05, 0.24, -0.15, 2, 0.17, 0.05, 0.02, [RED], mat, 1);
  const root2 = finish(root, body, mat, 0.94);
  return { char: 'bangun', root, body, hips, torso, head, uArmL: AL.u, lArmL: AL.l, uArmR: AR.u, lArmR: AR.l, thighL: LL.thigh, shinL: LL.shin, thighR: LR.thigh, shinR: LR.shin, wR, wL: null, tipR, baseR, tipL: null, baseL: null, cloth, hair, mat, light: root2.light, shadow: root2.shadow };
}

function buildAsyaa(): Rig {
  const mat = litMat(), gm = glowMat();
  const SK = 0xe2b896, IND = 0x293b50, CREAM = 0xe9e1cf, RED = 0xc0392b, DARK = 0x1c2230, HAIR = 0x0d0d12;
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  const hips = pivot(body, 0, 0.9, 0);
  mesh(hips, merge([
    part(box(0.36, 0.17, 0.24), DARK, [0, 0.02, 0]),
    part(cyl(0.21, 0.32, 0.32, 8), IND, [0, -0.13, 0]),
    part(box(0.4, 0.1, 0.27), RED, [0, 0.1, 0]),
    part(box(0.22, 0.14, 0.08), RED, [0, 0.1, -0.16]),
    part(box(0.06, 0.3, 0.02), RED, [0.05, -0.08, -0.16], [0.1, 0, 0.1]),
  ]), mat);
  const leg = (x: number) => {
    const thigh = pivot(hips, x, -0.05, 0);
    mesh(thigh, part(box(0.14, 0.44, 0.15), DARK, [0, -0.22, 0]), mat);
    const shin = pivot(thigh, 0, -0.44, 0);
    mesh(shin, merge([part(box(0.12, 0.42, 0.13), 0xd8d0c0, [0, -0.21, 0]), part(box(0.13, 0.05, 0.14), IND, [0, -0.1, 0]), part(box(0.13, 0.06, 0.24), DARK, [0, -0.43, 0.05])]), mat);
    return { thigh, shin };
  };
  const LL = leg(0.1), LR = leg(-0.1);
  const torso = pivot(hips, 0, 0.1, 0);
  mesh(torso, merge([
    part(box(0.36, 0.5, 0.24), CREAM, [0, 0.27, 0]),
    part(box(0.07, 0.42, 0.02), IND, [0.06, 0.3, 0.125], [0, 0, 0.45]),
    part(box(0.07, 0.42, 0.02), IND, [-0.06, 0.3, 0.13], [0, 0, -0.45]),
    part(box(0.12, 0.12, 0.12), SK, [0, 0.56, 0]),
    part(box(0.2, 0.18, 0.24), IND, [0.24, 0.45, 0], [0, 0, 0.3]),
    part(box(0.07, 0.5, 0.05), 0x2a2018, [-0.1, 0.25, -0.15], [0, 0, -0.6]),
  ]), mat);
  const head = pivot(torso, 0, 0.62, 0);
  mesh(head, merge([
    part(box(0.22, 0.25, 0.23), SK, [0, 0.12, 0]),
    part(box(0.24, 0.1, 0.25), HAIR, [0, 0.27, -0.01]),
    part(box(0.24, 0.07, 0.05), HAIR, [0, 0.22, 0.11]),
    part(box(0.05, 0.22, 0.2), HAIR, [-0.12, 0.13, -0.02]),
    part(box(0.05, 0.22, 0.2), HAIR, [0.12, 0.13, -0.02]),
    part(box(0.23, 0.1, 0.05), IND, [0, 0.04, 0.11]),
    part(box(0.045, 0.03, 0.02), 0x1a1a22, [-0.05, 0.14, 0.12]),
    part(box(0.045, 0.03, 0.02), 0x1a1a22, [0.05, 0.14, 0.12]),
    part(box(0.12, 0.06, 0.06), RED, [0, 0.26, -0.14]),
  ]), mat);
  const arm = (x: number) => {
    const u = pivot(torso, x, 0.47, 0);
    mesh(u, part(box(0.14, 0.3, 0.15), CREAM, [0, -0.15, 0]), mat);
    const l = pivot(u, 0, -0.3, 0);
    mesh(l, merge([part(box(0.1, 0.27, 0.1), DARK, [0, -0.13, 0]), part(box(0.11, 0.05, 0.11), RED, [0, -0.02, 0]), part(box(0.09, 0.08, 0.09), SK, [0, -0.3, 0])]), mat);
    return { u, l };
  };
  const AR = arm(-0.25), AL = arm(0.25);
  const blade = (parentL: THREE.Group) => {
    const w = pivot(parentL, 0, -0.31, 0);
    mesh(w, merge([part(box(0.04, 0.24, 0.04), 0x1a1420, [0, 0.04, 0]), part(cyl(0.07, 0.07, 0.025, 8), 0xd8a85c, [0, -0.09, 0]), part(box(0.055, 0.85, 0.02), 0xe6eef6, [0, -0.52, 0]), part(cone(0.03, 0.1, 4), 0xe6eef6, [0, -1.0, 0], [Math.PI, 0, 0])]), bladeMat());
    mesh(w, part(box(0.018, 0.82, 0.026), 0x9dd9dc, [0.03, -0.52, 0]), gm, false);
    return { w, tip: pivot(w, 0, -1.02, 0), base: pivot(w, 0, -0.15, 0) };
  };
  const BR = blade(AR.l), BL = blade(AL.l);
  const cloth = chain(torso, -0.05, 0.56, -0.12, 4, 0.22, 0.12, 0.03, [RED, 0x9a2d24], mat, 0.9);
  const hair = chain(head, 0, 0.27, -0.16, 4, 0.16, 0.1, 0.09, [HAIR], mat, 0.85);
  const f = finish(root, body, mat, 0.95);
  return { char: 'asyaa', root, body, hips, torso, head, uArmL: AL.u, lArmL: AL.l, uArmR: AR.u, lArmR: AR.l, thighL: LL.thigh, shinL: LL.shin, thighR: LR.thigh, shinR: LR.shin, wR: BR.w, wL: BL.w, tipR: BR.tip, baseR: BR.base, tipL: BL.tip, baseL: BL.base, cloth, hair, mat, light: f.light, shadow: f.shadow };
}

function finish(root: THREE.Group, body: THREE.Group, _mat: THREE.Material, scale: number) {
  body.scale.setScalar(scale);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.position.y = 0.03;
  root.add(shadow);
  const light = new THREE.PointLight(0xffc890, 40, 12, 1.4);
  light.position.set(0, 2.6, 0.6);
  root.add(light);
  return { light, shadow };
}

export function buildRig(id: CharId): Rig { return id === 'asyaa' ? buildAsyaa() : buildBangun(); }

export interface Anim { t: number; dt: number; run: number; swing: number; step: number; dash: number; hurt: number }
const ease = (x: number) => 1 - (1 - x) ** 3;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function strike(p: number, hitAt: number): number {
  const w = hitAt * 0.65;
  if (p < w) return -0.18 * ease(p / w);
  return Math.min(1, ease(Math.min(1, ((p - w) / (1 - w)) * 1.7)));
}

export function animate(r: Rig, a: Anim): void {
  const { t, run } = a;
  const ph = t * (r.char === 'asyaa' ? 11 : 9.5);
  r.body.position.y = Math.abs(Math.sin(ph)) * 0.07 * run + Math.sin(t * 2) * 0.008 * (1 - run);
  r.body.rotation.set(0.1 * run, 0, 0);
  r.hips.rotation.set(0, 0, 0);
  r.torso.rotation.set(0, Math.sin(ph) * 0.12 * run, 0);
  r.head.rotation.set(0, 0, 0);
  const sw = Math.sin(ph) * 0.8 * run;
  r.thighL.rotation.set(-sw, 0, 0.02); r.thighR.rotation.set(sw, 0, -0.02);
  r.shinL.rotation.set(run * (0.12 + Math.max(0, Math.sin(ph + 1.6)) * 1.1) + 0.04, 0, 0);
  r.shinR.rotation.set(run * (0.12 + Math.max(0, Math.sin(ph + 1.6 + Math.PI)) * 1.1) + 0.04, 0, 0);
  const asw = Math.sin(ph) * 0.55 * run;
  // pose dasar: kuda-kuda rendah
  r.uArmR.rotation.set(-0.35 - asw * 0.4, 0, -0.12); r.lArmR.rotation.set(-0.45, 0, 0); r.wR.rotation.set(-1.05, 0, 0);
  r.uArmL.rotation.set(-0.2 + asw * 0.6, 0, 0.15); r.lArmL.rotation.set(-0.35, 0, 0);
  if (r.wL) { r.uArmL.rotation.set(-0.35 + asw * 0.4, 0, 0.12); r.lArmL.rotation.set(-0.45, 0, 0); r.wL.rotation.set(-1.05, 0, 0); }

  if (a.swing >= 0) {
    const hitAt = r.char === 'asyaa' ? 0.4 : 0.45;
    const s = strike(a.swing, a.step === 2 ? hitAt + 0.08 : hitAt);
    r.body.rotation.x = 0.18;
    if (r.char === 'bangun') {
      if (a.step === 0) {
        const th = lerp(-1.9, 1.6, s);
        r.uArmR.rotation.set(-1.35, th, 0); r.lArmR.rotation.set(-0.15 * (1 - s), 0, 0); r.wR.rotation.set(-0.1, 0, 0);
        r.torso.rotation.y = th * 0.38; r.hips.rotation.y = th * 0.12;
        r.uArmL.rotation.set(-0.9, 0.5, 0.2);
      } else if (a.step === 1) {
        const th = lerp(1.6, -1.9, s);
        r.uArmR.rotation.set(-1.75, th, 0); r.lArmR.rotation.set(-0.1, 0, 0); r.wR.rotation.set(-0.15, 0, 0);
        r.torso.rotation.y = th * 0.38; r.hips.rotation.y = th * 0.12;
        r.uArmL.rotation.set(-0.6, -0.3, 0.3);
      } else {
        const x = lerp(-3.05, -0.4, s);
        r.uArmR.rotation.set(x, 0.12, 0); r.uArmL.rotation.set(x, -0.3, 0); r.lArmR.rotation.set(0, 0, 0); r.lArmL.rotation.set(-0.2, 0, 0); r.wR.rotation.set(0, 0, 0);
        r.torso.rotation.x = 0.35 * Math.max(0, s); r.body.position.y -= 0.16 * Math.max(0, s);
        r.thighL.rotation.x = -0.6; r.thighR.rotation.x = 0.4; r.shinL.rotation.x = 0.5;
      }
    } else {
      if (a.step === 0) {
        const th = lerp(-1.9, 1.5, s);
        r.uArmR.rotation.set(-1.45, th, 0); r.lArmR.rotation.set(0, 0, 0); r.wR.rotation.set(-0.05, 0, 0);
        r.torso.rotation.y = th * 0.35;
      } else if (a.step === 1) {
        const th = lerp(1.9, -1.5, s);
        r.uArmL.rotation.set(-1.45, th, 0); r.lArmL.rotation.set(0, 0, 0); if (r.wL) r.wL.rotation.set(-0.05, 0, 0);
        r.torso.rotation.y = th * 0.35;
      } else {
        r.body.rotation.y = Math.max(0, s) * Math.PI * 2;
        r.uArmR.rotation.set(-0.2, 0, -1.45); r.uArmL.rotation.set(-0.2, 0, 1.45);
        r.lArmR.rotation.set(0, 0, 0); r.lArmL.rotation.set(0, 0, 0); r.wR.rotation.set(0, 0, 0); if (r.wL) r.wL.rotation.set(0, 0, 0);
        r.body.position.y += Math.sin(Math.max(0, s) * Math.PI) * 0.25;
      }
    }
  }
  if (a.dash > 0) {
    r.body.rotation.x = 0.55;
    r.uArmR.rotation.set(0.9, 0, -0.25); r.uArmL.rotation.set(0.9, 0, 0.25);
    r.thighL.rotation.x = -0.9; r.thighR.rotation.x = 0.7; r.shinR.rotation.x = 0.9;
  }
  if (a.hurt > 0) { r.torso.rotation.x -= 0.35 * a.hurt; r.head.rotation.x = -0.2 * a.hurt; }
  const k = Math.min(1, a.dt * 10);
  r.cloth.forEach((g, i) => {
    const target = (i === 0 ? 0.12 : 0.08) + run * (i === 0 ? 0.8 : 0.25) + a.dash * (i === 0 ? 1.2 : 0.3) + Math.sin(t * 7 + i * 0.9) * (0.05 + run * 0.1);
    g.rotation.x += (target - g.rotation.x) * k;
  });
  r.hair.forEach((g, i) => {
    const target = (i === 0 ? 0.35 : 0.1) + run * (i === 0 ? 0.7 : 0.2) + a.dash * 0.8 + Math.sin(t * 6 + i * 1.1) * (0.06 + run * 0.12);
    g.rotation.x += (target - g.rotation.x) * k;
    g.rotation.z = Math.sin(t * 3 + i) * 0.08;
  });
}

// ---------- boss ----------
export interface BossRig { root: THREE.Group; body: THREE.Group; weapon: THREE.Group; mat: THREE.MeshLambertMaterial }
export function buildBoss(): BossRig {
  const mat = litMat();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const eyes = (color: number, y: number, z: number, dx: number, w: number) => [part(box(w, 0.035, 0.03), color, [-dx, y, z]), part(box(w, 0.035, 0.03), color, [dx, y, z])];
  const g = merge([
    part(box(0.32, 0.75, 0.34), 0x2a0e0e, [-0.26, 0.38, 0]), part(box(0.32, 0.75, 0.34), 0x2a0e0e, [0.26, 0.38, 0]),
    part(box(1.15, 0.4, 0.85), 0x1f2026, [0, 0.82, 0]), part(box(1.05, 0.9, 0.75), 0x6e1a1a, [0, 1.38, 0]),
    part(box(0.9, 0.6, 0.1), 0x2b2c33, [0, 1.45, 0.4]),
    part(box(0.55, 0.22, 0.6), 0x8a6a35, [-0.72, 1.78, 0]), part(box(0.55, 0.22, 0.6), 0x8a6a35, [0.72, 1.78, 0]),
    part(box(0.26, 0.75, 0.26), 0x6e1a1a, [-0.75, 1.3, 0]), part(box(0.26, 0.6, 0.26), 0x6e1a1a, [0.75, 1.4, 0.05]),
    part(box(0.5, 0.48, 0.48), 0x7c2020, [0, 2.08, 0.02]), part(cyl(0.42, 0.34, 0.22, 8), 0x1c1c22, [0, 2.4, 0]),
    part(box(0.06, 0.6, 0.06), 0xd8a85c, [-0.18, 2.75, 0.15], [0, 0, 0.4]), part(box(0.06, 0.6, 0.06), 0xd8a85c, [0.18, 2.75, 0.15], [0, 0, -0.4]),
    part(cone(0.08, 0.4, 5), 0xe9e1cf, [-0.32, 2.45, 0], [0, 0, 0.7]), part(cone(0.08, 0.4, 5), 0xe9e1cf, [0.32, 2.45, 0], [0, 0, -0.7]),
    part(box(1.0, 1.15, 0.06), 0x3b1015, [0, 1.3, -0.44], [0.12, 0, 0]),
  ]);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; body.add(m);
  body.add(new THREE.Mesh(merge([...eyes(0xff4a2a, 2.12, 0.27, 0.12, 0.1), part(box(0.28, 0.05, 0.03), 0xffb070, [0, 1.95, 0.27]), part(box(0.18, 0.18, 0.03), 0xff3b2f, [0, 1.5, 0.46], [0, 0, Math.PI / 4])]), glowMat()));
  const weapon = new THREE.Group();
  weapon.position.set(0.78, 1.25, 0.15);
  const wm = new THREE.Mesh(merge([part(box(0.08, 0.08, 0.55), 0x2a1a14), part(cyl(0.13, 0.13, 0.04, 8), 0xd8a85c, [0, 0, 0.3], [Math.PI / 2, 0, 0]), part(box(0.09, 0.03, 2.4), 0xb9c1cc, [0, 0, 1.5])]), mat);
  wm.castShadow = true; weapon.add(wm);
  weapon.add(new THREE.Mesh(merge([part(box(0.025, 0.04, 2.3), 0xff5a3a, [0.05, 0, 1.5])]), glowMat()));
  weapon.rotation.set(0.9, 0, 0);
  body.add(weapon);
  root.scale.setScalar(2.0);
  return { root, body, weapon, mat };
}

// ---------- musuh (instanced) ----------
export interface KindGeo { body: THREE.BufferGeometry; glow: THREE.BufferGeometry }
const eyes2 = (color: number, y: number, z: number, dx = 0.065, w = 0.06) => [part(box(w, 0.035, 0.03), color, [-dx, y, z]), part(box(w, 0.035, 0.03), color, [dx, y, z])];
export function enemyGeometries(): KindGeo[] {
  const ashigaru: KindGeo = {
    body: merge([
      part(box(0.16, 0.5, 0.18), 0x1d1a1a, [-0.11, 0.25, 0]), part(box(0.16, 0.5, 0.18), 0x1d1a1a, [0.11, 0.25, 0]),
      part(cyl(0.26, 0.32, 0.6), 0x6b2f2a, [0, 0.8, 0]), part(box(0.7, 0.12, 0.3), 0x3a2422, [0, 1.06, 0]),
      part(box(0.5, 0.3, 0.06), 0x3a3a40, [0, 0.85, 0.27]),
      part(sph(0.17), 0x4c5248, [0, 1.3, 0]), part(cone(0.42, 0.2, 8), 0x2a2622, [0, 1.5, 0]),
      part(cyl(0.03, 0.03, 1.9, 4), 0x4b3a2a, [0.34, 0.95, 0.15], [0.35, 0, 0]), part(cone(0.06, 0.25, 4), 0x9a9a9a, [0.34, 1.86, 0.48], [0.35, 0, 0]),
    ]),
    glow: merge(eyes2(0xff3b30, 1.32, 0.155)),
  };
  const spirit: KindGeo = {
    body: merge([part(cone(0.1, 0.4, 5), 0x2b3a48, [0, 0.35, -0.12], [Math.PI * 0.8, 0, 0])]),
    glow: merge([
      part(sph(0.32, 7, 6), 0x86aec4, [0, 1.15, 0]), part(cone(0.3, 0.8, 7), 0x557a95, [0, 0.62, 0], [Math.PI, 0, 0]),
      part(box(0.09, 0.05, 0.03), 0x05080f, [-0.1, 1.2, 0.29]), part(box(0.09, 0.05, 0.03), 0x05080f, [0.1, 1.2, 0.29]), part(box(0.14, 0.09, 0.03), 0x05080f, [0, 1.04, 0.29]),
    ]),
  };
  const archer: KindGeo = {
    body: merge([
      part(box(0.14, 0.5, 0.16), 0x1a1720, [-0.1, 0.25, 0]), part(box(0.14, 0.5, 0.16), 0x1a1720, [0.1, 0.25, 0]),
      part(cyl(0.2, 0.27, 0.65), 0x3d3550, [0, 0.82, 0]), part(sph(0.16), 0x3a3d3a, [0, 1.3, 0]), part(cone(0.25, 0.45, 6), 0x251f33, [0, 1.44, -0.03]),
      part(new THREE.TorusGeometry(0.45, 0.03, 4, 10, Math.PI), 0x7a4e2a, [-0.32, 0.95, 0.2], [0, Math.PI / 2, Math.PI / 2]),
      part(box(0.12, 0.4, 0.12), 0x4a3a2a, [0.12, 0.9, -0.2], [0.3, 0, 0]),
    ]),
    glow: merge(eyes2(0xc77dff, 1.32, 0.14, 0.06)),
  };
  const oni: KindGeo = {
    body: merge([
      part(box(0.3, 0.7, 0.3), 0x3a1212, [-0.25, 0.35, 0]), part(box(0.3, 0.7, 0.3), 0x3a1212, [0.25, 0.35, 0]),
      part(box(1.0, 0.85, 0.7), 0x7a1f1f, [0, 1.1, 0]), part(box(1.05, 0.2, 0.75), 0x2c2c30, [0, 0.75, 0]),
      part(box(0.45, 0.25, 0.5), 0x2c2c30, [-0.6, 1.45, 0]), part(box(0.45, 0.25, 0.5), 0x2c2c30, [0.6, 1.45, 0]),
      part(box(0.22, 0.6, 0.22), 0x7a1f1f, [-0.62, 1.0, 0]), part(box(0.55, 0.5, 0.5), 0x8c2a24, [0, 1.8, 0.02]),
      part(cone(0.08, 0.38, 5), 0xe9e1cf, [-0.2, 2.18, 0], [0, 0, 0.35]), part(cone(0.08, 0.38, 5), 0xe9e1cf, [0.2, 2.18, 0], [0, 0, -0.35]),
      part(cyl(0.09, 0.17, 1.5), 0x3b2a1a, [0.72, 1.0, 0.35], [0.5, 0, 0]),
    ]),
    glow: merge([...eyes2(0xffc23a, 1.88, 0.27, 0.12, 0.1), part(box(0.3, 0.06, 0.03), 0xffe0a0, [0, 1.68, 0.27])]),
  };
  const ninja: KindGeo = {
    body: merge([
      part(box(0.13, 0.5, 0.15), 0x101218, [-0.09, 0.25, 0]), part(box(0.13, 0.5, 0.15), 0x101218, [0.09, 0.25, 0]),
      part(cyl(0.18, 0.22, 0.6), 0x171a22, [0, 0.8, 0]), part(box(0.38, 0.07, 0.25), 0x6a1a1a, [0, 0.6, 0]),
      part(sph(0.15), 0x171a22, [0, 1.25, 0]), part(box(0.1, 0.06, 0.45), 0x8a1c1c, [0.05, 1.18, -0.3], [0.4, 0, 0]),
      part(box(0.04, 0.9, 0.04), 0x9aa0a8, [0.05, 0.95, -0.17], [0, 0, 0.7]),
    ]),
    glow: merge([part(box(0.17, 0.03, 0.03), 0xe8f4ff, [0, 1.27, 0.14])]),
  };
  const tengu: KindGeo = {
    body: merge([
      part(box(0.15, 0.5, 0.17), 0x3a2a1a, [-0.11, 0.25, 0]), part(box(0.15, 0.5, 0.17), 0x3a2a1a, [0.11, 0.25, 0]),
      part(cyl(0.26, 0.36, 0.7), 0xd8d0c0, [0, 0.85, 0]), part(box(0.5, 0.3, 0.32), 0xa02a2a, [0, 1.0, 0]),
      part(box(0.06, 0.8, 0.55), 0x14141a, [-0.3, 1.15, -0.25], [0.3, 0.4, 0.3]), part(box(0.06, 0.8, 0.55), 0x14141a, [0.3, 1.15, -0.25], [0.3, -0.4, -0.3]),
      part(box(0.26, 0.28, 0.26), 0xb02020, [0, 1.42, 0]), part(cone(0.05, 0.32, 5), 0xc02424, [0, 1.42, 0.27], [Math.PI / 2, 0, 0]),
      part(box(0.12, 0.1, 0.12), 0x111111, [0, 1.62, 0.02]),
      part(box(0.3, 0.36, 0.03), 0x3d6a2a, [0.4, 1.0, 0.2], [0, 0, 0.3]),
    ]),
    glow: merge(eyes2(0xffd23a, 1.47, 0.135, 0.06, 0.05)),
  };
  return [ashigaru, spirit, archer, oni, ninja, tengu];
}
