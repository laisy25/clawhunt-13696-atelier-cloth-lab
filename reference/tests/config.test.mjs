import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

import {
  FABRICS,
  SCENES,
  VIEWS,
  MODES,
  SEAM,
  LIMITS,
  DEFAULT_SEED,
  buildConfig,
  validateConfig,
  parseParams,
  bendMultiplier
} from '../src/config.js';

const taskDir = new URL('../../task/inputs/', import.meta.url);
const HAS_TASK_INPUTS = existsSync(new URL('fabric-library.json', taskDir)) &&
  existsSync(new URL('scene-presets.json', taskDir));
const fabricLibrary = HAS_TASK_INPUTS ? JSON.parse(readFileSync(new URL('fabric-library.json', taskDir), 'utf8')) : null;
const scenePresets = HAS_TASK_INPUTS ? JSON.parse(readFileSync(new URL('scene-presets.json', taskDir), 'utf8')) : null;
const seamParams = HAS_TASK_INPUTS ? JSON.parse(readFileSync(new URL('seam-params.json', taskDir), 'utf8')) : null;

const FABRIC_KEYS = ['label', 'arealMass', 'shearCompliance', 'bendCompliance', 'aero', 'breakForce', 'color', 'sheen', 'fault'];
const SCENE_KEYS = ['label', 'note', 'cols', 'rows', 'width', 'height', 'topY', 'pins', 'material',
  'wind', 'gravity', 'damping', 'bend', 'sphere', 'floor', 'view', 'camera'];

test('task inputs and runtime presets stay in sync', {
  skip: HAS_TASK_INPUTS ? false : 'task/inputs not present (reference copied standalone)'
}, () => {
  assert.ok(fabricLibrary && scenePresets);
  for (const [id, fabric] of Object.entries(FABRICS)) {
    const entry = fabricLibrary.fabrics.find((f) => f.id === id);
    assert.ok(entry, `missing fabric input for ${id}`);
    assert.equal(entry.id, fabric.id);
    for (const key of FABRIC_KEYS) assert.deepEqual(entry[key], fabric[key], `${id}.${key}`);
  }
  assert.equal(fabricLibrary.fabrics.length, Object.keys(FABRICS).length);

  for (const [id, scene] of Object.entries(SCENES)) {
    const entry = scenePresets.scenes.find((s) => s.id === id);
    assert.ok(entry, `missing scene input for ${id}`);
    for (const key of SCENE_KEYS) assert.deepEqual(entry[key], scene[key], `${id}.${key}`);
  }
  assert.equal(scenePresets.scenes.length, Object.keys(SCENES).length);
  assert.equal(scenePresets.defaultScene, 'drape');
  assert.ok(seamParams, 'missing seam-params.json');
  assert.equal(seamParams.id, SEAM.id);
  assert.equal(seamParams.restLength, SEAM.restLength);
  assert.equal(seamParams.compliance, SEAM.compliance);
  assert.equal(seamParams.pairs, SEAM.pairs);
  assert.equal(seamParams.defaultEnabled, false);
  assert.equal(scenePresets.fixedStep.dt, 1 / 60);
  assert.equal(scenePresets.fixedStep.substeps, 6);
  assert.equal(scenePresets.fixedStep.iterations, 4);
  assert.equal(fabricLibrary.flexScale.softMultiplier, 4);
  assert.equal(fabricLibrary.flexScale.stiffMultiplier, 0.25);
  assert.equal(VIEWS.length, 3);
  assert.equal(MODES.length, 3);
});

test('flex multiplier maps 0/50/100 to stiff/neutral/soft', () => {
  assert.equal(bendMultiplier(0), 0.25);
  assert.equal(bendMultiplier(50), 1);
  assert.equal(bendMultiplier(100), 4);
  assert.equal(bendMultiplier(-20), 0.25);
  assert.equal(bendMultiplier(500), 4);
  const soft = buildConfig('drape', { bend: 100 });
  const stiff = buildConfig('drape', { bend: 0 });
  assert.equal(stiff.bendCompliance, FABRICS.silk.bendCompliance * 0.25);
  assert.equal(soft.bendCompliance, FABRICS.silk.bendCompliance * 4);
});

