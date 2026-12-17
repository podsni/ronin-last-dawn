import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const ARENA = 30; // setengah sisi arena (unit dunia)
type V3 = [number, number, number];

/** Primitive low-poly yang sudah ditransformasi + diwarnai per-vertex (siap di-merge). */
export function part(geo: THREE.BufferGeometry, color: number, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error('mergeGeometries gagal');
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  return g;
}
const B = THREE;
const box = (w: number, h: number, d: number) => new B.BoxGeometry(w, h, d);
const cyl = (a: number, b: number, h: number, s = 6) => new B.CylinderGeometry(a, b, h, s);
const cone = (r: number, h: number, s = 6) => new B.ConeGeometry(r, h, s);
const sph = (r: number, w = 6, h = 5) => new B.SphereGeometry(r, w, h);
const ico = (r: number) => new B.IcosahedronGeometry(r, 0);
export const litMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });

export interface KindGeo { body: THREE.BufferGeometry; glow: THREE.BufferGeometry }

const eyes = (color: number, y: number, z: number, dx = 0.065, w = 0.06): THREE.BufferGeometry[] => [
  part(box(w, 0.035, 0.03), color, [-dx, y, z]),
  part(box(w, 0.035, 0.03), color, [dx, y, z]),
];

export function enemyGeometries(): KindGeo[] {
  const ashigaru: KindGeo = {
    body: merge([
      part(box(0.16, 0.5, 0.18), 0x1d1a1a, [-0.11, 0.25, 0]),
      part(box(0.16, 0.5, 0.18), 0x1d1a1a, [0.11, 0.25, 0]),
      part(cyl(0.26, 0.32, 0.6), 0x6b2f2a, [0, 0.8, 0]),
      part(box(0.7, 0.12, 0.3), 0x3a2422, [0, 1.06, 0]),
      part(sph(0.17), 0x4c5248, [0, 1.3, 0]),
      part(cone(0.42, 0.2, 8), 0x2a2622, [0, 1.5, 0]),
      part(cyl(0.03, 0.03, 1.9, 4), 0x4b3a2a, [0.34, 0.95, 0.15], [0.35, 0, 0]),
      part(cone(0.06, 0.25, 4), 0x9a9a9a, [0.34, 1.86, 0.48], [0.35, 0, 0]),
    ]),
    glow: merge(eyes(0xff3b30, 1.32, 0.155)),
  };
  const spirit: KindGeo = {
    body: merge([part(cone(0.1, 0.4, 5), 0x2b3a48, [0, 0.35, -0.12], [Math.PI * 0.8, 0, 0])]),
    glow: merge([
      part(sph(0.32, 7, 6), 0x86aec4, [0, 1.15, 0]),
      part(cone(0.3, 0.8, 7), 0x557a95, [0, 0.62, 0], [Math.PI, 0, 0]),
      part(box(0.09, 0.05, 0.03), 0x05080f, [-0.1, 1.2, 0.29]),
      part(box(0.09, 0.05, 0.03), 0x05080f, [0.1, 1.2, 0.29]),
      part(box(0.14, 0.09, 0.03), 0x05080f, [0, 1.04, 0.29]),
    ]),
  };
  const archer: KindGeo = {
    body: merge([
      part(box(0.14, 0.5, 0.16), 0x1a1720, [-0.1, 0.25, 0]),
      part(box(0.14, 0.5, 0.16), 0x1a1720, [0.1, 0.25, 0]),
      part(cyl(0.2, 0.27, 0.65), 0x3d3550, [0, 0.82, 0]),
      part(sph(0.16), 0x3a3d3a, [0, 1.3, 0]),
      part(cone(0.25, 0.45, 6), 0x251f33, [0, 1.44, -0.03]),
      part(new B.TorusGeometry(0.45, 0.03, 4, 10, Math.PI), 0x7a4e2a, [-0.32, 0.95, 0.2], [0, Math.PI / 2, Math.PI / 2]),
    ]),
    glow: merge(eyes(0xc77dff, 1.32, 0.14, 0.06)),
  };
  const oni: KindGeo = {
    body: merge([
      part(box(0.3, 0.7, 0.3), 0x3a1212, [-0.25, 0.35, 0]),
      part(box(0.3, 0.7, 0.3), 0x3a1212, [0.25, 0.35, 0]),
      part(box(1.0, 0.85, 0.7), 0x7a1f1f, [0, 1.1, 0]),
      part(box(1.05, 0.2, 0.75), 0x2c2c30, [0, 0.75, 0]),
      part(box(0.45, 0.25, 0.5), 0x2c2c30, [-0.6, 1.45, 0]),
      part(box(0.45, 0.25, 0.5), 0x2c2c30, [0.6, 1.45, 0]),
      part(box(0.22, 0.6, 0.22), 0x7a1f1f, [-0.62, 1.0, 0]),
      part(box(0.55, 0.5, 0.5), 0x8c2a24, [0, 1.8, 0.02]),
      part(cone(0.08, 0.38, 5), 0xe9e1cf, [-0.2, 2.18, 0], [0, 0, 0.35]),
      part(cone(0.08, 0.38, 5), 0xe9e1cf, [0.2, 2.18, 0], [0, 0, -0.35]),
      part(cyl(0.09, 0.17, 1.5), 0x3b2a1a, [0.72, 1.0, 0.35], [0.5, 0, 0]),
    ]),
    glow: merge([...eyes(0xffc23a, 1.88, 0.27, 0.12, 0.1), part(box(0.3, 0.06, 0.03), 0xffe0a0, [0, 1.68, 0.27])]),
  };
  return [ashigaru, spirit, archer, oni];
}

