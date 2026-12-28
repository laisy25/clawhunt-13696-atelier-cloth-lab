/**
 * Atelier Cloth Lab - deterministic XPBD cloth solver.
 *
 * Pure ESM, no DOM, no dependencies: the same module runs in the browser and
 * in Node (tests). All state lives in typed arrays so a frame allocates nothing
 * except the small stats object.
 *
 * Model
 * -----
 * - Grid mesh (cols x rows cells), particles at cell corners.
 * - Distance constraints: structural (stretch), shear (diagonals), bending
 *   (2-cell spans). XPBD compliance turns the stretch/shear into stiff springs
 *   and the bend constraints into soft rods.
 * - Semi-implicit Euler prediction, fixed dt with substepping.
 * - External forces: gravity plus a seeded, smoothly varying wind field;
 *   the wind drag is linear in the relative air velocity and scaled by how
 *   squarely each particle's normal faces the flow.
 * - Collisions: analytic sphere and floor, with tangential friction.
 * - Tearing: a structural constraint breaks when its XPBD tension exceeds the
 *   material break force; user cutting removes constraints near a point.
 */

import { buildConfig, FABRICS, GUST_DURATION, GUST_STRENGTH, bendMultiplier } from '../config.js';

const WIND_TMP = new Float64Array(3);

export class ClothSolver {
  constructor(config = buildConfig('drape')) {
    this.config = config;
    this.cols = config.cols;
    this.rows = config.rows;
    this.nx = this.cols + 1;
    this.ny = this.rows + 1;
    this.count = this.nx * this.ny;
    this.dx = config.width / config.cols;
    this.dy = config.height / config.rows;
    this.mass = Math.max(1e-9, config.arealMass * this.dx * this.dy);
    this.invMassBase = 1 / this.mass;

    this.pos = new Float64Array(this.count * 3);
    this.prev = new Float64Array(this.count * 3);
    this.vel = new Float64Array(this.count * 3);
    this.normals = new Float64Array(this.count * 3);
    this.invMass = new Float64Array(this.count);
    this.pinned = new Uint8Array(this.count);
    this.pinSnapshot = new Float64Array(this.count * 3);

    this.fixedDt = config.fixedDt;
    this.gustTimer = 0;
    this.time = 0;
    this.grab = null;

    // Side-seam module: pair the left and right boundary particles of every
    // row. The pairs live in their own list so the regular constraint count
    // (and all existing metrics) are unchanged when the seam is off.
    this.seamPairs = [];
    for (let r = 0; r <= this.rows; r++) {
      this.seamPairs.push([this.index(0, r), this.index(this.cols, r)]);
    }
    this.seamCount = this.seamPairs.length;
    this.seamRest = config.seamRest ?? 0.02;
    this.seamCompliance = config.seamCompliance ?? 0.12;
    this.seamLambda = new Float64Array(this.seamCount);

    this._buildConstraints();
    this.reset();
  }

  /* ------------------------------------------------------------------ */
  /* Topology                                                            */
  /* ------------------------------------------------------------------ */

  index(col, row) {
    return row * this.nx + col;
  }

