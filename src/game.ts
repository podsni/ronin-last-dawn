import * as THREE from 'three';
import * as D from './data';
import { ARENA, enemyGeometries, buildPlayer, buildBoss, buildEnvironment, litMat, glowMat, part, merge, type Env, type PlayerRig, type BossRig } from './scene';
import { sfx } from './audio';
import type { SaveData } from './save';

const POOL = 170;          // slot musuh (cap aktif director = 150, sisanya untuk minion boss)
const CELL = 2;
const OFF = ARENA + 4;
const GW = Math.ceil((OFF * 2) / CELL);
const STEP = 1 / 60;
const TAU = Math.PI * 2;
// TUNING: ancang-ancang serangan kontak per tipe (detik) & jeda antar serangan
const MELEE_WINDUP = [0.6, 0.4, 0.6, 0.7];
const MELEE_CD = 1.6;

export interface Hooks {
  levelUp(): void;
  end(): void;
  banner(title: string, sub: string, kind: 'phase' | 'boss' | 'elite' | 'dawn'): void;
  toast(text: string): void;
  flash(kind: 'hurt' | 'zanshin' | 'parry'): void;
  vibrate(ms: number): void;
  popup(x: number, y: number, z: number, text: string, cls: string): void;
}

export interface Choice { id: D.UpId | 'heal' | 'coin'; name: string; icon: string; kind: string; level: number; desc: string }
export interface Summary { win: boolean; reason: string; time: number; kills: number; level: number; build: { name: string; icon: string; level: number }[]; bossDead: boolean; runId: string; bonusCoins: number; parries: number }