test('buildConfig clamps sliders and resolves scene/material defaults', () => {
  const clamped = buildConfig('drape', { wind: 99, gravity: -5, damping: 9, bend: 999 });
  assert.equal(clamped.wind, LIMITS.wind[1]);
  assert.equal(clamped.gravity, LIMITS.gravity[0]);
  assert.equal(clamped.damping, LIMITS.damping[1]);
  assert.equal(clamped.bend, LIMITS.bend[1]);
  assert.equal(clamped.seed, DEFAULT_SEED);
  assert.equal(clamped.scene, 'drape');
  assert.equal(clamped.material, 'silk');

  const fallback = buildConfig('not-a-scene', { material: 'nope', view: 'nope' });
  assert.equal(fallback.scene, 'drape');
  assert.equal(fallback.material, 'silk');
  assert.equal(fallback.view, 'shaded');

  const stress = buildConfig('stress', { seed: 42 });
  assert.equal(stress.scene, 'stress');
  assert.equal(stress.view, 'strain');
  assert.equal(stress.pins.length, 4);
  assert.equal(stress.seed, 42);
  assert.equal(stress.substeps, 6);
  assert.equal(stress.iterations, 4);
  assert.equal(stress.fixedDt, 1 / 60);

  const banner = buildConfig('banner');
  assert.equal(banner.sphere, null);
  assert.equal(banner.pins.length, 11);
  assert.equal(banner.material, 'denim');
});

test('validateConfig accepts a full valid config and rejects bad values', () => {
  const good = validateConfig({
    scene: 'banner', material: 'denim', view: 'wire', mode: 'cut',
    wind: 8, gravity: 9.81, damping: 0.3, bend: 50, seed: 42, t: 2.5, paused: true
  });
  assert.equal(good.ok, true);
  assert.deepEqual(good.errors, []);
  assert.equal(good.value.scene, 'banner');
  assert.equal(good.value.mode, 'cut');
  assert.equal(good.value.t, 2.5);
  assert.equal(good.value.paused, true);

  assert.equal(validateConfig(null).ok, false);
  assert.equal(validateConfig({}).ok, true);

  const bad = validateConfig({ wind: NaN, gravity: 999, damping: 'x', bend: -1, scene: 'x', material: 'y', view: 'z', mode: 'w', paused: 'yes' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 8);

  const edge = validateConfig({ wind: 16, gravity: 0, damping: 0, bend: 100, seed: 0, t: 0 });
  assert.equal(edge.ok, true);
  const seam = validateConfig({ seam: true });
  assert.equal(seam.ok, true);
  assert.equal(seam.value.seam, true);
  assert.equal(validateConfig({ seam: '0' }).value.seam, false);
  assert.equal(validateConfig({ seam: 'nope' }).ok, false);
});

test('parseParams converts numbers, booleans and flags unknown/invalid values', () => {
  const parsed = parseParams('?wind=8&scene=stress&view=strain&paused=1&t=2.5&seed=42&mode=pin');
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.overrides.wind, 8);
  assert.equal(parsed.overrides.scene, 'stress');
  assert.equal(parsed.overrides.view, 'strain');
  assert.equal(parsed.overrides.paused, true);
  assert.equal(parsed.overrides.t, 2.5);
  assert.equal(parsed.overrides.seed, 42);
  assert.equal(parsed.overrides.mode, 'pin');

  const bad = parseParams('?wind=abc&gravity=99&t=-2&view=neon&mode=throw');
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 5);
  assert.equal(bad.overrides.wind, undefined);
  assert.equal(bad.overrides.gravity, undefined);
  assert.equal(bad.overrides.t, undefined);
  assert.equal(bad.overrides.view, undefined);

  assert.equal(parseParams('').ok, true);
  assert.equal(parseParams('?t=2&paused=0').overrides.paused, false);
  const seam = parseParams('?seam=1&scene=banner');
  assert.equal(seam.ok, true);
  assert.equal(seam.overrides.seam, true);
  assert.equal(parseParams('?seam=0').overrides.seam, false);
  assert.equal(parseParams('?seam=maybe').ok, false);
});
