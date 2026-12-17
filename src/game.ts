import * as THREE from 'three';
import * as D from './data';
import { part, merge, glowMat, litMat } from './geo';
import { buildRig, animate, buildBoss, enemyGeometries, type Rig, type BossRig } from './rig';
import { SwordTrail, Particles } from './fx';
import { World } from './world';
import { sfx } from './audio';
import type { SaveData } from './save';

const POOL = 170;
const CELL = 2;
const HALF = 34;
const GW = Math.ceil((HALF * 2) / CELL);
const STEP = 1 / 60;
const TAU = Math.PI * 2;
const RECYCLE = 38;
// TUNING: ancang-ancang serangan kontak per tipe (detik) & jeda antar serangan
const MELEE_WINDUP = [0.6, 0.4, 0.6, 0.7, 0.45, 0.6];
const MELEE_CD = 1.6;
const KIND_MIST = [0x6a3a4a, 0x9dd9dc, 0x7a5aa0, 0xa04a30, 0x404858, 0xc04040];

export type Mode = 'story' | 'arcade';
export interface Hooks {
  levelUp(): void;
  end(): void;
  banner(title: string, sub: string, kind: 'phase' | 'boss' | 'elite' | 'dawn'): void;
  toast(text: string): void;
  flash(kind: 'hurt' | 'zanshin' | 'parry'): void;
  vibrate(ms: number): void;
  popup(x: number, y: number, z: number, text: string, cls: string): void;
  streak(text: string): void;
}

export interface Choice { id: D.UpId | 'heal' | 'coin'; name: string; icon: string; kind: string; level: number; desc: string }
export interface Summary {
  win: boolean; reason: string; time: number; kills: number; level: number; build: { name: string; icon: string; level: number }[];
  bossDead: boolean; bossKills: number; runId: string; bonusCoins: number; parries: number; mode: Mode; char: D.CharId; map: D.MapId;
  score: number; bestCombo: number; evo: boolean;
}

interface Enemy { active: boolean; dying: number; kind: number; x: number; z: number; hp: number; maxHp: number; speed: number; r: number; contact: number; dmg: number; xp: number; elite: boolean; minion: boolean; flash: number; cd: number; state: number; st: number; face: number; seed: number; scale: number; mt: number; mcd: number; kvx: number; kvz: number; stun: number; bladeT: number; ad: number; hitP: boolean; dashHit: number }
interface Proj { active: boolean; kind: number; x: number; z: number; vx: number; vz: number; dmg: number; pierce: number; life: number; r: number; scale: number; hits: number[] }
interface Shot { active: boolean; kind: number; x: number; z: number; vx: number; vz: number; dmg: number; life: number; r: number; parry: boolean }
interface Orb { active: boolean; x: number; z: number; v: number; fly: boolean; sp: number }
type HazKind = 'aim' | 'slam' | 'bossSlash' | 'bossStomp' | 'ninja' | 'gust';
interface Hazard { active: boolean; kind: HazKind; x: number; z: number; r: number; dir: number; arc: number; t: number; dur: number; dmg: number; parry: boolean; inside: boolean; owner: number; group: THREE.Group; ring: THREE.Mesh; fill: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; fillMat: THREE.MeshBasicMaterial }
interface Fx { active: boolean; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; dur: number; s0: number; s1: number; o0: number }