interface Enemy { active: boolean; kind: number; x: number; z: number; hp: number; maxHp: number; speed: number; r: number; contact: number; dmg: number; xp: number; elite: boolean; minion: boolean; flash: number; cd: number; state: number; st: number; face: number; seed: number; scale: number; mt: number; mcd: number }
interface Proj { active: boolean; kind: number; x: number; z: number; vx: number; vz: number; dmg: number; pierce: number; life: number; r: number; scale: number; hits: number[] }
interface Arrow { active: boolean; x: number; z: number; vx: number; vz: number; dmg: number; life: number }
interface Orb { active: boolean; x: number; z: number; v: number; fly: boolean; sp: number }
type HazKind = 'aim' | 'slam' | 'bossSlash' | 'bossStomp';
interface Hazard { active: boolean; kind: HazKind; x: number; z: number; r: number; dir: number; arc: number; t: number; dur: number; dmg: number; parry: boolean; inside: boolean; owner: number; group: THREE.Group; ring: THREE.Mesh; fill: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; fillMat: THREE.MeshBasicMaterial }
interface Fx { active: boolean; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; dur: number; s0: number; s1: number; o0: number }

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const clampA = (v: number, m = 0.6) => Math.max(-ARENA + m, Math.min(ARENA - m, v));
const fmt = (s: number) => { const t = Math.max(0, Math.ceil(s)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
export { fmt };

const COL_RED = 0xff3b2f, COL_GOLD = 0xffd27a;

export class Game {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly env: Env;
  input = { x: 0, z: 0 };
  titleMode = true;
  lowFlash = false;

  private rig: PlayerRig;
  private bossRig: BossRig;
  private enemies: Enemy[] = [];
  private projs: Proj[] = [];
  private arrows: Arrow[] = [];
  private orbs: Orb[] = [];
  private hazards: Hazard[] = [];
  private slashFx: Fx[] = [];
  private ringFx: Fx[] = [];
  private boltFx: Fx[] = [];
  private puffFx: Fx[] = [];
  private eBody: THREE.InstancedMesh[] = [];
  private eGlow: THREE.InstancedMesh[] = [];
  private projMesh: THREE.InstancedMesh[] = [];
  private arrowMesh: THREE.InstancedMesh;
  private orbMesh: THREE.InstancedMesh;
  private healMesh: THREE.InstancedMesh;
  private heals: { active: boolean; x: number; z: number }[] = [];
  private sakuraGroup: THREE.Group;
  private sakuraPetals: THREE.InstancedMesh;
  private zRing: THREE.Mesh;
  private zRingMat: THREE.MeshBasicMaterial;
  private geo: Record<string, THREE.BufferGeometry> = {};

  private head = new Int32Array(GW * GW);
  private next = new Int32Array(POOL);
  private qbuf = new Int32Array(POOL);
  private qbuf2 = new Int32Array(POOL);
  private dummy = new THREE.Object3D();
  private col = new THREE.Color();

  // status run
  t = 0; vt = 0; private acc = 0; phase = -1; private rng = mulberry32(1); runId = '';
  p = { x: 0, z: 0, hp: 100, maxHp: 100, face: 0, moving: false, inv: 0, hurtT: 0, atkT: 0, swingT: 0, swingDir: 0, focus: 0, zT: 0, zParried: false, level: 1, xp: 0, need: D.xpRequired(1), dead: false };
  st = { damage: 20, interval: 0.8, range: 2.2, arc: (100 * Math.PI) / 180, speed: 4.5, crit: 0.05, critMult: 1.5, pickup: 1.7, dr: 0, katanaBonus: 0, globalBonus: 0 };
  levels = {} as Record<D.UpId, number>;
  private cd: Record<string, number> = {};
  private sak = { t: 0, tick: 0 };
  private budget = 0; private nextKind = -1; private elitesDone = 0;
  boss = { active: false, x: 0, z: 0, hp: 0, max: D.BOSS.hp, face: 0, state: 'move' as 'move' | 'tele' | 'recover', st: 0, cd: 2, queue: [] as HazKind[], flash: 0, phase: 1, cycle: 0 };
  bossSpawned = false; bossDead = false; eliteKilled = false;
  pending = 0; kills = 0; alive = 0; bonusCoins = 0; parries = 0;
  ending: null | { win: boolean; reason: string; t: number; done: boolean } = null;
  private hitstop = 0; private shake = 0; private dodgeCd = 0; private lastPop = 0;
  private camT = new THREE.Vector3(); private camOff = new THREE.Vector3(0, 28, 18);
  private viewRel = { minX: -8, maxX: 8, minZ: -16, maxZ: 10 };
  private w = 1; private h = 1;
  private hintTele = false; private hintFocus = false;
  dawnK = 0;

  constructor(private save: SaveData, private hooks: Hooks) {
    this.env = buildEnvironment();
    this.scene = this.env.scene;
    this.camera = new THREE.PerspectiveCamera(45, 0.5, 0.5, 140);

    this.rig = buildPlayer();
    this.scene.add(this.rig.root);
    this.bossRig = buildBoss();
    this.bossRig.root.visible = false;
    this.scene.add(this.bossRig.root);

    // Musuh: InstancedMesh per tipe (body ber-cahaya + glow mata)
    const geos = enemyGeometries();
    const bodyMat = litMat(), gMat = glowMat();
    for (const g of geos) {
      const b = new THREE.InstancedMesh(g.body, bodyMat, POOL);
      const gl = new THREE.InstancedMesh(g.glow, gMat, POOL);
      for (let i = 0; i < POOL; i++) { b.setColorAt(i, this.col.setRGB(1, 1, 1)); gl.setColorAt(i, this.col); }
      b.count = 0; gl.count = 0; b.frustumCulled = false; gl.frustumCulled = false;
      b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gl.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.eBody.push(b); this.eGlow.push(gl);
      this.scene.add(b, gl);
    }
    for (let i = 0; i < POOL; i++) this.enemies.push({ active: false, kind: 0, x: 0, z: 0, hp: 0, maxHp: 0, speed: 0, r: 0.4, contact: 0, dmg: 0, xp: 1, elite: false, minion: false, flash: 0, cd: 0, state: 0, st: 0, face: 0, seed: 0, scale: 1, mt: 0, mcd: 0 });

    // Proyektil pemain: 0 wind, 1 kunai, 2 crescent, 3 moon
    const add = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const windG = new THREE.RingGeometry(0.3, 0.55, 10, 1, -Math.PI / 2 - 1.1, 2.2).rotateX(-Math.PI / 2);
    const kunaiG = merge([part(new THREE.ConeGeometry(0.07, 0.4, 4), 0xdff4ff, [0, 0, 0.1], [Math.PI / 2, 0, 0]), part(new THREE.BoxGeometry(0.05, 0.05, 0.25), 0x9dd9dc, [0, 0, -0.2])]);
    const crescG = new THREE.RingGeometry(0.62, 1, 16, 1, -Math.PI / 2 - 1.2, 2.4).rotateX(-Math.PI / 2);
    const projGeos: [THREE.BufferGeometry, THREE.Material][] = [[windG, add(0x9dd9dc)], [kunaiG, glowMat()], [crescG, add(0xe8fbff)], [crescG, add(0xff8a8a)]];
    for (const [g, m] of projGeos) {
      const im = new THREE.InstancedMesh(g, m, 80); im.count = 0; im.frustumCulled = false;
      this.projMesh.push(im); this.scene.add(im);
    }
    for (let i = 0; i < 200; i++) this.projs.push({ active: false, kind: 0, x: 0, z: 0, vx: 0, vz: 0, dmg: 0, pierce: 0, life: 0, r: 0.4, scale: 1, hits: [] });
    this.arrowMesh = new THREE.InstancedMesh(merge([part(new THREE.BoxGeometry(0.09, 0.09, 0.8), 0xff7a1a), part(new THREE.ConeGeometry(0.1, 0.22, 4), 0xffd27a, [0, 0, 0.5], [Math.PI / 2, 0, 0])]), glowMat(), 60);
    this.arrowMesh.count = 0; this.arrowMesh.frustumCulled = false; this.scene.add(this.arrowMesh);
    for (let i = 0; i < 60; i++) this.arrows.push({ active: false, x: 0, z: 0, vx: 0, vz: 0, dmg: 0, life: 0 });

    this.orbMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0xffffff }), 450);
    for (let i = 0; i < 450; i++) this.orbMesh.setColorAt(i, this.col.set(0x9dd9dc));
    this.orbMesh.count = 0; this.orbMesh.frustumCulled = false; this.scene.add(this.orbMesh);
    for (let i = 0; i < 450; i++) this.orbs.push({ active: false, x: 0, z: 0, v: 1, fly: false, sp: 0 });

    this.healMesh = new THREE.InstancedMesh(merge([
      part(new THREE.ConeGeometry(0.32, 0.45, 3), 0xf3efe6, [0, 0.0, 0], [Math.PI / 2, 0, 0], [1, 0.55, 1]),
      part(new THREE.BoxGeometry(0.3, 0.16, 0.27), 0x16261c, [0, -0.12, 0]),
    ]), new THREE.MeshBasicMaterial({ vertexColors: true }), 12);
    this.healMesh.count = 0; this.healMesh.frustumCulled = false; this.scene.add(this.healMesh);
    for (let i = 0; i < 12; i++) this.heals.push({ active: false, x: 0, z: 0 });

    // Telegraph
    const ARC = D.BOSS.slashArc;
    this.geo.circle = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.geo.circleRing = new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2);
    this.geo.sector = new THREE.CircleGeometry(1, 24, -Math.PI / 2 - ARC / 2, ARC).rotateX(-Math.PI / 2);
    this.geo.sectorRing = new THREE.RingGeometry(0.92, 1, 24, 1, -Math.PI / 2 - ARC / 2, ARC).rotateX(-Math.PI / 2);
    this.geo.line = new THREE.PlaneGeometry(0.3, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.geo.lineRing = new THREE.PlaneGeometry(0.06, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    for (let i = 0; i < 28; i++) {
      const ringMat = new THREE.MeshBasicMaterial({ color: COL_RED, transparent: true, opacity: 0.85, depthWrite: false });
      const fillMat = new THREE.MeshBasicMaterial({ color: COL_RED, transparent: true, opacity: 0.3, depthWrite: false });
      const group = new THREE.Group();
      const ring = new THREE.Mesh(this.geo.circleRing, ringMat);
      const fill = new THREE.Mesh(this.geo.circle, fillMat);
      ring.position.y = 0.06; fill.position.y = 0.05;
      group.add(ring, fill); group.visible = false;
      this.scene.add(group);
      this.hazards.push({ active: false, kind: 'slam', x: 0, z: 0, r: 1, dir: 0, arc: 0, t: 0, dur: 1, dmg: 0, parry: false, inside: false, owner: -1, group, ring, fill, ringMat, fillMat });
    }

    // VFX pool
    const mkFx = (arr: Fx[], n: number, g: THREE.BufferGeometry, color: number, additive = true) => {
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
        const mesh = new THREE.Mesh(g, mat); mesh.visible = false; mesh.frustumCulled = false;
        this.scene.add(mesh);
        arr.push({ active: false, mesh, mat, t: 0, dur: 0.2, s0: 1, s1: 1, o0: 1 });
      }
    };
    const arc = (100 * Math.PI) / 180;
    mkFx(this.slashFx, 8, new THREE.RingGeometry(0.3, 1, 20, 1, -Math.PI / 2 - arc / 2, arc).rotateX(-Math.PI / 2), 0xdff8ff);
    mkFx(this.ringFx, 10, new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), 0xffffff);
    mkFx(this.boltFx, 8, new THREE.CylinderGeometry(0.06, 0.22, 12, 5).translate(0, 6, 0), 0xe8f4ff);
    mkFx(this.puffFx, 28, new THREE.IcosahedronGeometry(0.4, 0), 0x6a7fa0, false);

    // Sakura Storm visual
    this.sakuraGroup = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff9ec0, transparent: true, opacity: 0.12, depthWrite: false }));
    disc.position.y = 0.07;
    this.sakuraPetals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ color: 0xffb3cc, side: THREE.DoubleSide }), 40);
    this.sakuraGroup.add(disc, this.sakuraPetals);
    this.sakuraGroup.visible = false;
    this.scene.add(this.sakuraGroup);

    this.zRingMat = new THREE.MeshBasicMaterial({ color: COL_GOLD, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.zRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 40).rotateX(-Math.PI / 2), this.zRingMat);
    this.zRing.visible = false;
    this.scene.add(this.zRing);
    this.recompute();
  }

  // ---------- setup ----------
  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    const cam = this.camera;
    cam.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const d = THREE.MathUtils.clamp(13.5 / (2 * t * cam.aspect), 17, 34);
    const pitch = THREE.MathUtils.degToRad(58);
    this.camOff.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d);
    cam.updateProjectionMatrix();
    this.env.fog.near = d * 0.9; this.env.fog.far = d * 2.1;
    // persegi pandang relatif terhadap target (untuk spawn di luar layar)
    cam.position.copy(this.camOff); cam.lookAt(0, 0.8, 0); cam.updateMatrixWorld();
    const ray = new THREE.Raycaster(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
    let minX = 99, maxX = -99, minZ = 99, maxZ = -99;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ray.setFromCamera(new THREE.Vector2(x, y), cam);
      if (ray.ray.intersectPlane(plane, hit)) { minX = Math.min(minX, hit.x); maxX = Math.max(maxX, hit.x); minZ = Math.min(minZ, hit.z); maxZ = Math.max(maxZ, hit.z); }
    }
    const M = 1.8;
    this.viewRel = { minX: Math.max(-20, minX - M), maxX: Math.min(20, maxX + M), minZ: Math.max(-28, minZ - M), maxZ: Math.min(20, maxZ + M) };
  }

  project(x: number, y: number, z: number): [number, number, boolean] {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h, v.z < 1];
  }

  recompute(): void {
    const L = this.levels, dj = this.save.dojo, s = this.st;
    const oldMax = this.p.maxHp;
    this.p.maxHp = D.PLAYER_BASE.hp + 5 * dj.body + 15 * (L.vitality ?? 0);
    if (this.p.maxHp > oldMax) this.p.hp += 0; // vitality heal diatur di apply()
    s.globalBonus = 0.03 * dj.sword;
    s.katanaBonus = 0.1 * (L.focus ?? 0);
    s.speed = D.PLAYER_BASE.speed * (1 + Math.min(D.CAPS.speedBonus, 0.02 * dj.footwork + 0.08 * (L.swift ?? 0)));
    s.crit = Math.min(D.CAPS.crit, D.PLAYER_BASE.critChance + 0.05 * (L.precision ?? 0));
    s.pickup = D.PLAYER_BASE.pickup * (1 + 0.2 * (L.magnet ?? 0));
    s.dr = Math.min(D.CAPS.dr, D.IRON[L.iron ?? 0]);
  }

  start(): void {
    this.titleMode = false;
    for (const e of this.enemies) e.active = false;
    for (const p of this.projs) p.active = false;
    for (const a of this.arrows) a.active = false;
    for (const o of this.orbs) o.active = false;
    for (const h of this.heals) h.active = false;
    for (const h of this.hazards) { h.active = false; h.group.visible = false; }
    for (const arr of [this.slashFx, this.ringFx, this.boltFx, this.puffFx]) for (const f of arr) { f.active = false; f.mesh.visible = false; }
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    this.rng = mulberry32(seed);
    this.runId = seed.toString(36) + '-' + Date.now().toString(36);
    this.levels = Object.fromEntries(D.UPGRADES.map((u) => [u.id, 0])) as Record<D.UpId, number>;
    this.cd = {};
    this.sak = { t: 0, tick: 0 };
    this.t = 0; this.acc = 0; this.phase = -1; this.budget = 0; this.nextKind = -1; this.elitesDone = 0;
    this.bossSpawned = false; this.bossDead = false; this.eliteKilled = false; this.boss.active = false; this.bossRig.root.visible = false;
    this.pending = 0; this.kills = 0; this.alive = 0; this.bonusCoins = 0; this.parries = 0;
    this.ending = null; this.hitstop = 0; this.shake = 0; this.dodgeCd = 0; this.dawnK = 0;
    this.hintTele = false; this.hintFocus = false;
    Object.assign(this.p, { x: 0, z: 0, face: Math.PI, moving: false, inv: 0, hurtT: 0, atkT: 0, swingT: 0, swingDir: 0, zT: 0, zParried: false, level: 1, xp: 0, need: D.xpRequired(1), dead: false });
    this.p.maxHp = 0;
    this.recompute();
    this.p.hp = this.p.maxHp;
    this.p.focus = Math.min(D.FOCUS.max, 5 * this.save.dojo.meditation);
    this.camT.set(0, 0, 0);
    this.rig.root.rotation.set(0, 0, 0);
    this.rig.root.position.set(0, 0, 0);
    this.env.setDawn(0);
  }

  // ---------- update ----------
  step(dt: number): void {
    if (this.ending) { this.updateEnding(dt); return; }
    if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.2; }
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 6) {
      this.acc -= STEP; n++;
      this.sim(STEP);
      if (this.pending > 0 || this.ending) { this.acc = 0; break; }
    }
    if (n >= 6) this.acc = 0;
    if (this.pending > 0 && !this.ending) this.hooks.levelUp();
  }

  private phaseIndex(): number { for (let i = 0; i < D.PHASES.length; i++) if (this.t < D.PHASES[i].end) return i; return D.PHASES.length - 1; }

  private sim(dt: number): void {
    const p = this.p, st = this.st;
    this.t += dt;
    const ph = this.phaseIndex();
    if (ph !== this.phase) {
      this.phase = ph;
      if (ph < 5) this.hooks.banner(D.PHASES[ph].name, D.PHASES[ph].sub, 'phase');
    }
    sfx.intensity = Math.min(1, this.alive / 120 + (this.boss.active ? 0.6 : 0));
    // elite
    if (this.elitesDone < D.MISSION.eliteTimes.length && this.t >= D.MISSION.eliteTimes[this.elitesDone]) {
      this.elitesDone++;
      const [x, z] = this.spawnPoint(false);
      this.spawnEnemy(3, x, z, true);
      this.hooks.banner('Elite muncul!', 'Armored Oni berzirah emas mendekat', 'elite');
      sfx.taiko();
    }
    if (!this.bossSpawned && this.t >= D.MISSION.bossAt) this.spawnBoss();

    // pemain
    let mx = this.input.x, mz = this.input.z;
    const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    p.moving = m > 0.08;
    if (p.moving) {
      p.x = clampA(p.x + mx * st.speed * dt);
      p.z = clampA(p.z + mz * st.speed * dt);
      p.face = Math.atan2(mx, mz);
    }
    p.inv -= dt; p.hurtT -= dt; this.dodgeCd -= dt; p.swingT -= dt;
    if (p.zT > 0) {
      p.zT -= dt;
      if (p.zT <= 0 && !p.zParried) this.zanshinBurst(D.FOCUS.whiffMult, D.FOCUS.whiffRadius, false);
    }
    if (!this.hintFocus && p.focus >= D.FOCUS.max) { this.hintFocus = true; this.hooks.toast('Fokus penuh! Tekan ZANSHIN sesaat sebelum diserang untuk menangkis.'); sfx.ready(); }

    this.director(dt);
    this.rebuildHash();
    this.updateEnemies(dt);
    if (this.boss.active) this.updateBoss(dt);
    this.updateKatana(dt);
    this.updateSkills(dt);
    this.updateProjectiles(dt);
    this.updateArrows(dt);
    this.updateHazards(dt);
    this.updateOrbs(dt);

    if (!this.ending) {
      if (this.bossDead && this.t >= D.MISSION.dawn) this.startEnding(true, 'Oni General tumbang dan fajar menyingsing');
      else if (this.t >= D.MISSION.hardLimit) this.startEnding(false, 'Oni General masih berdiri — fajar tak kunjung datang');
    }
  }

  // ---------- spatial hash ----------
  private rebuildHash(): void {
    this.head.fill(-1);
    let alive = 0;
    for (let i = 0; i < POOL; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      alive++;
      const c = this.cellOf(e.x, e.z);
      this.next[i] = this.head[c]; this.head[c] = i;
    }
    this.alive = alive;
  }
  private cellOf(x: number, z: number): number {
    const cx = Math.min(GW - 1, Math.max(0, Math.floor((x + OFF) / CELL)));
    const cz = Math.min(GW - 1, Math.max(0, Math.floor((z + OFF) / CELL)));
    return cz * GW + cx;
  }
  private near(x: number, z: number, r: number, buf = this.qbuf): number {
    const x0 = Math.max(0, Math.floor((x - r + OFF) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r + OFF) / CELL));
    const z0 = Math.max(0, Math.floor((z - r + OFF) / CELL)), z1 = Math.min(GW - 1, Math.floor((z + r + OFF) / CELL));
    let n = 0;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      let i = this.head[cz * GW + cx];
      while (i !== -1 && n < POOL) { buf[n++] = i; i = this.next[i]; }
    }
    return n;
  }
  /** n target terdekat (indeks musuh, -1 = boss) dalam radius R */
  private nearest(x: number, z: number, R: number, n: number): number[] {
    const cnt = this.near(x, z, R, this.qbuf2);
    const list: [number, number][] = [];
    for (let k = 0; k < cnt; k++) {
      const i = this.qbuf2[k]; const e = this.enemies[i];
      if (!e.active) continue;
      const d2 = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d2 <= R * R) list.push([i, d2]);
    }
    if (this.boss.active) { const d2 = (this.boss.x - x) ** 2 + (this.boss.z - z) ** 2; if (d2 <= (R + D.BOSS.radius) ** 2) list.push([-1, Math.max(0, d2 - 2)]); }
    list.sort((a, b) => a[1] - b[1]);
    return list.slice(0, n).map((v) => v[0]);
  }
  private posOf(i: number): [number, number] { if (i === -1) return [this.boss.x, this.boss.z]; const e = this.enemies[i]; return [e.x, e.z]; }

  // ---------- director ----------
  private director(dt: number): void {
    const ph = D.PHASES[this.phase];
    this.budget = Math.min(this.budget + ph.budget * dt, 14);
    if (this.alive >= D.MISSION.enemyCap) return;
    if (this.nextKind < 0) {
      const w = ph.weights; const tot = w[0] + w[1] + w[2] + w[3];
      let r = this.rng() * tot; let k = 0;
      for (; k < 3; k++) { r -= w[k]; if (r <= 0) break; }
      this.nextKind = k;
    }
    const cost = D.ENEMIES[this.nextKind].cost;
    if (this.budget >= cost) {
      this.budget -= cost;
      const [x, z] = this.spawnPoint(this.nextKind === 1);
      this.spawnEnemy(this.nextKind, x, z, false);
      this.nextKind = -1;
    }
  }
  private spawnPoint(sidesOnly: boolean): [number, number] {
    const R = this.viewRel, p = this.p, rng = this.rng;
    const wX = R.maxZ - R.minZ, wZ = R.maxX - R.minX;
    for (let a = 0; a < 10; a++) {
      let side: number;
      if (sidesOnly) side = rng() < 0.5 ? 0 : 1;
      else { const r = rng() * (2 * wX + 2 * wZ); side = r < wX ? 0 : r < 2 * wX ? 1 : r < 2 * wX + wZ ? 2 : 3; }
      let x: number, z: number;
      if (side === 0) { x = p.x + R.minX; z = p.z + R.minZ + rng() * wX; }
      else if (side === 1) { x = p.x + R.maxX; z = p.z + R.minZ + rng() * wX; }
      else if (side === 2) { z = p.z + R.minZ; x = p.x + R.minX + rng() * wZ; }
      else { z = p.z + R.maxZ; x = p.x + R.minX + rng() * wZ; }
      if (Math.abs(x) < ARENA - 1 && Math.abs(z) < ARENA - 1) return [x, z];
    }
    for (let a = 0; a < 30; a++) {
      const x = (rng() * 2 - 1) * (ARENA - 1), z = (rng() * 2 - 1) * (ARENA - 1);
      if ((x - p.x) ** 2 + (z - p.z) ** 2 > 100) return [x, z];
    }
    return [clampA(p.x + 12), clampA(p.z - 12)];
  }
  private spawnEnemy(kind: number, x: number, z: number, elite: boolean, minion = false): void {
    const e = this.enemies.find((q) => !q.active);
    if (!e) return;
    const d = D.ENEMIES[kind];
    const hp = d.hp * D.hpScale(this.t) * (elite ? D.ELITE.hpMult : 1);
    Object.assign(e, {
      active: true, kind, x, z, hp, maxHp: hp, speed: d.speed * (0.92 + this.rng() * 0.16), r: d.radius * (elite ? D.ELITE.scale : 1),
      contact: d.contact, dmg: d.dmg * (elite ? 1.35 : 1), xp: elite ? D.ELITE.xp : d.xp, elite, minion, flash: 0,
      cd: 1 + this.rng() * 1.5, state: 0, st: 0, face: Math.atan2(this.p.x - x, this.p.z - z), seed: this.rng() * 10, scale: elite ? D.ELITE.scale : 1, mt: 0, mcd: 0,
    });
    this.fxPuff(x, z, 0x4a5a7a, 0.8);
  }
  private spawnBoss(): void {
    this.bossSpawned = true;
    const b = this.boss;
    const [x, z] = [clampA(this.p.x, 4), clampA(this.p.z - 11, 4)];
    Object.assign(b, { active: true, x, z, hp: D.BOSS.hp, max: D.BOSS.hp, face: 0, state: 'move', st: 0, cd: 2.5, queue: [], flash: 0, phase: 1, cycle: 0 });
    this.bossRig.root.visible = true;
    this.hooks.banner('Oni General', 'The Broken Warlord', 'boss');
    sfx.roar(); sfx.taiko();
    this.shake = 0.6;
    this.fxRing(x, z, 0xff3b2f, 0.5, 6, 0.8);
  }

  // ---------- musuh ----------
  private updateEnemies(dt: number): void {
    const p = this.p;
    // TUNING (aturan keadilan): maksimal 2 pemanah membidik bersamaan
    let aiming = 0;
    for (const h of this.hazards) if (h.active && h.kind === 'aim') aiming++;
    for (let i = 0; i < POOL; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const dx = p.x - e.x, dz = p.z - e.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const ux = dx / d, uz = dz / d;
      let vx = 0, vz = 0;
      e.flash -= dt;
      if (e.kind <= 1) { vx = ux * e.speed; vz = uz * e.speed; }
      else if (e.kind === 2) {
        e.cd -= dt;
        if (e.state === 0) {
          if (d > 6.5) { vx = ux * e.speed; vz = uz * e.speed; }
          else if (d < 4.2) { vx = -ux * e.speed * 0.8; vz = -uz * e.speed * 0.8; }
          else { const s = Math.sin(e.seed) > 0 ? 1 : -1; vx = -uz * e.speed * 0.35 * s; vz = ux * e.speed * 0.35 * s; }
          if (e.cd <= 0 && d < 10 && aiming < 2) { aiming++; e.state = 1; e.st = 0.6; this.addHazard('aim', e.x, e.z, 9, Math.atan2(dx, dz), 0, 0.6, e.dmg, true, i); }
        } else { e.st -= dt; if (e.st <= 0) { e.state = 0; e.cd = 3.2 + this.rng() * 1.4; } }
      } else {
        e.cd -= dt;
        if (e.state === 0) {
          vx = ux * e.speed; vz = uz * e.speed;
          if (e.cd <= 0 && d < 2.4 * e.scale + 0.6) { e.state = 1; e.st = 0.8; this.addHazard('slam', e.x, e.z, 2.3 * e.scale, 0, 0, 0.8, e.dmg, false, i); }
        } else { e.st -= dt; if (e.st <= 0) { e.state = 0; e.cd = 3 + this.rng(); } }
      }
      // separasi lokal via spatial hash
      let sx = 0, sz = 0, cnt = 0;
      const nn = this.near(e.x, e.z, e.r + 0.9);
      for (let k = 0; k < nn && cnt < 10; k++) {
        const j = this.qbuf[k]; if (j === i) continue;
        const o = this.enemies[j]; if (!o.active) continue;
        const ox = e.x - o.x, oz = e.z - o.z; const rr = e.r + o.r;
        const d2 = ox * ox + oz * oz;
        if (d2 < rr * rr && d2 > 1e-6) { const dd = Math.sqrt(d2); const push = (rr - dd) / dd; sx += ox * push; sz += oz * push; cnt++; }
      }
      e.x = clampA(e.x + vx * dt + sx * 0.5);
      e.z = clampA(e.z + vz * dt + sz * 0.5);
      // jangan menimbun pemain
      const ndx = e.x - p.x, ndz = e.z - p.z; const nd = Math.hypot(ndx, ndz) || 0.001; const minD = e.r + D.PLAYER_BASE.radius;
      if (nd < minD) { e.x = p.x + (ndx / nd) * minD; e.z = p.z + (ndz / nd) * minD; }
      if (e.state === 0) e.face += angDiff(Math.atan2(dx, dz), e.face) * Math.min(1, dt * 8);
      // serangan jarak dekat dengan ancang-ancang singkat (bisa dihindari / ditangkis Zanshin)
      e.mcd -= dt;
      if (e.mt > 0) {
        e.mt -= dt;
        if (e.mt <= 0) {
          e.mcd = MELEE_CD;
          if (nd < minD + 0.5 && this.hurtPlayer(e.contact, true) && e.active) { const k = e.kind === 3 ? 0.4 : 0.9; e.x = clampA(e.x + (ndx / nd) * k); e.z = clampA(e.z + (ndz / nd) * k); }
        }
      } else if (nd < minD + 0.2 && e.mcd <= 0) e.mt = MELEE_WINDUP[e.kind];
    }
  }

  // ---------- boss ----------
  private updateBoss(dt: number): void {
    const b = this.boss, p = this.p;
    const dx = p.x - b.x, dz = p.z - b.z; const d = Math.hypot(dx, dz) || 0.001;
    const r = b.hp / b.max;
    b.phase = r > 0.61 ? 1 : r > 0.31 ? 2 : 3;
    b.flash -= dt;
    if (b.state === 'move') {
      const sp = D.BOSS.speed * (b.phase === 3 ? 1.25 : 1);
      if (d > 2.2) { b.x = clampA(b.x + (dx / d) * sp * dt, 2); b.z = clampA(b.z + (dz / d) * sp * dt, 2); }
      b.face += angDiff(Math.atan2(dx, dz), b.face) * Math.min(1, dt * 4);
      b.cd -= dt;
      if (b.cd <= 0 && d < 7) {
        b.cycle++;
        if (b.phase === 3) b.queue = b.cycle % 2 ? ['bossSlash', 'bossStomp'] : ['bossStomp', 'bossSlash'];
        else b.queue = [b.cycle % 2 ? 'bossSlash' : 'bossStomp'];
        if (b.phase === 2) {
          let minions = 0; for (const e of this.enemies) if (e.active && e.minion) minions++;
          const n = Math.min(D.BOSS.maxMinions - minions, D.BOSS.maxMinions);
          for (let k = 0; k < n; k++) { const a = (k / Math.max(1, n)) * TAU + this.rng(); this.spawnEnemy(0, clampA(b.x + Math.cos(a) * 3), clampA(b.z + Math.sin(a) * 3), false, true); }
          if (n > 0) this.hooks.toast('Oni General memanggil minion!');
        }
        this.bossNextAttack();
      }
    } else if (b.state === 'tele') {
      b.st -= dt;
      if (b.st <= 0) {
        if (b.queue.length) this.bossNextAttack();
        else { b.state = 'recover'; b.st = b.phase === 3 ? 1.6 : 1.2; }
      }
    } else {
      b.st -= dt;
      if (b.st <= 0) { b.state = 'move'; b.cd = 0.6; }
    }
    if (d < D.BOSS.radius + D.PLAYER_BASE.radius) {
      this.hurtPlayer(D.BOSS.contact, true);
      const k = (D.BOSS.radius + D.PLAYER_BASE.radius) / d;
      p.x = clampA(b.x + dx * k); p.z = clampA(b.z + dz * k);
    }
  }
  private bossNextAttack(): void {
    const b = this.boss, p = this.p;
    const kind = b.queue.shift() ?? 'bossSlash';
    const fast = b.phase === 3;
    const dir = Math.atan2(p.x - b.x, p.z - b.z);
    b.face = dir;
    if (kind === 'bossSlash') { const dur = fast ? 0.65 : 0.8; this.addHazard('bossSlash', b.x, b.z, D.BOSS.slashRange, dir, D.BOSS.slashArc, dur, D.BOSS.slashDmg, true, -1); b.st = dur; }
    else { const dur = fast ? 0.75 : 1.0; this.addHazard('bossStomp', b.x, b.z, b.phase >= 2 ? 4.6 : 3.4, 0, 0, dur, D.BOSS.stompDmg, false, -1); b.st = dur; }
    b.state = 'tele';
  }

  // ---------- katana & teknik ----------
  private updateKatana(dt: number): void {
    const p = this.p, st = this.st;
    p.atkT -= dt;
    if (p.atkT > 0) return;
    // target valid terdekat dalam jangkauan
    let best = -2, bd = 1e9;
    const n = this.near(p.x, p.z, st.range + 1.2);
    for (let k = 0; k < n; k++) {
      const i = this.qbuf[k]; const e = this.enemies[i]; if (!e.active) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r;
      if (d <= st.range && d < bd) { bd = d; best = i; }
    }
    const b = this.boss;
    if (b.active) { const d = Math.hypot(b.x - p.x, b.z - p.z) - D.BOSS.radius; if (d <= st.range && d < bd) { bd = d; best = -1; } }
    if (best === -2) return;
    const [tx, tz] = this.posOf(best);
    const dir = Math.atan2(tx - p.x, tz - p.z);
    p.swingDir = dir; p.swingT = 0.2; p.atkT = st.interval; p.face = p.moving ? p.face : dir;
    const half = st.arc / 2;
    const hits: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const i = this.qbuf[k]; const e = this.enemies[i]; if (!e.active) continue;
      const ex = e.x - p.x, ez = e.z - p.z; const d = Math.hypot(ex, ez);
      if (d - e.r > st.range) continue;
      if (d > e.r + 0.5 && Math.abs(angDiff(Math.atan2(ex, ez), dir)) > half + Math.atan2(e.r, d)) continue;
      hits.push([i, d]);
    }
    if (b.active) {
      const ex = b.x - p.x, ez = b.z - p.z; const d = Math.hypot(ex, ez);
      if (d - D.BOSS.radius <= st.range && (d < D.BOSS.radius + 0.5 || Math.abs(angDiff(Math.atan2(ex, ez), dir)) <= half + Math.atan2(D.BOSS.radius, d))) hits.push([-1, d]);
    }
    hits.sort((a, c) => a[1] - c[1]);
    for (let k = 0; k < Math.min(D.PLAYER_BASE.targetCap, hits.length); k++) this.damage(hits[k][0], st.damage, 1, true, dir);
    this.fxSlash(p.x, p.z, dir, st.range + 0.4);
    sfx.slash();
  }

  private updateSkills(dt: number): void {
    const L = this.levels, p = this.p;
    const tick = (id: string) => { this.cd[id] = (this.cd[id] ?? 0.4) - dt; return this.cd[id] <= 0; };
    if (L.moon > 0) {
      if (tick('moon')) {
        this.cd.moon = D.MOON.cd;
        for (const off of [0, Math.PI]) this.fireProj(3, p.x, p.z, p.face + off, 12, D.MOON.dmg, D.MOON.pierce, 0.95, 1.0 * D.MOON.width, D.MOON.width);
        sfx.wind();
      }
    } else if (L.crescent > 0 && tick('crescent')) {
      const s = D.crescentStats(L.crescent);
      this.cd.crescent = s.cd;
      this.fireProj(2, p.x, p.z, p.face, 11, s.dmg, s.pierce, 0.75, 0.85 * s.width, s.width);
      sfx.wind();
    }
    if (L.wind > 0 && tick('wind')) {
      const s = D.windStats(L.wind);
      const targets = this.nearest(p.x, p.z, 12, s.count);
      if (targets.length) {
        this.cd.wind = s.cd;
        for (let k = 0; k < s.count; k++) {
          const [tx, tz] = this.posOf(targets[k % targets.length]);
          const a = Math.atan2(tx - p.x, tz - p.z) + (k >= targets.length ? 0.25 : 0);
          this.fireProj(0, p.x, p.z, a, s.speed + 2 * (L.wind - 1) * 0.5, s.dmg, s.pierce, 1.4, 0.5, 1);
        }
        sfx.wind();
      } else this.cd.wind = 0;
    }
    if (L.kunai > 0 && tick('kunai')) {
      const s = D.kunaiStats(L.kunai);
      const targets = this.nearest(p.x, p.z, 11, s.count);
      if (targets.length) {
        this.cd.kunai = s.cd;
        for (let k = 0; k < s.count; k++) {
          let a: number;
          if (k < targets.length) { const [tx, tz] = this.posOf(targets[k]); a = Math.atan2(tx - p.x, tz - p.z); }
          else a = p.face + (k - targets.length + 1) * 0.3 * (k % 2 ? 1 : -1);
          this.fireProj(1, p.x, p.z, a, 14, s.dmg, s.pierce, 1.0, 0.32, 1);
        }
      } else this.cd.kunai = 0;
    }
    if (L.sakura > 0) {
      const s = D.sakuraStats(L.sakura);
      if (this.sak.t > 0) {
        this.sak.t -= dt; this.sak.tick -= dt;
        if (this.sak.tick <= 0) {
          this.sak.tick = s.tick;
          for (const i of this.nearest(p.x, p.z, s.radius, 60)) this.damage(i, s.dmg, 1, false, 0, false);
        }
      } else if (tick('sakura')) { this.cd.sakura = s.cd; this.sak.t = s.dur; this.sak.tick = 0; }
    }
    if (L.thunder > 0 && tick('thunder')) {
      const s = D.thunderStats(L.thunder);
      const targets = this.nearest(p.x, p.z, 10, s.targets);
      if (targets.length) {
        this.cd.thunder = s.cd;
        for (const i of targets) { const [tx, tz] = this.posOf(i); this.fxBolt(tx, tz); this.damage(i, s.dmg, 1, false, 0); }
        sfx.thunder(); this.shake = Math.max(this.shake, 0.15);
      } else this.cd.thunder = 0;
    }
  }

  private fireProj(kind: number, x: number, z: number, a: number, speed: number, dmg: number, pierce: number, life: number, r: number, scale: number): void {
    const pr = this.projs.find((q) => !q.active);
    if (!pr) return;
    Object.assign(pr, { active: true, kind, x, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, dmg, pierce, life, r, scale });
    pr.hits.length = 0;
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projs) {
      if (!pr.active) continue;
      pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.life -= dt;
      if (pr.life <= 0 || Math.abs(pr.x) > ARENA + 3 || Math.abs(pr.z) > ARENA + 3) { pr.active = false; continue; }
      const n = this.near(pr.x, pr.z, pr.r + 1);
      const dir = Math.atan2(pr.vx, pr.vz);
      for (let k = 0; k < n && pr.active; k++) {
        const i = this.qbuf[k]; const e = this.enemies[i];
        if (!e.active || pr.hits.includes(i)) continue;
        if ((e.x - pr.x) ** 2 + (e.z - pr.z) ** 2 < (pr.r + e.r) ** 2) {
          pr.hits.push(i); this.damage(i, pr.dmg, 1, false, dir);
          if (--pr.pierce <= 0) pr.active = false;
        }
      }
      const b = this.boss;
      if (pr.active && b.active && !pr.hits.includes(-1) && (b.x - pr.x) ** 2 + (b.z - pr.z) ** 2 < (pr.r + D.BOSS.radius) ** 2) {
        pr.hits.push(-1); this.damage(-1, pr.dmg, 1, false, dir);
        if (--pr.pierce <= 0) pr.active = false;
      }
    }
  }

  private updateArrows(dt: number): void {
    const p = this.p;
    for (const a of this.arrows) {
      if (!a.active) continue;
      a.x += a.vx * dt; a.z += a.vz * dt; a.life -= dt;
      if (a.life <= 0 || Math.abs(a.x) > ARENA + 2 || Math.abs(a.z) > ARENA + 2) { a.active = false; continue; }
      if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 0.5 * 0.5) { a.active = false; this.hurtPlayer(a.dmg, true); }
    }
  }

  private addHazard(kind: HazKind, x: number, z: number, r: number, dir: number, arc: number, dur: number, dmg: number, parry: boolean, owner: number): void {
    const h = this.hazards.find((q) => !q.active);
    if (!h) return;
    Object.assign(h, { active: true, kind, x, z, r, dir, arc, t: 0, dur, dmg, parry, inside: false, owner });
    const line = kind === 'aim', sector = kind === 'bossSlash';
    h.ring.geometry = line ? this.geo.lineRing : sector ? this.geo.sectorRing : this.geo.circleRing;
    h.fill.geometry = line ? this.geo.line : sector ? this.geo.sector : this.geo.circle;
    const c = parry ? COL_GOLD : COL_RED;
    h.ringMat.color.setHex(c); h.fillMat.color.setHex(c);
    h.group.position.set(x, 0, z);
    h.group.rotation.y = dir;
    h.ring.scale.set(line ? 1 : r, 1, r);
    h.group.visible = true;
    if (!this.hintTele && (kind === 'slam' || kind === 'aim')) {
      this.hintTele = true;
      this.hooks.toast(kind === 'slam' ? 'Lingkaran MERAH: wajib menghindar. Garis/area EMAS berkedip: bisa ditangkis Zanshin.' : 'Garis EMAS berkedip = serangan yang bisa ditangkis Zanshin. MERAH = wajib menghindar.');
    }
  }

  private playerInside(h: Hazard): boolean {
    const p = this.p; const dx = p.x - h.x, dz = p.z - h.z; const d = Math.hypot(dx, dz);
    if (h.kind === 'aim') return false;
    if (d > h.r + 0.3) return false;
    if (h.kind === 'bossSlash') return d < 0.8 || Math.abs(angDiff(Math.atan2(dx, dz), h.dir)) <= h.arc / 2 + 0.1;
    return true;
  }

  private updateHazards(dt: number): void {
    for (const h of this.hazards) {
      if (!h.active) continue;
      if (h.owner >= 0) {
        const o = this.enemies[h.owner];
        if (!o.active) { h.active = false; h.group.visible = false; continue; }
        if (h.kind === 'aim') { h.x = o.x; h.z = o.z; h.group.position.set(o.x, 0, o.z); }
      } else if (!this.boss.active) { h.active = false; h.group.visible = false; continue; }
      h.t += dt;
      const k = Math.min(1, h.t / h.dur);
      if (h.kind === 'aim') h.fill.scale.set(1, 1, h.r * k); else h.fill.scale.set(h.r * k, 1, h.r * k);
      h.ringMat.opacity = h.parry ? (Math.sin(h.t * 30) > 0 ? 0.95 : 0.35) : 0.85;
      if (this.playerInside(h)) h.inside = true;
      if (h.t < h.dur) continue;
      h.active = false; h.group.visible = false;
      if (h.kind === 'aim') {
        const o = this.enemies[h.owner];
        const a = this.arrows.find((q) => !q.active);
        if (a) { Object.assign(a, { active: true, x: o.x + Math.sin(h.dir) * 0.5, z: o.z + Math.cos(h.dir) * 0.5, vx: Math.sin(h.dir) * 7.5, vz: Math.cos(h.dir) * 7.5, dmg: h.dmg, life: 1.6 }); sfx.arrow(); }
        continue;
      }
      const hit = this.playerInside(h);
      if (h.kind === 'slam' || h.kind === 'bossStomp') {
        this.fxRing(h.x, h.z, h.kind === 'bossStomp' ? 0xff6a3a : 0xff3b2f, h.r * 0.4, h.r, 0.35);
        sfx.slam(); this.shake = Math.max(this.shake, h.kind === 'bossStomp' ? 0.5 : 0.22);
      } else { this.fxSlash(h.x, h.z, h.dir, h.r, 0xffd27a, D.BOSS.slashArc); sfx.slash(); }
      if (hit) this.hurtPlayer(h.dmg, h.parry);
      else if (h.inside && this.dodgeCd <= 0) {
        this.dodgeCd = D.FOCUS.dodgeCooldown;
        this.addFocus(D.FOCUS.perDodge);
        this.hooks.popup(this.p.x, 2.4, this.p.z, 'Hindar! +12', 'focus');
        sfx.dodge();
      }
    }
  }

  private updateOrbs(dt: number): void {
    const p = this.p, R2 = this.st.pickup ** 2;
    for (const o of this.orbs) {
      if (!o.active) continue;
      const dx = p.x - o.x, dz = p.z - o.z; const d2 = dx * dx + dz * dz;
      if (!o.fly && d2 < R2) o.fly = true;
      if (!o.fly) continue;
      const d = Math.sqrt(d2);
      o.sp += 28 * dt;
      const mv = Math.min(d, o.sp * dt);
      o.x += (dx / (d || 1)) * mv; o.z += (dz / (d || 1)) * mv;
      if (d < 0.45) { o.active = false; this.gainXp(o.v); sfx.pickup(); }
    }
    for (const h of this.heals) {
      if (!h.active) continue;
      if ((h.x - p.x) ** 2 + (h.z - p.z) ** 2 < 0.9) {
        h.active = false;
        const v = Math.min(D.HEAL.amount, p.maxHp - p.hp); p.hp += v;
        this.hooks.popup(p.x, 2.4, p.z, '+' + Math.round(v) + ' HP', 'heal'); sfx.level();
      }
    }
  }
  private dropOrb(x: number, z: number, v: number): void {
    const o = this.orbs.find((q) => !q.active);
    if (o) { Object.assign(o, { active: true, x, z, v, fly: false, sp: 2 }); return; }
    // pool penuh: gabungkan ke orb terdekat agar XP tidak hilang
    let best: Orb | null = null, bd = 1e9;
    for (const q of this.orbs) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = q; } }
    if (best) best.v += v;
  }
  private gainXp(v: number): void {
    const p = this.p;
    p.xp += v;
    while (p.xp >= p.need) { p.xp -= p.need; p.level++; p.need = D.xpRequired(p.level); this.pending++; }
  }
  private addFocus(v: number): void {
    const before = this.p.focus;
    this.p.focus = Math.min(D.FOCUS.max, this.p.focus + v);
    if (before < D.FOCUS.max && this.p.focus >= D.FOCUS.max && this.hintFocus) sfx.ready();
  }

  // ---------- damage ----------
  private damage(i: number, base: number, mult: number, katana: boolean, dir: number, knock = true): void {
    const bonus = this.st.globalBonus + (katana ? this.st.katanaBonus : 0);
    const crit = this.rng() < this.st.crit;
    const dmg = Math.max(1, Math.round(base * (1 + bonus) * mult * (crit ? this.st.critMult : 1)));
    const now = this.t;
    if (i === -1) {
      const b = this.boss; if (!b.active) return;
      b.hp -= dmg; b.flash = 0.08;
      if (crit || now - this.lastPop > 0.08) { this.lastPop = now; this.hooks.popup(b.x, 4.6, b.z, String(dmg), crit ? 'crit' : 'dmg'); }
      sfx.hit();
      if (b.hp <= 0) this.killBoss();
      return;
    }
    const e = this.enemies[i]; if (!e.active) return;
    e.hp -= dmg; e.flash = 0.09;
    if (knock && e.kind !== 3) { const kb = e.elite ? 0.05 : 0.18; e.x = clampA(e.x + Math.sin(dir) * kb); e.z = clampA(e.z + Math.cos(dir) * kb); }
    if (crit || now - this.lastPop > 0.06) { this.lastPop = now; this.hooks.popup(e.x, 1.9 * e.scale, e.z, String(dmg), crit ? 'crit' : 'dmg'); }
    sfx.hit();
    if (e.hp <= 0) this.killEnemy(i);
  }
  private killEnemy(i: number): void {
    const e = this.enemies[i];
    e.active = false;
    this.kills++;
    this.dropOrb(e.x, e.z, e.xp);
    if (e.elite || this.rng() < D.HEAL.chance) { const h = this.heals.find((q) => !q.active); if (h) { h.active = true; h.x = e.x + 0.4; h.z = e.z; } }
    this.addFocus(D.FOCUS.perKill);
    this.fxPuff(e.x, e.z, e.kind === 1 ? 0x9dd9dc : 0x6a3a4a, e.scale * (e.kind === 3 ? 1.6 : 1));
    sfx.kill();
    if (e.elite) { this.eliteKilled = true; this.hooks.toast('Elite ditaklukkan! Evolusi kini bisa muncul.'); this.fxRing(e.x, e.z, 0xd8a85c, 0.5, 4, 0.6); sfx.taiko(); }
  }
  private killBoss(): void {
    const b = this.boss;
    b.active = false; this.bossDead = true;
    this.bossRig.root.visible = false;
    for (let k = 0; k < 6; k++) this.fxPuff(b.x + (this.rng() - 0.5) * 3, b.z + (this.rng() - 0.5) * 3, 0xff6a3a, 2.2);
    this.fxRing(b.x, b.z, 0xffd27a, 1, 12, 1.2);
    this.shake = 0.8; this.hitstop = 0.35;
    sfx.roar(); sfx.parry();
    for (const e of this.enemies) if (e.active && e.minion) this.killEnemy(this.enemies.indexOf(e));
    if (this.t < D.MISSION.dawn) this.hooks.banner('Oni General tumbang!', 'Bertahanlah hingga fajar — ' + fmt(D.MISSION.dawn - this.t), 'dawn');
  }

  hurtPlayer(amount: number, parryable: boolean): boolean {
    const p = this.p;
    if (this.ending) return false;
    if (p.zT > 0 && parryable && !p.zParried) { this.parry(); return true; }
    if (p.inv > 0) return false;
    const dmg = Math.max(1, Math.round(amount * (1 - this.st.dr)));
    p.hp -= dmg; p.inv = D.PLAYER_BASE.iframes; p.hurtT = 0.18;
    this.hooks.flash('hurt'); this.hooks.vibrate(35); sfx.hurt();
    this.hooks.popup(p.x, 2.3, p.z, '-' + dmg, 'hurt');
    this.shake = Math.max(this.shake, 0.18);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.startEnding(false, 'Akira gugur di tengah kegelapan'); }
    return true;
  }

  // ---------- Zanshin ----------
  zanshin(): boolean {
    const p = this.p;
    if (this.titleMode || this.ending || p.zT > 0 || p.focus < D.FOCUS.max) return false;
    p.focus = 0; p.zT = D.FOCUS.window; p.zParried = false;
    sfx.zanshin();
    this.zRing.visible = true;
    return true;
  }
  private parry(): void {
    const p = this.p;
    p.zParried = true; p.zT = 0; p.inv = 0.45;
    this.parries++;
    this.hooks.flash('parry'); this.hooks.vibrate(20);
    this.hooks.popup(p.x, 2.6, p.z, 'TANGKIS!', 'parry');
    sfx.parry();
    this.hitstop = 0.16;
    this.zanshinBurst(D.FOCUS.parryMult, D.FOCUS.parryRadius, true);
  }
  private zanshinBurst(mult: number, radius: number, parried: boolean): void {
    const p = this.p;
    const n = this.near(p.x, p.z, radius + 1, this.qbuf2);
    const list: number[] = [];
    for (let k = 0; k < n; k++) { const i = this.qbuf2[k]; const e = this.enemies[i]; if (e.active && Math.hypot(e.x - p.x, e.z - p.z) - e.r <= radius) list.push(i); }
    for (const i of list) { const e = this.enemies[i]; this.damage(i, this.st.damage, mult, true, Math.atan2(e.x - p.x, e.z - p.z)); }
    const b = this.boss;
    if (b.active && Math.hypot(b.x - p.x, b.z - p.z) - D.BOSS.radius <= radius) this.damage(-1, this.st.damage, mult, true, 0);
    this.fxRing(p.x, p.z, parried ? 0xffd27a : 0x9dd9dc, 0.4, radius, 0.4);
    this.fxRing(p.x, p.z, 0xffffff, 0.2, radius * 0.7, 0.3);
    this.fxSlash(p.x, p.z, p.face, radius, 0xffffff, TAU * 0.999);
    this.shake = Math.max(this.shake, parried ? 0.45 : 0.25);
    if (!parried) this.hooks.flash('zanshin');
    this.zRing.visible = false;
  }

  // ---------- level up ----------
  rollChoices(): Choice[] {
    const L = this.levels;
    const activeOwned = D.ACTIVE.filter((id) => L[id] > 0).length;
    const pool: D.UpDef[] = [];
    for (const u of D.UPGRADES) {
      if (u.kind === 'evolution') { if (L.moon === 0 && L.crescent >= 5 && L.focus >= 3 && this.eliteKilled) pool.push(u); continue; }
      if (u.id === 'crescent' && L.moon > 0) continue;
      if (L[u.id] >= u.max) continue;
      if (u.kind === 'technique' && L[u.id] === 0 && activeOwned >= D.MAX_ACTIVE) continue;
      pool.push(u);
    }
    const out: Choice[] = [];
    while (out.length < 3 && pool.length) {
      const tot = pool.reduce((s, u) => s + u.weight * (L[u.id] > 0 ? 1.3 : 1), 0);
      let r = this.rng() * tot; let k = 0;
      for (; k < pool.length - 1; k++) { r -= pool[k].weight * (L[pool[k].id] > 0 ? 1.3 : 1); if (r <= 0) break; }
      const u = pool.splice(k, 1)[0];
      out.push({ id: u.id, name: u.name, icon: u.icon, kind: u.kind === 'technique' ? 'Teknik' : u.kind === 'passive' ? 'Pasif' : 'Evolusi', level: L[u.id] + 1, desc: u.lv[L[u.id]] });
    }
    if (out.length < 3) out.push({ id: 'heal', name: 'Onigiri Roh', icon: '飯', kind: 'Pemulihan', level: 0, desc: 'Pulihkan 30 HP' });
    if (out.length < 3) out.push({ id: 'coin', name: 'Kantong Koin', icon: '銭', kind: 'Bonus', level: 0, desc: '+20 Spirit Coin di akhir run' });
    return out;
  }
  apply(id: Choice['id']): void {
    const p = this.p;
    if (id === 'heal') p.hp = Math.min(p.maxHp, p.hp + 30);
    else if (id === 'coin') this.bonusCoins += 20;
    else {
      const first = this.levels[id] === 0;
      this.levels[id]++;
      this.recompute();
      if (id === 'vitality') p.hp = Math.min(p.maxHp, p.hp + 15);
      if (first) this.cd[id] = 0.3;
      if (id === 'moon') { this.hooks.toast('Crescent Slash berevolusi menjadi Moon Severance!'); this.cd.moon = 0.2; }
    }
    this.pending = Math.max(0, this.pending - 1);
  }

  // ---------- akhir ----------
  private startEnding(win: boolean, reason: string): void {
    this.ending = { win, reason, t: 0, done: false };
    this.p.zT = 0; this.zRing.visible = false;
    for (const h of this.hazards) { h.active = false; h.group.visible = false; }
    if (win) { sfx.victory(); this.hooks.banner('Fajar Telah Tiba', 'Kegelapan di Fallen Sakura Village sirna', 'dawn'); }
    else sfx.defeat();
  }
  private updateEnding(dt: number): void {
    const e = this.ending; if (!e) return;
    e.t += dt;
    if (e.win) {
      this.dawnK = Math.min(1, this.dawnK + dt * 0.4);
      let n = 0;
      for (const en of this.enemies) if (en.active && n < 8) { en.active = false; n++; this.fxPuff(en.x, en.z, 0xffd8a0, 1); }
      for (const a of this.arrows) a.active = false;
    }
    if (!e.done && e.t > (e.win ? 3.2 : 1.8)) { e.done = true; this.hooks.end(); }
  }
  summary(): Summary {
    const e = this.ending;
    const build = D.UPGRADES.filter((u) => this.levels[u.id] > 0).map((u) => ({ name: u.name, icon: u.icon, level: this.levels[u.id] }));
    return { win: !!e?.win, reason: e?.reason ?? 'Menyerah', time: this.t, kills: this.kills, level: this.p.level, build, bossDead: this.bossDead, runId: this.runId, bonusCoins: this.bonusCoins, parries: this.parries };
  }
  surrender(): void { if (!this.ending) this.ending = { win: false, reason: 'Kamu mundur dari medan tempur', t: 99, done: true }; }

  hud() {
    const p = this.p, b = this.boss;
    const over = this.t > D.MISSION.dawn;
    return {
      hp: p.hp, maxHp: p.maxHp, xp: p.xp, need: p.need, level: p.level, kills: this.kills, focus: p.focus, zActive: p.zT > 0,
      time: over ? '+' + fmt(this.t - D.MISSION.dawn) : fmt(D.MISSION.dawn - this.t), over,
      phase: this.phase >= 0 ? D.PHASES[this.phase].name : '', boss: b.active ? Math.max(0, b.hp / b.max) : -1, bossPhase: b.phase,
    };
  }

  // ---------- VFX ----------
  private fx(arr: Fx[], x: number, y: number, z: number, color: number, s0: number, s1: number, dur: number, rotY = 0, o0 = 1): Fx | null {
    const f = arr.find((q) => !q.active) ?? arr[0];
    f.active = true; f.t = 0; f.dur = dur; f.s0 = s0; f.s1 = s1; f.o0 = o0;
    f.mat.color.setHex(color); f.mat.opacity = o0;
    f.mesh.position.set(x, y, z); f.mesh.rotation.set(0, rotY, 0); f.mesh.scale.setScalar(s0);
    f.mesh.visible = true;
    return f;
  }
  private fxSlash(x: number, z: number, dir: number, r: number, color = 0xdff8ff, arc = this.st.arc): void {
    const f = this.fx(this.slashFx, x, 0.9, z, color, r, r * 1.08, 0.18, dir, 0.95);
    if (f) { const base = (100 * Math.PI) / 180; f.mesh.scale.set(r, 1, r); f.mesh.rotation.y = dir; f.mesh.userData.arc = arc / base; }
  }
  private fxRing(x: number, z: number, color: number, s0: number, s1: number, dur: number): void { this.fx(this.ringFx, x, 0.12, z, color, s0, s1, dur, 0, 0.95); }
  private fxBolt(x: number, z: number): void { this.fx(this.boltFx, x, 0, z, 0xe8f4ff, 1, 1.3, 0.22, 0, 1); this.fxRing(x, z, 0x9dd9dc, 0.2, 1.4, 0.25); }
  private fxPuff(x: number, z: number, color: number, s: number): void { this.fx(this.puffFx, x, 0.6, z, color, 0.4 * s, 1.3 * s, 0.35, Math.random() * 6, 0.7); }

  // ---------- render ----------
  render(dt: number, renderer: THREE.WebGLRenderer): void {
    this.vt += dt;
    const vt = this.vt, p = this.p, rig = this.rig;
    this.env.update(dt, this.titleMode ? 0 : p.x, this.titleMode ? 0 : p.z);

    // pemain
    rig.root.position.set(p.x, 0, p.z);
    const swing = p.swingT > 0 ? 1 - p.swingT / 0.2 : -1;
    const faceDir = swing >= 0 ? p.swingDir : p.face;
    rig.body.rotation.y += angDiff(faceDir, rig.body.rotation.y) * Math.min(1, dt * 18);
    const run = p.moving && !this.ending && !this.titleMode;
    rig.body.position.y = run ? Math.abs(Math.sin(vt * 11)) * 0.09 : Math.sin(vt * 2) * 0.015;
    rig.body.rotation.x = run ? 0.12 : 0;
    rig.scarf.rotation.x = -0.2 + Math.sin(vt * (run ? 14 : 3)) * (run ? 0.35 : 0.12) + (run ? -0.3 : 0);
    if (swing >= 0) { const e = 1 - (1 - swing) ** 3; rig.katana.rotation.set(0.15, 1.5 - e * 3.0, 0); }
    else rig.katana.rotation.set(0.6 + Math.sin(vt * 2) * 0.03, 0.45, 0);
    const hurt = p.hurtT > 0;
    rig.mat.emissive.setHex(hurt ? 0x8a1010 : p.zT > 0 ? 0x6a5020 : 0x000000);
    rig.body.visible = !(p.inv > 0 && !hurt && Math.floor(vt * 20) % 2 === 0) || this.titleMode;
    if (this.ending && !this.ending.win) { rig.root.rotation.z = Math.min(1.4, this.ending.t * 2.2); rig.root.position.y = 0; }
    if (p.zT > 0) { this.zRing.visible = true; this.zRing.position.set(p.x, 0.1, p.z); const k = 1 - p.zT / D.FOCUS.window; this.zRing.scale.setScalar(1.6 - k * 0.8); this.zRingMat.opacity = 0.6 + Math.sin(vt * 40) * 0.3; }

    // musuh (instanced)
    const counts = [0, 0, 0, 0];
    const dm = this.dummy;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const k = e.kind, idx = counts[k]++;
      let y = 0, sy = 1, lean = 0;
      if (k === 1) y = 0.15 + Math.sin(vt * 4 + e.seed) * 0.12;
      else if (e.state === 1) { if (k === 3) { const q = 1 - e.st / 0.8; sy = 1 + q * 0.18; lean = -q * 0.35; } else lean = -0.15; }
      else y = Math.abs(Math.sin(vt * 9 + e.seed)) * 0.06;
      if (e.mt > 0) { lean = 0.35; sy = 1.06; }
      dm.position.set(e.x, y, e.z);
      dm.rotation.set(lean, e.face, 0, 'YXZ');
      dm.scale.set(e.scale, e.scale * sy, e.scale);
      dm.updateMatrix();
      this.eBody[k].setMatrixAt(idx, dm.matrix);
      this.eGlow[k].setMatrixAt(idx, dm.matrix);
      if (e.flash > 0) this.col.setRGB(5, 5, 5); else if (e.elite) this.col.setRGB(1.9, 1.45, 0.6); else this.col.setRGB(1, 1, 1);
      this.eBody[k].setColorAt(idx, this.col);
      if (e.flash > 0) this.col.setRGB(3, 3, 3); else if (e.elite) this.col.setRGB(1.6, 1.4, 0.8); else this.col.setRGB(1, 1, 1);
      this.eGlow[k].setColorAt(idx, this.col);
    }
    for (let k = 0; k < 4; k++) {
      for (const im of [this.eBody[k], this.eGlow[k]]) {
        im.count = counts[k]; im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    }

    // boss
    const b = this.boss;
    if (b.active) {
      const br = this.bossRig;
      br.root.position.set(b.x, 0, b.z);
      br.root.rotation.y = b.face;
      br.mat.emissive.setHex(b.flash > 0 ? 0x803020 : b.state === 'tele' ? 0x3a0a00 : 0x000000);
      if (b.state === 'tele') { br.weapon.rotation.set(-0.6, 0.6, 0); br.body.rotation.x = -0.12; br.body.position.y = 0; }
      else if (b.state === 'recover') { br.weapon.rotation.set(1.3, 0, 0); br.body.rotation.x = 0.3; br.body.position.y = -0.12; }
      else { br.weapon.rotation.set(0.9, 0, 0); br.body.rotation.x = 0; br.body.position.y = Math.abs(Math.sin(vt * 4)) * 0.05; }
    }

    // proyektil
    const pc = [0, 0, 0, 0];
    for (const pr of this.projs) {
      if (!pr.active) continue;
      const idx = pc[pr.kind]++;
      if (idx >= 80) continue;
      dm.position.set(pr.x, pr.kind === 1 ? 0.9 : 0.8, pr.z);
      dm.rotation.set(0, Math.atan2(pr.vx, pr.vz) + (pr.kind === 0 ? vt * 0 : 0), 0);
      const s = pr.kind >= 2 ? pr.scale : 1;
      dm.scale.set(s, 1, s);
      dm.updateMatrix();
      this.projMesh[pr.kind].setMatrixAt(idx, dm.matrix);
    }
    for (let k = 0; k < 4; k++) { this.projMesh[k].count = Math.min(80, pc[k]); this.projMesh[k].instanceMatrix.needsUpdate = true; }
    let ac = 0;
    for (const a of this.arrows) {
      if (!a.active) continue;
      dm.position.set(a.x, 1.0, a.z); dm.rotation.set(0, Math.atan2(a.vx, a.vz), 0); dm.scale.set(1, 1, 1); dm.updateMatrix();
      this.arrowMesh.setMatrixAt(ac++, dm.matrix);
    }
    this.arrowMesh.count = ac; this.arrowMesh.instanceMatrix.needsUpdate = true;
    let oc = 0;
    for (const o of this.orbs) {
      if (!o.active) continue;
      const s = o.v >= 6 ? 1.8 : o.v >= 3 ? 1.35 : 1;
      dm.position.set(o.x, 0.45 + Math.sin(vt * 3 + o.x) * 0.1, o.z); dm.rotation.set(0, vt * 2 + o.z, 0); dm.scale.setScalar(s); dm.updateMatrix();
      this.orbMesh.setMatrixAt(oc, dm.matrix);
      this.orbMesh.setColorAt(oc, this.col.set(o.v >= 6 ? 0xffd27a : o.v >= 3 ? 0xb8f0ff : 0x7fd6dc));
      oc++;
    }
    this.orbMesh.count = oc; this.orbMesh.instanceMatrix.needsUpdate = true;
    let hc = 0;
    for (const h of this.heals) {
      if (!h.active) continue;
      dm.position.set(h.x, 0.55 + Math.sin(vt * 3) * 0.1, h.z); dm.rotation.set(0, vt * 1.5, 0); dm.scale.setScalar(1.2); dm.updateMatrix();
      this.healMesh.setMatrixAt(hc++, dm.matrix);
    }
    this.healMesh.count = hc; this.healMesh.instanceMatrix.needsUpdate = true;
    if (this.orbMesh.instanceColor) this.orbMesh.instanceColor.needsUpdate = true;

    // sakura storm
    if (this.sak.t > 0 && !this.titleMode) {
      const r = D.sakuraStats(this.levels.sakura).radius;
      this.sakuraGroup.visible = true;
      this.sakuraGroup.position.set(p.x, 0, p.z);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU + vt * 3; const rr = r * (0.35 + ((i * 37) % 10) / 15);
        dm.position.set(Math.cos(a) * rr, 0.4 + ((i * 13) % 7) * 0.12, Math.sin(a) * rr);
        dm.rotation.set(vt * 5 + i, a, vt * 3); dm.scale.setScalar(1); dm.updateMatrix();
        this.sakuraPetals.setMatrixAt(i, dm.matrix);
      }
      this.sakuraPetals.instanceMatrix.needsUpdate = true;
      (this.sakuraGroup.children[0] as THREE.Mesh).scale.set(r, 1, r);
    } else this.sakuraGroup.visible = false;

    // vfx
    for (const arr of [this.slashFx, this.ringFx, this.boltFx, this.puffFx]) {
      for (const f of arr) {
        if (!f.active) continue;
        f.t += dt;
        const k = f.t / f.dur;
        if (k >= 1) { f.active = false; f.mesh.visible = false; continue; }
        const s = f.s0 + (f.s1 - f.s0) * (1 - (1 - k) ** 2);
        if (arr === this.slashFx) { const a = (f.mesh.userData.arc as number) ?? 1; f.mesh.scale.set(s * (a > 1.5 ? 1 : 1), 1, s); }
        else if (arr === this.boltFx) f.mesh.scale.set(1, 1, 1);
        else f.mesh.scale.setScalar(s);
        f.mat.opacity = f.o0 * (1 - k);
      }
    }

    // dawn
    if (!this.ending) {
      const pre = this.titleMode ? 0 : Math.max(0, Math.min(1, (this.t - 540) / 60)) * 0.3;
      this.dawnK = pre;
    }
    this.env.setDawn(this.titleMode ? 0 : this.dawnK);

    // kamera
    const cam = this.camera;
    if (this.titleMode) {
      const a = vt * 0.12;
      cam.position.set(Math.sin(a) * 9, 5.5, Math.cos(a) * 9);
      cam.lookAt(0, 1.3, 0);
      rig.root.position.set(0, 0, 0);
    } else {
      this.camT.x += (p.x - this.camT.x) * Math.min(1, dt * 6);
      this.camT.z += (p.z - this.camT.z) * Math.min(1, dt * 6);
      this.shake = Math.max(0, this.shake - dt * 1.8);
      const sh = this.lowFlash ? this.shake * 0.3 : this.shake;
      cam.position.set(this.camT.x + this.camOff.x + (Math.random() - 0.5) * sh, this.camOff.y + (Math.random() - 0.5) * sh, this.camT.z + this.camOff.z + (Math.random() - 0.5) * sh);
      cam.lookAt(this.camT.x, 0.8, this.camT.z);
    }
    renderer.render(this.scene, cam);
  }
}
