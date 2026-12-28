#!/usr/bin/env node
/**
 * Node-only verification for the Atelier Cloth Lab reference.
 *
 *   npm run verify
 *
 * Re-runs the quantitative acceptance cases from task/inputs/acceptance-cases.md,
 * prints a compact table and writes evidence/verify-results.json.
 * No browser, no network, no dependencies. Exit code 1 if any check fails.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildConfig, FABRICS } from '../src/config.js';
import { ClothSolver } from '../src/sim/cloth.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const checks = [];

function add(id, name, pass, detail) {
  checks.push({ id, name, pass: !!pass, detail });
}

function make(scene, overrides, mutate) {
  const cfg = buildConfig(scene, overrides);
  if (mutate) mutate(cfg);
  return new ClothSolver(cfg);
}

function freeSpace(cfg) {
  cfg.sphere = null;
  cfg.floor = -1000;
  return cfg;
}

function mean(solver, axis) {
  let sum = 0;
  for (let i = axis; i < solver.pos.length; i += 3) sum += solver.pos[i];
  return sum / solver.count;
}

function finite(solver) {
  return Array.from(solver.pos).every(Number.isFinite) &&
    Array.from(solver.vel).every(Number.isFinite);
}

function maxSpeed(solver) {
  let max = 0;
  for (let i = 0; i < solver.count; i++) {
    const j = i * 3;
    max = Math.max(max, Math.hypot(solver.vel[j], solver.vel[j + 1], solver.vel[j + 2]));
  }
  return max;
}

function round(value, digits = 6) {
  return Number(value.toFixed(digits));
}

/* ------------------------------------------------------------------ */
/* Q1 free fall                                                        */
/* ------------------------------------------------------------------ */
{
  const s = make('drape', { wind: 0, gravity: 9.81, damping: 0 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, { substeps: 1, pins: [], tear: false });
  });
  const y0 = s.pos[1];
  s.advance(1);
  const n = 60;
  const h = 1 / 60;
  const drop = s.pos[1] - y0;
  const expected = -9.81 * h * h * (n * (n + 1) / 2);
  const ok = Math.abs(drop - expected) <= 1e-6 && Math.abs(s.vel[1] + 9.81) <= 1e-6;
  add('Q1', 'free fall matches semi-implicit Euler', ok, {
    displacement: round(drop, 9), expectedDisplacement: round(expected, 9),
    vy: round(s.vel[1], 9), expectedVy: -9.81
  });
}

/* ------------------------------------------------------------------ */
/* Q2 pins                                                             */
/* ------------------------------------------------------------------ */
{
  const s = make('drape');
  const indices = [[0, 0], [14, 0], [28, 0]].map(([c, r]) => r * s.nx + c);
  const before = indices.map((i) => [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]]);
  s.advance(3);
  let maxShift = 0;
  indices.forEach((i, k) => {
    maxShift = Math.max(
      maxShift,
      Math.hypot(s.pos[i * 3] - before[k][0], s.pos[i * 3 + 1] - before[k][1], s.pos[i * 3 + 2] - before[k][2])
    );
  });
  add('Q2', 'three pins stay fixed for 3 s', maxShift <= 1e-12 && s.pinCount() === 3, {
    maxShift: round(maxShift, 15), pins: s.pinCount()
  });
}

/* ------------------------------------------------------------------ */
/* Q3 rest recovery                                                    */
/* ------------------------------------------------------------------ */
{
  const s = make('drape', { wind: 0, gravity: 0, damping: 1 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, {
      cols: 8, rows: 1, width: 0.8, height: 0.06, topY: 0.55,
      pins: [[0, 0], [0, 1]], tear: false
    });
  });
  for (let i = 0; i < s.count; i++) {
    const j = i * 3;
    s.pos[j] = -0.4 + (s.pos[j] + 0.4) * 1.3;
  }
  const before = s.measureStrain().max;
  s.advance(0.25);
  const after = s.measureStrain().max;
  add('Q3', 'stretched strip converges to rest lengths', before > 0.2 && after <= 0.0005, {
    beforePeakStrain: round(before, 6), afterPeakStrain: round(after, 9)
  });
}

/* ------------------------------------------------------------------ */
/* Q4 damping                                                          */
/* ------------------------------------------------------------------ */
{
  const s = make('drape', { wind: 0, gravity: 0, damping: 0.4 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, { pins: [], tear: false });
  });
  for (let i = 0; i < s.count; i++) s.vel[i * 3] = 1.5;
  const ke0 = s.kineticEnergy();
  s.advance(2);
  const ratio = s.kineticEnergy() / ke0;
  const expected = Math.exp(-1.6);
  add('Q4', 'kinetic energy decays as exp(-2 d t)', Math.abs(ratio - expected) <= 1e-6, {
    ratio: round(ratio, 9), expected: round(expected, 9)
  });
}

