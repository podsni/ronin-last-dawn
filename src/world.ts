import * as THREE from 'three';
import { part, merge, box, cyl, cone, sph, ico, litMat, glowMat, vnoise, hash2, mulberry32 } from './geo';
import { BIOMES, type BiomeDef, type MapId } from './data';

const CH = 16;          // ukuran chunk (unit dunia)
const RAD = 2;          // radius chunk aktif (5x5)
const CC = 4;           // sel grid collider
const GROUND = 150, GSEG = 75, SNAP = 10;
const CLEAR = 7;        // area awal bebas prop

interface PropDef {
  body: THREE.BufferGeometry; glow?: THREE.BufferGeometry;
  per: [number, number]; scale: [number, number];
  cols?: [number, number, number][]; // offset lokal x,z,r
  shadow?: boolean; avoidPath?: boolean; tilt?: number;
}
interface PropRT { def: PropDef; im: THREE.InstancedMesh; gl: THREE.InstancedMesh | null; max: number }

const TAU = Math.PI * 2;
export function isPath(x: number, z: number): number {
  const n = vnoise(x * 0.022 + 31.7, z * 0.022 - 11.3);
  const d = Math.abs(n - 0.5);
  return d < 0.035 ? 1 - d / 0.035 : 0;
}

// ---------- kit prop ----------
function stoneLantern(snow = false): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const S = 0x6f7378, D = 0x4f5358;
  const parts = [part(box(0.5, 0.15, 0.5), D, [0, 0.07, 0]), part(cyl(0.1, 0.13, 0.75, 6), S, [0, 0.5, 0]), part(box(0.42, 0.1, 0.42), D, [0, 0.92, 0]), part(box(0.34, 0.3, 0.34), S, [0, 1.12, 0]), part(cone(0.42, 0.3, 4), D, [0, 1.42, 0], [0, Math.PI / 4, 0]), part(sph(0.07), S, [0, 1.62, 0])];
  if (snow) parts.push(part(cone(0.38, 0.12, 4), 0xeef4fb, [0, 1.53, 0], [0, Math.PI / 4, 0]));
  return [merge(parts), merge([part(box(0.36, 0.18, 0.2), 0xffb35a, [0, 1.12, 0]), part(box(0.2, 0.18, 0.36), 0xffb35a, [0, 1.12, 0])])];
}
function torii(red = 0xb3302c): THREE.BufferGeometry {
  return merge([
    part(cyl(0.16, 0.19, 3.4, 8), red, [-1.3, 1.7, 0]), part(cyl(0.16, 0.19, 3.4, 8), red, [1.3, 1.7, 0]),
    part(box(3.9, 0.22, 0.34), 0x1a1414, [0, 3.45, 0]), part(box(3.5, 0.18, 0.26), red, [0, 3.22, 0]),
    part(box(3.1, 0.16, 0.2), red, [0, 2.65, 0]), part(box(0.18, 0.55, 0.16), red, [0, 2.95, 0]),
    part(box(0.45, 0.2, 0.45), 0x1a1414, [-1.3, 0.1, 0]), part(box(0.45, 0.2, 0.45), 0x1a1414, [1.3, 0.1, 0]),
  ]);
}
function rocks(c1: number, c2: number, cap?: number): THREE.BufferGeometry {
  const p = [part(ico(0.7, 0), c1, [0, 0.35, 0], [0.3, 0.5, 0], [1.2, 0.75, 1]), part(ico(0.45, 0), c2, [0.6, 0.22, 0.3], [0.8, 0.1, 0.4], [1, 0.8, 1.1])];
  if (cap) p.push(part(ico(0.62, 0), cap, [0, 0.55, 0], [0.3, 0.5, 0], [1.15, 0.35, 0.95]));
  return merge(p);
}
function grass(c: number, c2: number): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; p.push(part(cone(0.06, 0.45 + (i % 3) * 0.12, 3), i % 2 ? c : c2, [Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12], [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3])); }
  return merge(p);
}