const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const fmt = (s: number) => { const t = Math.max(0, Math.ceil(s)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
export { fmt };
const COL_RED = 0xff3b2f, COL_GOLD = 0xffd27a;
const mulberry32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class Game {
  readonly world: World;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly particles: Particles;
  input = { x: 0, z: 0 };
  titleMode = true;
  menuView: 'title' | 'char' | 'map' = 'title';
  lowFlash = false;
  char: D.CharDef = D.CHARS.bangun;
  map: D.MapId = 'sakura';
  mode: Mode = 'story';

  private rigs: Record<D.CharId, Rig>;
  private rig: Rig;
  private trails: SwordTrail[] = [];
  private bossRig: BossRig;
  private enemies: Enemy[] = [];
  private projs: Proj[] = [];
  private shots: Shot[] = [];
  private orbs: Orb[] = [];
  private hazards: Hazard[] = [];
  private slashFx: Fx[] = []; private spinFx: Fx[] = []; private ringFx: Fx[] = []; private boltFx: Fx[] = []; private puffFx: Fx[] = [];
  private eBody: THREE.InstancedMesh[] = [];
  private eGlow: THREE.InstancedMesh[] = [];
  private projMesh: THREE.InstancedMesh[] = [];
  private shotMesh: THREE.InstancedMesh[] = [];
  private orbMesh: THREE.InstancedMesh;
  private healMesh: THREE.InstancedMesh;
  private bladeMesh: THREE.InstancedMesh;
  private heals: { active: boolean; x: number; z: number }[] = [];
  private sakuraGroup: THREE.Group;
  private sakuraPetals: THREE.InstancedMesh;
  private zRing: THREE.Mesh; private zRingMat: THREE.MeshBasicMaterial;
  private dashRing: THREE.Mesh;
  private geo: Record<string, THREE.BufferGeometry> = {};

  private head = new Int32Array(GW * GW);
  private next = new Int32Array(POOL);
  private qbuf = new Int32Array(POOL);
  private qbuf2 = new Int32Array(POOL);
  private hx = 0; private hz = 0;
  private dummy = new THREE.Object3D();
  private col = new THREE.Color();
  private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3();
  private rs = { x: 0, z: 0 };

  // status run
  t = 0; vt = 0; private acc = 0; phase = -1; private rng = mulberry32(1); runId = '';
  p = { x: 0, z: 0, hp: 100, maxHp: 100, face: 0, moving: false, inv: 0, hurtT: 0, atkT: 0, focus: 0, zT: 0, zParried: false, level: 1, xp: 0, need: D.xpRequired(1), dead: false,
    swingT: -1, swingDur: 0.3, swingStep: 0, swingDir: 0, swingHit: true, combo: 0, comboIdle: 0, dashT: 0, dashCd: 0, dashDx: 0, dashDz: 1, run: 0 };
  st = { damage: 20, interval: 0.8, range: 2.2, speed: 4.5, crit: 0.05, critMult: 1.5, pickup: 2.3, dr: 0, katanaBonus: 0, globalBonus: 0, dashCd: 2 };
  levels = {} as Record<D.UpId, number>;
  private cd: Record<string, number> = {};
  private sak = { t: 0, tick: 0 };
  private blades = { t: 0, ang: 0, bossT: 0 };
  private quakeEcho = 0;
  private budget = 0; private nextKind = -1; private elitesDone = 0;
  boss = { active: false, x: 0, z: 0, hp: 0, max: D.BOSS.hp, face: 0, state: 'move' as 'move' | 'tele' | 'recover', st: 0, cd: 2, queue: [] as HazKind[], flash: 0, phase: 1, cycle: 0, dmgMul: 1 };
  bossSpawned = false; bossDead = false; eliteKilled = false; bossKills = 0;
  pending = 0; kills = 0; alive = 0; bonusCoins = 0; parries = 0;
  combo = 0; comboT = 0; bestCombo = 0; streak = 0; private streakIdx = 0;
  score = 0; private scoreAcc = 0; private nextElite = 0; private nextBoss = 0; private eliteN = 0; wave = 0;
  ending: null | { win: boolean; reason: string; t: number; done: boolean } = null;
  private hitstop = 0; private shake = 0; private dodgeCd = 0; private lastPop = 0;
  private camT = new THREE.Vector3(); private camOff = new THREE.Vector3(0, 28, 18); private camD = 20;
  private viewRel = { minX: -8, maxX: 8, minZ: -16, maxZ: 10 };
  private w = 1; private h = 1;
  private hintTele = false; private hintFocus = false;
  dawnK = 0;

  constructor(private save: SaveData, private hooks: Hooks) {
    this.world = new World();
    this.scene = this.world.scene;
    this.camera = new THREE.PerspectiveCamera(45, 0.5, 0.5, 160);
    this.particles = new Particles(650);
    this.scene.add(this.particles.mesh);

    this.rigs = { bangun: buildRig('bangun'), asyaa: buildRig('asyaa') };
    for (const r of Object.values(this.rigs)) { r.root.visible = false; this.scene.add(r.root); }
    this.rig = this.rigs.bangun;
    for (let i = 0; i < 2; i++) { const t = new SwordTrail(0xffffff); this.trails.push(t); this.scene.add(t.mesh); }
    this.bossRig = buildBoss();
    this.bossRig.root.visible = false;
    this.bossRig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    this.scene.add(this.bossRig.root);

    const geos = enemyGeometries();
    const bodyMat = litMat(), gMat = glowMat();
    for (const g of geos) {
      const b = new THREE.InstancedMesh(g.body, bodyMat, POOL);
      const gl = new THREE.InstancedMesh(g.glow, gMat, POOL);
      for (let i = 0; i < POOL; i++) { b.setColorAt(i, this.col.setRGB(1, 1, 1)); gl.setColorAt(i, this.col); }
      b.count = 0; gl.count = 0; b.frustumCulled = false; gl.frustumCulled = false; b.castShadow = true;
      b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gl.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.eBody.push(b); this.eGlow.push(gl);
      this.scene.add(b, gl);
    }
    for (let i = 0; i < POOL; i++) this.enemies.push({ active: false, dying: 0, kind: 0, x: 0, z: 0, hp: 0, maxHp: 0, speed: 0, r: 0.4, contact: 0, dmg: 0, xp: 1, elite: false, minion: false, flash: 0, cd: 0, state: 0, st: 0, face: 0, seed: 0, scale: 1, mt: 0, mcd: 0, kvx: 0, kvz: 0, stun: 0, bladeT: -9, ad: 0, hitP: false, dashHit: -1 });

    // Proyektil pemain: 0 wind, 1 kunai, 2 crescent, 3 moon, 4 gelombang Bangun
    const add = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const windG = new THREE.RingGeometry(0.3, 0.55, 10, 1, -Math.PI / 2 - 1.1, 2.2).rotateX(-Math.PI / 2);
    const kunaiG = merge([part(new THREE.ConeGeometry(0.07, 0.4, 4), 0xdff4ff, [0, 0, 0.1], [Math.PI / 2, 0, 0]), part(new THREE.BoxGeometry(0.05, 0.05, 0.25), 0x9dd9dc, [0, 0, -0.2])]);
    const crescG = new THREE.RingGeometry(0.62, 1, 16, 1, -Math.PI / 2 - 1.2, 2.4).rotateX(-Math.PI / 2);
    const waveG = new THREE.RingGeometry(0.55, 1, 18, 1, -Math.PI / 2 - 0.9, 1.8).rotateX(-Math.PI / 2);
    const projGeos: [THREE.BufferGeometry, THREE.Material][] = [[windG, add(0x9dd9dc)], [kunaiG, glowMat()], [crescG, add(0xe8fbff)], [crescG, add(0xff8a8a)], [waveG, add(0xffb070)]];
    for (const [g, m] of projGeos) { const im = new THREE.InstancedMesh(g, m, 80); im.count = 0; im.frustumCulled = false; this.projMesh.push(im); this.scene.add(im); }
    for (let i = 0; i < 200; i++) this.projs.push({ active: false, kind: 0, x: 0, z: 0, vx: 0, vz: 0, dmg: 0, pierce: 0, life: 0, r: 0.4, scale: 1, hits: [] });
    // Tembakan musuh: 0 panah, 1 hembusan tengu
    const arrowG = merge([part(new THREE.BoxGeometry(0.09, 0.09, 0.8), 0xff7a1a), part(new THREE.ConeGeometry(0.1, 0.22, 4), 0xffd27a, [0, 0, 0.5], [Math.PI / 2, 0, 0])]);
    const gustG = new THREE.RingGeometry(0.5, 0.95, 14, 1, -Math.PI / 2 - 1.0, 2.0).rotateX(-Math.PI / 2);
    for (const [g, m] of [[arrowG, glowMat()], [gustG, add(0xff5a4a)]] as [THREE.BufferGeometry, THREE.Material][]) { const im = new THREE.InstancedMesh(g, m, 60); im.count = 0; im.frustumCulled = false; this.shotMesh.push(im); this.scene.add(im); }
    for (let i = 0; i < 70; i++) this.shots.push({ active: false, kind: 0, x: 0, z: 0, vx: 0, vz: 0, dmg: 0, life: 0, r: 0.25, parry: true });

    this.orbMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: 0xffffff }), 450);
    for (let i = 0; i < 450; i++) this.orbMesh.setColorAt(i, this.col.set(0x9dd9dc));
    this.orbMesh.count = 0; this.orbMesh.frustumCulled = false; this.scene.add(this.orbMesh);
    for (let i = 0; i < 450; i++) this.orbs.push({ active: false, x: 0, z: 0, v: 1, fly: false, sp: 0 });
    this.healMesh = new THREE.InstancedMesh(merge([
      part(new THREE.ConeGeometry(0.32, 0.45, 3), 0xf3efe6, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 0.55, 1]),
      part(new THREE.BoxGeometry(0.3, 0.16, 0.27), 0x16261c, [0, -0.12, 0]),
    ]), new THREE.MeshBasicMaterial({ vertexColors: true }), 12);
    this.healMesh.count = 0; this.healMesh.frustumCulled = false; this.scene.add(this.healMesh);
    for (let i = 0; i < 12; i++) this.heals.push({ active: false, x: 0, z: 0 });
    this.bladeMesh = new THREE.InstancedMesh(merge([part(new THREE.BoxGeometry(0.08, 0.04, 0.9), 0xbff4ff), part(new THREE.ConeGeometry(0.06, 0.25, 4), 0xffffff, [0, 0, 0.55], [Math.PI / 2, 0, 0])]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 8);
    this.bladeMesh.count = 0; this.bladeMesh.frustumCulled = false; this.scene.add(this.bladeMesh);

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
      ring.position.y = 0.06; fill.position.y = 0.05; ring.renderOrder = 2; fill.renderOrder = 2;
      group.add(ring, fill); group.visible = false;
      this.scene.add(group);
      this.hazards.push({ active: false, kind: 'slam', x: 0, z: 0, r: 1, dir: 0, arc: 0, t: 0, dur: 1, dmg: 0, parry: false, inside: false, owner: -1, group, ring, fill, ringMat, fillMat });
    }

    const mkFx = (arr: Fx[], n: number, g: THREE.BufferGeometry, color: number, additive = true) => {
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
        const mesh = new THREE.Mesh(g, mat); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3;
        this.scene.add(mesh);
        arr.push({ active: false, mesh, mat, t: 0, dur: 0.2, s0: 1, s1: 1, o0: 1 });
      }
    };
    const arc = (140 * Math.PI) / 180;
    mkFx(this.slashFx, 8, new THREE.RingGeometry(0.55, 1, 24, 1, -Math.PI / 2 - arc / 2, arc).rotateX(-Math.PI / 2), 0xdff8ff);
    mkFx(this.spinFx, 4, new THREE.RingGeometry(0.6, 1, 48).rotateX(-Math.PI / 2), 0xdff8ff);
    mkFx(this.ringFx, 12, new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), 0xffffff);
    mkFx(this.boltFx, 8, new THREE.CylinderGeometry(0.06, 0.22, 12, 5).translate(0, 6, 0), 0xe8f4ff);
    mkFx(this.puffFx, 24, new THREE.IcosahedronGeometry(0.4, 0), 0x6a7fa0, false);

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
    this.dashRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9dd9dc, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.dashRing);
    this.setChar(save.char); this.setMap(save.map);
    this.recompute();
  }

  // ---------- setup ----------
  setChar(id: D.CharId): void {
    this.char = D.CHARS[id];
    for (const r of Object.values(this.rigs)) r.root.visible = false;
    this.rig = this.rigs[id]; this.rig.root.visible = true;
    for (const t of this.trails) { t.setColor(this.char.trail); t.clear(); }
    this.rig.light.color.setHex(this.char.trail);
  }
  setMap(id: D.MapId): void { this.map = id; this.world.setBiome(id); }

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    const cam = this.camera;
    cam.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const d = THREE.MathUtils.clamp(11.5 / (2 * t * cam.aspect), 15, 30);
    this.camD = d;
    const pitch = THREE.MathUtils.degToRad(58);
    this.camOff.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d);
    cam.updateProjectionMatrix();
    this.world.setCamDist(d);
    cam.position.copy(this.camOff); cam.lookAt(0, 0.8, 0); cam.updateMatrixWorld();
    const ray = new THREE.Raycaster(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
    let minX = 99, maxX = -99, minZ = 99, maxZ = -99;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ray.setFromCamera(new THREE.Vector2(x, y), cam);
      if (ray.ray.intersectPlane(plane, hit)) { minX = Math.min(minX, hit.x); maxX = Math.max(maxX, hit.x); minZ = Math.min(minZ, hit.z); maxZ = Math.max(maxZ, hit.z); }
    }
    const M = 3; // TUNING: kamera v2 lebih dekat → margin spawn lebih lebar agar musuh tidak muncul terlalu dekat
    this.viewRel = { minX: Math.max(-20, minX - M), maxX: Math.min(20, maxX + M), minZ: Math.max(-28, minZ - M), maxZ: Math.min(20, maxZ + M) };
  }

  project(x: number, y: number, z: number): [number, number, boolean] {
    const v = this.v1.set(x, y, z).project(this.camera);
    return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h, v.z < 1];
  }

  recompute(): void {
    const L = this.levels, dj = this.save.dojo, s = this.st, c = this.char;
    this.p.maxHp = c.hp + 5 * dj.body + 15 * (L.vitality ?? 0);
    s.damage = c.damage; s.interval = c.interval; s.range = c.range; s.critMult = c.critMult; s.dashCd = c.dashCd;
    s.globalBonus = 0.03 * dj.sword;
    s.katanaBonus = 0.1 * (L.focus ?? 0);
    s.speed = c.speed * (1 + Math.min(D.CAPS.speedBonus, 0.02 * dj.footwork + 0.08 * (L.swift ?? 0)));
    s.crit = Math.min(D.CAPS.crit, c.crit + 0.05 * (L.precision ?? 0));
    s.pickup = D.PLAYER_BASE.pickup * (1 + 0.2 * (L.magnet ?? 0));
    s.dr = Math.min(D.CAPS.dr, D.IRON[L.iron ?? 0]);
  }

  start(char: D.CharId, map: D.MapId, mode: Mode): void {
    this.titleMode = false;
    this.mode = mode;
    if (this.char.id !== char) this.setChar(char);
    if (this.map !== map) this.setMap(map);
    for (const e of this.enemies) { e.active = false; e.dying = 0; }
    for (const p of this.projs) p.active = false;
    for (const a of this.shots) a.active = false;
    for (const o of this.orbs) o.active = false;
    for (const h of this.heals) h.active = false;
    for (const h of this.hazards) { h.active = false; h.group.visible = false; }
    for (const arr of [this.slashFx, this.spinFx, this.ringFx, this.boltFx, this.puffFx]) for (const f of arr) { f.active = false; f.mesh.visible = false; }
    this.particles.clear();
    for (const t of this.trails) t.clear();
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    this.rng = mulberry32(seed);
    this.runId = seed.toString(36) + '-' + Date.now().toString(36);
    this.levels = Object.fromEntries(D.UPGRADES.map((u) => [u.id, 0])) as Record<D.UpId, number>;
    this.cd = {};
    this.sak = { t: 0, tick: 0 }; this.blades = { t: 0, ang: 0, bossT: 0 }; this.quakeEcho = 0;
    this.t = 0; this.acc = 0; this.phase = -1; this.budget = 0; this.nextKind = -1; this.elitesDone = 0;
    this.bossSpawned = false; this.bossDead = false; this.eliteKilled = false; this.bossKills = 0; this.boss.active = false; this.bossRig.root.visible = false;
    this.pending = 0; this.kills = 0; this.alive = 0; this.bonusCoins = 0; this.parries = 0;
    this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.streak = 0; this.streakIdx = 0;
    this.score = 0; this.scoreAcc = 0; this.nextElite = D.ARCADE.eliteEvery; this.nextBoss = D.ARCADE.bossEvery; this.eliteN = 0; this.wave = 0;
    this.ending = null; this.hitstop = 0; this.shake = 0; this.dodgeCd = 0; this.dawnK = 0;
    this.hintTele = false; this.hintFocus = false;
    Object.assign(this.p, { x: 0, z: 0, face: Math.PI, moving: false, inv: 0, hurtT: 0, atkT: 0, zT: 0, zParried: false, level: 1, xp: 0, need: D.xpRequired(1), dead: false,
      swingT: -1, swingStep: 0, swingHit: true, combo: 0, comboIdle: 0, dashT: 0, dashCd: 0, run: 0 });
    this.recompute();
    this.p.hp = this.p.maxHp;
    this.p.focus = Math.min(D.FOCUS.max, 5 * this.save.dojo.meditation);
    this.camT.set(0, 0, 0);
    this.rig.root.rotation.set(0, Math.PI, 0);
    this.rig.root.position.set(0, 0, 0);
    this.world.setDawn(0);
  }

  // ---------- update ----------
  step(dt: number): void {
    if (this.ending) { this.updateEnding(dt); return; }
    if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.15; }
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
  private hpMul(): number { return this.mode === 'arcade' ? D.ARCADE.hp(this.t) : D.hpScale(this.t); }
  private dmgMul(): number { return this.mode === 'arcade' ? D.ARCADE.dmg(this.t) : 1; }

  private sim(dt: number): void {
    const p = this.p, st = this.st;
    this.t += dt;
    if (this.mode === 'story') {
      const ph = this.phaseIndex();
      if (ph !== this.phase) { this.phase = ph; if (ph < 5) this.hooks.banner(D.PHASES[ph].name, D.PHASES[ph].sub, 'phase'); }
      if (this.elitesDone < D.MISSION.eliteTimes.length && this.t >= D.MISSION.eliteTimes[this.elitesDone]) {
        this.elitesDone++;
        const [x, z] = this.spawnPoint(false);
        this.spawnEnemy(3, x, z, true);
        this.hooks.banner('Elite muncul!', 'Armored Oni berzirah emas mendekat', 'elite');
        sfx.taiko();
      }
      if (!this.bossSpawned && this.t >= D.MISSION.bossAt) this.spawnBoss(1);
    } else {
      const wv = Math.floor(this.t / 60) + 1;
      if (wv !== this.wave) { this.wave = wv; this.hooks.banner('Gelombang ' + wv, wv === 1 ? 'Arcade · bertahan selama mungkin' : 'Musuh makin kuat dan makin banyak', 'phase'); }
      this.scoreAcc += dt * D.ARCADE.score.perSec;
      if (this.scoreAcc >= 1) { const s = Math.floor(this.scoreAcc); this.score += s; this.scoreAcc -= s; }
      if (this.t >= this.nextElite) {
        this.nextElite += D.ARCADE.eliteEvery;
        const kinds = [3, 5, 4], k = kinds[this.eliteN++ % 3];
        const n = 1 + Math.floor(this.t / 300);
        for (let i = 0; i < n; i++) { const [x, z] = this.spawnPoint(false); this.spawnEnemy(k, x, z, true); }
        this.hooks.banner('Elite muncul!', D.ENEMIES[k].name + ' berzirah emas' + (n > 1 ? ' ×' + n : ''), 'elite');
        sfx.taiko();
      }
      if (this.t >= this.nextBoss && !this.boss.active) { this.nextBoss = this.t + D.ARCADE.bossEvery; this.spawnBoss(1 + 0.6 * this.bossKills); }
    }
    sfx.intensity = Math.min(1, this.alive / 120 + (this.boss.active ? 0.6 : 0));

    // pemain
    p.dashCd -= dt;
    let mx = this.input.x, mz = this.input.z;
    const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    p.moving = m > 0.08;
    let nx = p.x, nz = p.z;
    if (p.dashT > 0) {
      p.dashT -= dt;
      const sp = this.char.dashSpeed;
      nx += p.dashDx * sp * dt; nz += p.dashDz * sp * dt;
      this.dashHits();
      if (Math.random() < 0.6) this.particles.emit(1, p.x, 0.9, p.z, this.char.trail, { speed: 0.5, up: 0.5, life: 0.35, size: 0.12, grav: 0, drag: 1, spread: 0.6 });
    } else if (p.moving) {
      const slow = p.swingT >= 0 ? 0.82 : 1;
      nx += mx * st.speed * slow * dt; nz += mz * st.speed * slow * dt;
      p.face = Math.atan2(mx, mz);
    }
    this.world.resolve(nx, nz, D.PLAYER_BASE.radius, this.rs);
    p.x = this.rs.x; p.z = this.rs.z;
    p.run += ((p.moving || p.dashT > 0 ? 1 : 0) - p.run) * Math.min(1, dt * 10);
    p.inv -= dt; p.hurtT -= dt; this.dodgeCd -= dt;
    if (p.zT > 0) {
      p.zT -= dt;
      if (p.zT <= 0 && !p.zParried) this.zanshinBurst(D.FOCUS.whiffMult, D.FOCUS.whiffRadius, false);
    }
    if (!this.hintFocus && p.focus >= D.FOCUS.max) { this.hintFocus = true; this.hooks.toast('Fokus penuh! Tekan ZANSHIN sesaat sebelum diserang untuk menangkis.'); sfx.ready(); }
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;

    this.director(dt);
    this.rebuildHash();
    this.updateEnemies(dt);
    if (this.boss.active) this.updateBoss(dt);
    this.updateKatana(dt);
    this.updateSkills(dt);
    this.updateProjectiles(dt);
    this.updateShots(dt);
    this.updateHazards(dt);
    this.updateOrbs(dt);

    if (!this.ending && this.mode === 'story') {
      if (this.bossDead && this.t >= D.MISSION.dawn) this.startEnding(true, 'Oni General tumbang dan fajar menyingsing');
      else if (this.t >= D.MISSION.hardLimit) this.startEnding(false, 'Oni General masih berdiri — fajar tak kunjung datang');
    }
  }

  // ---------- dash ----------
  dash(): boolean {
    const p = this.p;
    if (this.titleMode || this.ending || p.dashCd > 0 || p.dashT > 0) return false;
    let dx = this.input.x, dz = this.input.z; const l = Math.hypot(dx, dz);
    if (l > 0.1) { dx /= l; dz /= l; } else { dx = Math.sin(p.face); dz = Math.cos(p.face); }
    p.dashDx = dx; p.dashDz = dz; p.face = Math.atan2(dx, dz);
    p.dashT = 0.2; p.dashCd = this.st.dashCd; p.inv = Math.max(p.inv, 0.3);
    for (const e of this.enemies) e.dashHit = -1;
    sfx.dash(); this.hooks.vibrate(12);
    this.particles.emit(10, p.x, 0.3, p.z, 0xd8d0c0, { speed: 3, up: 1, life: 0.4, size: 0.1, grav: -2, dir: p.face + Math.PI, cone: 1.4 });
    // dash melewati area telegraph = hindaran
    return true;
  }
  private dashHits(): void {
    const p = this.p;
    const n = this.near(p.x, p.z, 1.6);
    for (let k = 0; k < n; k++) {
      const i = this.qbuf[k]; const e = this.enemies[i];
      if (!e.active || e.dashHit === 1) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) < e.r + 0.9) { e.dashHit = 1; this.damage(i, this.st.damage, this.char.dashDmg, true, Math.atan2(p.dashDx, p.dashDz), 3); }
    }
  }

  // ---------- spatial hash (berpusat di pemain) ----------
  private rebuildHash(): void {
    this.head.fill(-1);
    this.hx = this.p.x; this.hz = this.p.z;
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
    const cx = Math.min(GW - 1, Math.max(0, Math.floor((x - this.hx + HALF) / CELL)));
    const cz = Math.min(GW - 1, Math.max(0, Math.floor((z - this.hz + HALF) / CELL)));
    return cz * GW + cx;
  }
  private near(x: number, z: number, r: number, buf = this.qbuf): number {
    const ox = HALF - this.hx, oz = HALF - this.hz;
    const x0 = Math.max(0, Math.floor((x - r + ox) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r + ox) / CELL));
    const z0 = Math.max(0, Math.floor((z - r + oz) / CELL)), z1 = Math.min(GW - 1, Math.floor((z + r + oz) / CELL));
    let n = 0;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      let i = this.head[cz * GW + cx];
      while (i !== -1 && n < POOL) { buf[n++] = i; i = this.next[i]; }
    }
    return n;
  }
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
    let rate: number, w: number[];
    if (this.mode === 'arcade') { rate = D.ARCADE.budget(this.t); w = D.ARCADE.weights(this.t); if (this.boss.active) rate *= 0.35; }
    else { const ph = D.PHASES[this.phase]; rate = ph.budget; w = ph.weights; }
    this.budget = Math.min(this.budget + rate * dt, 14);
    if (this.alive >= D.MISSION.enemyCap) return;
    if (this.nextKind < 0) {
      const tot = w.reduce((s, v) => s + v, 0);
      let r = this.rng() * tot; let k = 0;
      for (; k < w.length - 1; k++) { r -= w[k]; if (r <= 0) break; }
      while (w[k] === 0 && k > 0) k--;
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
    for (let a = 0; a < 12; a++) {
      let side: number;
      if (sidesOnly) side = rng() < 0.5 ? 0 : 1;
      else { const r = rng() * (2 * wX + 2 * wZ); side = r < wX ? 0 : r < 2 * wX ? 1 : r < 2 * wX + wZ ? 2 : 3; }
      let x: number, z: number;
      if (side === 0) { x = p.x + R.minX; z = p.z + R.minZ + rng() * wX; }
      else if (side === 1) { x = p.x + R.maxX; z = p.z + R.minZ + rng() * wX; }
      else if (side === 2) { z = p.z + R.minZ; x = p.x + R.minX + rng() * wZ; }
      else { z = p.z + R.maxZ; x = p.x + R.minX + rng() * wZ; }
      if (!this.world.blocked(x, z, 0.8)) return [x, z];
    }
    const a = rng() * TAU;
    return [p.x + Math.sin(a) * 16, p.z + Math.cos(a) * 16];
  }
  private spawnEnemy(kind: number, x: number, z: number, elite: boolean, minion = false): void {
    const e = this.enemies.find((q) => !q.active && q.dying <= 0);
    if (!e) return;
    const d = D.ENEMIES[kind];
    const hp = d.hp * this.hpMul() * (elite ? D.ELITE.hpMult : 1);
    const dm = this.dmgMul();
    Object.assign(e, {
      active: true, dying: 0, kind, x, z, hp, maxHp: hp, speed: d.speed * (0.92 + this.rng() * 0.16), r: d.radius * (elite ? D.ELITE.scale : 1),
      contact: d.contact * dm, dmg: d.dmg * (elite ? 1.35 : 1) * dm, xp: elite ? D.ELITE.xp : d.xp, elite, minion, flash: 0,
      cd: 1 + this.rng() * 1.5, state: 0, st: 0, face: Math.atan2(this.p.x - x, this.p.z - z), seed: this.rng() * 10, scale: elite ? D.ELITE.scale : 1, mt: 0, mcd: 0,
      kvx: 0, kvz: 0, stun: 0, bladeT: -9, ad: 0, hitP: false, dashHit: -1,
    });
    this.particles.emit(elite ? 14 : 5, x, 0.5, z, elite ? 0xd8a85c : 0x4a5a9a, { speed: 1.5, up: 2.5, life: 0.6, size: 0.12, grav: 1, drag: 2, spread: 0.6 });
  }
  private spawnBoss(hpMul: number): void {
    this.bossSpawned = true;
    const b = this.boss;
    let x = this.p.x, z = this.p.z - 11;
    for (let k = 0; k < 8 && this.world.blocked(x, z, 1.5); k++) { const a = this.rng() * TAU; x = this.p.x + Math.sin(a) * 11; z = this.p.z + Math.cos(a) * 11; }
    const hp = D.BOSS.hp * hpMul;
    Object.assign(b, { active: true, x, z, hp, max: hp, face: 0, state: 'move', st: 0, cd: 2.5, queue: [], flash: 0, phase: 1, cycle: 0, dmgMul: this.dmgMul() });
    this.bossRig.root.visible = true;
    this.hooks.banner('Oni General', this.mode === 'arcade' && this.bossKills > 0 ? 'Bangkit lagi · lebih kuat (×' + hpMul.toFixed(1) + ')' : 'The Broken Warlord', 'boss');
    sfx.roar(); sfx.taiko();
    this.shake = 0.6;
    this.fxRing(x, z, 0xff3b2f, 0.5, 6, 0.8);
    this.particles.emit(30, x, 0.5, z, 0xff5a3a, { speed: 6, up: 4, life: 0.8, size: 0.14 });
  }

  // ---------- musuh ----------
  private updateEnemies(dt: number): void {
    const p = this.p;
    let aiming = 0;
    for (const h of this.hazards) if (h.active && (h.kind === 'aim' || h.kind === 'gust')) aiming++;
    const kd = Math.exp(-7 * dt);
    for (let i = 0; i < POOL; i++) {
      const e = this.enemies[i];
      if (e.dying > 0) e.dying -= dt;
      if (!e.active) continue;
      const dx = p.x - e.x, dz = p.z - e.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d > RECYCLE) {
        if (e.elite || e.minion) { const [x, z] = this.spawnPoint(false); e.x = x; e.z = z; }
        else { e.active = false; this.budget += D.ENEMIES[e.kind].cost * 0.8; }
        continue;
      }
      const ux = dx / d, uz = dz / d;
      let vx = 0, vz = 0;
      e.flash -= dt; e.stun -= dt;
      const k = e.kind;
      if (k <= 1) { vx = ux * e.speed; vz = uz * e.speed; }
      else if (k === 2 || k === 5) {
        e.cd -= dt;
        const far = k === 2 ? 6.5 : 7, close = k === 2 ? 4.2 : 4.6;
        if (e.state === 0) {
          if (d > far) { vx = ux * e.speed; vz = uz * e.speed; }
          else if (d < close) { vx = -ux * e.speed * 0.55; vz = -uz * e.speed * 0.55; } // TUNING: mundur lebih lambat agar bisa dikejar pedang
          else { const s = Math.sin(e.seed) > 0 ? 1 : -1; vx = -uz * e.speed * 0.35 * s; vz = ux * e.speed * 0.35 * s; }
          if (e.cd <= 0 && d < 10 && aiming < 2) {
            aiming++; e.state = 1;
            if (k === 2) { e.st = 0.7; this.addHazard('aim', e.x, e.z, 9, Math.atan2(dx, dz), 0, 0.7, e.dmg, true, i); } // TUNING: bidikan 0,7 dtk
            else { e.st = 0.75; this.addHazard('gust', e.x, e.z, 8, Math.atan2(dx, dz), 0, 0.75, e.dmg * 0.8, false, i); } // TUNING: hembusan 80%
          }
        } else { e.st -= dt; if (e.st <= 0) { e.state = 0; e.cd = (k === 2 ? 4.0 : 4.6) + this.rng() * 1.5; } } // TUNING: jeda tembak v2
      } else if (k === 4) {
        e.cd -= dt;
        if (e.state === 0) {
          vx = ux * e.speed; vz = uz * e.speed;
          if (e.cd <= 0 && d < 6.5 && d > 1.8) { e.state = 1; e.st = 0.7; e.ad = Math.atan2(dx, dz); e.face = e.ad; this.addHazard('ninja', e.x, e.z, 7, e.ad, 0, 0.7, e.dmg, true, i); } // TUNING: ancang-ancang 0,7 dtk
        } else if (e.state === 1) { e.st -= dt; if (e.st <= 0) { e.state = 2; e.st = 0.42; e.hitP = false; } }
        else {
          vx = Math.sin(e.ad) * 16; vz = Math.cos(e.ad) * 16; e.st -= dt;
          if (!e.hitP && d < e.r + 0.55) { e.hitP = true; this.hurtPlayer(e.dmg, true); }
          if (e.st <= 0) { e.state = 0; e.cd = 3.8 + this.rng() * 1.5; }
        }
      } else {
        e.cd -= dt;
        if (e.state === 0) {
          vx = ux * e.speed; vz = uz * e.speed;
          if (e.cd <= 0 && d < 2.4 * e.scale + 0.6) { e.state = 1; e.st = 0.8; this.addHazard('slam', e.x, e.z, 2.3 * e.scale, 0, 0, 0.8, e.dmg, false, i); }
        } else { e.st -= dt; if (e.st <= 0) { e.state = 0; e.cd = 3 + this.rng(); } }
      }
      if (e.stun > 0 && e.state !== 2) { vx *= 0.1; vz *= 0.1; }
      let sx = 0, sz = 0, cnt = 0;
      const nn = this.near(e.x, e.z, e.r + 0.9);
      for (let q = 0; q < nn && cnt < 10; q++) {
        const j = this.qbuf[q]; if (j === i) continue;
        const o = this.enemies[j]; if (!o.active) continue;
        const ox = e.x - o.x, oz = e.z - o.z; const rr = e.r + o.r;
        const d2 = ox * ox + oz * oz;
        if (d2 < rr * rr && d2 > 1e-6) { const dd = Math.sqrt(d2); const push = (rr - dd) / dd; sx += ox * push; sz += oz * push; cnt++; }
      }
      e.kvx *= kd; e.kvz *= kd;
      this.world.resolve(e.x + (vx + e.kvx) * dt + sx * 0.5, e.z + (vz + e.kvz) * dt + sz * 0.5, e.r * 0.8, this.rs);
      e.x = this.rs.x; e.z = this.rs.z;
      const ndx = e.x - p.x, ndz = e.z - p.z; const nd = Math.hypot(ndx, ndz) || 0.001; const minD = e.r + D.PLAYER_BASE.radius;
      if (nd < minD && p.dashT <= 0) { e.x = p.x + (ndx / nd) * minD; e.z = p.z + (ndz / nd) * minD; }
      if (e.state === 0) e.face += angDiff(Math.atan2(dx, dz), e.face) * Math.min(1, dt * 8);
      e.mcd -= dt;
      if (e.mt > 0) {
        e.mt -= dt;
        if (e.mt <= 0) {
          e.mcd = MELEE_CD;
          if (nd < minD + 0.5 && this.hurtPlayer(e.contact, true) && e.active) { const kk = k === 3 ? 3 : 7; e.kvx += (ndx / nd) * kk; e.kvz += (ndz / nd) * kk; }
        }
      } else if (nd < minD + 0.2 && e.mcd <= 0 && e.stun <= 0) e.mt = MELEE_WINDUP[k];
    }
  }

  // ---------- boss ----------
  private updateBoss(dt: number): void {
    const b = this.boss, p = this.p;
    let dx = p.x - b.x, dz = p.z - b.z; let d = Math.hypot(dx, dz) || 0.001;
    if (d > 30) { const a = this.rng() * TAU; b.x = p.x + Math.sin(a) * 12; b.z = p.z + Math.cos(a) * 12; dx = p.x - b.x; dz = p.z - b.z; d = 12; }
    const r = b.hp / b.max;
    b.phase = r > 0.61 ? 1 : r > 0.31 ? 2 : 3;
    b.flash -= dt;
    if (b.state === 'move') {
      const sp = D.BOSS.speed * (b.phase === 3 ? 1.25 : 1);
      if (d > 2.2) { this.world.resolve(b.x + (dx / d) * sp * dt, b.z + (dz / d) * sp * dt, D.BOSS.radius * 0.7, this.rs); b.x = this.rs.x; b.z = this.rs.z; }
      b.face += angDiff(Math.atan2(dx, dz), b.face) * Math.min(1, dt * 4);
      b.cd -= dt;
      if (b.cd <= 0 && d < 7) {
        b.cycle++;
        if (b.phase === 3) b.queue = b.cycle % 2 ? ['bossSlash', 'bossStomp'] : ['bossStomp', 'bossSlash'];
        else b.queue = [b.cycle % 2 ? 'bossSlash' : 'bossStomp'];
        if (b.phase === 2) {
          let minions = 0; for (const e of this.enemies) if (e.active && e.minion) minions++;
          const n = Math.min(D.BOSS.maxMinions - minions, D.BOSS.maxMinions);
          for (let k = 0; k < n; k++) { const a = (k / Math.max(1, n)) * TAU + this.rng(); this.spawnEnemy(0, b.x + Math.cos(a) * 3, b.z + Math.sin(a) * 3, false, true); }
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
      this.hurtPlayer(D.BOSS.contact * b.dmgMul, true);
      const k = (D.BOSS.radius + D.PLAYER_BASE.radius) / d;
      p.x = b.x + dx * k; p.z = b.z + dz * k;
    }
  }
  private bossNextAttack(): void {
    const b = this.boss, p = this.p;
    const kind = b.queue.shift() ?? 'bossSlash';
    const fast = b.phase === 3;
    const dir = Math.atan2(p.x - b.x, p.z - b.z);
    b.face = dir;
    if (kind === 'bossSlash') { const dur = fast ? 0.65 : 0.8; this.addHazard('bossSlash', b.x, b.z, D.BOSS.slashRange, dir, D.BOSS.slashArc, dur, D.BOSS.slashDmg * b.dmgMul, true, -1); b.st = dur; }
    else { const dur = fast ? 0.75 : 1.0; this.addHazard('bossStomp', b.x, b.z, b.phase >= 2 ? 4.6 : 3.4, 0, 0, dur, D.BOSS.stompDmg * b.dmgMul, false, -1); b.st = dur; }
    b.state = 'tele';
  }

  // ---------- katana: kombo 3 tebasan ----------
  private updateKatana(dt: number): void {
    const p = this.p, st = this.st, c = this.char.combo;
    p.atkT -= dt;
    if (p.swingT >= 0) {
      p.swingT += dt;
      const s = p.swingStep;
      if (!p.swingHit && p.swingT >= p.swingDur * c.hitAt[s]) { p.swingHit = true; this.swingHit(s); }
      if (p.swingT >= p.swingDur) p.swingT = -1;
    } else {
      p.comboIdle += dt;
      if (p.comboIdle > 1.1) p.combo = 0;
    }
    if (p.atkT > 0 || p.swingT >= 0 || p.dashT > 0) return;
    const reach = c.range[p.combo] + 0.25;
    let best = -2, bd = 1e9;
    const n = this.near(p.x, p.z, reach + 1.2);
    for (let k = 0; k < n; k++) {
      const i = this.qbuf[k]; const e = this.enemies[i]; if (!e.active) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r;
      if (d <= reach && d < bd) { bd = d; best = i; }
    }
    const b = this.boss;
    if (b.active) { const d = Math.hypot(b.x - p.x, b.z - p.z) - D.BOSS.radius; if (d <= reach && d < bd) { bd = d; best = -1; } }
    if (best === -2) return;
    const [tx, tz] = this.posOf(best);
    const s = p.combo;
    p.swingStep = s; p.swingT = 0; p.swingDur = c.dur[s]; p.swingHit = false; p.comboIdle = 0;
    p.swingDir = Math.atan2(tx - p.x, tz - p.z);
    p.atkT = st.interval * (s === 2 ? 1.3 : 1);
    p.combo = (s + 1) % 3;
    sfx.swing(s, s === 2 || this.char.id === 'bangun');
  }
  private swingHit(s: number): void {
    const p = this.p, c = this.char.combo, b = this.boss;
    const dir = p.swingDir, range = c.range[s], arc = (c.arcDeg[s] * Math.PI) / 180, half = arc / 2, full = arc >= TAU - 0.01;
    const n = this.near(p.x, p.z, range + 1.5);
    const hits: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const i = this.qbuf[k]; const e = this.enemies[i]; if (!e.active) continue;
      const ex = e.x - p.x, ez = e.z - p.z; const d = Math.hypot(ex, ez);
      if (d - e.r > range) continue;
      if (!full && d > e.r + 0.5 && Math.abs(angDiff(Math.atan2(ex, ez), dir)) > half + Math.atan2(e.r, d)) continue;
      hits.push([i, d]);
    }
    if (b.active) {
      const ex = b.x - p.x, ez = b.z - p.z; const d = Math.hypot(ex, ez);
      if (d - D.BOSS.radius <= range && (full || d < D.BOSS.radius + 0.5 || Math.abs(angDiff(Math.atan2(ex, ez), dir)) <= half + Math.atan2(D.BOSS.radius, d))) hits.push([-1, d]);
    }
    hits.sort((a, q) => a[1] - q[1]);
    const fin = s === 2;
    const cap = c.cap[s];
    for (let k = 0; k < Math.min(cap, hits.length); k++) {
      const i = hits[k][0];
      const [hx, hz] = this.posOf(i);
      this.damage(i, this.st.damage, c.mult[s], true, Math.atan2(hx - p.x, hz - p.z), fin ? 8 : 4);
    }
    if (full) this.fxSpin(p.x, p.z, range + 0.3, this.char.trail);
    else this.fxSlash(p.x, p.z, dir, range + 0.3, this.char.trail, fin ? 0.85 : 0.6);
    if (hits.length) { this.hitstop = Math.max(this.hitstop, fin ? 0.075 : 0.035); sfx.impact(fin); }
    if (fin) {
      this.shake = Math.max(this.shake, this.char.id === 'bangun' ? 0.32 : 0.2);
      this.hooks.vibrate(fin ? 18 : 8);
      if (this.char.id === 'bangun') {
        const fx = p.x + Math.sin(dir) * 1.6, fz = p.z + Math.cos(dir) * 1.6;
        this.fireProj(4, p.x, p.z, dir, 13, this.st.damage * 0.7, 8, 0.42, 1.0, 1.5);
        this.fxRing(fx, fz, 0xffb070, 0.3, 2.4, 0.35);
        this.particles.emit(18, fx, 0.15, fz, 0xa08a6a, { speed: 4, up: 3, life: 0.6, size: 0.13, grav: -6, drag: 3, spread: 0.8 });
        this.particles.emit(10, fx, 0.2, fz, 0xffc890, { speed: 6, up: 4, life: 0.4, size: 0.06, dir, cone: 1.6 });
        sfx.slam();
      } else {
        this.particles.emit(16, p.x, 1.0, p.z, this.char.trail, { speed: 7, up: 1, life: 0.35, size: 0.06, grav: -2 });
      }
    }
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
          this.fireProj(0, p.x, p.z, a, s.speed + (L.wind - 1), s.dmg, s.pierce, 1.4, 0.5, 1);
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
        if (this.sak.tick <= 0) { this.sak.tick = s.tick; for (const i of this.nearest(p.x, p.z, s.radius, 60)) this.damage(i, s.dmg, 1, false, 0, 0); }
      } else if (tick('sakura')) { this.cd.sakura = s.cd; this.sak.t = s.dur; this.sak.tick = 0; }
    }
    if (L.thunder > 0 && tick('thunder')) {
      const s = D.thunderStats(L.thunder);
      const targets = this.nearest(p.x, p.z, 10, s.targets);
      if (targets.length) {
        this.cd.thunder = s.cd;
        for (const i of targets) { const [tx, tz] = this.posOf(i); this.fxBolt(tx, tz); this.damage(i, s.dmg, 1, false, 0, 1); }
        sfx.thunder(); this.shake = Math.max(this.shake, 0.15);
      } else this.cd.thunder = 0;
    }
    // jurus khas Bangun: Gempa Bumi
    if (L.quake > 0) {
      const s = D.quakeStats(L.quake);
      if (this.quakeEcho > 0) { this.quakeEcho -= dt; if (this.quakeEcho <= 0) this.quake(s.radius * 1.4, s.dmg * 0.6); }
      if (tick('quake')) {
        if (this.nearest(p.x, p.z, s.radius + 0.5, 1).length) {
          this.cd.quake = s.cd; this.quake(s.radius, s.dmg);
          if (s.double) this.quakeEcho = 0.35;
          if (p.swingT < 0) { p.swingStep = 2; p.swingT = p.swingDur * 0.45; p.swingDur = this.char.combo.dur[2]; p.swingHit = true; }
        } else this.cd.quake = 0.2;
      }
    }
    // jurus khas Asyaa: Lingkar Bilah
    if (L.blades > 0) {
      const s = D.bladeStats(L.blades);
      if (this.blades.t > 0) {
        this.blades.t -= dt; this.blades.ang += dt * 6.5;
        for (let k = 0; k < s.count; k++) {
          const a = this.blades.ang + (k / s.count) * TAU;
          const bx = p.x + Math.sin(a) * s.radius, bz = p.z + Math.cos(a) * s.radius;
          const n = this.near(bx, bz, 1.2);
          for (let q = 0; q < n; q++) {
            const i = this.qbuf[q]; const e = this.enemies[i];
            if (!e.active || this.t - e.bladeT < 0.35) continue;
            if ((e.x - bx) ** 2 + (e.z - bz) ** 2 < (e.r + 0.55) ** 2) { e.bladeT = this.t; this.damage(i, s.dmg, 1, false, a + Math.PI / 2, 2.5); this.particles.emit(3, e.x, 1, e.z, 0xbff4ff, { speed: 5, up: 2, life: 0.25, size: 0.05 }); }
          }
          const b = this.boss;
          if (b.active && this.t - this.blades.bossT >= 0.35 && (b.x - bx) ** 2 + (b.z - bz) ** 2 < (D.BOSS.radius + 0.55) ** 2) { this.blades.bossT = this.t; this.damage(-1, s.dmg, 1, false, 0, 0); }
        }
      } else if (tick('blades')) { this.cd.blades = s.cd; this.blades.t = s.dur; sfx.wind(); }
    }
  }
  private quake(radius: number, dmg: number): void {
    const p = this.p;
    for (const i of this.nearest(p.x, p.z, radius, 80)) { const [x, z] = this.posOf(i); this.damage(i, dmg, 1, false, Math.atan2(x - p.x, z - p.z), 10); }
    this.fxRing(p.x, p.z, 0xffb070, 0.4, radius, 0.4);
    this.fxRing(p.x, p.z, 0xa08a6a, 0.2, radius * 0.7, 0.5);
    this.particles.emit(26, p.x, 0.15, p.z, 0xa08a6a, { speed: radius * 2.2, up: 3, life: 0.7, size: 0.14, grav: -6, drag: 3, spread: 1 });
    this.particles.emit(14, p.x, 0.2, p.z, 0xffa040, { speed: radius * 3, up: 5, life: 0.45, size: 0.06 });
    this.shake = Math.max(this.shake, 0.38); this.hitstop = Math.max(this.hitstop, 0.05);
    sfx.slam(); this.hooks.vibrate(25);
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
      if (pr.life <= 0) { pr.active = false; continue; }
      if (pr.kind === 4 && Math.random() < 0.5) this.particles.emit(1, pr.x, 0.1, pr.z, 0xa08a6a, { speed: 1, up: 2, life: 0.4, size: 0.12, grav: -4 });
      const n = this.near(pr.x, pr.z, pr.r + 1);
      const dir = Math.atan2(pr.vx, pr.vz);
      for (let k = 0; k < n && pr.active; k++) {
        const i = this.qbuf[k]; const e = this.enemies[i];
        if (!e.active || pr.hits.includes(i)) continue;
        if ((e.x - pr.x) ** 2 + (e.z - pr.z) ** 2 < (pr.r + e.r) ** 2) {
          pr.hits.push(i); this.damage(i, pr.dmg, 1, pr.kind === 4, dir, pr.kind === 4 ? 6 : 2);
          if (--pr.pierce <= 0) pr.active = false;
        }
      }
      const b = this.boss;
      if (pr.active && b.active && !pr.hits.includes(-1) && (b.x - pr.x) ** 2 + (b.z - pr.z) ** 2 < (pr.r + D.BOSS.radius) ** 2) {
        pr.hits.push(-1); this.damage(-1, pr.dmg, 1, false, dir, 0);
        if (--pr.pierce <= 0) pr.active = false;
      }
    }
  }
  private updateShots(dt: number): void {
    const p = this.p;
    for (const a of this.shots) {
      if (!a.active) continue;
      a.x += a.vx * dt; a.z += a.vz * dt; a.life -= dt;
      if (a.life <= 0) { a.active = false; continue; }
      if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 < (a.r + 0.3) ** 2) { a.active = false; this.hurtPlayer(a.dmg, a.parry); }
    }
  }

  private addHazard(kind: HazKind, x: number, z: number, r: number, dir: number, arc: number, dur: number, dmg: number, parry: boolean, owner: number): void {
    const h = this.hazards.find((q) => !q.active);
    if (!h) return;
    Object.assign(h, { active: true, kind, x, z, r, dir, arc, t: 0, dur, dmg, parry, inside: false, owner });
    const line = kind === 'aim' || kind === 'ninja' || kind === 'gust', sector = kind === 'bossSlash';
    h.ring.geometry = line ? this.geo.lineRing : sector ? this.geo.sectorRing : this.geo.circleRing;
    h.fill.geometry = line ? this.geo.line : sector ? this.geo.sector : this.geo.circle;
    const c = parry ? COL_GOLD : COL_RED;
    h.ringMat.color.setHex(c); h.fillMat.color.setHex(c);
    h.group.position.set(x, 0, z);
    h.group.rotation.y = dir;
    const wx = kind === 'gust' ? 6 : kind === 'ninja' ? 2 : 1;
    h.ring.scale.set(line ? wx : r, 1, r);
    h.fill.scale.set(line ? wx : 0, 1, 0);
    h.group.visible = true;
    if (!this.hintTele && (kind === 'slam' || kind === 'aim')) {
      this.hintTele = true;
      this.hooks.toast(kind === 'slam' ? 'Lingkaran MERAH: wajib menghindar (pakai DASH!). Garis/area EMAS berkedip: bisa ditangkis Zanshin.' : 'Garis EMAS berkedip = serangan yang bisa ditangkis Zanshin. MERAH = wajib menghindar.');
    }
  }
  private playerInside(h: Hazard): boolean {
    const p = this.p; const dx = p.x - h.x, dz = p.z - h.z; const d = Math.hypot(dx, dz);
    if (h.kind === 'aim' || h.kind === 'ninja' || h.kind === 'gust') return false;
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
        if (h.kind === 'aim' || h.kind === 'gust') { h.x = o.x; h.z = o.z; h.group.position.set(o.x, 0, o.z); }
      } else if (!this.boss.active) { h.active = false; h.group.visible = false; continue; }
      h.t += dt;
      const k = Math.min(1, h.t / h.dur);
      const line = h.kind === 'aim' || h.kind === 'ninja' || h.kind === 'gust';
      if (line) h.fill.scale.set(h.ring.scale.x, 1, h.r * k); else h.fill.scale.set(h.r * k, 1, h.r * k);
      h.ringMat.opacity = h.parry ? (Math.sin(h.t * 30) > 0 ? 0.95 : 0.35) : 0.85;
      if (this.playerInside(h)) h.inside = true;
      if (h.t < h.dur) continue;
      h.active = false; h.group.visible = false;
      if (h.kind === 'aim' || h.kind === 'gust') {
        const o = this.enemies[h.owner];
        const a = this.shots.find((q) => !q.active);
        const gust = h.kind === 'gust', sp = gust ? 6.5 : 6.5; // TUNING: panah 6,5 u/dtk
        if (a) { Object.assign(a, { active: true, kind: gust ? 1 : 0, x: o.x + Math.sin(h.dir) * 0.5, z: o.z + Math.cos(h.dir) * 0.5, vx: Math.sin(h.dir) * sp, vz: Math.cos(h.dir) * sp, dmg: h.dmg, life: gust ? 1.5 : 1.6, r: gust ? 0.85 : 0.22, parry: !gust }); gust ? sfx.wind() : sfx.arrow(); }
        continue;
      }
      if (h.kind === 'ninja') continue;
      const hit = this.playerInside(h);
      if (h.kind === 'slam' || h.kind === 'bossStomp') {
        this.fxRing(h.x, h.z, h.kind === 'bossStomp' ? 0xff6a3a : 0xff3b2f, h.r * 0.4, h.r, 0.35);
        this.particles.emit(h.kind === 'bossStomp' ? 24 : 10, h.x, 0.1, h.z, 0x8a7a6a, { speed: h.r * 2, up: 2.5, life: 0.5, size: 0.12, grav: -6, drag: 3 });
        sfx.slam(); this.shake = Math.max(this.shake, h.kind === 'bossStomp' ? 0.5 : 0.22);
      } else { this.fxSlash(h.x, h.z, h.dir, h.r, 0xffd27a, 0.9); sfx.slash(); }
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
      if (d2 > 46 * 46) { o.active = false; continue; }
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
      const d2 = (h.x - p.x) ** 2 + (h.z - p.z) ** 2;
      if (d2 > 46 * 46) { h.active = false; continue; }
      if (d2 < 0.9) {
        h.active = false;
        const v = Math.min(D.HEAL.amount, p.maxHp - p.hp); p.hp += v;
        this.hooks.popup(p.x, 2.4, p.z, '+' + Math.round(v) + ' HP', 'heal'); sfx.level();
        this.particles.emit(10, p.x, 1, p.z, 0x8affa0, { speed: 2, up: 3, life: 0.6, size: 0.07, grav: 1 });
      }
    }
  }
  private dropOrb(x: number, z: number, v: number): void {
    const o = this.orbs.find((q) => !q.active);
    if (o) { Object.assign(o, { active: true, x, z, v, fly: false, sp: 2 }); return; }
    let best: Orb | null = null, bd = 1e9;
    for (const q of this.orbs) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = q; } }
    if (best) best.v += v;
  }
  private gainXp(v: number): void {
    const p = this.p;
    p.xp += v;
    while (p.xp >= p.need) { p.xp -= p.need; p.level++; p.need = D.xpRequired(p.level); this.pending++; p.hp = Math.min(p.maxHp, p.hp + D.HEAL.perLevel); }
  }
  private addFocus(v: number): void {
    const before = this.p.focus;
    this.p.focus = Math.min(D.FOCUS.max, this.p.focus + v);
    if (before < D.FOCUS.max && this.p.focus >= D.FOCUS.max && this.hintFocus) sfx.ready();
  }

  // ---------- damage ----------
  private damage(i: number, base: number, mult: number, katana: boolean, dir: number, kb = 2): void {
    const bonus = this.st.globalBonus + (katana ? this.st.katanaBonus : 0);
    const crit = this.rng() < this.st.crit;
    const dmg = Math.max(1, Math.round(base * (1 + bonus) * mult * (crit ? this.st.critMult : 1)));
    const now = this.t;
    this.combo++; this.comboT = 2.5; if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    if (i === -1) {
      const b = this.boss; if (!b.active) return;
      b.hp -= dmg; b.flash = 0.08;
      if (crit || now - this.lastPop > 0.08) { this.lastPop = now; this.hooks.popup(b.x, 4.6, b.z, String(dmg), crit ? 'crit' : 'dmg'); }
      if (katana) this.particles.emit(crit ? 8 : 4, b.x - Math.sin(dir) * 1.0, 2.2, b.z - Math.cos(dir) * 1.0, crit ? 0xffd27a : 0xffe0b0, { speed: 6, up: 3, life: 0.3, size: 0.06, dir, cone: 2 });
      sfx.hit();
      if (b.hp <= 0) this.killBoss();
      return;
    }
    const e = this.enemies[i]; if (!e.active) return;
    e.hp -= dmg; e.flash = 0.1;
    if (kb > 0) {
      const res = e.kind === 3 ? 0.35 : e.elite ? 0.3 : 1;
      e.kvx += Math.sin(dir) * kb * res; e.kvz += Math.cos(dir) * kb * res;
      if (katana) e.stun = Math.max(e.stun, 0.16);
    }
    if (crit || now - this.lastPop > 0.05) { this.lastPop = now; this.hooks.popup(e.x, 1.9 * e.scale, e.z, String(dmg), crit ? 'crit' : 'dmg'); }
    if (katana) this.particles.emit(crit ? 7 : 4, e.x, 1.0 * e.scale, e.z, crit ? 0xffd27a : this.char.trail, { speed: 6, up: 3, life: 0.28, size: 0.055, dir, cone: 1.8, spread: 0.3 });
    sfx.hit();
    if (e.hp <= 0) this.killEnemy(i, dir);
  }
  private killEnemy(i: number, dir = 0): void {
    const e = this.enemies[i];
    e.active = false; e.dying = 0.45;
    e.kvx = Math.sin(dir) * 3; e.kvz = Math.cos(dir) * 3;
    this.kills++;
    this.dropOrb(e.x, e.z, e.xp);
    if (e.elite || this.rng() < D.HEAL.chance) { const h = this.heals.find((q) => !q.active); if (h) { h.active = true; h.x = e.x + 0.4; h.z = e.z; } }
    this.addFocus(D.FOCUS.perKill);
    this.particles.emit(e.kind === 3 ? 14 : 8, e.x, 0.9 * e.scale, e.z, KIND_MIST[e.kind], { speed: 1.6, up: 2.2, life: 0.8, size: 0.13 * e.scale, grav: 1.5, drag: 2.5, spread: 0.6 });
    if (this.mode === 'arcade') this.score += Math.round(D.ARCADE.score.kill * (1 + Math.min(this.combo, 100) / 100) + (e.elite ? D.ARCADE.score.elite : 0));
    this.streak++;
    const sk = D.STREAKS[this.streakIdx];
    if (sk && this.streak >= sk[0]) { this.streakIdx++; this.hooks.streak(sk[1] + ' · ' + sk[0]); sfx.streak(); }
    sfx.kill();
    if (e.elite) { this.eliteKilled = true; this.hooks.toast('Elite ditaklukkan! Evolusi kini bisa muncul.'); this.fxRing(e.x, e.z, 0xd8a85c, 0.5, 4, 0.6); sfx.taiko(); this.particles.emit(24, e.x, 1, e.z, 0xffd27a, { speed: 6, up: 5, life: 0.7, size: 0.08 }); }
  }
  private killBoss(): void {
    const b = this.boss;
    b.active = false; this.bossKills++;
    if (this.mode === 'story') this.bossDead = true;
    this.bossRig.root.visible = false;
    for (let k = 0; k < 6; k++) this.fxPuff(b.x + (this.rng() - 0.5) * 3, b.z + (this.rng() - 0.5) * 3, 0xff6a3a, 2.2);
    this.fxRing(b.x, b.z, 0xffd27a, 1, 12, 1.2);
    this.particles.emit(60, b.x, 1.5, b.z, 0xff8a3a, { speed: 9, up: 6, life: 1.0, size: 0.12 });
    this.shake = 0.8; this.hitstop = 0.35;
    sfx.roar(); sfx.parry();
    for (const e of this.enemies) if (e.active && e.minion) this.killEnemy(this.enemies.indexOf(e));
    if (this.mode === 'arcade') { this.score += Math.round(D.ARCADE.score.boss * this.bossKills); this.hooks.banner('Oni General tumbang!', '+' + D.ARCADE.score.boss * this.bossKills + ' skor · ia akan kembali lebih kuat', 'dawn'); this.nextBoss = this.t + D.ARCADE.bossEvery; }
    else if (this.t < D.MISSION.dawn) this.hooks.banner('Oni General tumbang!', 'Bertahanlah hingga fajar — ' + fmt(D.MISSION.dawn - this.t), 'dawn');
  }

  hurtPlayer(amount: number, parryable: boolean): boolean {
    const p = this.p;
    if (this.ending) return false;
    if (p.zT > 0 && parryable && !p.zParried) { this.parry(); return true; }
    if (p.inv > 0) return false;
    const dmg = Math.max(1, Math.round(amount * (1 - this.st.dr)));
    p.hp -= dmg; p.inv = D.PLAYER_BASE.iframes; p.hurtT = 0.22;
    this.hooks.flash('hurt'); this.hooks.vibrate(35); sfx.hurt();
    this.hooks.popup(p.x, 2.3, p.z, '-' + dmg, 'hurt');
    this.particles.emit(8, p.x, 1.1, p.z, 0xff3b2f, { speed: 4, up: 3, life: 0.35, size: 0.06 });
    this.shake = Math.max(this.shake, 0.2);
    this.streak = 0; this.streakIdx = 0;
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.startEnding(false, this.char.name + ' gugur di tengah kegelapan'); }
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
    this.particles.emit(30, p.x, 1.2, p.z, 0xffd27a, { speed: 9, up: 3, life: 0.45, size: 0.07 });
    this.zanshinBurst(D.FOCUS.parryMult, D.FOCUS.parryRadius, true);
  }
  private zanshinBurst(mult: number, radius: number, parried: boolean): void {
    const p = this.p;
    const n = this.near(p.x, p.z, radius + 1, this.qbuf2);
    const list: number[] = [];
    for (let k = 0; k < n; k++) { const i = this.qbuf2[k]; const e = this.enemies[i]; if (e.active && Math.hypot(e.x - p.x, e.z - p.z) - e.r <= radius) list.push(i); }
    for (const i of list) { const e = this.enemies[i]; this.damage(i, this.st.damage, mult, true, Math.atan2(e.x - p.x, e.z - p.z), 9); }
    const b = this.boss;
    if (b.active && Math.hypot(b.x - p.x, b.z - p.z) - D.BOSS.radius <= radius) this.damage(-1, this.st.damage, mult, true, 0, 0);
    this.fxRing(p.x, p.z, parried ? 0xffd27a : 0x9dd9dc, 0.4, radius, 0.4);
    this.fxRing(p.x, p.z, 0xffffff, 0.2, radius * 0.7, 0.3);
    this.fxSpin(p.x, p.z, radius, 0xffffff);
    this.p.swingStep = 2; this.p.swingT = 0; this.p.swingDur = this.char.combo.dur[2]; this.p.swingHit = true;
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
      if (u.char && u.char !== this.char.id) continue;
      if (u.kind === 'evolution') { if (L.moon === 0 && L.crescent >= 5 && L.focus >= 3 && this.eliteKilled) pool.push(u); continue; }
      if (u.id === 'crescent' && L.moon > 0) continue;
      if (L[u.id] >= u.max) continue;
      if (u.kind === 'technique' && L[u.id] === 0 && activeOwned >= D.MAX_ACTIVE) continue;
      pool.push(u);
    }
    const out: Choice[] = [];
    const wt = (u: D.UpDef) => u.weight * (L[u.id] > 0 ? 1.3 : 1) * (u.kind === 'signature' && L[u.id] === 0 && this.p.level >= 3 ? 1.6 : 1);
    while (out.length < 3 && pool.length) {
      const tot = pool.reduce((s, u) => s + wt(u), 0);
      let r = this.rng() * tot; let k = 0;
      for (; k < pool.length - 1; k++) { r -= wt(pool[k]); if (r <= 0) break; }
      const u = pool.splice(k, 1)[0];
      out.push({ id: u.id, name: u.name, icon: u.icon, kind: u.kind === 'technique' ? 'Teknik' : u.kind === 'passive' ? 'Pasif' : u.kind === 'signature' ? 'Jurus Khas' : 'Evolusi', level: L[u.id] + 1, desc: u.lv[L[u.id]] });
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
      if (id === 'moon') { this.hooks.toast('Crescent Slash berevolusi menjadi Moon Severance!'); sfx.taiko(); }
    }
    this.pending = Math.max(0, this.pending - 1);
  }

  // ---------- akhir ----------
  private startEnding(win: boolean, reason: string): void {
    this.ending = { win, reason, t: 0, done: false };
    this.p.zT = 0; this.zRing.visible = false;
    for (const h of this.hazards) { h.active = false; h.group.visible = false; }
    if (win) { sfx.victory(); this.hooks.banner('Fajar Telah Tiba', 'Kegelapan di ' + this.world.biome.name + ' sirna', 'dawn'); }
    else sfx.defeat();
  }
  private updateEnding(dt: number): void {
    const e = this.ending; if (!e) return;
    e.t += dt;
    if (e.win) {
      this.dawnK = Math.min(1, this.dawnK + dt * 0.4);
      let n = 0;
      for (const en of this.enemies) if (en.active && n < 8) { en.active = false; en.dying = 0.45; n++; this.particles.emit(6, en.x, 1, en.z, 0xffd8a0, { speed: 1.5, up: 2, life: 0.8, size: 0.12, grav: 1 }); }
      for (const a of this.shots) a.active = false;
    }
    if (!e.done && e.t > (e.win ? 3.2 : 1.8)) { e.done = true; this.hooks.end(); }
  }
  summary(): Summary {
    const e = this.ending;
    const build = D.UPGRADES.filter((u) => this.levels[u.id] > 0).map((u) => ({ name: u.name, icon: u.icon, level: this.levels[u.id] }));
    return { win: !!e?.win, reason: e?.reason ?? 'Menyerah', time: this.t, kills: this.kills, level: this.p.level, build, bossDead: this.bossDead, bossKills: this.bossKills, runId: this.runId, bonusCoins: this.bonusCoins, parries: this.parries,
      mode: this.mode, char: this.char.id, map: this.map, score: this.score, bestCombo: this.bestCombo, evo: (this.levels.moon ?? 0) > 0 };
  }
  surrender(): void { if (!this.ending) this.ending = { win: false, reason: 'Kamu mundur dari medan tempur', t: 99, done: true }; }

  hud() {
    const p = this.p, b = this.boss;
    const arcade = this.mode === 'arcade';
    const over = !arcade && this.t > D.MISSION.dawn;
    return {
      hp: p.hp, maxHp: p.maxHp, xp: p.xp, need: p.need, level: p.level, kills: this.kills, focus: p.focus, zActive: p.zT > 0,
      time: arcade ? fmt(this.t) : over ? '+' + fmt(this.t - D.MISSION.dawn) : fmt(D.MISSION.dawn - this.t), over, arcade,
      phase: arcade ? 'Gelombang ' + Math.max(1, this.wave) : this.phase >= 0 ? D.PHASES[this.phase].name : '',
      boss: b.active ? Math.max(0, b.hp / b.max) : -1, bossPhase: b.phase,
      score: this.score, combo: this.combo, comboT: this.comboT, dash: p.dashCd <= 0 ? 1 : 1 - p.dashCd / this.st.dashCd,
    };
  }

  // ---------- minimap ----------
  drawMinimap(ctx: CanvasRenderingContext2D, S: number, R = 28): void {
    const p = this.p, c = S / 2, k = (S / 2 - 3) / R;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, c - 1, 0, TAU); ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(8,12,20,0.72)'; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(200,210,230,0.13)';
    this.world.nearCols(p.x, p.z, R, (x, z, r) => { ctx.beginPath(); ctx.arc(c + (x - p.x) * k, c + (z - p.z) * k, Math.max(1, r * k), 0, TAU); ctx.fill(); });
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, (R / 2) * k, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(157,217,220,0.75)';
    for (const o of this.orbs) { if (!o.active || o.v < 3) continue; const x = (o.x - p.x) * k, z = (o.z - p.z) * k; if (x * x + z * z < c * c) ctx.fillRect(c + x - 1, c + z - 1, 2, 2); }
    ctx.fillStyle = '#8affa0';
    for (const h of this.heals) { if (!h.active) continue; const x = (h.x - p.x) * k, z = (h.z - p.z) * k; if (x * x + z * z < c * c) { ctx.beginPath(); ctx.arc(c + x, c + z, 3, 0, TAU); ctx.fill(); } }
    ctx.fillStyle = '#ff4a3d';
    const edge = (x: number, z: number, lim: number): [number, number] => { const l = Math.hypot(x, z); return l > lim ? [(x / l) * lim, (z / l) * lim] : [x, z]; };
    for (const e of this.enemies) { if (!e.active || e.elite) continue; const x = (e.x - p.x) * k, z = (e.z - p.z) * k; if (x * x + z * z < c * c) ctx.fillRect(c + x - 1.2, c + z - 1.2, 2.4, 2.4); }
    ctx.fillStyle = '#ffd27a';
    for (const e of this.enemies) { if (!e.active || !e.elite) continue; const [x, z] = edge((e.x - p.x) * k, (e.z - p.z) * k, c - 5); ctx.beginPath(); ctx.arc(c + x, c + z, 3.6, 0, TAU); ctx.fill(); }
    const b = this.boss;
    if (b.active) {
      const [x, z] = edge((b.x - p.x) * k, (b.z - p.z) * k, c - 7);
      ctx.fillStyle = '#ff2a1a'; ctx.beginPath(); ctx.arc(c + x, c + z, 5.5 + Math.sin(this.vt * 8), 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.translate(c, c); ctx.rotate(-p.face + Math.PI);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = this.char.id === 'asyaa' ? '#9dd9dc' : '#ffc890'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(216,168,92,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c, c - 1.5, 0, TAU); ctx.stroke();
  }

  // ---------- VFX ----------
  private fx(arr: Fx[], x: number, y: number, z: number, color: number, s0: number, s1: number, dur: number, rotY = 0, o0 = 1): Fx {
    const f = arr.find((q) => !q.active) ?? arr[0];
    f.active = true; f.t = 0; f.dur = dur; f.s0 = s0; f.s1 = s1; f.o0 = o0;
    f.mat.color.setHex(color); f.mat.opacity = o0;
    f.mesh.position.set(x, y, z); f.mesh.rotation.set(0, rotY, 0); f.mesh.scale.setScalar(s0);
    f.mesh.visible = true;
    return f;
  }
  private fxSlash(x: number, z: number, dir: number, r: number, color: number, o = 0.6): void { this.fx(this.slashFx, x, 0.25, z, color, r * 0.9, r * 1.05, 0.2, dir, o); }
  private fxSpin(x: number, z: number, r: number, color: number): void { this.fx(this.spinFx, x, 0.3, z, color, r * 0.6, r * 1.05, 0.26, 0, 0.7); }
  private fxRing(x: number, z: number, color: number, s0: number, s1: number, dur: number): void { this.fx(this.ringFx, x, 0.12, z, color, s0, s1, dur, 0, 0.95); }
  private fxBolt(x: number, z: number): void { this.fx(this.boltFx, x, 0, z, 0xe8f4ff, 1, 1.3, 0.22, 0, 1); this.fxRing(x, z, 0x9dd9dc, 0.2, 1.4, 0.25); this.particles.emit(8, x, 0.3, z, 0xcfe8ff, { speed: 5, up: 4, life: 0.3, size: 0.05 }); }
  private fxPuff(x: number, z: number, color: number, s: number): void { this.fx(this.puffFx, x, 0.6, z, color, 0.4 * s, 1.3 * s, 0.35, Math.random() * 6, 0.7); }

  // ---------- render ----------
  render(dt: number, renderer: THREE.WebGLRenderer, composer?: { render(dt?: number): void }): void {
    this.vt += dt;
    const vt = this.vt, p = this.p, rig = this.rig;
    const title = this.titleMode;
    this.world.update(dt, title ? 0 : p.x, title ? 0 : p.z);
    this.particles.update(dt);

    // pemain
    let swing = -1, step = 0;
    if (title) {
      const cyc = 3.2, tt = vt % cyc;
      const c = this.char.combo;
      const starts = [0.4, 0.4 + c.dur[0] + 0.25, 0.4 + c.dur[0] + c.dur[1] + 0.5];
      for (let s = 0; s < 3; s++) if (tt >= starts[s] && tt < starts[s] + c.dur[s]) { swing = (tt - starts[s]) / c.dur[s]; step = s; }
      rig.root.position.set(0, 0, 0);
      rig.root.rotation.y = this.menuView === 'title' ? Math.PI * 0.15 : 0;
    } else {
      rig.root.position.set(p.x, 0, p.z);
      if (p.swingT >= 0) { swing = Math.min(1, p.swingT / p.swingDur); step = p.swingStep; }
      const faceDir = swing >= 0 && p.dashT <= 0 ? p.swingDir : p.face;
      rig.root.rotation.y += angDiff(faceDir, rig.root.rotation.y) * Math.min(1, dt * 20);
    }
    rig.light.intensity = (title ? (this.menuView === 'char' ? 4 : 10) : 26) * (this.map === 'snow' ? 0.35 : 1);
    animate(rig, { t: vt, dt, run: title ? 0 : p.run, swing, step, dash: !title && p.dashT > 0 ? 1 : 0, hurt: !title && p.hurtT > 0 ? p.hurtT / 0.22 : 0 });
    const hurt = !title && p.hurtT > 0;
    rig.mat.emissive.setHex(hurt ? 0x8a1010 : !title && p.zT > 0 ? 0x6a5020 : 0x000000);
    rig.body.visible = title || !(p.inv > 0 && !hurt && p.dashT <= 0 && Math.floor(vt * 20) % 2 === 0);
    if (!title && this.ending && !this.ending.win) { rig.root.rotation.z = Math.min(1.4, this.ending.t * 2.2); } else rig.root.rotation.z = 0;
    rig.root.updateMatrixWorld(true);
    // jejak pedang
    const c = this.char.combo;
    const hitAt = swing >= 0 ? c.hitAt[step] : 0;
    const trailOn = swing >= hitAt * 0.5 && swing <= Math.min(1, hitAt + 0.45);
    const t0 = this.trails[0], t1 = this.trails[1];
    t0.on = trailOn && (rig.char === 'bangun' || step !== 1);
    t1.on = trailOn && rig.char === 'asyaa' && step !== 0;
    t0.update(dt, rig.tipR.getWorldPosition(this.v1), rig.baseR.getWorldPosition(this.v2));
    if (rig.tipL && rig.baseL) t1.update(dt, rig.tipL.getWorldPosition(this.v1), rig.baseL.getWorldPosition(this.v2)); else t1.clear();
    if (p.zT > 0 && !title) { this.zRing.visible = true; this.zRing.position.set(p.x, 0.1, p.z); const k = 1 - p.zT / D.FOCUS.window; this.zRing.scale.setScalar(1.6 - k * 0.8); this.zRingMat.opacity = 0.6 + Math.sin(vt * 40) * 0.3; }
    const dm = this.dashRing.material as THREE.MeshBasicMaterial;
    if (!title && p.dashT > 0) { this.dashRing.position.set(p.x, 0.08, p.z); this.dashRing.scale.setScalar(1 + (0.2 - p.dashT) * 6); dm.opacity = p.dashT * 3; } else dm.opacity = 0;

    // musuh
    const counts = [0, 0, 0, 0, 0, 0];
    const d = this.dummy;
    for (const e of this.enemies) {
      const dying = !e.active && e.dying > 0;
      if (!e.active && !dying) continue;
      const k = e.kind, idx = counts[k]++;
      let y = 0, sy = 1, lean = 0, sxz = 1;
      if (dying) {
        const q = 1 - e.dying / 0.45;
        e.x += e.kvx * dt; e.z += e.kvz * dt; e.kvx *= 0.9; e.kvz *= 0.9;
        lean = -0.9 * q; sy = 1 - q * 0.85; sxz = 1 + q * 0.25; y = -q * 0.3;
      } else {
        if (k === 1) y = 0.15 + Math.sin(vt * 4 + e.seed) * 0.12;
        else if (e.state === 1) { if (k === 3) { const q = 1 - e.st / 0.8; sy = 1 + q * 0.18; lean = -q * 0.35; } else lean = -0.18; }
        else if (k === 4 && e.state === 2) lean = 0.6;
        else y = Math.abs(Math.sin(vt * 9 + e.seed)) * 0.06;
        if (e.mt > 0) { lean = 0.35; sy = 1.06; }
        if (e.stun > 0) lean = -0.45 * (e.stun / 0.16);
      }
      d.position.set(e.x, y, e.z);
      d.rotation.set(lean, e.face, 0, 'YXZ');
      d.scale.set(e.scale * sxz, e.scale * sy, e.scale * sxz);
      d.updateMatrix();
      this.eBody[k].setMatrixAt(idx, d.matrix);
      this.eGlow[k].setMatrixAt(idx, d.matrix);
      if (dying) { const q = e.dying / 0.45; this.col.setRGB(0.3 + q * 4, 0.3 + q * 4, 0.35 + q * 4.5); }
      else if (e.flash > 0) this.col.setRGB(5, 5, 5); else if (e.elite) this.col.setRGB(1.9, 1.45, 0.6); else this.col.setRGB(1, 1, 1);
      this.eBody[k].setColorAt(idx, this.col);
      if (dying) this.col.setRGB(e.dying * 2, e.dying * 2, e.dying * 2);
      else if (e.flash > 0) this.col.setRGB(3, 3, 3); else if (e.elite) this.col.setRGB(1.6, 1.4, 0.8); else this.col.setRGB(1, 1, 1);
      this.eGlow[k].setColorAt(idx, this.col);
    }
    for (let k = 0; k < 6; k++) for (const im of [this.eBody[k], this.eGlow[k]]) {
      im.count = counts[k]; im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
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
      if (Math.random() < 0.3) this.particles.emit(1, b.x + (Math.random() - 0.5) * 2, 3 + Math.random(), b.z + (Math.random() - 0.5) * 2, 0xff5a2a, { speed: 0.3, up: 1.5, life: 0.8, size: 0.06, grav: 1 });
    }

    // proyektil
    const pc = [0, 0, 0, 0, 0];
    for (const pr of this.projs) {
      if (!pr.active) continue;
      const idx = pc[pr.kind]++;
      if (idx >= 80) continue;
      d.position.set(pr.x, pr.kind === 1 ? 0.9 : pr.kind === 4 ? 0.3 : 0.8, pr.z);
      d.rotation.set(0, Math.atan2(pr.vx, pr.vz), 0);
      const s = pr.kind >= 2 ? pr.scale : 1;
      d.scale.set(s, 1, s);
      d.updateMatrix();
      this.projMesh[pr.kind].setMatrixAt(idx, d.matrix);
    }
    for (let k = 0; k < 5; k++) { this.projMesh[k].count = Math.min(80, pc[k]); this.projMesh[k].instanceMatrix.needsUpdate = true; }
    const sc = [0, 0];
    for (const a of this.shots) {
      if (!a.active) continue;
      const idx = sc[a.kind]++;
      d.position.set(a.x, a.kind ? 0.7 : 1.0, a.z); d.rotation.set(0, Math.atan2(a.vx, a.vz), 0); d.scale.setScalar(a.kind ? 1 + Math.sin(vt * 20) * 0.08 : 1); d.updateMatrix();
      this.shotMesh[a.kind].setMatrixAt(idx, d.matrix);
    }
    for (let k = 0; k < 2; k++) { this.shotMesh[k].count = sc[k]; this.shotMesh[k].instanceMatrix.needsUpdate = true; }
    let oc = 0;
    for (const o of this.orbs) {
      if (!o.active) continue;
      const s = o.v >= 6 ? 1.8 : o.v >= 3 ? 1.35 : 1;
      d.position.set(o.x, 0.45 + Math.sin(vt * 3 + o.x) * 0.1, o.z); d.rotation.set(0, vt * 2 + o.z, 0); d.scale.setScalar(s); d.updateMatrix();
      this.orbMesh.setMatrixAt(oc, d.matrix);
      this.orbMesh.setColorAt(oc, this.col.set(o.v >= 6 ? 0xffd27a : o.v >= 3 ? 0xb8f0ff : 0x7fd6dc));
      oc++;
    }
    this.orbMesh.count = oc; this.orbMesh.instanceMatrix.needsUpdate = true;
    if (this.orbMesh.instanceColor) this.orbMesh.instanceColor.needsUpdate = true;
    let hc = 0;
    for (const h of this.heals) {
      if (!h.active) continue;
      d.position.set(h.x, 0.55 + Math.sin(vt * 3) * 0.1, h.z); d.rotation.set(0, vt * 1.5, 0); d.scale.setScalar(1.2); d.updateMatrix();
      this.healMesh.setMatrixAt(hc++, d.matrix);
    }
    this.healMesh.count = hc; this.healMesh.instanceMatrix.needsUpdate = true;
    // bilah roh
    let bc = 0;
    if (!title && this.blades.t > 0 && this.levels.blades > 0) {
      const s = D.bladeStats(this.levels.blades);
      for (let k = 0; k < s.count; k++) {
        const a = this.blades.ang + (k / s.count) * TAU;
        d.position.set(p.x + Math.sin(a) * s.radius, 0.9, p.z + Math.cos(a) * s.radius); d.rotation.set(0, a + Math.PI / 2, 0); d.scale.setScalar(Math.min(1, this.blades.t * 4)); d.updateMatrix();
        this.bladeMesh.setMatrixAt(bc++, d.matrix);
      }
    }
    this.bladeMesh.count = bc; this.bladeMesh.instanceMatrix.needsUpdate = true;

    if (this.sak.t > 0 && !title) {
      const r = D.sakuraStats(this.levels.sakura).radius;
      this.sakuraGroup.visible = true;
      this.sakuraGroup.position.set(p.x, 0, p.z);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU + vt * 3; const rr = r * (0.35 + ((i * 37) % 10) / 15);
        d.position.set(Math.cos(a) * rr, 0.4 + ((i * 13) % 7) * 0.12, Math.sin(a) * rr);
        d.rotation.set(vt * 5 + i, a, vt * 3); d.scale.setScalar(1); d.updateMatrix();
        this.sakuraPetals.setMatrixAt(i, d.matrix);
      }
      this.sakuraPetals.instanceMatrix.needsUpdate = true;
      (this.sakuraGroup.children[0] as THREE.Mesh).scale.set(r, 1, r);
    } else this.sakuraGroup.visible = false;

    for (const arr of [this.slashFx, this.spinFx, this.ringFx, this.boltFx, this.puffFx]) {
      for (const f of arr) {
        if (!f.active) continue;
        f.t += dt;
        const k = f.t / f.dur;
        if (k >= 1) { f.active = false; f.mesh.visible = false; continue; }
        const s = f.s0 + (f.s1 - f.s0) * (1 - (1 - k) ** 2);
        if (arr === this.boltFx) f.mesh.scale.set(1, 1, 1);
        else if (arr === this.slashFx || arr === this.spinFx) f.mesh.scale.set(s, 1, s);
        else f.mesh.scale.setScalar(s);
        if (arr === this.spinFx) f.mesh.rotation.y += dt * 10;
        f.mat.opacity = f.o0 * (1 - k);
      }
    }

    if (!this.ending) this.dawnK = title || this.mode === 'arcade' ? 0 : Math.max(0, Math.min(1, (this.t - 540) / 60)) * 0.3;
    this.world.setDawn(title ? 0 : this.dawnK);

    const cam = this.camera;
    if (title) {
      if (this.menuView === 'char') { const a = Math.sin(vt * 0.3) * 0.35; cam.position.set(Math.sin(a) * 6.4, 1.9, Math.cos(a) * 6.4); cam.lookAt(0, -0.35, 0); }
      else if (this.menuView === 'map') { const a = vt * 0.08; cam.position.set(Math.sin(a) * 16, 9, Math.cos(a) * 16); cam.lookAt(0, 1, 0); }
      else { const a = vt * 0.12; cam.position.set(Math.sin(a) * 9, 5.5, Math.cos(a) * 9); cam.lookAt(0, 1.3, 0); }
    } else {
      this.camT.x += (p.x - this.camT.x) * Math.min(1, dt * 6);
      this.camT.z += (p.z - this.camT.z) * Math.min(1, dt * 6);
      this.shake = Math.max(0, this.shake - dt * 1.8);
      const sh = this.lowFlash ? this.shake * 0.3 : this.shake;
      cam.position.set(this.camT.x + this.camOff.x + (Math.random() - 0.5) * sh, this.camOff.y + (Math.random() - 0.5) * sh, this.camT.z + this.camOff.z + (Math.random() - 0.5) * sh);
      cam.lookAt(this.camT.x, 0.8, this.camT.z);
    }
    if (composer) composer.render(dt); else renderer.render(this.scene, cam);
  }
}