/* ------------------------------------------------------------------ */
/* Q5 collision                                                        */
/* ------------------------------------------------------------------ */
{
  const s = make('drape');
  s.advance(3);
  const C = s.config.sphere.center;
  const R = s.config.sphere.radius;
  let near = 0;
  for (let i = 0; i < s.count; i++) {
    const j = i * 3;
    if (Math.hypot(s.pos[j] - C[0], s.pos[j + 1] - C[1], s.pos[j + 2] - C[2]) <= R + 0.02) near++;
  }
  const minSphere = s.minSphereDistance();
  const minFloor = s.minFloorDistance();
  add('Q5', 'sphere and floor are not penetrated', minSphere >= -1e-6 && minFloor >= -1e-6 && near >= 50 && finite(s), {
    minSphereGap: round(minSphere, 9), minFloorGap: round(minFloor, 9), contactVertices: near
  });
}

/* ------------------------------------------------------------------ */
/* Q6 wind                                                             */
/* ------------------------------------------------------------------ */
{
  const calm = make('drape', { wind: 0 });
  const windy = make('drape', { wind: 8 });
  calm.advance(2);
  windy.advance(2);
  const calmX = mean(calm, 0), calmZ = mean(calm, 2);
  const windyX = mean(windy, 0), windyZ = mean(windy, 2);
  const dx = windyX - calmX;
  const dz = windyZ - calmZ;
  add('Q6', 'wind 8 m/s pushes +x and -z; wind 0 stays in plane', dx > 0.04 && dz < -0.25 && Math.abs(calmX) <= 1e-3 && Math.abs(calmZ) <= 1e-3, {
    calmMeanX: round(calmX, 6), calmMeanZ: round(calmZ, 6),
    wind8MeanX: round(windyX, 6), wind8MeanZ: round(windyZ, 6),
    deltaX: round(dx, 6), deltaZ: round(dz, 6)
  });
}

/* ------------------------------------------------------------------ */
/* Q7 determinism                                                      */
/* ------------------------------------------------------------------ */
{
  const a = make('drape', { wind: 8 });
  const b = make('drape', { wind: 8 });
  const c = make('drape', { wind: 8 });
  a.advance(2);
  b.advance(2);
  c.advance(1);
  c.advance(1);
  const s1 = make('drape', { wind: 8, seed: 1 });
  const s2 = make('drape', { wind: 8, seed: 2 });
  s1.advance(1.5);
  s2.advance(1.5);
  const ok = a.stateHash() === b.stateHash() && a.stateHash() === c.stateHash() &&
    s1.stateHash() !== s2.stateHash();
  add('Q7', 'same seed/chunking identical; different seed differs', ok, {
    hashTwoRuns: [a.stateHash(), b.stateHash()],
    hashSplitRun: c.stateHash(),
    hashSeed1: s1.stateHash(), hashSeed2: s2.stateHash()
  });
}

/* ------------------------------------------------------------------ */
/* Q8 strain readout                                                   */
/* ------------------------------------------------------------------ */
{
  const s = make('drape');
  s.advance(2);
  const reported = s.measureStrain();
  let sum = 0;
  let max = 0;
  let n = 0;
  for (let k = 0; k < s.structuralCount; k++) {
    if (!s.active[k]) continue;
    const a = s.ci[k] * 3;
    const b = s.cj[k] * 3;
    const len = Math.hypot(s.pos[a] - s.pos[b], s.pos[a + 1] - s.pos[b + 1], s.pos[a + 2] - s.pos[b + 2]);
    const strain = (len - s.rest[k]) / s.rest[k];
    sum += strain;
    if (strain > max) max = strain;
    n++;
  }
  const mean = sum / n;
  const stats = s.getStats();
  const ok = Math.abs(mean - reported.mean) <= 1e-9 && Math.abs(max - reported.max) <= 1e-9 &&
    stats.vertices === 841 && stats.constraints === 4758 && stats.pins === 3;
  add('Q8', 'reported strain equals recomputation', ok, {
    meanStrain: round(reported.mean, 9), maxStrain: round(reported.max, 9),
    recomputedMean: round(mean, 9), recomputedMax: round(max, 9),
    vertices: stats.vertices, constraints: stats.constraints, pins: stats.pins
  });
}