export interface PlayerRig { root: THREE.Group; body: THREE.Group; katana: THREE.Group; scarf: THREE.Mesh; mat: THREE.MeshLambertMaterial; light: THREE.PointLight }
export function buildPlayer(): PlayerRig {
  const mat = litMat();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const g = merge([
    part(box(0.14, 0.45, 0.16), 0x14151a, [-0.1, 0.22, 0]),
    part(box(0.14, 0.45, 0.16), 0x14151a, [0.1, 0.22, 0]),
    part(cyl(0.24, 0.42, 0.75, 8), 0x1b1d26, [0, 0.7, 0]),
    part(cyl(0.2, 0.25, 0.5, 8), 0x262a36, [0, 1.22, 0]),
    part(box(0.5, 0.08, 0.32), 0x3a2b22, [0, 0.98, 0]),
    part(box(0.12, 0.45, 0.14), 0x262a36, [-0.3, 1.15, 0.02], [0, 0, 0.2]),
    part(box(0.12, 0.45, 0.14), 0x262a36, [0.3, 1.15, 0.1], [-0.6, 0, -0.1]),
    part(sph(0.16, 8, 6), 0xd8b494, [0, 1.58, 0]),
    part(cone(0.6, 0.26, 12), 0x3b3225, [0, 1.83, 0]),
    part(cyl(0.06, 0.06, 0.05, 6), 0x2a241b, [0, 1.98, 0]),
    part(new B.TorusGeometry(0.17, 0.07, 5, 10), 0xad3c40, [0, 1.43, 0], [Math.PI / 2, 0, 0]),
    part(box(0.06, 0.06, 0.8), 0x15161b, [-0.27, 0.95, -0.1], [0.5, 0, 0]),
  ]);
  body.add(new THREE.Mesh(g, mat));
  const scarf = new THREE.Mesh(merge([part(box(0.16, 0.04, 0.75), 0xad3c40, [0, 0, -0.37])]), mat);
  scarf.position.set(0.06, 1.42, -0.12);
  body.add(scarf);
  const katana = new THREE.Group();
  katana.position.set(0.32, 1.0, 0.25);
  const kg = merge([
    part(box(0.035, 0.02, 1.15), 0xdfe8f2, [0, 0, 0.75]),
    part(cyl(0.08, 0.08, 0.03, 8), 0xd8a85c, [0, 0, 0.17], [Math.PI / 2, 0, 0]),
    part(box(0.05, 0.05, 0.3), 0x2a1a14, [0, 0, 0]),
  ]);
  katana.add(new THREE.Mesh(kg, glowMat()));
  body.add(katana);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.position.y = 0.03;
  root.add(shadow);
  const light = new THREE.PointLight(0xffc890, 30, 12, 1.5);
  light.position.set(0, 2.6, 0.5);
  root.add(light);
  return { root, body, katana, scarf, mat, light };
}