function kit(id: MapId): PropDef[] {
  if (id === 'sakura') {
    const tree = merge([
      part(cyl(0.17, 0.3, 2.3, 7), 0x3b2a24, [0, 1.15, 0]),
      part(cyl(0.07, 0.12, 1.3, 5), 0x3b2a24, [0.45, 2.3, 0.1], [0, 0, -0.75]),
      part(cyl(0.07, 0.11, 1.2, 5), 0x3b2a24, [-0.4, 2.35, -0.15], [0.2, 0, 0.8]),
      part(ico(1.25, 1), 0xe9a3b8, [0, 3.0, 0], [0, 0, 0], [1.2, 0.8, 1.15]),
      part(ico(0.9, 1), 0xf4bccb, [0.95, 2.75, 0.3], [0.4, 0, 0], [1, 0.75, 1]),
      part(ico(0.85, 1), 0xd8879f, [-0.9, 2.8, -0.35], [0, 0.5, 0], [1, 0.8, 1]),
      part(ico(0.7, 1), 0xf7c9d6, [0.1, 3.6, -0.3], [0, 0, 0], [1, 0.7, 1]),
    ]);
    const dead = merge([part(cyl(0.12, 0.24, 2.6, 6), 0x2a201c, [0, 1.3, 0], [0, 0, 0.08]), part(cyl(0.05, 0.09, 1.3, 4), 0x2a201c, [0.5, 2.1, 0], [0, 0, -0.9]), part(cyl(0.04, 0.08, 1.0, 4), 0x2a201c, [-0.35, 2.4, 0.2], [0.3, 0, 0.7])]);
    const [lan, lanG] = stoneLantern();
    const house = merge([
      part(box(3.2, 0.3, 2.6), 0x3a3634, [0, 0.15, 0]), part(box(3.0, 1.8, 2.4), 0x4a3426, [0, 1.2, 0]),
      part(box(2.0, 1.3, 0.05), 0xd9cbb0, [0, 1.15, 1.22]), part(box(0.08, 1.3, 0.07), 0x2a1d16, [0, 1.15, 1.24]),
      part(cone(2.6, 1.4, 4), 0x2b2f38, [0, 2.75, 0], [0, Math.PI / 4, 0], [1.25, 1, 1.05]),
      part(box(3.3, 0.12, 0.12), 0x1e1a18, [0, 3.35, 0]), part(box(0.5, 0.9, 0.5), 0x1d1d1f, [1.0, 1.4, -1.0], [0.3, 0.2, 0]),
    ]);
    const houseGlow = merge([part(box(0.7, 0.5, 0.06), 0xffa040, [-0.55, 1.2, 1.25]), part(ico(0.25, 0), 0xff6a20, [1.0, 2.0, -1.0])]);
    const embers = merge([part(ico(0.12, 0), 0xff7a2a, [0, 0.06, 0]), part(ico(0.08, 0), 0xffb050, [0.25, 0.05, 0.15]), part(ico(0.1, 0), 0xff5a1a, [-0.2, 0.05, -0.1])]);
    return [
      { body: tree, per: [0, 3], scale: [0.85, 1.35], cols: [[0, 0, 0.45]], shadow: true, avoidPath: true },
      { body: dead, per: [-1, 2], scale: [0.8, 1.2], cols: [[0, 0, 0.3]], shadow: true, avoidPath: true },
      { body: lan, glow: lanG, per: [-0.5, 1.6], scale: [0.95, 1.15], cols: [[0, 0, 0.35]], shadow: true },
      { body: house, glow: houseGlow, per: [-2.2, 1.2], scale: [0.95, 1.1], cols: [[-0.8, 0, 1.3], [0.8, 0, 1.3]], shadow: true, avoidPath: true },
      { body: torii(), per: [-4, 1], scale: [1, 1], cols: [[-1.3, 0, 0.3], [1.3, 0, 0.3]], shadow: true },
      { body: grass(0x3d5a3a, 0x52704a), per: [5, 12], scale: [0.7, 1.4], avoidPath: true },
      { body: rocks(0x575d66, 0x4a4f57), per: [0, 3], scale: [0.6, 1.4], cols: [[0, 0, 0.75]], shadow: true },
      { body: merge([part(box(0.14, 0.02, 0.1), 0xf3a9c0, [0, 0.03, 0]), part(box(0.12, 0.02, 0.09), 0xe98aa5, [0.3, 0.03, 0.2], [0, 0.8, 0]), part(box(0.12, 0.02, 0.1), 0xf7c0d0, [-0.25, 0.03, 0.3], [0, 1.6, 0]), part(box(0.1, 0.02, 0.08), 0xf3a9c0, [0.1, 0.03, -0.3], [0, 2.2, 0])]), per: [10, 20], scale: [0.8, 1.6] },
      { body: merge([part(box(0.01, 0.01, 0.01), 0x000000)]), glow: embers, per: [-1, 2], scale: [0.8, 1.4] },
    ];
  }
  if (id === 'bamboo') {
    const stalks: THREE.BufferGeometry[] = [];
    const leaves: THREE.BufferGeometry[] = [];
    const rr = mulberry32(7);
    for (let i = 0; i < 7; i++) {
      const a = rr() * TAU, d = 0.2 + rr() * 0.55, h = 5 + rr() * 2.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const tx = (rr() - 0.5) * 0.12, tz = (rr() - 0.5) * 0.12;
      stalks.push(part(cyl(0.07, 0.09, h, 6), i % 2 ? 0x6f9a4a : 0x5d8a3e, [x, h / 2, z], [tx, 0, tz]));
      for (let j = 1; j < 5; j++) stalks.push(part(cyl(0.1, 0.1, 0.05, 6), 0x4a6e30, [x + tz * 0 + tz * -j * 1.2 * 0, j * h / 5, z], [tx, 0, tz]));
      leaves.push(part(cone(0.55, 1.4, 5), i % 2 ? 0x4f7f38 : 0x3e6c2e, [x + Math.sin(tz) * h * -1, h + 0.1, z + Math.sin(tx) * h], [Math.PI, a, 0.3]));
    }
    const cluster = merge([...stalks, ...leaves]);
    const fern = merge([0, 1, 2, 3, 4, 5].map((i) => part(cone(0.18, 0.9, 3), i % 2 ? 0x3f6e34 : 0x2f5a2a, [Math.cos(i) * 0.25, 0.25, Math.sin(i) * 0.25], [Math.cos(i) * 1.0, 0, Math.sin(i) * -1.0], [1, 1, 0.3])));
    const shrine = merge([
      part(box(1.2, 0.5, 1.0), 0x5c5650, [0, 0.25, 0]), part(box(0.9, 0.8, 0.75), 0x6a3a22, [0, 0.9, 0]),
      part(cone(0.95, 0.6, 4), 0x2e3a2c, [0, 1.6, 0], [0, Math.PI / 4, 0], [1.1, 1, 1]), part(box(0.9, 0.05, 0.05), 0xd8d0c0, [0, 1.15, 0.4]),
      part(box(0.05, 0.25, 0.05), 0xe9e1cf, [-0.2, 1.0, 0.41]), part(box(0.05, 0.25, 0.05), 0xe9e1cf, [0.2, 1.0, 0.41]),
    ]);
    const [lan, lanG] = stoneLantern();
    const log = merge([part(cyl(0.28, 0.3, 2.6, 7), 0x4a3828, [0, 0.28, 0], [0, 0, Math.PI / 2]), part(cyl(0.22, 0.22, 0.02, 7), 0x8a6a48, [1.31, 0.28, 0], [0, 0, Math.PI / 2])]);
    return [
      { body: cluster, per: [2, 6], scale: [0.85, 1.25], cols: [[0, 0, 0.75]], shadow: true, avoidPath: true },
      { body: fern, per: [4, 10], scale: [0.7, 1.4], avoidPath: true },
      { body: rocks(0x4f5a4c, 0x3e4a3a, 0x4f7a3a), per: [0, 2], scale: [0.6, 1.3], cols: [[0, 0, 0.7]], shadow: true },
      { body: shrine, glow: merge([part(box(0.3, 0.3, 0.05), 0xffc070, [0, 0.95, 0.38])]), per: [-3, 1], scale: [1, 1.15], cols: [[0, 0, 0.75]], shadow: true },
      { body: lan, glow: lanG, per: [-0.8, 1.4], scale: [0.95, 1.15], cols: [[0, 0, 0.35]], shadow: true },
      { body: log, per: [-1, 1], scale: [0.8, 1.2], cols: [[-0.7, 0, 0.35], [0.7, 0, 0.35]], shadow: true, avoidPath: true },
      { body: grass(0x3c6a36, 0x5a8a40), per: [5, 12], scale: [0.8, 1.5], avoidPath: true },
    ];
  }
  if (id === 'snow') {
    const pine = merge([
      part(cyl(0.14, 0.22, 1.2, 6), 0x3a2a20, [0, 0.6, 0]),
      part(cone(1.4, 1.8, 7), 0x1f3a32, [0, 1.8, 0]), part(cone(1.42, 0.5, 7), 0xe6eef8, [0, 1.35, 0]),
      part(cone(1.05, 1.5, 7), 0x23443a, [0, 2.8, 0]), part(cone(1.07, 0.4, 7), 0xe6eef8, [0, 2.45, 0]),
      part(cone(0.7, 1.3, 7), 0x264a40, [0, 3.7, 0]), part(cone(0.4, 0.6, 7), 0xf0f6fc, [0, 4.2, 0]),
    ]);
    const [lan, lanG] = stoneLantern(true);
    const mound = merge([part(sph(1, 8, 5), 0xe8f0fa, [0, -0.2, 0], [0, 0, 0], [1.6, 0.55, 1.2]), part(sph(0.6, 7, 4), 0xdbe6f4, [0.9, -0.1, 0.3], [0, 0, 0], [1, 0.5, 1])]);
    const shrub = merge([part(ico(0.5, 0), 0x2c4a3c, [0, 0.35, 0], [0, 0, 0], [1.1, 0.8, 1]), part(ico(0.46, 0), 0xeef4fb, [0, 0.55, 0], [0, 0, 0], [1, 0.35, 0.9])]);
    const ice = merge([part(cone(0.18, 1.2, 5), 0x9fdcf0, [0, 0.6, 0]), part(cone(0.12, 0.8, 5), 0xc8f0ff, [0.25, 0.35, 0.1], [0, 0, -0.4]), part(cone(0.1, 0.7, 5), 0x8fd0ea, [-0.2, 0.3, -0.1], [0.3, 0, 0.4])]);
    const jizo = merge([part(box(0.5, 0.2, 0.5), 0x5f646c, [0, 0.1, 0]), part(cyl(0.18, 0.24, 0.6, 7), 0x7a8088, [0, 0.5, 0]), part(sph(0.17, 7, 5), 0x7a8088, [0, 0.95, 0]), part(cone(0.27, 0.25, 7), 0xc0392b, [0, 0.68, 0.02], [Math.PI, 0, 0]), part(cone(0.2, 0.12, 7), 0xeef4fb, [0, 1.12, 0])]);
    return [
      { body: pine, per: [1, 4], scale: [0.8, 1.35], cols: [[0, 0, 0.55]], shadow: true, avoidPath: true },
      { body: rocks(0x5b6270, 0x4c5260, 0xeef4fb), per: [0, 2], scale: [0.6, 1.4], cols: [[0, 0, 0.75]], shadow: true },
      { body: torii(0xc0392b), per: [-3, 1], scale: [1, 1], cols: [[-1.3, 0, 0.3], [1.3, 0, 0.3]], shadow: true },
      { body: lan, glow: lanG, per: [-0.8, 1.5], scale: [0.95, 1.15], cols: [[0, 0, 0.35]], shadow: true },
      { body: mound, per: [1, 3], scale: [0.7, 1.5] },
      { body: shrub, per: [1, 4], scale: [0.7, 1.3], avoidPath: true },
      { body: merge([part(box(0.01, 0.01, 0.01), 0x000000)]), glow: ice, per: [-1.5, 1], scale: [0.8, 1.4], cols: [[0, 0, 0.3]] },
      { body: jizo, per: [-1.5, 1], scale: [0.9, 1.1], cols: [[0, 0, 0.3]], shadow: true },
    ];
  }
  // volcano
  const charred = merge([part(cyl(0.12, 0.26, 2.4, 6), 0x161210, [0, 1.2, 0], [0, 0, 0.1]), part(cyl(0.05, 0.1, 1.2, 4), 0x161210, [0.45, 1.9, 0], [0, 0, -1.0]), part(cyl(0.04, 0.08, 0.9, 4), 0x161210, [-0.3, 2.2, 0.2], [0.4, 0, 0.8])]);
  const charredGlow = merge([part(box(0.06, 0.5, 0.02), 0xff5a1a, [0.05, 0.6, 0.22]), part(box(0.04, 0.35, 0.02), 0xff8a2a, [-0.08, 1.1, 0.2])]);
  const basalt: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.1, d = i ? 0.45 : 0; const h = 0.6 + ((i * 37) % 5) * 0.35; basalt.push(part(cyl(0.3, 0.3, h, 6), i % 2 ? 0x2a2426 : 0x332c2e, [Math.cos(a) * d, h / 2, Math.sin(a) * d])); }
  const wall = merge([part(box(3.6, 1.4, 0.6), 0x3a3230, [0, 0.7, 0]), part(box(1.2, 0.8, 0.62), 0x2c2524, [-1.0, 1.7, 0]), part(box(0.6, 0.5, 0.62), 0x2c2524, [0.9, 1.6, 0]), part(box(3.8, 0.15, 0.7), 0x1d1817, [0, 1.45, 0], [0, 0, 0.04])]);
  const crack = merge([part(box(1.4, 0.01, 0.2), 0x8a2a08, [0, 0.015, 0], [0, 0.2, 0]), part(box(0.8, 0.01, 0.16), 0xa03c10, [0.85, 0.015, 0.38], [0, -0.6, 0]), part(box(0.6, 0.01, 0.13), 0x7a2206, [-0.75, 0.015, -0.28], [0, 0.9, 0]), part(box(0.45, 0.01, 0.1), 0x963410, [0.2, 0.015, -0.5], [0, 1.6, 0])]);
  const tower = merge([
    part(box(3.4, 1.2, 3.4), 0x3a3230, [0, 0.6, 0], [0, 0, 0], [1, 1, 1]), part(box(2.8, 1.6, 2.8), 0x2a2224, [0, 2.0, 0]),
    part(cone(2.6, 1.1, 4), 0x1a1618, [0, 3.3, 0], [0, Math.PI / 4, 0]), part(box(2.0, 1.2, 2.0), 0x2a2224, [0, 4.3, 0]),
    part(cone(1.9, 0.9, 4), 0x1a1618, [0, 5.3, 0], [0, Math.PI / 4, 0]),
  ]);
  const towerGlow = merge([part(box(0.5, 0.5, 0.05), 0xff6a20, [0, 2.0, 1.42]), part(box(0.05, 0.5, 0.5), 0xff6a20, [1.42, 2.0, 0]), part(ico(0.45, 0), 0xff4a10, [0.6, 5.6, 0.3]), part(ico(0.35, 0), 0xffa030, [0.4, 6.0, 0.2])]);
  return [
    { body: charred, glow: charredGlow, per: [0, 3], scale: [0.8, 1.3], cols: [[0, 0, 0.32]], shadow: true, avoidPath: true },
    { body: merge(basalt), per: [0, 3], scale: [0.7, 1.4], cols: [[0, 0, 0.8]], shadow: true },
    { body: wall, per: [-1.5, 1], scale: [0.9, 1.1], cols: [[-1.2, 0, 0.55], [0, 0, 0.55], [1.2, 0, 0.55]], shadow: true, avoidPath: true },
    { body: merge([part(box(0.01, 0.01, 0.01), 0x000000)]), glow: crack, per: [1, 4], scale: [0.8, 1.6] },
    { body: tower, glow: towerGlow, per: [-4, 1], scale: [0.9, 1.1], cols: [[0, 0, 2.0]], shadow: true, avoidPath: true },
    { body: rocks(0x2e2828, 0x3a3030), per: [1, 3], scale: [0.5, 1.3], cols: [[0, 0, 0.7]], shadow: true },
    { body: grass(0x3a2a20, 0x2a1d18), per: [2, 6], scale: [0.6, 1.1] },
  ];
}