/* ------------------------------------------------------------------ */
/* Q9 tearing                                                          */
/* ------------------------------------------------------------------ */
{
  const s = make('drape', { wind: 0, gravity: 9.81, damping: 0.001 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, {
      cols: 1, rows: 10, width: 0.2, height: 1.0, topY: 0.8,
      pins: [[0, 0]], tear: true, breakForce: 0.05
    });
  });
  s.advance(1);
  const ok = s.torn >= 1 && s.activeCount() === s.constraintCount - s.torn && finite(s);
  add('Q9', 'tension tearing removes structural edges', ok, {
    torn: s.torn, active: s.activeCount(), total: s.constraintCount
  });
}

/* ------------------------------------------------------------------ */
/* Q10 bending                                                         */
/* ------------------------------------------------------------------ */
{
  const run = (bend) => {
    const s = make('drape', { wind: 0, gravity: 9.81, damping: 1.2, bend }, (cfg) => {
      freeSpace(cfg);
      cfg.shearCompliance = 0; // isolate bending from in-plane shear
      Object.assign(cfg, {
        cols: 8, rows: 1, width: 0.8, height: 0.06, topY: 0.55,
        pins: [[0, 0], [0, 1]], tear: false
      });
    });
    s.advance(4);
    return { tipY: s.pos[8 * 3 + 1], compliance: s.config.bendCompliance };
  };
  const stiff = run(0);
  const soft = run(100);
  const ok = stiff.tipY - soft.tipY > 0.015 &&
    Math.abs(stiff.compliance - 0.085 * 0.25) <= 1e-12 &&
    Math.abs(soft.compliance - 0.085 * 4) <= 1e-12;
  add('Q10', 'Flex changes cantilever sag', ok, {
    stiffTipY: round(stiff.tipY, 5), softTipY: round(soft.tipY, 5),
    sagDifference: round(stiff.tipY - soft.tipY, 5),
    stiffCompliance: stiff.compliance, softCompliance: soft.compliance
  });
}

/* ------------------------------------------------------------------ */
/* Q11 stability                                                       */
/* ------------------------------------------------------------------ */
{
  for (const scene of ['drape', 'banner', 'stress']) {
    const s = make(scene);
    s.advance(5);
    const st = s.measureStrain();
    const speed = maxSpeed(s);
    const ok = finite(s) && speed < 45 && st.mean < 0.03 && st.max < 0.35 && s.torn === 0 && s.cut === 0;
    add('Q11', `5 s stability: ${scene}`, ok, {
      maxSpeed: round(speed, 6), meanStrain: round(st.mean, 6), maxStrain: round(st.max, 6),
      torn: s.torn, cut: s.cut, activeEdges: s.activeCount()
    });
  }
}

/* ------------------------------------------------------------------ */
/* Q12 grab / cut / pin                                                */
/* ------------------------------------------------------------------ */
{
  const s = make('drape');
  s.advance(0.5);
  const idx = 28 * s.nx + 14;
  const j = idx * 3;
  const before = [s.pos[j], s.pos[j + 1], s.pos[j + 2]];
  const pinsBefore = [s.pos[1], s.pos[43], s.pos[85]];
  const list = s.collectGrab(before, 0.18);
  let moved = 0;
  for (let k = 0; k < 6; k++) moved = Math.max(moved, s.applyGrabList([before[0], before[1], before[2] + 0.2], 0.6, list));
  const zGain = s.pos[j + 2] - before[2];
  const pinsAfter = [s.pos[1], s.pos[43], s.pos[85]];
  const pinsStable = Math.abs(pinsBefore[0] - pinsAfter[0]) < 1e-12 && Math.abs(pinsBefore[1] - pinsAfter[1]) < 1e-12 && Math.abs(pinsBefore[2] - pinsAfter[2]) < 1e-12;

  const cutSolver = make('drape');
  cutSolver.advance(1);
  const ci = 14 * cutSolver.nx + 14;
  const cj = ci * 3;
  const point = [cutSolver.pos[cj], cutSolver.pos[cj + 1], cutSolver.pos[cj + 2]];
  const removed = cutSolver.cutAt(point, 0.06);

  const pinSolver = make('drape');
  pinSolver.advance(0.5);
  const pi = 14 * pinSolver.nx + 14;
  const pinOn = pinSolver.togglePin(pi);
  const frozen = [pinSolver.pos[pi * 3], pinSolver.pos[pi * 3 + 1], pinSolver.pos[pi * 3 + 2]];
  pinSolver.advance(0.5);
  const frozenOk = Math.abs(pinSolver.pos[pi * 3] - frozen[0]) < 1e-12 &&
    Math.abs(pinSolver.pos[pi * 3 + 1] - frozen[1]) < 1e-12 &&
    Math.abs(pinSolver.pos[pi * 3 + 2] - frozen[2]) < 1e-12;
  const pinOff = pinSolver.togglePin(pi);
  const ok = list.length >= 3 && moved >= 3 && zGain > 0.02 && pinsStable &&
    removed >= 5 && cutSolver.cut === removed && pinOn === true && pinOff === false &&
    frozenOk && pinSolver.invMass[pi] === pinSolver.invMassBase;
  add('Q12', 'grab holds a fixed set; cut and pin APIs behave', ok, {
    grabSet: list.length, moved, zGain: round(zGain, 6), pinsStable,
    cutRemoved: removed, cutCount: cutSolver.cut, frozenOk
  });
}