export interface BossRig { root: THREE.Group; body: THREE.Group; weapon: THREE.Group; mat: THREE.MeshLambertMaterial }
export function buildBoss(): BossRig {
  const mat = litMat();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const g = merge([
    part(box(0.32, 0.75, 0.34), 0x2a0e0e, [-0.26, 0.38, 0]),
    part(box(0.32, 0.75, 0.34), 0x2a0e0e, [0.26, 0.38, 0]),
    part(box(1.15, 0.4, 0.85), 0x1f2026, [0, 0.82, 0]),
    part(box(1.05, 0.9, 0.75), 0x6e1a1a, [0, 1.38, 0]),
    part(box(0.9, 0.6, 0.1), 0x2b2c33, [0, 1.45, 0.4]),
    part(box(0.55, 0.22, 0.6), 0x8a6a35, [-0.72, 1.78, 0]),
    part(box(0.55, 0.22, 0.6), 0x8a6a35, [0.72, 1.78, 0]),
    part(box(0.26, 0.75, 0.26), 0x6e1a1a, [-0.75, 1.3, 0]),
    part(box(0.26, 0.6, 0.26), 0x6e1a1a, [0.75, 1.4, 0.05]),
    part(box(0.5, 0.48, 0.48), 0x7c2020, [0, 2.08, 0.02]),
    part(cyl(0.42, 0.34, 0.22, 8), 0x1c1c22, [0, 2.4, 0]),
    part(box(0.06, 0.6, 0.06), 0xd8a85c, [-0.18, 2.75, 0.15], [0, 0, 0.4]),
    part(box(0.06, 0.6, 0.06), 0xd8a85c, [0.18, 2.75, 0.15], [0, 0, -0.4]),
    part(cone(0.08, 0.4, 5), 0xe9e1cf, [-0.32, 2.45, 0], [0, 0, 0.7]),
    part(cone(0.08, 0.4, 5), 0xe9e1cf, [0.32, 2.45, 0], [0, 0, -0.7]),
    part(box(1.0, 1.15, 0.06), 0x3b1015, [0, 1.3, -0.44], [0.12, 0, 0]),
  ]);
  body.add(new THREE.Mesh(g, mat));
  const gl = merge([
    ...eyes(0xff4a2a, 2.12, 0.27, 0.12, 0.1),
    part(box(0.28, 0.05, 0.03), 0xffb070, [0, 1.95, 0.27]),
    part(box(0.18, 0.18, 0.03), 0xff3b2f, [0, 1.5, 0.46], [0, 0, Math.PI / 4]),
  ]);
  body.add(new THREE.Mesh(gl, glowMat()));
  const weapon = new THREE.Group();
  weapon.position.set(0.78, 1.25, 0.15);
  weapon.add(new THREE.Mesh(merge([
    part(box(0.08, 0.08, 0.55), 0x2a1a14, [0, 0, 0]),
    part(cyl(0.13, 0.13, 0.04, 8), 0xd8a85c, [0, 0, 0.3], [Math.PI / 2, 0, 0]),
    part(box(0.09, 0.03, 2.4), 0xb9c1cc, [0, 0, 1.5]),
  ]), mat));
  weapon.add(new THREE.Mesh(merge([part(box(0.025, 0.04, 2.3), 0xff5a3a, [0.05, 0, 1.5])]), glowMat()));
  weapon.rotation.set(0.9, 0, 0);
  body.add(weapon);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
  shadow.position.y = 0.02;
  root.add(shadow);
  root.scale.setScalar(2.0);
  return { root, body, weapon, mat };
}

function hash2(x: number, z: number): number { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }
function vnoise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export interface Env { scene: THREE.Scene; fog: THREE.Fog; update(dt: number, cx: number, cz: number): void; setDawn(k: number): void }

const NIGHT = { bg: new THREE.Color(0x10151d), sky: new THREE.Color(0x5a6c96), ground: new THREE.Color(0x1a1512), moon: new THREE.Color(0xa9bcff) };
const DAWN = { bg: new THREE.Color(0xc48a5c), sky: new THREE.Color(0xffd9a8), ground: new THREE.Color(0x5a3a2a), moon: new THREE.Color(0xffc68a) };