  _buildConstraints() {
    const { cols, rows, width, height } = this.config;
    const dx = width / cols;
    const dy = height / rows;
    const rest = [];
    const ci = [];
    const cj = [];
    const kind = [];
    const alpha = [];
    const bend = this.config.bendCompliance;
    const shear = this.config.shearCompliance;

    const add = (c0, r0, c1, r1, length, k, compliance) => {
      ci.push(this.index(c0, r0));
      cj.push(this.index(c1, r1));
      rest.push(length);
      kind.push(k);
      alpha.push(compliance);
    };

    // Structural: horizontal + vertical.
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) add(c, r, c + 1, r, dx, 0, 0);
    }
    for (let c = 0; c <= cols; c++) {
      for (let r = 0; r < rows; r++) add(c, r, c, r + 1, dy, 0, 0);
    }
    this.structuralCount = ci.length;

    // Shear: both diagonals of every cell.
    const diag = Math.hypot(dx, dy);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        add(c, r, c + 1, r + 1, diag, 1, shear);
        add(c + 1, r, c, r + 1, diag, 1, shear);
      }
    }

    // Bending: two-cell spans.
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c + 2 <= cols; c++) add(c, r, c + 2, r, dx * 2, 2, bend);
    }
    for (let c = 0; c <= cols; c++) {
      for (let r = 0; r + 2 <= rows; r++) add(c, r, c, r + 2, dy * 2, 2, bend);
    }

    this.ci = Int32Array.from(ci);
    this.cj = Int32Array.from(cj);
    this.rest = Float64Array.from(rest);
    this.kind = Uint8Array.from(kind);
    this.alpha = Float64Array.from(alpha);
    this.active = new Uint8Array(ci.length);
    this.lambda = new Float64Array(ci.length);
    this.constraintCount = ci.length;
  }

  /* ------------------------------------------------------------------ */
  /* Lifecycle                                                           */
  /* ------------------------------------------------------------------ */

  reset() {
    const { cols, rows, width, height, topY } = this.config;
    const dx = width / cols;
    const dy = height / rows;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = this.index(c, r) * 3;
        this.pos[i] = -width / 2 + c * dx;
        this.pos[i + 1] = topY - r * dy;
        this.pos[i + 2] = 0;
      }
    }
    this.prev.set(this.pos);
    this.vel.fill(0);
    this.normals.fill(0);
    this.invMass.fill(this.invMassBase);
    this.pinned.fill(0);

    for (const [c, r] of this.config.pins) {
      const idx = this.index(
        Math.min(cols, Math.max(0, c)),
        Math.min(rows, Math.max(0, r))
      );
      this.pinned[idx] = 1;
      this.invMass[idx] = 0;
      this.vel[idx * 3] = 0;
      this.vel[idx * 3 + 1] = 0;
      this.vel[idx * 3 + 2] = 0;
    }
    this.pinSnapshot.set(this.pos);

    this.active.fill(1);
    this.lambda.fill(0);
    this.seamLambda.fill(0);
    this.torn = 0;
    this.cut = 0;
    this.time = 0;
    this.gustTimer = 0;
    this.grab = null;
    this._computeNormals();
  }

  /** Live side-seam toggle. Seam constraints do not tear; they are a separate
   * module so turning the seam off leaves the base cloth exactly unchanged. */
  setSeam(on) {
    this.config.seam = !!on;
    this.seamLambda.fill(0);
    return this.config.seam;
  }

  seamActiveCount() {
    return this.config.seam ? this.seamCount : 0;
  }

  measureSeamGap() {
    let sum = 0;
    let max = 0;
    const p = this.pos;
    for (const [a, b] of this.seamPairs) {
      const d = Math.hypot(
        p[a * 3] - p[b * 3],
        p[a * 3 + 1] - p[b * 3 + 1],
        p[a * 3 + 2] - p[b * 3 + 2]
      );
      sum += d;
      if (d > max) max = d;
    }
    return {
      mean: this.seamCount ? sum / this.seamCount : 0,
      max,
      pairs: this.seamCount,
      active: this.seamActiveCount(),
      enabled: !!this.config.seam
    };
  }

  /** One object with the canonical per-module metrics (see docs/METRICS.md). */
  getModuleMetrics() {
    const strain = this.measureStrain();
    const seam = this.measureSeamGap();
    return {
      solver: {
        time: this.time,
        vertices: this.count,
        constraints: this.constraintCount,
        active: this.activeCount(),
        meanStrain: strain.mean,
        maxStrain: strain.max,
        structuralEdges: strain.count,
        kineticEnergy: this.kineticEnergy(),
        pins: this.pinCount()
      },
      collision: {
        sphereGap: this.minSphereDistance(),
        floorGap: this.minFloorDistance()
      },
      tearing: {
        torn: this.torn,
        cut: this.cut,
        active: this.activeCount()
      },
      seam: {
        pairs: seam.pairs,
        active: seam.active,
        enabled: seam.enabled,
        gapMean: seam.mean,
        gapMax: seam.max,
        restLength: this.seamRest,
        compliance: this.seamCompliance
      },
      data: {
        arealMass: this.config.arealMass,
        mass: this.mass,
        invMass: this.invMassBase,
        shearCompliance: this.config.shearCompliance,
        bendCompliance: this.config.bendCompliance,
        aero: this.config.aero,
        breakForce: this.config.breakForce
      }
    };
  }

  triggerGust() {
    this.gustTimer = GUST_DURATION;
  }

  /**
   * Live material switch: update mass, aero, tear threshold and bend
   * compliance without discarding the current shape.
   */
  setMaterial(id) {
    const fabric = FABRICS[id];
    if (!fabric) return false;
    const cfg = this.config;
    cfg.material = id;
    cfg.arealMass = fabric.arealMass;
    cfg.shearCompliance = fabric.shearCompliance;
    cfg.aero = fabric.aero;
    cfg.breakForce = fabric.breakForce;
    cfg.bendCompliance = fabric.bendCompliance * bendMultiplier(cfg.bend);
    this.mass = Math.max(1e-9, cfg.arealMass * this.dx * this.dy);
    this.invMassBase = 1 / this.mass;
    for (let i = 0; i < this.count; i++) {
      if (!this.pinned[i]) this.invMass[i] = this.invMassBase;
    }
    for (let k = 0; k < this.constraintCount; k++) {
      if (this.kind[k] === 1) this.alpha[k] = cfg.shearCompliance;
      else if (this.kind[k] === 2) this.alpha[k] = cfg.bendCompliance;
    }
    return true;
  }

  /** Live bend slider: update the compliance of every bend constraint. */
  setBend(bend) {
    const cfg = this.config;
    cfg.bend = Math.min(100, Math.max(0, Number(bend) || 0));
    cfg.bendCompliance = FABRICS[cfg.material].bendCompliance * bendMultiplier(cfg.bend);
    for (let k = 0; k < this.constraintCount; k++) {
      if (this.kind[k] === 2) this.alpha[k] = cfg.bendCompliance;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Queries                                                             */
  /* ------------------------------------------------------------------ */

  pinCount() {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.pinned[i]) n++;
    return n;
  }

  activeCount() {
    let n = 0;
    for (let k = 0; k < this.constraintCount; k++) if (this.active[k]) n++;
    return n;
  }

  /** Signed strain of active structural constraints, plus its spread. */
  measureStrain() {
    let sum = 0;
    let max = 0;
    let n = 0;
    const p = this.pos;
    for (let k = 0; k < this.structuralCount; k++) {
      if (!this.active[k]) continue;
      const a = this.ci[k] * 3;
      const b = this.cj[k] * 3;
      const dx = p[a] - p[b];
      const dy = p[a + 1] - p[b + 1];
      const dz = p[a + 2] - p[b + 2];
      const strain = (Math.hypot(dx, dy, dz) - this.rest[k]) / this.rest[k];
      sum += strain;
      if (strain > max) max = strain;
      n++;
    }
    return { mean: n ? sum / n : 0, max, count: n };
  }

  kineticEnergy() {
    let ke = 0;
    const v = this.vel;
    for (let i = 0; i < this.count; i++) {
      const j = i * 3;
      if (this.invMass[i] === 0) continue;
      ke += 0.5 * this.mass * (v[j] * v[j] + v[j + 1] * v[j + 1] + v[j + 2] * v[j + 2]);
    }
    return ke;
  }

  minSphereDistance() {
    const s = this.config.sphere;
    if (!s) return Infinity;
    let min = Infinity;
    const p = this.pos;
    for (let i = 0; i < this.count * 3; i += 3) {
      const d = Math.hypot(
        p[i] - s.center[0],
        p[i + 1] - s.center[1],
        p[i + 2] - s.center[2]
      ) - s.radius;
      if (d < min) min = d;
    }
    return min;
  }

  minFloorDistance() {
    let min = Infinity;
    const p = this.pos;
    for (let i = 1; i < this.count * 3; i += 3) {
      const d = p[i] - this.config.floor;
      if (d < min) min = d;
    }
    return min;
  }

  getStats() {
    const strain = this.measureStrain();
    const seam = this.measureSeamGap();
    return {
      time: this.time,
      vertices: this.count,
      constraints: this.constraintCount,
      active: this.activeCount(),
      torn: this.torn,
      cut: this.cut,
      pins: this.pinCount(),
      meanStrain: strain.mean,
      maxStrain: strain.max,
      kineticEnergy: this.kineticEnergy(),
      seamPairs: seam.pairs,
      seamActive: seam.active,
      seamGapMean: seam.mean,
      seamGapMax: seam.max
    };
  }

  /** FNV-1a over positions quantised to 1e-6 m. Stable across calls. */
  stateHash() {
    let h = 0x811c9dc5;
    const p = this.pos;
    for (let i = 0; i < p.length; i++) {
      let q = Math.round(p[i] * 1e6) | 0;
      for (let b = 0; b < 4; b++) {
        h ^= q & 0xff;
        h = Math.imul(h, 0x01000193);
        q >>= 8;
      }
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  /* ------------------------------------------------------------------ */
  /* Wind                                                                */
  /* ------------------------------------------------------------------ */

  _windAt(out, x, y, z, t) {
    const base = this.config.wind;
    if (base <= 0 && this.gustTimer <= 0) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      return;
    }
    const phase = (this.config.seed % 10007) * 0.0137;
    let gust = 0;
    if (this.gustTimer > 0) {
      const u = Math.min(1, Math.max(0, this.gustTimer / GUST_DURATION));
      gust = GUST_STRENGTH * Math.sin(Math.PI * u);
    }
    const speed = base + gust;
    out[0] = speed * (0.72 + 0.15 * Math.sin(0.60 * t + y * 1.7 + phase) + 0.06 * Math.sin(1.3 * t + z * 2.1));
    out[1] = speed * 0.08 * Math.sin(0.80 * t + x * 1.3 + 0.7 + phase * 1.7);
    out[2] = -speed * (0.69 + 0.15 * Math.sin(0.90 * t + x * 0.9 + y * 0.6 + phase));
  }

  /* ------------------------------------------------------------------ */
  /* Normals                                                             */
  /* ------------------------------------------------------------------ */

  _computeNormals() {
    const n = this.normals;
    const p = this.pos;
    n.fill(0);
    const nx = this.nx;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const a = (r * nx + c) * 3;
        const b = a + 3;
        const d = a + nx * 3;
        const e = d + 3;

        // Triangle a-b-d
        let ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2];
        let bx = p[d] - p[a], by = p[d + 1] - p[a + 1], bz = p[d + 2] - p[a + 2];
        let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
        n[a] += cx; n[a + 1] += cy; n[a + 2] += cz;
        n[b] += cx; n[b + 1] += cy; n[b + 2] += cz;
        n[d] += cx; n[d + 1] += cy; n[d + 2] += cz;

        // Triangle b-e-d
        ax = p[e] - p[b]; ay = p[e + 1] - p[b + 1]; az = p[e + 2] - p[b + 2];
        bx = p[d] - p[b]; by = p[d + 1] - p[b + 1]; bz = p[d + 2] - p[b + 2];
        cx = ay * bz - az * by; cy = az * bx - ax * bz; cz = ax * by - ay * bx;
        n[b] += cx; n[b + 1] += cy; n[b + 2] += cz;
        n[e] += cx; n[e + 1] += cy; n[e + 2] += cz;
        n[d] += cx; n[d + 1] += cy; n[d + 2] += cz;
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const len = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      n[i] /= len;
      n[i + 1] /= len;
      n[i + 2] /= len;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Stepping                                                            */
  /* ------------------------------------------------------------------ */

  /** Advance by an exact number of fixed steps. */
  advance(seconds, dt = this.fixedDt) {
    const steps = Math.max(0, Math.round(seconds / dt));
    for (let s = 0; s < steps; s++) this.tick(dt);
    return steps;
  }

  /** One fixed frame: external forces + substeps. */
  tick(dt = this.fixedDt) {
    const substeps = Math.max(1, this.config.substeps | 0);
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) this._substep(h);
    this.time += dt;
    if (this.gustTimer > 0) this.gustTimer = Math.max(0, this.gustTimer - dt);
  }

  _substep(h) {
    const cfg = this.config;
    const p = this.pos;
    const prev = this.prev;
    const v = this.vel;
    const n = this.normals;
    const inv = this.invMass;
    const iterations = Math.max(1, cfg.iterations | 0);
    const damp = Math.exp(-cfg.damping * h);

    this._computeNormals();

    // Forces and semi-implicit prediction.
    const windOn = cfg.wind > 0 || this.gustTimer > 0;
    for (let i = 0; i < this.count; i++) {
      const j = i * 3;
      if (inv[i] === 0) continue;
      let ax = 0;
      let ay = -cfg.gravity;
      let az = 0;
      if (windOn) {
        this._windAt(WIND_TMP, p[j], p[j + 1], p[j + 2], this.time);
        const wx = WIND_TMP[0] - v[j];
        const wy = WIND_TMP[1] - v[j + 1];
        const wz = WIND_TMP[2] - v[j + 2];
        const rel = Math.hypot(wx, wy, wz);
        let shape = 1;
        if (rel > 1e-9) {
          const dn = Math.abs((wx * n[j] + wy * n[j + 1] + wz * n[j + 2]) / rel);
          shape = 0.35 + 0.65 * dn;
        }
        const coupling = cfg.aero * shape;
        ax = coupling * wx;
        ay = coupling * wy - cfg.gravity;
        az = coupling * wz;
      }
      const grab = this.grab;
      if (grab) {
        const gw = grab.weights[i];
        if (gw > 0) {
          const k = grab.k * gw;
          const c = grab.c * gw;
          ax += k * (grab.target[0] - p[j]) - c * v[j];
          ay += k * (grab.target[1] - p[j + 1]) - c * v[j + 1];
          az += k * (grab.target[2] - p[j + 2]) - c * v[j + 2];
        }
      }
      // Guard: a very strong gust on a single vertex should not tunnel it
      // through the form in one substep.
      const aLen = Math.hypot(ax, ay, az);
      if (aLen > 120) {
        const k = 120 / aLen;
        ax *= k; ay *= k; az *= k;
      }
      v[j] = (v[j] + ax * h) * damp;
      v[j + 1] = (v[j + 1] + ay * h) * damp;
      v[j + 2] = (v[j + 2] + az * h) * damp;
      prev[j] = p[j];
      prev[j + 1] = p[j + 1];
      prev[j + 2] = p[j + 2];
      p[j] += v[j] * h;
      p[j + 1] += v[j + 1] * h;
      p[j + 2] += v[j + 2] * h;
    }

    // XPBD iterations.
    for (let k = 0; k < this.constraintCount; k++) this.lambda[k] = 0;
    this.seamLambda.fill(0);
    const invH2 = 1 / (h * h);
    const seamAt = this.seamCompliance * invH2;
    for (let it = 0; it < iterations; it++) {
      for (let k = 0; k < this.constraintCount; k++) {
        if (!this.active[k]) continue;
        const i = this.ci[k];
        const j = this.cj[k];
        const wi = inv[i];
        const wj = inv[j];
        const wsum = wi + wj;
        if (wsum === 0) continue;
        const a = i * 3;
        const b = j * 3;
        let dx = p[a] - p[b];
        let dy = p[a + 1] - p[b + 1];
        let dz = p[a + 2] - p[b + 2];
        const len = Math.hypot(dx, dy, dz) || 1e-12;
        const C = len - this.rest[k];
        const at = this.alpha[k] * invH2;
        const dlambda = (-C - at * this.lambda[k]) / (wsum + at);
        this.lambda[k] += dlambda;
        const scale = dlambda / len;
        p[a] += wi * scale * dx;
        p[a + 1] += wi * scale * dy;
        p[a + 2] += wi * scale * dz;
        p[b] -= wj * scale * dx;
        p[b + 1] -= wj * scale * dy;
        p[b + 2] -= wj * scale * dz;
      }

      // Side-seam constraints: left/right edge pairs pulled toward a small
      // seam allowance. Kept out of the regular list so constraint counts and
      // the base cloth remain unchanged when the seam is off.
      if (cfg.seam) {
        for (let s = 0; s < this.seamCount; s++) {
          const [i, j] = this.seamPairs[s];
          const wi = inv[i];
          const wj = inv[j];
          const wsum = wi + wj;
          if (wsum === 0) continue;
          const a = i * 3;
          const b = j * 3;
          const dx = p[a] - p[b];
          const dy = p[a + 1] - p[b + 1];
          const dz = p[a + 2] - p[b + 2];
          const len = Math.hypot(dx, dy, dz) || 1e-12;
          const C = len - this.seamRest;
          const dlambda = (-C - seamAt * this.seamLambda[s]) / (wsum + seamAt);
          this.seamLambda[s] += dlambda;
          const scale = dlambda / len;
          p[a] += wi * scale * dx;
          p[a + 1] += wi * scale * dy;
          p[a + 2] += wi * scale * dz;
          p[b] -= wj * scale * dx;
          p[b + 1] -= wj * scale * dy;
          p[b + 2] -= wj * scale * dz;
        }
      }
    }

    // Tearing under tension (structural edges only).
    if (cfg.tear) {
      for (let k = 0; k < this.structuralCount; k++) {
        if (!this.active[k]) continue;
        const tension = -this.lambda[k] * invH2;
        if (tension > cfg.breakForce) {
          this.active[k] = 0;
          this.torn++;
        }
      }
    }

    // Analytic collisions, two passes so a sphere push cannot leave the floor.
    for (let pass = 0; pass < 2; pass++) {
      this._collideSphere();
      this._collideFloor();
    }

    // Recover velocities, clamp to a safe speed, and restore pins.
    const maxSpeed = cfg.maxSpeed;
    for (let i = 0; i < this.count; i++) {
      const j = i * 3;
      if (inv[i] === 0) {
        p[j] = this.pinSnapshot[j];
        p[j + 1] = this.pinSnapshot[j + 1];
        p[j + 2] = this.pinSnapshot[j + 2];
        v[j] = 0; v[j + 1] = 0; v[j + 2] = 0;
        continue;
      }
      let vx = (p[j] - prev[j]) / h;
      let vy = (p[j + 1] - prev[j + 1]) / h;
      let vz = (p[j + 2] - prev[j + 2]) / h;
      const speed = Math.hypot(vx, vy, vz);
      if (speed > maxSpeed) {
        const k = maxSpeed / speed;
        vx *= k; vy *= k; vz *= k;
      }
      v[j] = vx;
      v[j + 1] = vy;
      v[j + 2] = vz;
    }
  }

  _collideSphere() {
    const s = this.config.sphere;
    if (!s) return;
    const p = this.pos;
    const prev = this.prev;
    const inv = this.invMass;
    const cx = s.center[0], cy = s.center[1], cz = s.center[2];
    const radius = s.radius;
    const friction = s.friction;
    for (let i = 0; i < this.count; i++) {
      if (inv[i] === 0) continue;
      const j = i * 3;
      let dx = p[j] - cx;
      let dy = p[j + 1] - cy;
      let dz = p[j + 2] - cz;
      let dist = Math.hypot(dx, dy, dz);
      if (dist >= radius) continue;
      if (dist < 1e-9) {
        dx = 0; dy = 0; dz = 1; dist = 1;
      }
      const nx = dx / dist, ny = dy / dist, nz = dz / dist;
      p[j] = cx + nx * radius;
      p[j + 1] = cy + ny * radius;
      p[j + 2] = cz + nz * radius;
      // Tangential friction only when the particle was outside on the previous step.
      const px = prev[j] - cx, py = prev[j + 1] - cy, pz = prev[j + 2] - cz;
      if (Math.hypot(px, py, pz) >= radius) {
        let tx = p[j] - prev[j], ty = p[j + 1] - prev[j + 1], tz = p[j + 2] - prev[j + 2];
        const dn = tx * nx + ty * ny + tz * nz;
        tx -= dn * nx; ty -= dn * ny; tz -= dn * nz;
        p[j] -= friction * tx;
        p[j + 1] -= friction * ty;
        p[j + 2] -= friction * tz;
      }
    }
  }

  _collideFloor() {
    const floor = this.config.floor;
    const p = this.pos;
    const prev = this.prev;
    const inv = this.invMass;
    for (let i = 0; i < this.count; i++) {
      if (inv[i] === 0) continue;
      const j = i * 3;
      if (p[j + 1] >= floor) continue;
      p[j + 1] = floor;
      if (prev[j + 1] >= floor) {
        const k = 0.4;
        p[j] -= k * (p[j] - prev[j]);
        p[j + 2] -= k * (p[j + 2] - prev[j + 2]);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */

  /** Collect free particles around a world point, with a 1 -> 0 falloff. */
  collectGrab(center, radius = 0.16) {
    const p = this.pos;
    const inv = this.invMass;
    const r2 = radius * radius;
    const list = [];
    for (let i = 0; i < this.count; i++) {
      if (inv[i] === 0) continue;
      const j = i * 3;
      const dx = p[j] - center[0];
      const dy = p[j + 1] - center[1];
      const dz = p[j + 2] - center[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      list.push({ index: i, weight: 1 - Math.sqrt(d2) / radius });
    }
    return list;
  }

  /**
   * Install a spring/damper pull on a fixed particle set (pointer grab).
   * The target array is read live, so the caller can mutate it on every move.
   */
  setGrab(target, list, stiffness = 190, damping = 24) {
    if (!target || !list || list.length === 0) {
      this.grab = null;
      return false;
    }
    const weights = new Float64Array(this.count);
    for (const entry of list) {
      if (entry.index >= 0 && entry.index < this.count) weights[entry.index] = entry.weight;
    }
    this.grab = { target, weights, k: stiffness, c: damping };
    return true;
  }

  clearGrab() {
    this.grab = null;
  }

  /** Pull a previously collected particle set toward a target. The set is fixed
   * for the duration of a drag so the grab does not slip off when the target
   * moves farther than the collection radius. Used by tests and fallback tools;
   * the browser interaction uses setGrab(), which integrates a spring. */
  applyGrabList(target, strength, list) {
    if (!list || list.length === 0) return 0;
    const p = this.pos;
    const inv = this.invMass;
    let moved = 0;
    for (const entry of list) {
      const i = entry.index;
      if (inv[i] === 0) continue;
      const j = i * 3;
      const w = Math.min(1, strength * entry.weight);
      p[j] += (target[0] - p[j]) * w;
      p[j + 1] += (target[1] - p[j + 1]) * w;
      p[j + 2] += (target[2] - p[j + 2]) * w;
      moved++;
    }
    return moved;
  }

  /** Pull particles inside a world-space sphere toward a target. */
  applyGrab(target, radius = 0.16, strength = 0.35) {
    if (!(radius > 0)) return 0;
    const p = this.pos;
    const inv = this.invMass;
    const r2 = radius * radius;
    const [tx, ty, tz] = target;
    let moved = 0;
    for (let i = 0; i < this.count; i++) {
      if (inv[i] === 0) continue;
      const j = i * 3;
      const dx = p[j] - tx;
      const dy = p[j + 1] - ty;
      const dz = p[j + 2] - tz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r2) continue;
      const f = 1 - Math.sqrt(d2) / radius;
      const w = Math.min(1, strength * f * (2 - f));
      p[j] -= dx * w;
      p[j + 1] -= dy * w;
      p[j + 2] -= dz * w;
      moved++;
    }
    return moved;
  }

  /** Remove every constraint whose midpoint lies inside a world-space ball. */
  cutAt(point, radius = 0.055) {
    const p = this.pos;
    const [cx, cy, cz] = point;
    const r2 = radius * radius;
    let removed = 0;
    for (let k = 0; k < this.constraintCount; k++) {
      if (!this.active[k]) continue;
      const a = this.ci[k] * 3;
      const b = this.cj[k] * 3;
      const mx = (p[a] + p[b]) * 0.5 - cx;
      const my = (p[a + 1] + p[b + 1]) * 0.5 - cy;
      const mz = (p[a + 2] + p[b + 2]) * 0.5 - cz;
      if (mx * mx + my * my + mz * mz <= r2) {
        this.active[k] = 0;
        removed++;
      }
    }
    this.cut += removed;
    return removed;
  }

  /** Toggle a particle pin. Returns the new pinned state. */
  togglePin(index) {
    if (index < 0 || index >= this.count) return false;
    const j = index * 3;
    if (this.pinned[index]) {
      this.pinned[index] = 0;
      this.invMass[index] = this.invMassBase;
      this.vel[j] = 0;
      this.vel[j + 1] = 0;
      this.vel[j + 2] = 0;
      return false;
    }
    this.pinned[index] = 1;
    this.invMass[index] = 0;
    this.vel[j] = 0;
    this.vel[j + 1] = 0;
    this.vel[j + 2] = 0;
    this.pinSnapshot[j] = this.pos[j];
    this.pinSnapshot[j + 1] = this.pos[j + 1];
    this.pinSnapshot[j + 2] = this.pos[j + 2];
    return true;
  }
}

export function createSolver(sceneId, overrides) {
  return new ClothSolver(buildConfig(sceneId, overrides));
}