/* ------------------------------------------------------------------ */
/* Q13 material switch                                                 */
/* ------------------------------------------------------------------ */
{
  const s = make('drape');
  s.advance(0.5);
  const before = Array.from(s.pos);
  const dx = s.dx;
  const dy = s.dy;
  const okSwitch = s.setMaterial('denim');
  const mass = 0.38 * dx * dy;
  let bendAlpha = NaN;
  for (let k = 0; k < s.constraintCount; k++) {
    if (s.kind[k] === 2) { bendAlpha = s.alpha[k]; break; }
  }
  let unchanged = before.length === s.pos.length;
  for (let i = 0; i < before.length && unchanged; i++) if (before[i] !== s.pos[i]) unchanged = false;
  s.advance(0.3);
  const invalid = s.setMaterial('velvet');
  const free = 14 * s.nx + 14;
  const ok = okSwitch && Math.abs(s.mass - mass) < 1e-15 &&
    Math.abs(s.invMass[free] - s.invMassBase) < 1e-9 &&
    s.config.aero === FABRICS.denim.aero && s.config.breakForce === FABRICS.denim.breakForce &&
    Math.abs(bendAlpha - FABRICS.denim.bendCompliance) < 1e-12 &&
    unchanged && invalid === false && finite(s);
  add('Q13', 'material switch updates constants without teleporting', ok, {
    mass: round(s.mass, 9), expectedMass: round(mass, 9),
    aero: s.config.aero, breakForce: s.config.breakForce,
    bendAlpha: round(bendAlpha, 6), positionsUnchangedAtSwitch: unchanged
  });
}

/* ------------------------------------------------------------------ */
/* Q14 gust                                                            */
/* ------------------------------------------------------------------ */
{
  const s = make('drape', { wind: 0 });
  s.triggerGust();
  s.advance(0.7);
  const midZ = mean(s, 2);
  const timerMid = s.gustTimer;
  s.advance(1);
  const ok = midZ < -0.05 && timerMid > 0 && s.gustTimer === 0 && finite(s);
  add('Q14', 'gust pulse moves the cloth then decays to zero', ok, {
    meanZAt0_7s: round(midZ, 6), gustTimerAt0_7s: round(timerMid, 6), gustTimerAfter: s.gustTimer
  });
}

/* ------------------------------------------------------------------ */
/* Extras: preset counts and scene-switch sanity                       */
/* ------------------------------------------------------------------ */
{
  const expected = {
    drape: { vertices: 841, constraints: 4758 },
    banner: { vertices: 943, constraints: 5340 },
    stress: { vertices: 841, constraints: 4758 }
  };
  const observed = {};
  let ok = true;
  for (const [scene, want] of Object.entries(expected)) {
    const s = make(scene);
    observed[scene] = { vertices: s.count, constraints: s.constraintCount };
    ok = ok && s.count === want.vertices && s.constraintCount === want.constraints && s.config.scene === scene;
  }
  add('EX1', 'preset vertex/constraint counts', ok, { expected, observed });
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */
const failed = checks.filter((c) => !c.pass);
const result = {
  schema: 'atelier.verify.v1',
  node: process.version,
  platform: process.platform,
  ok: failed.length === 0,
  passed: checks.length - failed.length,
  failed: failed.length,
  checks
};

const outDir = join(root, 'evidence');
await mkdir(outDir, { recursive: true });
const outFile = join(outDir, 'verify-results.json');
await writeFile(outFile, `${JSON.stringify(result, null, 2)}\n`, 'utf8');

for (const check of checks) {
  const mark = check.pass ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${check.id.padEnd(4)} ${check.name}`);
}
console.log(`\n${result.passed}/${checks.length} checks passed. Evidence: evidence/verify-results.json`);
if (!result.ok) {
  console.error(`\n${failed.length} check(s) failed.`);
  process.exit(1);
}