function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class World {
  readonly scene = new THREE.Scene();
  readonly fog: THREE.Fog;
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  biome: BiomeDef = BIOMES.sakura;
  private ground: THREE.Mesh; private gGeo: THREE.BufferGeometry; private gx = 1e9; private gz = 1e9;
  private props: PropRT[] = [];
  private kits = new Map<MapId, PropRT[]>();
  private ccx = 1e9; private ccz = 1e9;
  private cols = new Map<number, number[]>();
  private amb: THREE.Points; private ambPos: Float32Array; private ambSeed: Float32Array; private ambMat: THREE.PointsMaterial;
  private camDist = 20;
  private dawn = 0;
  private bg = new THREE.Color(); private tmpC = new THREE.Color(); private tmpC2 = new THREE.Color();
  private dm = new THREE.Object3D();
  private shadowsOn = true;
  ambScale = 1;
  private t = 0;

  constructor() {
    this.fog = new THREE.Fog(0x000000, 20, 50);
    this.scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 70;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);

    this.gGeo = new THREE.PlaneGeometry(GROUND, GROUND, GSEG, GSEG).rotateX(-Math.PI / 2);
    this.gGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.gGeo.attributes.position.count * 3), 3));
    this.ground = new THREE.Mesh(this.gGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.ground.receiveShadow = true;
    this.ground.frustumCulled = false;
    this.scene.add(this.ground);

    const N = 500;
    this.ambPos = new Float32Array(N * 3); this.ambSeed = new Float32Array(N);
    for (let i = 0; i < N; i++) { this.ambPos[i * 3] = (Math.random() - 0.5) * 50; this.ambPos[i * 3 + 1] = Math.random() * 12; this.ambPos[i * 3 + 2] = (Math.random() - 0.5) * 50; this.ambSeed[i] = Math.random() * 100; }
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.BufferAttribute(this.ambPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.ambMat = new THREE.PointsMaterial({ size: 0.15, map: dotTexture(), transparent: true, depthWrite: false, sizeAttenuation: true });
    this.amb = new THREE.Points(ag, this.ambMat);
    this.amb.frustumCulled = false;
    this.scene.add(this.amb);
    this.setBiome('sakura');
  }

  setBiome(id: MapId): void {
    this.biome = BIOMES[id];
    const b = this.biome;
    for (const p of this.props) { p.im.visible = false; if (p.gl) p.gl.visible = false; }
    let rt = this.kits.get(id);
    if (!rt) {
      rt = kit(id).map((def) => {
        const max = Math.max(1, Math.ceil(def.per[1])) * (2 * RAD + 1) ** 2;
        const im = new THREE.InstancedMesh(def.body, litMat(), max);
        im.castShadow = !!def.shadow && this.shadowsOn; im.receiveShadow = false; im.count = 0;
        let gl: THREE.InstancedMesh | null = null;
        if (def.glow) { gl = new THREE.InstancedMesh(def.glow, glowMat(), max); gl.count = 0; this.scene.add(gl); }
        this.scene.add(im);
        return { def, im, gl, max };
      });
      this.kits.set(id, rt);
    }
    this.props = rt;
    for (const p of this.props) { p.im.visible = true; if (p.gl) p.gl.visible = true; }
    this.hemi.color.setHex(b.sky); this.hemi.groundColor.setHex(b.groundLight); this.hemi.intensity = b.hemi * 1.5;
    this.sun.color.setHex(b.sun); this.sun.intensity = b.sunI * 1.35;
    this.ambMat.color.setHex(b.particle.color); this.ambMat.size = b.particle.size * 1.6;
    this.ambMat.blending = b.particle.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.ambMat.needsUpdate = true;
    this.ccx = this.ccz = 1e9; this.gx = this.gz = 1e9;
    this.setDawn(this.dawn);
    this.setCamDist(this.camDist);
  }

  setShadows(on: boolean, size: number): void {
    this.shadowsOn = on;
    this.sun.castShadow = on;
    if (on && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
    for (const rt of this.kits.values()) for (const p of rt) p.im.castShadow = on && !!p.def.shadow;
  }

  setCamDist(d: number): void {
    this.camDist = d;
    this.fog.near = d * this.biome.fog[0]; this.fog.far = d * this.biome.fog[1];
  }

  setDawn(k: number): void {
    this.dawn = k;
    const b = this.biome;
    this.bg.setHex(b.bg).lerp(this.tmpC.setHex(b.dawn), k);
    this.scene.background = this.bg;
    this.fog.color.copy(this.bg);
    this.hemi.intensity = b.hemi * 1.5 * (1 + k * 0.6);
    this.sun.color.setHex(b.sun).lerp(this.tmpC2.setHex(0xffc890), k);
  }

  // ---------- chunk & collider ----------
  private ckey(cx: number, cz: number) { return (cx + 30000) * 60000 + (cz + 30000); }
  private addCol(x: number, z: number, r: number) {
    const x0 = Math.floor((x - r) / CC), x1 = Math.floor((x + r) / CC), z0 = Math.floor((z - r) / CC), z1 = Math.floor((z + r) / CC);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const k = this.ckey(cx, cz); let a = this.cols.get(k); if (!a) { a = []; this.cols.set(k, a); } a.push(x, z, r);
    }
  }
  private rebuild(ccx: number, ccz: number): void {
    this.cols.clear();
    const dm = this.dm;
    const bi = ['sakura', 'bamboo', 'snow', 'volcano'].indexOf(this.biome.id);
    const counts = this.props.map(() => 0);
    for (let cz = ccz - RAD; cz <= ccz + RAD; cz++) for (let cx = ccx - RAD; cx <= ccx + RAD; cx++) {
      const rng = mulberry32(((cx * 73856093) ^ (cz * 19349663) ^ (bi * 83492791)) >>> 0);
      this.props.forEach((p, ti) => {
        const d = p.def;
        const n = Math.floor(d.per[0] + rng() * (d.per[1] - d.per[0] + 1));
        for (let k = 0; k < n; k++) {
          const x = cx * CH + rng() * CH, z = cz * CH + rng() * CH;
          const rot = rng() * TAU, s = d.scale[0] + rng() * (d.scale[1] - d.scale[0]);
          const solid = !!d.cols;
          if (solid && x * x + z * z < CLEAR * CLEAR) continue;
          if ((d.avoidPath || solid) && isPath(x, z) > 0) continue;
          if (solid && d.cols!.some(([ox, oz, r]) => { const c = Math.cos(rot), sn = Math.sin(rot); return this.blocked(x + ox * c * s + oz * sn * s, z - ox * sn * s + oz * c * s, r * s * 0.7); })) continue;
          if (counts[ti] >= p.max) continue;
          dm.position.set(x, 0, z); dm.rotation.set(0, rot, 0); dm.scale.setScalar(s); dm.updateMatrix();
          p.im.setMatrixAt(counts[ti], dm.matrix); p.gl?.setMatrixAt(counts[ti], dm.matrix);
          counts[ti]++;
          if (solid) { const c = Math.cos(rot), sn = Math.sin(rot); for (const [ox, oz, r] of d.cols!) this.addCol(x + ox * c * s + oz * sn * s, z - ox * sn * s + oz * c * s, r * s); }
        }
      });
    }
    this.props.forEach((p, ti) => {
      p.im.count = counts[ti]; p.im.instanceMatrix.needsUpdate = true; p.im.computeBoundingSphere();
      if (p.gl) { p.gl.count = counts[ti]; p.gl.instanceMatrix.needsUpdate = true; p.gl.computeBoundingSphere(); }
    });
  }
  /** dorong lingkaran (x,z,r) keluar dari collider prop; mengembalikan posisi baru di out */
  resolve(x: number, z: number, r: number, out: { x: number; z: number }): void {
    out.x = x; out.z = z;
    const cx = Math.floor(x / CC), cz = Math.floor(z / CC);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = this.cols.get(this.ckey(cx + dx, cz + dz)); if (!a) continue;
      for (let i = 0; i < a.length; i += 3) {
        const ox = out.x - a[i], oz = out.z - a[i + 1], rr = r + a[i + 2];
        const d2 = ox * ox + oz * oz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; out.x = a[i] + (ox / d) * rr; out.z = a[i + 1] + (oz / d) * rr; }
      }
    }
  }
  blocked(x: number, z: number, r: number): boolean {
    const cx = Math.floor(x / CC), cz = Math.floor(z / CC);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = this.cols.get(this.ckey(cx + dx, cz + dz)); if (!a) continue;
      for (let i = 0; i < a.length; i += 3) { const ox = x - a[i], oz = z - a[i + 1], rr = r + a[i + 2]; if (ox * ox + oz * oz < rr * rr) return true; }
    }
    return false;
  }
  /** daftar collider di sekitar (untuk minimap) */
  nearCols(x: number, z: number, R: number, cb: (x: number, z: number, r: number) => void): void {
    const x0 = Math.floor((x - R) / CC), x1 = Math.floor((x + R) / CC), z0 = Math.floor((z - R) / CC), z1 = Math.floor((z + R) / CC);
    const seen = new Set<number>();
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const a = this.cols.get(this.ckey(cx, cz)); if (!a) continue;
      for (let i = 0; i < a.length; i += 3) { const h = a[i] * 7919 + a[i + 1]; if (seen.has(h)) continue; seen.add(h); cb(a[i], a[i + 1], a[i + 2]); }
    }
  }

  private paintGround(gx: number, gz: number): void {
    const b = this.biome;
    const pos = this.gGeo.attributes.position as THREE.BufferAttribute;
    const col = this.gGeo.attributes.color as THREE.BufferAttribute;
    const A = this.tmpC.setHex(b.groundA), B = new THREE.Color(b.groundB), C = new THREE.Color(b.groundC), P = new THREE.Color(b.path);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + gx, z = pos.getZ(i) + gz;
      const n1 = vnoise(x * 0.08, z * 0.08), n2 = vnoise(x * 0.3 + 50, z * 0.3), n3 = hash2(Math.floor(x * 2), Math.floor(z * 2));
      c.copy(A).lerp(B, n1);
      c.lerp(C, Math.max(0, n2 - 0.55) * 1.6);
      const pth = isPath(x, z);
      if (pth > 0) c.lerp(P, Math.min(1, pth * 1.6) * (0.75 + n3 * 0.25));
      const v = 0.92 + n3 * 0.12;
      col.setXYZ(i, c.r * v, c.g * v, c.b * v);
    }
    col.needsUpdate = true;
  }

  update(dt: number, px: number, pz: number): void {
    this.t += dt;
    const ccx = Math.floor(px / CH), ccz = Math.floor(pz / CH);
    if (ccx !== this.ccx || ccz !== this.ccz) { this.ccx = ccx; this.ccz = ccz; this.rebuild(ccx, ccz); }
    const gx = Math.round(px / SNAP) * SNAP, gz = Math.round(pz / SNAP) * SNAP;
    if (gx !== this.gx || gz !== this.gz) { this.gx = gx; this.gz = gz; this.ground.position.set(gx, 0, gz); this.paintGround(gx, gz); }
    this.sun.position.set(px + 9, 24, pz + 7);
    this.sun.target.position.set(px, 0, pz);
    // partikel ambient: membungkus di sekitar pemain
    const p = this.biome.particle, a = this.ambPos;
    const N = Math.min(a.length / 3, Math.round(p.count * this.ambScale));
    (this.amb.geometry as THREE.BufferGeometry).setDrawRange(0, N);
    const H = 12, W = 25;
    for (let i = 0; i < N; i++) {
      const s = this.ambSeed[i];
      let x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
      y -= p.fall * dt * (0.6 + (s % 1) * 0.8);
      x += Math.sin(this.t * 0.7 + s) * p.drift * dt + p.drift * 0.4 * dt;
      z += Math.cos(this.t * 0.5 + s * 1.3) * p.drift * dt;
      if (y < 0) y += H; else if (y > H) y -= H;
      if (x - px > W) x -= 2 * W; else if (x - px < -W) x += 2 * W;
      if (z - pz > W) z -= 2 * W; else if (z - pz < -W) z += 2 * W;
      a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
    }
    (this.amb.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
