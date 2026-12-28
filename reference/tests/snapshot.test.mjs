import test from 'node:test';
import assert from 'node:assert/strict';

import { buildConfig } from '../src/config.js';
import { ClothSolver } from '../src/sim/cloth.js';
import { encodeState, restoreState, snapshotBytesLength } from '../src/snapshot.js';

test('state snapshot round-trips positions, velocities, pins, cuts and time exactly', () => {
  const config = buildConfig('drape', { wind: 6, seed: 20260416 });
  const solver = new ClothSolver(config);
  solver.advance(2.5);
  const idx = 14 * solver.nx + 14;
  solver.togglePin(idx);
  const cutIdx = 20 * solver.nx + 10;
  const cj = cutIdx * 3;
  solver.cutAt([solver.pos[cj], solver.pos[cj + 1], solver.pos[cj + 2]], 0.06);
  solver.triggerGust();
  solver.advance(0.2);
  solver.torn = 3; // exercise the counter field

  const code = encodeState(solver);
  assert.ok(code.length > 10000);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.equal(
    snapshotBytesLength(solver),
    36 + solver.count * 3 * 8 * 2 + Math.ceil(solver.constraintCount / 8) + Math.ceil(solver.count / 8)
  );

  const clone = new ClothSolver(buildConfig('drape', { wind: 6, seed: 20260416 }));
  const result = restoreState(clone, code);
  assert.equal(result.ok, true);
  assert.equal(clone.stateHash(), solver.stateHash());
  assert.deepEqual(Array.from(clone.pos), Array.from(solver.pos));
  assert.deepEqual(Array.from(clone.vel), Array.from(solver.vel));
  assert.deepEqual(Array.from(clone.active), Array.from(solver.active));
  assert.deepEqual(Array.from(clone.pinned), Array.from(solver.pinned));
  assert.equal(clone.time, solver.time);
  assert.equal(clone.gustTimer, solver.gustTimer);
  assert.equal(clone.torn, 3);
  assert.equal(clone.cut, solver.cut);

  const before = clone.getStats();
  const original = solver.getStats();
  for (const key of ['active', 'torn', 'cut', 'pins', 'meanStrain', 'maxStrain', 'kineticEnergy']) {
    assert.equal(before[key], original[key], key);
  }

  solver.advance(0.5);
  clone.advance(0.5);
  assert.equal(clone.stateHash(), solver.stateHash());
  assert.deepEqual(Array.from(clone.pos), Array.from(solver.pos));
  assert.deepEqual(Array.from(clone.vel), Array.from(solver.vel));
});

test('state snapshot round-trips a material switch and rejects mismatched topology', () => {
  const solver = new ClothSolver(buildConfig('drape'));
  solver.advance(1.25);
  solver.setMaterial('denim');
  solver.advance(0.15);
  const code = encodeState(solver);

  const clone = new ClothSolver(buildConfig('drape', { material: 'denim' }));
  assert.equal(restoreState(clone, code).ok, true);
  assert.equal(clone.config.material, 'denim');
  assert.equal(clone.stateHash(), solver.stateHash());
  assert.equal(clone.getStats().kineticEnergy, solver.getStats().kineticEnergy);
  solver.advance(0.4);
  clone.advance(0.4);
  assert.equal(clone.stateHash(), solver.stateHash());

  const wrongScene = new ClothSolver(buildConfig('banner'));
  const before = wrongScene.stateHash();
  const rejected = restoreState(wrongScene, code);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /topology/);
  assert.equal(wrongScene.stateHash(), before);
  assert.equal(restoreState(wrongScene, 'not a snapshot').ok, false);
});

test('the default t=2.5 frame has the documented state hash', () => {
  const solver = new ClothSolver(buildConfig('drape'));
  solver.advance(2.5);
  assert.equal(solver.stateHash(), '5a64326b');
});
