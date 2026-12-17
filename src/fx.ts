import * as THREE from 'three';

/** Pita jejak pedang: sampel (ujung, pangkal) di ruang dunia, memudar berdasarkan umur. */
export class SwordTrail {
  readonly mesh: THREE.Mesh;
  private n: number;
  private tips: Float32Array; private bases: Float32Array; private ages: Float32Array;
  private count = 0;
  private pos: Float32Array; private colA: Float32Array;
  private geo: THREE.BufferGeometry;
  private color = new THREE.Color();
  private last = new Float32Array(6); private hasLast = false;
  on = false;
  constructor(color: number, n = 24, private maxAge = 0.16) {
    this.n = n;
    this.tips = new Float32Array(n * 3); this.bases = new Float32Array(n * 3); this.ages = new Float32Array(n);
    this.pos = new Float32Array(n * 2 * 3); this.colA = new Float32Array(n * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colA, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.color.setHex(color);
  }
  setColor(c: number) { this.color.setHex(c); }
  private push(t: THREE.Vector3 | number[], b: THREE.Vector3 | number[]) {
    // geser ke belakang (n kecil, murah)
    const n = this.n;
    this.tips.copyWithin(3, 0, (n - 1) * 3); this.bases.copyWithin(3, 0, (n - 1) * 3); this.ages.copyWithin(1, 0, n - 1);
    const tv = t instanceof THREE.Vector3 ? [t.x, t.y, t.z] : t, bv = b instanceof THREE.Vector3 ? [b.x, b.y, b.z] : b;
    this.tips[0] = tv[0]; this.tips[1] = tv[1]; this.tips[2] = tv[2];
    this.bases[0] = bv[0]; this.bases[1] = bv[1]; this.bases[2] = bv[2];
    this.ages[0] = 0;
    this.count = Math.min(n, this.count + 1);
  }
  update(dt: number, tip: THREE.Vector3, base: THREE.Vector3): void {
    for (let i = 0; i < this.count; i++) this.ages[i] += dt;
    while (this.count > 0 && this.ages[this.count - 1] > this.maxAge) this.count--;
    if (this.on) {
      if (this.hasLast) {
        // satu sampel tengah agar lengkung tetap halus pada fps rendah
        const L = this.last;
        this.push([(L[0] + tip.x) / 2, (L[1] + tip.y) / 2, (L[2] + tip.z) / 2], [(L[3] + base.x) / 2, (L[4] + base.y) / 2, (L[5] + base.z) / 2]);
        this.ages[0] = dt * 0.5;
      }
      this.push(tip, base);
      this.last.set([tip.x, tip.y, tip.z, base.x, base.y, base.z]); this.hasLast = true;
    } else this.hasLast = false;
    const c = this.color;
    for (let i = 0; i < this.n; i++) {
      const j = Math.min(i, Math.max(0, this.count - 1));
      const k = this.count > 1 ? Math.max(0, 1 - this.ages[j] / this.maxAge) : 0;
      const a = k * k;
      this.pos.set([this.tips[j * 3], this.tips[j * 3 + 1], this.tips[j * 3 + 2]], i * 6);
      // pangkal mendekat ke ujung saat memudar → pita meruncing
      const bx = this.bases[j * 3], by = this.bases[j * 3 + 1], bz = this.bases[j * 3 + 2];
      const f = 0.25 + 0.75 * k;
      this.pos.set([this.tips[j * 3] + (bx - this.tips[j * 3]) * f, this.tips[j * 3 + 1] + (by - this.tips[j * 3 + 1]) * f, this.tips[j * 3 + 2] + (bz - this.tips[j * 3 + 2]) * f], i * 6 + 3);
      const w = i < 2 ? 1.15 : 1;
      this.colA.set([c.r * a * 0.85 * w, c.g * a * 0.85 * w, c.b * a * 0.85 * w], i * 6);
      this.colA.set([c.r * a * 0.06, c.g * a * 0.06, c.b * a * 0.06], i * 6 + 3);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.mesh.visible = this.count > 1;
  }
  clear() { this.count = 0; this.hasLast = false; this.mesh.visible = false; }
}

/** Partikel instanced aditif (percikan, kabut roh, debu, bara). */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private max: number;
  private px: Float32Array; private py: Float32Array; private pz: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private life: Float32Array; private maxLife: Float32Array; private size: Float32Array; private grav: Float32Array; private drag: Float32Array;
  private cr: Float32Array; private cg: Float32Array; private cb: Float32Array;
  private alive = 0;
  private dm = new THREE.Object3D(); private col = new THREE.Color();
  scale = 1; // 0.5 pada kualitas rendah
  constructor(max = 600) {
    this.max = max;
    const f = () => new Float32Array(max);
    this.px = f(); this.py = f(); this.pz = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.life = f(); this.maxLife = f(); this.size = f(); this.grav = f(); this.drag = f(); this.cr = f(); this.cg = f(); this.cb = f();
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, this.col.setRGB(1, 1, 1));
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** spread = kecepatan acak, up = dorongan vertikal */
  emit(n: number, x: number, y: number, z: number, color: number, o: { speed?: number; up?: number; life?: number; size?: number; grav?: number; drag?: number; dir?: number; cone?: number; spread?: number } = {}): void {
    n = Math.max(1, Math.round(n * this.scale));
    this.col.setHex(color);
    const sp = o.speed ?? 4, up = o.up ?? 2, life = o.life ?? 0.45, size = o.size ?? 0.08, grav = o.grav ?? -9, drag = o.drag ?? 2, sprd = o.spread ?? 0.2;
    for (let k = 0; k < n; k++) {
      if (this.alive >= this.max) return;
      const i = this.alive++;
      const a = o.dir !== undefined ? o.dir + (Math.random() - 0.5) * (o.cone ?? 1.2) : Math.random() * Math.PI * 2;
      const s = sp * (0.35 + Math.random() * 0.65);
      this.px[i] = x + (Math.random() - 0.5) * sprd; this.py[i] = y + (Math.random() - 0.5) * sprd; this.pz[i] = z + (Math.random() - 0.5) * sprd;
      this.vx[i] = Math.sin(a) * s; this.vz[i] = Math.cos(a) * s; this.vy[i] = up * (0.4 + Math.random() * 0.8);
      this.maxLife[i] = this.life[i] = life * (0.6 + Math.random() * 0.6);
      this.size[i] = size * (0.6 + Math.random() * 0.8); this.grav[i] = grav; this.drag[i] = drag;
      this.cr[i] = this.col.r; this.cg[i] = this.col.g; this.cb[i] = this.col.b;
    }
  }
  private kill(i: number) {
    const j = --this.alive;
    if (i === j) return;
    this.px[i] = this.px[j]; this.py[i] = this.py[j]; this.pz[i] = this.pz[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j];
    this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.size[i] = this.size[j]; this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
    this.cr[i] = this.cr[j]; this.cg[i] = this.cg[j]; this.cb[i] = this.cb[j];
  }
  update(dt: number): void {
    for (let i = 0; i < this.alive; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); i--; continue; }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d; this.vz[i] *= d; this.vy[i] = this.vy[i] * d + this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.03) { this.py[i] = 0.03; this.vy[i] *= -0.3; }
    }
    const dm = this.dm;
    for (let i = 0; i < this.alive; i++) {
      const k = this.life[i] / this.maxLife[i];
      dm.position.set(this.px[i], this.py[i], this.pz[i]);
      const s = this.size[i] * (0.3 + 0.7 * k);
      const sp = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
      dm.scale.set(s, s * (1 + Math.min(3, sp * 0.15)), s);
      dm.lookAt(this.px[i] + this.vx[i], this.py[i] + this.vy[i], this.pz[i] + this.vz[i]);
      dm.rotateX(Math.PI / 2);
      dm.updateMatrix();
      this.mesh.setMatrixAt(i, dm.matrix);
      this.mesh.setColorAt(i, this.col.setRGB(this.cr[i] * k, this.cg[i] * k, this.cb[i] * k));
    }
    this.mesh.count = this.alive;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.alive = 0; this.mesh.count = 0; }
}
