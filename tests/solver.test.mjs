import test from 'node:test';
import assert from 'node:assert/strict';

import { buildConfig, FABRICS, SCENES } from '../src/config.js';
import { ClothSolver } from '../src/sim/cloth.js';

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

function allFinite(solver) {
  return Array.from(solver.pos).every(Number.isFinite) &&
    Array.from(solver.vel).every(Number.isFinite);
}

function meanOf(solver, axis) {
  let sum = 0;
  for (let i = axis; i < solver.pos.length; i += 3) sum += solver.pos[i];
  return sum / solver.count;
}

function maxSpeed(solver) {
  let max = 0;
  for (let i = 0; i < solver.count; i++) {
    const j = i * 3;
    const speed = Math.hypot(solver.vel[j], solver.vel[j + 1], solver.vel[j + 2]);
    if (speed > max) max = speed;
  }
  return max;
}

function near(actual, expected, tolerance, label) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label || 'value'}: expected ${expected} +- ${tolerance}, got ${actual}`
  );
}

test('free fall matches the semi-implicit Euler closed form (substeps=1)', () => {
  const solver = make('drape', { wind: 0, gravity: 9.81, damping: 0 }, (cfg) => {
    freeSpace(cfg);
    cfg.substeps = 1;
    cfg.pins = [];
    cfg.tear = false;
  });
  const n = 60;
  const h = 1 / 60;
  const y0 = solver.pos[1];
  const x0 = solver.pos[0];
  const z0 = solver.pos[2];

  solver.advance(1);

  const expectedDrop = -9.81 * h * h * (n * (n + 1) / 2);
  near(solver.pos[1] - y0, expectedDrop, 1e-9, 'free-fall displacement');
  near(solver.vel[1], -9.81 * h * n, 1e-9, 'free-fall velocity');
  near(solver.pos[0], x0, 1e-12, 'free-fall x drift');
  near(solver.pos[2], z0, 1e-12, 'free-fall z drift');
  near(solver.time, 1, 1e-12, 'time');
});

test('pins are invariant for three seconds of wind and gravity', () => {
  const solver = make('drape');
  const pinned = [[0, 0], [14, 0], [28, 0]].map(([c, r]) => r * solver.nx + c);
  const initial = pinned.map((i) => [solver.pos[i * 3], solver.pos[i * 3 + 1], solver.pos[i * 3 + 2]]);

  solver.advance(3);

  assert.equal(solver.pinCount(), 3);
  assert.equal(solver.pinned[pinned[1]], 1);
  for (let k = 0; k < pinned.length; k++) {
    const j = pinned[k] * 3;
    near(solver.pos[j], initial[k][0], 1e-12, `pin ${k} x`);
    near(solver.pos[j + 1], initial[k][1], 1e-12, `pin ${k} y`);
    near(solver.pos[j + 2], initial[k][2], 1e-12, `pin ${k} z`);
    assert.equal(solver.invMass[pinned[k]], 0);
  }
});

test('a 30% stretched strip recovers to under 0.05% structural strain in 0.25 s', () => {
  const solver = make('drape', { wind: 0, gravity: 0, damping: 1 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, { cols: 8, rows: 1, width: 0.8, height: 0.06, topY: 0.55, pins: [[0, 0], [0, 1]], tear: false });
  });
  for (let i = 0; i < solver.count; i++) {
    const j = i * 3;
    solver.pos[j] = -0.4 + (solver.pos[j] + 0.4) * 1.3;
  }
  const before = solver.measureStrain();
  assert.ok(before.max > 0.2, `stretched strip starts above 20% strain, got ${before.max}`);

  solver.advance(0.25);
  const after = solver.measureStrain();
  assert.ok(after.max < 0.0005, `strip should recover, max strain ${after.max}`);
  assert.ok(allFinite(solver));
});

test('velocity damping decays kinetic energy as exp(-2*d*t)', () => {
  const solver = make('drape', { wind: 0, gravity: 0, damping: 0.4 }, (cfg) => {
    freeSpace(cfg);
    cfg.pins = [];
    cfg.tear = false;
  });
  for (let i = 0; i < solver.count; i++) solver.vel[i * 3] = 1.5;
  const ke0 = solver.kineticEnergy();
  assert.ok(ke0 > 0);

  solver.advance(2);
  const ratio = solver.kineticEnergy() / ke0;
  near(ratio, Math.exp(-2 * 0.4 * 2), 1e-9, 'kinetic energy ratio');
});

test('wind pushes the cloth along +x and -z, and zero wind leaves it in its plane', () => {
  const calm = make('drape', { wind: 0 });
  const windy = make('drape', { wind: 8 });
  calm.advance(2);
  windy.advance(2);

  const calmX = meanOf(calm, 0);
  const calmZ = meanOf(calm, 2);
  const windyX = meanOf(windy, 0);
  const windyZ = meanOf(windy, 2);

  near(calmX, 0, 1e-3, 'calm mean x');
  near(calmZ, 0, 1e-3, 'calm mean z');
  assert.ok(windyX - calmX > 0.04, `wind x shift too small: ${windyX - calmX}`);
  assert.ok(windyZ - calmZ < -0.25, `wind z shift too small: ${windyZ - calmZ}`);
  assert.ok(allFinite(windy));
});

test('sphere and floor collisions hold over three seconds with contact on the form', () => {
  const solver = make('drape');
  solver.advance(3);
  const R = solver.config.sphere.radius;
  const C = solver.config.sphere.center;
  let nearForm = 0;
  let minGap = Infinity;
  for (let i = 0; i < solver.count; i++) {
    const j = i * 3;
    const gap = Math.hypot(
      solver.pos[j] - C[0], solver.pos[j + 1] - C[1], solver.pos[j + 2] - C[2]
    ) - R;
    if (gap < minGap) minGap = gap;
    if (gap < 0.02) nearForm++;
  }
  assert.ok(minGap >= -1e-6, `sphere penetration ${minGap}`);
  assert.ok(nearForm >= 50, `only ${nearForm} vertices near the form`);
  assert.ok(solver.minFloorDistance() >= -1e-6, `floor penetration ${solver.minFloorDistance()}`);
  assert.equal(solver.torn, 0);
  assert.ok(allFinite(solver));
});

test('a low floor catches the cloth without penetration', () => {
  const solver = make('drape', { wind: 0, gravity: 20 }, (cfg) => {
    cfg.floor = -0.55;
    cfg.sphere = null;
  });
  solver.advance(2);
  const gap = solver.minFloorDistance();
  assert.ok(gap >= -1e-6, `floor penetration ${gap}`);
  assert.ok(gap < 1e-4, `cloth never reached the floor: gap ${gap}`);
  assert.ok(meanOf(solver, 1) > 0);
  assert.ok(allFinite(solver));
});

test('same seed and step chunking are deterministic; a different seed diverges', () => {
  const a = make('drape', { wind: 8 });
  const b = make('drape', { wind: 8 });
  const c = make('drape', { wind: 8 });
  a.advance(2);
  b.advance(2);
  c.advance(1);
  c.advance(1);

  assert.equal(a.stateHash(), b.stateHash());
  assert.equal(a.stateHash(), c.stateHash());
  assert.deepEqual(Array.from(a.pos), Array.from(b.pos));
  assert.deepEqual(Array.from(a.pos), Array.from(c.pos));

  const d = make('drape', { wind: 8, seed: 1 });
  const e = make('drape', { wind: 8, seed: 2 });
  d.advance(1.5);
  e.advance(1.5);
  assert.notEqual(d.stateHash(), e.stateHash());

  const again = make('drape', { wind: 8, seed: 1 });
  again.advance(1.5);
  assert.equal(d.stateHash(), again.stateHash());
});

test('gust adds a finite, decaying wind pulse', () => {
  const solver = make('drape', { wind: 0 });
  solver.triggerGust();
  solver.advance(0.7);
  assert.ok(meanOf(solver, 2) < -0.05, `gust should move cloth, mean z ${meanOf(solver, 2)}`);
  near(solver.gustTimer, 0.7, 0.02, 'gust timer mid-pulse');
  assert.ok(allFinite(solver));

  solver.advance(1);
  assert.equal(solver.gustTimer, 0);
  assert.ok(allFinite(solver));
});

test('force-based tearing removes structural edges and stays finite', () => {
  const solver = make('drape', { wind: 0, gravity: 9.81, damping: 0.001 }, (cfg) => {
    freeSpace(cfg);
    Object.assign(cfg, {
      cols: 1, rows: 10, width: 0.2, height: 1.0, topY: 0.8, pins: [[0, 0]],
      tear: true, breakForce: 0.05
    });
  });
  assert.equal(solver.constraintCount, 69);
  solver.advance(1);
  assert.ok(solver.torn >= 1, `expected tears, got ${solver.torn}`);
  assert.equal(solver.activeCount(), solver.constraintCount - solver.torn);
  assert.equal(solver.cut, 0);
  assert.ok(allFinite(solver));
});

test('cutAt removes local constraints at the real 3D vertex and counting is exact', () => {
  const solver = make('drape');
  solver.advance(1);
  const idx = 14 * solver.nx + 14;
  const j = idx * 3;
  const point = [solver.pos[j], solver.pos[j + 1], solver.pos[j + 2]];
  const total = solver.constraintCount;
  const removed = solver.cutAt(point, 0.06);

  assert.ok(removed >= 5, `expected a local hole, removed ${removed}`);
  assert.equal(solver.cut, removed);
  assert.equal(solver.activeCount(), total - removed);
  assert.equal(solver.cutAt([50, 50, 50], 0.06), 0);
  assert.ok(allFinite(solver));

  solver.advance(1);
  assert.ok(allFinite(solver));
  assert.equal(solver.activeCount(), total - removed);
});

test('grab pulls a fixed particle set while leaving the pinned row untouched', () => {
  const solver = make('drape');
  solver.advance(0.5);
  const idx = 28 * solver.nx + 14;
  const j = idx * 3;
  const before = [solver.pos[j], solver.pos[j + 1], solver.pos[j + 2]];
  const pinBefore = [solver.pos[1], solver.pos[43], solver.pos[85]];
  const list = solver.collectGrab(before, 0.18);
  assert.ok(list.length >= 3, `grab should collect several particles, got ${list.length}`);

  const target = [before[0], before[1], before[2] + 0.2];
  let moved = 0;
  for (let k = 0; k < 6; k++) moved = Math.max(moved, solver.applyGrabList(target, 0.6, list));

  assert.ok(moved >= 3, `grab should move several particles, got ${moved}`);
  assert.ok(solver.pos[j + 2] > before[2] + 0.03, 'grabbed particle should move toward target');
  assert.deepEqual([solver.pos[1], solver.pos[43], solver.pos[85]], pinBefore);
  assert.deepEqual(pinBefore, [0.9, 0.9, 0.9]);
  assert.ok(allFinite(solver));
  assert.equal(solver.applyGrabList(target, 0.6, []), 0);
});

test('pin toggling changes invMass and freezes or releases a particle', () => {
  const solver = make('drape');
  solver.advance(0.5);
  const idx = 14 * solver.nx + 14;
  assert.equal(solver.pinned[idx], 0);
  assert.ok(solver.invMass[idx] > 0);

  assert.equal(solver.togglePin(idx), true);
  assert.equal(solver.pinned[idx], 1);
  assert.equal(solver.invMass[idx], 0);
  assert.equal(solver.pinCount(), 4);
  const frozen = [solver.pos[idx * 3], solver.pos[idx * 3 + 1], solver.pos[idx * 3 + 2]];
  solver.advance(0.5);
  assert.deepEqual([solver.pos[idx * 3], solver.pos[idx * 3 + 1], solver.pos[idx * 3 + 2]], frozen);

  assert.equal(solver.togglePin(idx), false);
  assert.equal(solver.pinned[idx], 0);
  assert.equal(solver.invMass[idx], solver.invMassBase);
  assert.equal(solver.pinCount(), 3);
  solver.advance(0.2);
  assert.ok(allFinite(solver));
});

test('bending compliance and the Flex slider change cantilever sag as specified', () => {
  const tip = 8;
  const run = (bend) => {
    const solver = make('drape', { wind: 0, gravity: 9.81, damping: 1.2, bend }, (cfg) => {
      freeSpace(cfg);
      cfg.shearCompliance = 0; // isolate bending from in-plane shear
      Object.assign(cfg, {
        cols: 8, rows: 1, width: 0.8, height: 0.06, topY: 0.55,
        pins: [[0, 0], [0, 1]], tear: false
      });
    });
    solver.advance(4);
    return { solver, tipY: solver.pos[tip * 3 + 1], compliance: solver.config.bendCompliance };
  };
  const stiff = run(0);
  const soft = run(100);

  near(stiff.compliance, FABRICS.silk.bendCompliance * 0.25, 1e-12, 'stiff compliance');
  near(soft.compliance, FABRICS.silk.bendCompliance * 4, 1e-12, 'soft compliance');
  assert.ok(stiff.tipY - soft.tipY > 0.015, `stiff should sag less: stiff ${stiff.tipY}, soft ${soft.tipY}`);
  assert.ok(Math.abs(soft.tipY - 0.4573) < 0.02, `soft tip unexpected: ${soft.tipY}`);
  assert.ok(allFinite(stiff.solver) && allFinite(soft.solver));
});

test('material switch updates mass, drag, break force and bend compliance without moving the mesh', () => {
  const solver = make('drape');
  solver.advance(0.5);
  const before = Float64Array.from(solver.pos);
  const free = 14 * solver.nx + 14;
  const dx = solver.dx;
  const dy = solver.dy;

  assert.equal(solver.setMaterial('denim'), true);
  assert.equal(solver.config.material, 'denim');
  assert.equal(solver.config.aero, FABRICS.denim.aero);
  assert.equal(solver.config.shearCompliance, FABRICS.denim.shearCompliance);
  assert.equal(solver.config.breakForce, FABRICS.denim.breakForce);
  assert.ok(Math.abs(solver.mass - FABRICS.denim.arealMass * dx * dy) < 1e-15);
  assert.ok(Math.abs(solver.invMassBase - 1 / solver.mass) < 1e-9);
  assert.ok(Math.abs(solver.invMass[free] - solver.invMassBase) < 1e-9);
  near(solver.config.bendCompliance, FABRICS.denim.bendCompliance, 1e-12, 'denim bend compliance at Flex 50');
  let sawShear = false;
  let sawBend = false;
  for (let k = 0; k < solver.constraintCount; k++) {
    if (solver.kind[k] === 1 && !sawShear) {
      near(solver.alpha[k], FABRICS.denim.shearCompliance, 1e-15, 'shear alpha');
      sawShear = true;
    }
    if (solver.kind[k] === 2 && !sawBend) {
      near(solver.alpha[k], solver.config.bendCompliance, 1e-15, 'bend alpha');
      sawBend = true;
    }
  }
  assert.ok(sawShear && sawBend);
  assert.deepEqual(Array.from(solver.pos), Array.from(before));

  solver.advance(0.3);
  assert.ok(allFinite(solver));
  assert.equal(solver.setMaterial('velvet'), false);

  solver.setBend(100);
  near(solver.config.bendCompliance, FABRICS.denim.bendCompliance * 4, 1e-12, 'denim bend 100');
  solver.setBend(0);
  near(solver.config.bendCompliance, FABRICS.denim.bendCompliance * 0.25, 1e-12, 'denim bend 0');
});

test('all three scenes stay stable for five seconds', () => {
  for (const scene of Object.keys(SCENES)) {
    const solver = make(scene);
    solver.advance(5);
    const strain = solver.measureStrain();
    assert.ok(allFinite(solver), `${scene}: non-finite state`);
    assert.ok(maxSpeed(solver) < 45, `${scene}: speed ${maxSpeed(solver)}`);
    assert.ok(strain.mean < 0.03, `${scene}: mean strain ${strain.mean}`);
    assert.ok(strain.max < 0.35, `${scene}: max strain ${strain.max}`);
    assert.ok(solver.activeCount() > 4000, `${scene}: too few edges`);
    assert.equal(solver.torn, 0, `${scene}: unexpected tearing at defaults`);
    assert.equal(solver.cut, 0, `${scene}: unexpected cuts at defaults`);
  }
});

test('reported strain equals an independent recomputation from positions', () => {
  const solver = make('drape');
  solver.advance(2);
  const reported = solver.measureStrain();
  let sum = 0;
  let max = 0;
  let n = 0;
  for (let k = 0; k < solver.structuralCount; k++) {
    if (!solver.active[k]) continue;
    const a = solver.ci[k] * 3;
    const b = solver.cj[k] * 3;
    const len = Math.hypot(solver.pos[a] - solver.pos[b], solver.pos[a + 1] - solver.pos[b + 1], solver.pos[a + 2] - solver.pos[b + 2]);
    const strain = (len - solver.rest[k]) / solver.rest[k];
    sum += strain;
    if (strain > max) max = strain;
    n++;
  }
  near(reported.mean, sum / n, 1e-12, 'mean strain');
  near(reported.max, max, 1e-12, 'max strain');
  assert.equal(reported.count, solver.structuralCount);

  const stats = solver.getStats();
  assert.equal(stats.vertices, 841);
  assert.equal(stats.constraints, 4758);
  assert.equal(stats.active, 4758);
  assert.equal(stats.pins, 3);
  assert.equal(stats.torn, 0);
  assert.equal(stats.cut, 0);
  near(stats.meanStrain, reported.mean, 1e-15, 'stats mean');
  near(stats.maxStrain, reported.max, 1e-15, 'stats max');
  assert.match(solver.stateHash(), /^[0-9a-f]{8}$/);
});