export function buildEnvironment(): Env {
  const scene = new THREE.Scene();
  scene.background = NIGHT.bg.clone();
  const fog = new THREE.Fog(NIGHT.bg.getHex(), 25, 60);
  scene.fog = fog;
  const hemi = new THREE.HemisphereLight(NIGHT.sky.getHex(), NIGHT.ground.getHex(), 1.9);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(NIGHT.moon.getHex(), 2.3);
  moon.position.set(-12, 22, -6);
  scene.add(moon);
  const rnd = (() => { let s = 1337; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, s: number, sy = s) => {
    q.setFromEuler(e.set(0, ry, 0)); m4.compose(v.set(x, y, z), q, sc.set(s, sy, s)); im.setMatrixAt(i, m4);
  };

  // Tanah
  const gg = new THREE.PlaneGeometry(180, 180, 90, 90).rotateX(-Math.PI / 2);
  const pos = gg.getAttribute('position') as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(0x2a3038), cB = new THREE.Color(0x34433a), cC = new THREE.Color(0x1d2024), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = vnoise(x * 0.12, z * 0.12) * 0.65 + vnoise(x * 0.5, z * 0.5) * 0.35;
    const m = Math.max(Math.abs(x), Math.abs(z));
    const out = Math.min(1, Math.max(0, (m - ARENA - 3) / 8));
    pos.setY(i, (n - 0.35) * 1.6 * out);
    tmp.copy(cA).lerp(cB, n);
    if (vnoise(x * 0.07 + 40, z * 0.07) > 0.68) tmp.lerp(cC, 0.7);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  gg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  gg.computeVertexNormals();
  scene.add(new THREE.Mesh(gg, litMat()));

  // Ubin batu: plaza tengah + jalan salib
  const tilePts: [number, number][] = [];
  for (let x = -5; x <= 5; x += 1.1) for (let z = -5; z <= 5; z += 1.1) if (x * x + z * z < 27) tilePts.push([x, z]);
  for (let s = 6; s < ARENA + 2; s += 1.1) for (const o of [-0.55, 0.55]) { tilePts.push([o, s], [o, -s], [s, o], [-s, o]); }
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 1), new THREE.MeshLambertMaterial({ flatShading: true }), tilePts.length);
  const tc = new THREE.Color();
  tilePts.forEach(([x, z], i) => {
    const broken = rnd() < 0.08;
    place(tiles, i, x + (rnd() - 0.5) * 0.08, broken ? -0.08 : 0.02, z + (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.12, broken ? 0.6 : 0.96, 1);
    tc.setHSL(0.6, 0.07, 0.24 + rnd() * 0.1); tiles.setColorAt(i, tc);
  });
  scene.add(tiles);

  // Pagar kayu
  const posts: [number, number][] = [];
  const F = ARENA + 0.6;
  for (let s = -F; s <= F + 0.01; s += 2.5) {
    if (Math.abs(s) > 3.2) { posts.push([s, F], [s, -F], [F, s], [-F, s]); }
  }
  const postM = new THREE.InstancedMesh(cyl(0.09, 0.11, 1.1, 5), new THREE.MeshLambertMaterial({ color: 0x2c2018, flatShading: true }), posts.length);
  posts.forEach(([x, z], i) => place(postM, i, x, 0.55, z, rnd() * 3, 1, 0.8 + rnd() * 0.4));
  scene.add(postM);
  const railParts: THREE.BufferGeometry[] = [];
  for (const y of [0.45, 0.85]) {
    for (const sgn of [-1, 1]) {
      const half = (F - 3.2) / 2, mid = 3.2 + half;
      for (const side of [-1, 1]) {
        railParts.push(part(box(F - 3.2, 0.07, 0.07), 0x3a2a1e, [side * mid, y, sgn * F]));
        railParts.push(part(box(0.07, 0.07, F - 3.2), 0x3a2a1e, [sgn * F, y, side * mid]));
      }
    }
  }
  scene.add(new THREE.Mesh(merge(railParts), litMat()));

  // Torii di keempat gerbang
  const torii = merge([
    part(cyl(0.26, 0.32, 5, 8), 0xad3c40, [-2.3, 2.5, 0]),
    part(cyl(0.26, 0.32, 5, 8), 0xad3c40, [2.3, 2.5, 0]),
    part(box(6.6, 0.35, 0.55), 0x16161a, [0, 5.15, 0]),
    part(box(6.0, 0.3, 0.45), 0xad3c40, [0, 4.85, 0]),
    part(box(5.4, 0.25, 0.3), 0xad3c40, [0, 4.1, 0]),
    part(box(0.3, 0.8, 0.25), 0xad3c40, [0, 4.5, 0]),
  ]);
  const toriiM = new THREE.InstancedMesh(torii, litMat(), 4);
  [[0, -F, 0], [0, F, 0], [F, 0, Math.PI / 2], [-F, 0, Math.PI / 2]].forEach(([x, z, r], i) => place(toriiM, i, x, 0, z, r, 1));
  scene.add(toriiM);

  // Lentera batu (tōrō)
  const lanternG = merge([
    part(box(0.6, 0.2, 0.6), 0x55585c, [0, 0.1, 0]),
    part(cyl(0.12, 0.15, 0.8, 6), 0x4d5054, [0, 0.6, 0]),
    part(box(0.5, 0.12, 0.5), 0x55585c, [0, 1.05, 0]),
    part(cone(0.5, 0.35, 4), 0x3e4145, [0, 1.6, 0], [0, Math.PI / 4, 0]),
  ]);
  const lp: [number, number][] = [];
  for (let s = -ARENA + 5; s <= ARENA - 5; s += 10) { const L = ARENA + 2; lp.push([s, L], [s, -L], [L, s], [-L, s]); }
  const lantM = new THREE.InstancedMesh(lanternG, litMat(), lp.length);
  const lantGlow = new THREE.InstancedMesh(box(0.34, 0.3, 0.34), new THREE.MeshBasicMaterial({ color: 0xffa64d }), lp.length);
  lp.forEach(([x, z], i) => { place(lantM, i, x, 0, z, 0, 1); place(lantGlow, i, x, 1.3, z, 0, 1); });
  scene.add(lantM, lantGlow);

  // Pohon sakura & pohon hangus
  const treeG = merge([
    part(cyl(0.18, 0.32, 2.4, 6), 0x2b1d18, [0, 1.2, 0]),
    part(box(0.12, 1.2, 0.12), 0x2b1d18, [0.45, 2.2, 0], [0, 0, -0.7]),
    part(ico(1.3), 0xd88aa0, [0, 3.0, 0]),
    part(ico(0.95), 0xeaa5b8, [0.9, 2.7, 0.3]),
    part(ico(0.9), 0xb86a84, [-0.75, 2.8, -0.25]),
  ]);
  const trees: [number, number, number][] = [];
  while (trees.length < 90) {
    const x = (rnd() * 2 - 1) * 70, z = (rnd() * 2 - 1) * 70;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < ARENA + 4.5) continue;
    if ((Math.abs(x) < 5 || Math.abs(z) < 5) && m < ARENA + 9) continue;
    trees.push([x, z, rnd()]);
  }
  const treeM = new THREE.InstancedMesh(treeG, litMat(), trees.length);
  trees.forEach(([x, z, r], i) => {
    place(treeM, i, x, 0, z, r * 6.28, 0.9 + r * 0.7);
    treeM.setColorAt(i, r < 0.25 ? new THREE.Color(0.32, 0.26, 0.28) : new THREE.Color(1, 1, 1));
  });
  scene.add(treeM);

  // Rumah desa terbakar + bara
  const houseG = merge([
    part(box(4, 2.2, 3), 0x2a2420, [0, 1.1, 0]),
    part(cone(3.3, 1.7, 4), 0x1b1c21, [0, 3.05, 0], [0, Math.PI / 4, 0], [1.25, 1, 0.95]),
    part(box(0.2, 2.4, 0.2), 0x120f0d, [-2, 1.2, 1.5]),
    part(box(0.2, 2.4, 0.2), 0x120f0d, [2, 1.2, 1.5]),
    part(box(1.0, 1.4, 0.05), 0x0c0a09, [0.6, 0.7, 1.53]),
  ]);
  const houses: [number, number, number][] = [];
  while (houses.length < 18) {
    const x = (rnd() * 2 - 1) * 62, z = (rnd() * 2 - 1) * 62;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < ARENA + 8) continue;
    houses.push([x, z, rnd()]);
  }
  const houseM = new THREE.InstancedMesh(houseG, litMat(), houses.length);
  const emberM = new THREE.InstancedMesh(box(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xff6a2a }), houses.length * 3);
  houses.forEach(([x, z, r], i) => {
    place(houseM, i, x, 0, z, Math.round(r * 4) * (Math.PI / 2) + (r - 0.5) * 0.3, 1);
    for (let k = 0; k < 3; k++) place(emberM, i * 3 + k, x + (rnd() - 0.5) * 4, 0.1 + rnd() * 0.4, z + (rnd() - 0.5) * 3, rnd() * 3, 0.6 + rnd());
  });
  scene.add(houseM, emberM);

  // Detail tanah arena: rumput, kelopak jatuh, batu kecil
  const grassM = new THREE.InstancedMesh(cone(0.09, 0.4, 3), new THREE.MeshLambertMaterial({ color: 0x2d3d2c, flatShading: true }), 520);
  for (let i = 0; i < 520; i++) {
    let x = 0, z = 0;
    do { x = (rnd() * 2 - 1) * (ARENA + 8); z = (rnd() * 2 - 1) * (ARENA + 8); } while (x * x + z * z < 36 || Math.abs(x) < 1.4 || Math.abs(z) < 1.4);
    place(grassM, i, x, 0.18, z, rnd() * 3, 0.7 + rnd() * 0.8);
  }
  const petalG = new THREE.CircleGeometry(0.09, 5).rotateX(-Math.PI / 2);
  const fallen = new THREE.InstancedMesh(petalG, new THREE.MeshLambertMaterial({ color: 0xc97a92 }), 700);
  for (let i = 0; i < 700; i++) place(fallen, i, (rnd() * 2 - 1) * (ARENA + 6), 0.03 + rnd() * 0.02, (rnd() * 2 - 1) * (ARENA + 6), rnd() * 6, 0.6 + rnd());
  const rocks = new THREE.InstancedMesh(ico(0.35), new THREE.MeshLambertMaterial({ color: 0x3c4046, flatShading: true }), 50);
  for (let i = 0; i < 50; i++) place(rocks, i, (rnd() * 2 - 1) * ARENA, 0.05, (rnd() * 2 - 1) * ARENA, rnd() * 6, 0.5 + rnd() * 0.6, 0.35);
  scene.add(grassM, fallen, rocks);

  // Kelopak yang berjatuhan
  const PN = 420;
  const petalPos = new Float32Array(PN * 3);
  const petalVel = new Float32Array(PN * 2);
  for (let i = 0; i < PN; i++) {
    petalPos[i * 3] = (rnd() * 2 - 1) * 22; petalPos[i * 3 + 1] = rnd() * 9; petalPos[i * 3 + 2] = (rnd() * 2 - 1) * 26;
    petalVel[i * 2] = 0.4 + rnd() * 0.6; petalVel[i * 2 + 1] = rnd() * 6.28;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petals = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xf0a8bd, size: 0.16, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false }));
  petals.frustumCulled = false;
  scene.add(petals);

  let time = 0;
  return {
    scene, fog,
    update(dt, cx, cz) {
      time += dt;
      for (let i = 0; i < PN; i++) {
        const k = i * 3;
        petalPos[k + 1] -= petalVel[i * 2] * dt;
        petalPos[k] += (0.6 + Math.sin(time * 0.7 + petalVel[i * 2 + 1]) * 0.5) * dt;
        petalPos[k + 2] += Math.cos(time * 0.5 + petalVel[i * 2 + 1]) * 0.25 * dt;
        if (petalPos[k + 1] < 0) petalPos[k + 1] += 9;
        let dx = petalPos[k] - cx; if (dx > 22) petalPos[k] -= 44; else if (dx < -22) petalPos[k] += 44;
        let dz = petalPos[k + 2] - cz; if (dz > 26) petalPos[k + 2] -= 52; else if (dz < -26) petalPos[k + 2] += 52;
        dx = 0; dz = 0;
      }
      pGeo.attributes.position.needsUpdate = true;
    },
    setDawn(k) {
      const c = new THREE.Color().copy(NIGHT.bg).lerp(DAWN.bg, k);
      (scene.background as THREE.Color).copy(c);
      fog.color.copy(c);
      hemi.color.copy(NIGHT.sky).lerp(DAWN.sky, k);
      hemi.groundColor.copy(NIGHT.ground).lerp(DAWN.ground, k);
      hemi.intensity = 1.9 + k * 0.9;
      moon.color.copy(NIGHT.moon).lerp(DAWN.moon, k);
      moon.intensity = 2.3 + k * 1.2;
    },
  };
}
