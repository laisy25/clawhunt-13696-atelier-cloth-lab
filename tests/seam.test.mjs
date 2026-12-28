import test from 'node:test';
import assert from 'node:assert/strict';

import { buildConfig, SEAM } from '../src/config.js';
import { ClothSolver } from '../src/sim/cloth.js';

test('seam off leaves the base cloth state unchanged', () => {
  const base = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2 }));
  const off = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: false }));
  base.advance(0.5);
  off.advance(0.5);
  assert.equal(off.seamActiveCount(), 0);
  assert.equal(off.getStats().seamPairs, 29);
  assert.equal(off.stateHash(), base.stateHash());
  assert.equal(off.constraintCount, base.constraintCount);
  assert.equal(off.config.seam, false);
});

test('seam on pulls the side edges together and keeps base counts stable', () => {
  const cfg = buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true });
  cfg.tear = false; // isolate the seam module from tension tearing
  const s = new ClothSolver(cfg);
  const gap0 = s.measureSeamGap().mean;
  assert.equal(gap0, 1.5);
  assert.equal(s.seamActiveCount(), s.seamCount);
  assert.equal(s.seamCount, 29);
  s.advance(1);
  const gap1 = s.measureSeamGap();
  assert.ok(gap1.mean < gap0 * 0.25, `seam gap ${gap1.mean} should close`);
  assert.ok(Array.from(s.pos).every(Number.isFinite));
  assert.equal(s.constraintCount, 4758);
  assert.equal(s.activeCount(), 4758);
  assert.equal(s.structuralCount, 1624);
  assert.equal(s.config.seamCompliance, SEAM.compliance);
  assert.equal(s.config.seamRest, SEAM.restLength);
});

test('seam module metrics share the unified definitions', () => {
  const s = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true }));
  s.advance(0.5);
  const metrics = s.getModuleMetrics();
  const stats = s.getStats();
  const gap = s.measureSeamGap();
  assert.equal(metrics.seam.pairs, stats.seamPairs);
  assert.equal(metrics.seam.active, stats.seamActive);
  assert.equal(metrics.seam.active, 29);
  assert.equal(metrics.seam.gapMean, stats.seamGapMean);
  assert.equal(metrics.seam.gapMax, stats.seamGapMax);
  assert.equal(metrics.seam.gapMean, gap.mean);
  assert.equal(metrics.solver.meanStrain, stats.meanStrain);
  assert.equal(metrics.solver.kineticEnergy, stats.kineticEnergy);
  assert.equal(metrics.collision.sphereGap, s.minSphereDistance());
  assert.equal(metrics.collision.floorGap, s.minFloorDistance());
  assert.equal(metrics.data.mass, s.mass);
  assert.equal(metrics.data.arealMass, s.config.arealMass);
});

test('default Drape seam does not tear; the pinned top pair remains open', () => {
  const cfg = buildConfig('drape', { seam: true, seed: 5 });
  cfg.tear = true;
  const s = new ClothSolver(cfg);
  s.advance(1);
  const stats = s.getStats();
  const gap = s.measureSeamGap();
  assert.equal(stats.torn, 0);
  assert.equal(stats.active, 4758);
  assert.equal(stats.constraints, 4758);
  assert.equal(gap.pairs, 29);
  assert.ok(gap.max >= 1.5 - 1e-9, 'pinned top pair must remain open');
  assert.ok(gap.mean < 1.5 * 0.25, 'movable pairs should close');
  assert.ok(Array.from(s.pos).every(Number.isFinite));
});

test('seam can be toggled live and turned off without changing regular topology', () => {
  const s = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true }));
  s.advance(0.4);
  const gapOn = s.measureSeamGap().mean;
  assert.equal(s.setSeam(false), false);
  assert.equal(s.seamActiveCount(), 0);
  s.advance(0.4);
  const gapOff = s.measureSeamGap().mean;
  assert.ok(gapOff > gapOn);
  assert.equal(s.constraintCount, 4758);
  assert.equal(s.setSeam(true), true);
  assert.equal(s.seamActiveCount(), 29);
});
