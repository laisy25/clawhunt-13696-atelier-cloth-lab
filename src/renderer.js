/**
 * Atelier Cloth Lab - Canvas 2D software renderer.
 *
 * Renders the solver's 3D cloth as depth-sorted shaded quads with a fake
 * studio light, an analytic sphere and floor, and a seeded wind-streak layer.
 * No WebGL, no textures, no external assets: everything is drawn from the
 * solver's particle positions and the material palette.
 */

import { FABRICS } from './config.js';

const DEG = Math.PI / 180;
const FIT_WIDTH = 2.7;
const FIT_HEIGHT = 3.0;
const LIGHT = (() => {
  const v = [-0.48, 0.66, 0.58];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const WIND_PARTICLES = 64;

const STRAIN_STOPS = [
  [0.0, 47, 111, 115],
  [0.12, 216, 181, 110],
  [0.24, 224, 106, 69],
  [0.42, 196, 44, 66],
  [0.65, 250, 232, 210]
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function strainColor(t) {
  const x = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < STRAIN_STOPS.length - 2 && x > STRAIN_STOPS[i + 1][0]) i++;
  const a = STRAIN_STOPS[i];
  const b = STRAIN_STOPS[i + 1];
  const k = (x - a[0]) / (b[0] - a[0]);
  return `rgb(${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))},${Math.round(lerp(a[3], b[3], k))})`;
}

function buildShadeTable(fabric) {
  const levels = 48;
  const table = new Array(levels);
  for (let i = 0; i < levels; i++) {
    const t = 0.22 + (i / (levels - 1)) * 1.12;
    const r = Math.min(255, Math.round(fabric.color[0] * t + fabric.sheen * 28 * Math.max(0, t - 0.85)));
    const g = Math.min(255, Math.round(fabric.color[1] * t + fabric.sheen * 26 * Math.max(0, t - 0.85)));
    const b = Math.min(255, Math.round(fabric.color[2] * t + fabric.sheen * 22 * Math.max(0, t - 0.85)));
    table[i] = `rgb(${r},${g},${b})`;
  }
  return table;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.solver = null;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.time = 0;
    this._shadeCache = new Map();
    this._strainTable = Array.from({ length: 64 }, (_, i) => strainColor(i / 63));
    this.windParticles = this._makeWindParticles();
    this.resize();
  }

  _makeWindParticles() {
    let seed = 0x9e3779b9;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const list = [];
    for (let i = 0; i < WIND_PARTICLES; i++) {
      list.push({
        x: -1.7 + rnd() * 3.4,
        y: -0.7 + rnd() * 1.9,
        z: -1.5 + rnd() * 3.2,
        speed: 0.75 + rnd() * 0.6
      });
    }
    return list;
  }

  setSolver(solver) {
    this.solver = solver;
    const n = solver.count;
    this.sx = new Float32Array(n);
    this.sy = new Float32Array(n);
    this.sz = new Float32Array(n);
    this.nx = new Float32Array(n * 3);
    this.ny = new Float32Array(n * 3);
    this.nz = new Float32Array(n * 3);
    this.quadOrder = new Int32Array(solver.cols * solver.rows);
    this.quadDepth = new Float32Array(solver.cols * solver.rows);
    this.quadLevel = new Uint8Array(solver.cols * solver.rows);
    this.quadTone = new Uint8Array(solver.cols * solver.rows);
    for (let i = 0; i < this.quadOrder.length; i++) this.quadOrder[i] = i;
    this._shadeCache.clear();
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  _camera(solver) {
    const cam = solver.config.camera;
    const pos = cam.position;
    const target = cam.target;
    let fx = target[0] - pos[0];
    let fy = target[1] - pos[1];
    let fz = target[2] - pos[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    // right = forward x up, with up = +y
    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; rz /= rl;
    // up' = right x forward
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;
    const aspect = this.w / this.h;
    const tan = Math.tan((cam.fov * DEG) / 2);
    const dist = Math.max(FIT_WIDTH / (2 * aspect * tan), FIT_HEIGHT / (2 * tan));
    const cx = target[0] - fx * dist;
    const cy = target[1] - fy * dist;
    const cz = target[2] - fz * dist;
    return {
      cx, cy, cz, fx, fy, fz,
      rx, ry, rz,
      ux, uy, uz,
      f: (this.h / 2) / tan,
      ox: this.w / 2,
      oy: this.h / 2
    };
  }

  _project(cam, x, y, z, out, offset) {    const dx = x - cam.cx;
    const dy = y - cam.cy;
    const dz = z - cam.cz;
    const zc = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (zc < 0.02) {
      out[offset] = NaN;
      out[offset + 1] = NaN;
      out[offset + 2] = zc;
      return;
    }
    const xc = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    const yc = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    out[offset] = cam.ox + (cam.f * xc) / zc;
    out[offset + 1] = cam.oy - (cam.f * yc) / zc;
    out[offset + 2] = zc;
  }

  /** Screen (CSS px) -> world point on the horizontal plane z = zPlane. */
  unproject(sx, sy, zPlane) {
    const solver = this.solver;
    if (!solver) return [0, 0, 0];
    const cam = this._camera(solver);
    let dx = cam.rx * (sx - cam.ox) - cam.ux * (sy - cam.oy) + cam.fx * cam.f;
    let dy = cam.ry * (sx - cam.ox) - cam.uy * (sy - cam.oy) + cam.fy * cam.f;
    let dz = cam.rz * (sx - cam.ox) - cam.uz * (sy - cam.oy) + cam.fz * cam.f;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    if (Math.abs(dz) < 1e-6) return [cam.cx, cam.cy, cam.cz];
    const t = (zPlane - cam.cz) / dz;
    return [cam.cx + dx * t, cam.cy + dy * t, cam.cz + dz * t];
  }

  _computeNormals(solver) {
    const { pos, cols, rows, nx: stride } = solver;
    const N = this.nx;
    const nx = this.nx, ny = this.ny, nz = this.nz;
    nx.fill(0); ny.fill(0); nz.fill(0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = (r * stride + c) * 3;
        const b = a + 3;
        const d = a + stride * 3;
        const e = d + 3;
        // a-b-d
        let ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2];
        let bx = pos[d] - pos[a], by = pos[d + 1] - pos[a + 1], bz = pos[d + 2] - pos[a + 2];
        let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
        nx[a] += cx; ny[a] += cy; nz[a] += cz;
        nx[b] += cx; ny[b] += cy; nz[b] += cz;
        nx[d] += cx; ny[d] += cy; nz[d] += cz;
        // b-e-d
        ax = pos[e] - pos[b]; ay = pos[e + 1] - pos[b + 1]; az = pos[e + 2] - pos[b + 2];
        bx = pos[d] - pos[b]; by = pos[d + 1] - pos[b + 1]; bz = pos[d + 2] - pos[b + 2];
        cx = ay * bz - az * by; cy = az * bx - ax * bz; cz = ax * by - ay * bx;
        nx[b] += cx; ny[b] += cy; nz[b] += cz;
        nx[e] += cx; ny[e] += cy; nz[e] += cz;
        nx[d] += cx; ny[d] += cy; nz[d] += cz;
      }
    }
    const count = solver.count;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const len = Math.hypot(nx[j], ny[j], nz[j]) || 1;
      nx[j] /= len; ny[j] /= len; nz[j] /= len;
    }
  }

  _shadeTable(fabric) {
    let table = this._shadeCache.get(fabric.id);
    if (!table) {
      table = buildShadeTable(fabric);
      this._shadeCache.set(fabric.id, table);
    }
    return table;
  }

  render(dt, options = {}) {
    const solver = this.solver;
    const ctx = this.ctx;
    if (!solver || this.w === 0) return;
    const { w, h, dpr } = this;
    const cfg = solver.config;
    const view = options.view || cfg.view;
    const material = FABRICS[cfg.material];
    const shade = this._shadeTable(material);
    const live = options.live !== false;
    if (live) this.time += dt;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = this._camera(solver);

    /* Background -------------------------------------------------------- */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c121b');
    bg.addColorStop(0.55, '#080c13');
    bg.addColorStop(1, '#04060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.44, h * 0.38, 10, w * 0.44, h * 0.38, Math.max(w, h) * 0.72);
    glow.addColorStop(0, 'rgba(112,150,190,0.16)');
    glow.addColorStop(0.45, 'rgba(50,70,100,0.07)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    /* Floor grid -------------------------------------------------------- */
    const floor = cfg.floor;
    const tmp = new Float64Array(3);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(150,175,205,0.075)';
    for (let x = -2.4; x <= 2.41; x += 0.3) {
      this._project(cam, x, floor, -1.6, tmp, 0);
      const x1 = tmp[0], y1 = tmp[1];
      this._project(cam, x, floor, 1.2, tmp, 0);
      if (Number.isFinite(x1) && Number.isFinite(tmp[0])) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(tmp[0], tmp[1]); ctx.stroke();
      }
    }
    for (let z = -1.6; z <= 1.21; z += 0.3) {
      this._project(cam, -2.4, floor, z, tmp, 0);
      const x1 = tmp[0], y1 = tmp[1];
      this._project(cam, 2.4, floor, z, tmp, 0);
      if (Number.isFinite(x1) && Number.isFinite(tmp[0])) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(tmp[0], tmp[1]); ctx.stroke();
      }
    }

    /* Sphere ------------------------------------------------------------ */
    const sphere = cfg.sphere;
    if (sphere) {
      const [scx, scy, scz] = sphere.center;
      this._project(cam, scx, scy, scz, tmp, 0);
      const sx = tmp[0], sy = tmp[1], sz = tmp[2];
      const radius = (cam.f * sphere.radius) / sz;
      if (Number.isFinite(sx) && radius > 0) {
        // contact shadow on the floor
        this._project(cam, scx, floor, scz, tmp, 0);
        const shx = tmp[0], shy = tmp[1];
        const shR = (cam.f * sphere.radius * 1.25) / Math.max(0.6, sz);
        const sh = ctx.createRadialGradient(shx, shy, shR * 0.1, shx, shy, shR);
        sh.addColorStop(0, 'rgba(0,0,0,0.5)');
        sh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.translate(shx, shy);
        ctx.scale(1, 0.28);
        ctx.fillStyle = sh;
        ctx.beginPath();
        ctx.arc(0, 0, shR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const grad = ctx.createRadialGradient(
          sx - radius * 0.38, sy - radius * 0.42, radius * 0.08,
          sx, sy, radius * 1.05
        );
        grad.addColorStop(0, '#46566d');
        grad.addColorStop(0.35, '#2b3647');
        grad.addColorStop(0.78, '#141b26');
        grad.addColorStop(1, '#090d14');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(205,190,160,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // painterly rim light
        ctx.strokeStyle = 'rgba(230,196,138,0.22)';
        ctx.lineWidth = Math.max(1.5, radius * 0.025);
        ctx.beginPath();
        ctx.arc(sx, sy, radius * 0.96, -0.95, 0.15);
        ctx.stroke();
      }
    }

    /* Cloth ------------------------------------------------------------- */
    const p = solver.pos;
    const count = solver.count;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      this._project(cam, p[j], p[j + 1], p[j + 2], tmp, 0);
      this.sx[i] = tmp[0];
      this.sy[i] = tmp[1];
      this.sz[i] = tmp[2];
    }
    this._computeNormals(solver);

    const { cols, rows, nx: stride } = solver;
    const restX = solver.dx;
    const restY = solver.dy;
    const active = solver.active;
    const hBase = 0;
    const vBase = cols * (rows + 1);
    const cells = cols * rows;
    const quadDepth = this.quadDepth;
    const quadLevel = this.quadLevel;
    const quadTone = this.quadTone;
    const order = this.quadOrder;
    const strainView = view === 'strain';
    const wireView = view === 'wire';
    const maxStrainShown = 0.2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const q = r * cols + c;
        const a = r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        // Drop a quad when any of its four structural edges has been cut/torn.
        const top = hBase + r * cols + c;
        const bottom = hBase + (r + 1) * cols + c;
        const left = vBase + c * rows + r;
        const right = vBase + (c + 1) * rows + r;
        if (!active[top] || !active[bottom] || !active[left] || !active[right]) {
          quadTone[q] = 255;
          continue;
        }
        let i = a * 3, j = b * 3, k = d * 3, l = e * 3;
        // Smooth quad normal: average of the four vertex normals.
        let nxv = this.nx[a * 3] + this.nx[b * 3] + this.nx[d * 3] + this.nx[e * 3];
        let nyv = this.ny[a * 3] + this.ny[b * 3] + this.ny[d * 3] + this.ny[e * 3];
        let nzv = this.nz[a * 3] + this.nz[b * 3] + this.nz[d * 3] + this.nz[e * 3];
        const nl = Math.hypot(nxv, nyv, nzv) || 1;
        nxv /= nl; nyv /= nl; nzv /= nl;
        const cx = (p[i] + p[j] + p[k] + p[l]) / 4;
        const cy = (p[i + 1] + p[j + 1] + p[k + 1] + p[l + 1]) / 4;
        const cz = (p[i + 2] + p[j + 2] + p[k + 2] + p[l + 2]) / 4;
        let vx = cam.cx - cx, vy = cam.cy - cy, vz = cam.cz - cz;
        const vl = Math.hypot(vx, vy, vz) || 1;
        vx /= vl; vy /= vl; vz /= vl;
        let facing = nxv * vx + nyv * vy + nzv * vz;
        if (facing < 0) facing = -facing;
        const diffuse = Math.abs(nxv * LIGHT[0] + nyv * LIGHT[1] + nzv * LIGHT[2]);
        let hx = LIGHT[0] + vx, hy = LIGHT[1] + vy, hz = LIGHT[2] + vz;
        const hl = Math.hypot(hx, hy, hz) || 1;
        hx /= hl; hy /= hl; hz /= hl;
        const spec = material.sheen * 0.32 * Math.pow(Math.abs(nxv * hx + nyv * hy + nzv * hz), 8);
        const tone = Math.min(1, Math.max(0, 0.26 + 0.72 * diffuse + spec));

        quadDepth[q] = (this.sz[a] + this.sz[b] + this.sz[d] + this.sz[e]) / 4;
        quadLevel[q] = Math.min(47, Math.round(tone * 47));
        quadTone[q] = 0;

        if (strainView) {
          // Strain of the four boundary edges of this cell: a-b, b-e, e-d, d-a.
          const sa = (Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1], p[j + 2] - p[i + 2]) - restX) / restX;
          const sb = (Math.hypot(p[l] - p[j], p[l + 1] - p[j + 1], p[l + 2] - p[j + 2]) - restY) / restY;
          const sc = (Math.hypot(p[l] - p[k], p[l + 1] - p[k + 1], p[l + 2] - p[k + 2]) - restX) / restX;
          const sd = (Math.hypot(p[k] - p[i], p[k + 1] - p[i + 1], p[k + 2] - p[i + 2]) - restY) / restY;
          const strain = Math.max(0, (sa + sb + sc + sd) / 4);
          quadLevel[q] = Math.min(63, Math.round((strain / maxStrainShown) * 63));
        }
      }
    }
    // Skip cut quads when sorting/drawing.
    const drawable = [];
    for (let q = 0; q < cells; q++) if (quadTone[q] !== 255) drawable.push(q);
    drawable.sort((qa, qb) => quadDepth[qb] - quadDepth[qa]);

    const ctxQuad = (q) => {
      const r = Math.floor(q / cols);
      const c = q - r * cols;
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      return [a, b, e, d];
    };

    for (const q of drawable) {
      const [a, b, e, d] = ctxQuad(q);
      if (!Number.isFinite(this.sx[a]) || !Number.isFinite(this.sx[b]) ||
          !Number.isFinite(this.sx[e]) || !Number.isFinite(this.sx[d])) continue;
      let color;
      if (strainView) color = this._strainTable[quadLevel[q]];
      else if (wireView) color = 'rgba(14,18,26,0.55)';
      else color = shade[quadLevel[q]];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(this.sx[a], this.sy[a]);
      ctx.lineTo(this.sx[b], this.sy[b]);
      ctx.lineTo(this.sx[e], this.sy[e]);
      ctx.lineTo(this.sx[d], this.sy[d]);
      ctx.closePath();
      ctx.fill();
    }

    if (wireView) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(236,203,146,0.46)';
      ctx.beginPath();
      const ci = solver.ci;
      const cj = solver.cj;
      const total = solver.constraintCount;
      for (let k = 0; k < total; k++) {
        if (solver.kind[k] !== 0 || !active[k]) continue;
        const a = ci[k];
        const b = cj[k];
        if (!Number.isFinite(this.sx[a]) || !Number.isFinite(this.sx[b])) continue;
        ctx.moveTo(this.sx[a], this.sy[a]);
        ctx.lineTo(this.sx[b], this.sy[b]);
      }
      ctx.stroke();
    }

    // Clip markers: pinned particles glow through the fabric.
    ctx.fillStyle = 'rgba(232,186,120,0.18)';
    for (let i = 0; i < count; i++) {
      if (!solver.pinned[i] || !Number.isFinite(this.sx[i])) continue;
      ctx.beginPath();
      ctx.arc(this.sx[i], this.sy[i], 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f4cf92';
    for (let i = 0; i < count; i++) {
      if (!solver.pinned[i] || !Number.isFinite(this.sx[i])) continue;
      ctx.beginPath();
      ctx.arc(this.sx[i], this.sy[i], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Wind streaks ------------------------------------------------------ */
    const windSpeed = cfg.wind + (solver.gustTimer > 0 ? 4 : 0);    if (windSpeed > 0.4) {
      const streakLen = 0.10 + windSpeed * 0.028;
      ctx.lineWidth = 1.1;
      const alpha = Math.min(0.28, 0.035 + windSpeed * 0.014);
      ctx.strokeStyle = `rgba(186,210,240,${alpha.toFixed(3)})`;
      ctx.beginPath();
      for (const wp of this.windParticles) {
        if (live) {
          wp.z -= windSpeed * wp.speed * dt * 0.42;
          wp.x += Math.sin(this.time * 0.7 + wp.z * 1.3) * dt * 0.05;
          if (wp.z < -1.6) {
            wp.z = 1.5 + (wp.speed * 0.6);
            wp.x = -1.7 + ((wp.x * 37.13 + 1.9) % 3.4 + 3.4) % 3.4;
          }
        }
        this._project(cam, wp.x, wp.y, wp.z, tmp, 0);
        const x1 = tmp[0], y1 = tmp[1];
        this._project(cam, wp.x, wp.y, wp.z + streakLen, tmp, 0);
        if (Number.isFinite(x1) && Number.isFinite(tmp[0])) {
          ctx.moveTo(x1, y1);
          ctx.lineTo(tmp[0], tmp[1]);
        }
      }
      ctx.stroke();
    }

    /* Soft vignette ----------------------------------------------------- */
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
}
