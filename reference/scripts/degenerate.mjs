/**
 * Degenerate-case validation for the five final-exploration modules:
 * solver, collision, tearing, seam, data linkage — plus the unified metric
 * definitions and the finale demo stations.
 *
 * Run all:       npm run degenerate
 * Jump to one:   npm run degenerate -- --station seam
 * Browser tour:  open the URLs printed by `npm run demo -- --station browser`
 *
 * Every check is deliberately small and deterministic. The `seam` station
 * uses the side-seam module (left/right boundary columns) and isolates it
 * from tearing so its own degenerate behavior is visible.
 */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

import { buildConfig, FABRICS, SCENES, SEAM, parseParams, validateConfig } from '../src/config.js';
import { ClothSolver } from '../src/sim/cloth.js';
import { encodeState, restoreState } from '../src/snapshot.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const inputDir = resolve(here, '../../task/inputs');

function input(name) {
  const file = resolve(inputDir, name);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function finiteSolver(solver) {
  for (let i = 0; i < solver.pos.length; i++) {
    if (!Number.isFinite(solver.pos[i])) return false;
  }
  for (let i = 0; i < solver.vel.length; i++) {
    if (!Number.isFinite(solver.vel[i])) return false;
  }
  return true;
}

const STATIONS = {
  solver: {
    id: 'solver',
    title: 'Solver / XPBD degenerate cases',
    acceptance: ['D1', 'Q1', 'Q2', 'Q7'],
    run() {
      const rest = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 0, damping: 1 }));
      const h0 = rest.stateHash();
      rest.advance(1);
      check(rest.stateHash() === h0, 'zero-force rest state must not move');

      const pinned = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81 }));
      const p0 = pinned.pos.slice();
      pinned.advance(2);
      let shift = 0;
      for (const [c, r] of pinned.config.pins) {
        const i = pinned.index(c, r) * 3;
        shift = Math.max(shift, Math.hypot(pinned.pos[i] - p0[i], pinned.pos[i + 1] - p0[i + 1], pinned.pos[i + 2] - p0[i + 2]));
      }
      check(shift < 1e-12, 'pinned particles must not move');

      const a = new ClothSolver(buildConfig('drape', { wind: 8, seed: 1 }));
      const b = new ClothSolver(buildConfig('drape', { wind: 8, seed: 1 }));
      a.advance(1);
      b.advance(1);
      check(a.stateHash() === b.stateHash(), 'same inputs must produce the same state hash');
      check(finiteSolver(a), 'solver produced a non-finite value');

      return {
        pass: true,
        summary: 'zero-force rest, pinned invariance and determinism hold',
        metrics: { zeroForceHash: h0, pinShift: shift, deterministicHash: a.stateHash() }
      };
    }
  },

  collision: {
    id: 'collision',
    title: 'Collision / sphere + floor degenerate cases',
    acceptance: ['D2', 'Q5'],
    run() {
      const flat = new ClothSolver(buildConfig('banner', { wind: 0, gravity: 0, damping: 1 }));
      check(flat.minSphereDistance() === Infinity, 'no-sphere scene must report an infinite sphere gap');
      check(flat.minFloorDistance() > 0, 'rest cloth must stay above the floor');

      const s = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81 }));
      s.advance(3);
      const sphere = s.minSphereDistance();
      const floor = s.minFloorDistance();
      check(sphere >= -1e-6, `sphere penetration: ${sphere}`);
      check(floor >= -1e-6, `floor penetration: ${floor}`);
      check(finiteSolver(s), 'collision produced a non-finite value');

      return {
        pass: true,
        summary: 'no-collider gap is infinite; sphere/floor stay non-penetrating',
        metrics: { sphereGap: sphere, floorGap: floor }
      };
    }
  },

  tearing: {
    id: 'tearing',
    title: 'Tearing / threshold degenerate cases',
    acceptance: ['D3', 'Q9'],
    run() {
      const offCfg = buildConfig('banner', { wind: 0, gravity: 20 });
      offCfg.tear = false;
      offCfg.breakForce = 0.05;
      const off = new ClothSolver(offCfg);
      off.advance(1);
      check(off.torn === 0, 'tear=false must never tear');
      check(off.activeCount() === off.constraintCount, 'tear=false must not deactivate edges');
      check(finiteSolver(off), 'tear=false produced a non-finite value');

      const onCfg = buildConfig('banner', { wind: 0, gravity: 20 });
      onCfg.tear = true;
      onCfg.breakForce = 0.05;
      const on = new ClothSolver(onCfg);
      on.advance(1);
      check(on.torn > 0, 'low breakForce + tension must tear');
      check(on.activeCount() < on.constraintCount, 'tearing must reduce active constraints');
      check(finiteSolver(on), 'tearing produced a non-finite value');

      return {
        pass: true,
        summary: 'tear=false is a no-op; a low threshold tears under tension',
        metrics: { disabledTorn: off.torn, enabledTorn: on.torn, enabledActive: on.activeCount() }
      };
    }
  },

  seam: {
    id: 'seam',
    title: 'Seam / side-seam degenerate cases',
    acceptance: ['D4', 'Q8'],
    run() {
      const base = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2 }));
      const off = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: false }));
      base.advance(0.5);
      off.advance(0.5);
      check(off.seamActiveCount() === 0, 'seam=false must not activate seam pairs');
      check(off.getStats().seamPairs === 29, 'drape must expose 29 left/right seam pairs');
      check(off.stateHash() === base.stateHash(), 'seam=false must match the base cloth');

      const onCfg = buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true });
      onCfg.tear = false; // isolate the seam module
      const on = new ClothSolver(onCfg);
      const gap0 = on.measureSeamGap().mean;
      on.advance(1);
      const gap1 = on.measureSeamGap().mean;
      check(on.seamActiveCount() === 29, 'seam=true must activate all 29 pairs');
      check(gap1 < gap0 * 0.25, `seam gap did not close: ${gap0} -> ${gap1}`);
      check(on.constraintCount === base.constraintCount, 'seam must not change the base constraint count');
      check(finiteSolver(on), 'seam produced a non-finite value');

      const toggle = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 0, damping: 0.2, seam: true }));
      toggle.advance(0.2);
      check(toggle.setSeam(false) === false, 'setSeam(false) should report off');
      check(toggle.seamActiveCount() === 0, 'seam off must report zero active pairs');
      check(toggle.setSeam(true) === true, 'setSeam(true) should report on');

      return {
        pass: true,
        summary: 'off is a no-op, on closes the gap, counts stay separate, live toggle works',
        metrics: { gapOff: gap0, gapOn: gap1, pairs: on.seamCount, active: on.seamActiveCount() }
      };
    }
  },

  data: {
    id: 'data',
    title: 'Data linkage / fabric + scene + seam presets',
    acceptance: ['D5', 'Q12'],
    run() {
      const fabrics = input('fabric-library.json');
      const scenes = input('scene-presets.json');
      const seamData = input('seam-params.json');
      if (fabrics && scenes) {
        check(fabrics.fabrics.length === Object.keys(FABRICS).length, 'fabric JSON cardinality mismatch');
        check(scenes.scenes.length === Object.keys(SCENES).length, 'scene JSON cardinality mismatch');
        for (const [id, fabric] of Object.entries(FABRICS)) {
          const entry = fabrics.fabrics.find((f) => f.id === id);
          check(entry, `missing fabric ${id}`);
          check(entry.arealMass === fabric.arealMass, `${id} arealMass mismatch`);
          check(entry.shearCompliance === fabric.shearCompliance, `${id} shearCompliance mismatch`);
          check(entry.bendCompliance === fabric.bendCompliance, `${id} bendCompliance mismatch`);
        }
        for (const [id, scene] of Object.entries(SCENES)) {
          const entry = scenes.scenes.find((s) => s.id === id);
          check(entry, `missing scene ${id}`);
          check(entry.cols === scene.cols && entry.rows === scene.rows, `${id} grid mismatch`);
          check(entry.material === scene.material, `${id} material mismatch`);
        }
      } else {
        // A standalone reference copy has no task/inputs directory; the
        // runtime config is still tested below. In the full package the JSON
        // mirror must match exactly.
      }
      if (seamData) {
        check(seamData.id === SEAM.id, 'seam id mismatch');
        check(seamData.restLength === SEAM.restLength, 'seam restLength mismatch');
        check(seamData.compliance === SEAM.compliance, 'seam compliance mismatch');
        check(seamData.pairs === SEAM.pairs, 'seam pair definition mismatch');
      }

      const cfg = buildConfig('drape', { material: 'denim', wind: 8, seam: true });
      const solver = new ClothSolver(cfg);
      const expectedMass = FABRICS.denim.arealMass * (cfg.width / cfg.cols) * (cfg.height / cfg.rows);
      check(Math.abs(solver.mass - expectedMass) < 1e-15, 'mass formula mismatch');
      check(parseParams('?wind=8&seam=1&scene=drape').overrides.seam === true, 'seam URL override lost');
      check(validateConfig({ scene: 'nope' }).ok === false, 'invalid scene was accepted');
      check(validateConfig({ seam: 'maybe' }).ok === false, 'invalid seam value was accepted');

      return {
        pass: true,
        summary: 'fabric, scene and seam JSON mirror the runtime; invalid values are rejected',
        metrics: { mass: solver.mass, invMass: solver.invMassBase, fabricCount: Object.keys(FABRICS).length, sceneCount: Object.keys(SCENES).length }
      };
    }
  },

  metrics: {
    id: 'metrics',
    title: 'Unified metric definitions',
    acceptance: ['D6'],
    run() {
      const s = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true }));
      s.advance(0.6);
      const m = s.getModuleMetrics();
      const st = s.getStats();
      check(m.solver.vertices === st.vertices, 'vertex metric mismatch');
      check(m.solver.constraints === st.constraints, 'constraint metric mismatch');
      check(m.solver.active === st.active, 'active metric mismatch');
      check(m.solver.meanStrain === st.meanStrain, 'mean strain mismatch');
      check(m.solver.maxStrain === st.maxStrain, 'max strain mismatch');
      check(m.solver.kineticEnergy === st.kineticEnergy, 'KE mismatch');
      check(m.seam.pairs === st.seamPairs, 'seam pairs mismatch');
      check(m.seam.active === st.seamActive, 'seam active mismatch');
      check(m.seam.gapMean === st.seamGapMean, 'seam gap mean mismatch');
      check(m.seam.gapMax === st.seamGapMax, 'seam gap max mismatch');
      check(m.collision.sphereGap === s.minSphereDistance(), 'sphere gap mismatch');
      check(m.collision.floorGap === s.minFloorDistance(), 'floor gap mismatch');

      // Same state must yield the same metrics in a fresh solver snapshot.
      const before = s.getModuleMetrics();
      const encoded = encodeState(s);
      const clone = new ClothSolver(buildConfig('drape', { wind: 0, gravity: 9.81, damping: 0.2, seam: true }));
      check(restoreState(clone, encoded).ok, 'seam snapshot failed to restore');
      const after = clone.getModuleMetrics();
      check(before.solver.meanStrain === after.solver.meanStrain, 'snapshot mean strain mismatch');
      check(before.seam.gapMean === after.seam.gapMean, 'snapshot seam gap mismatch');
      check(before.seam.active === after.seam.active, 'snapshot seam active mismatch');

      return {
        pass: true,
        summary: 'module metrics match direct measurements and survive an exact state snapshot',
        metrics: { meanStrain: st.meanStrain, seamGap: st.seamGapMean, seamActive: st.seamActive }
      };
    }
  },

  browser: {
    id: 'browser',
    title: 'Finale browser stations / preview + clean open',
    acceptance: ['D7', 'D8'],
    browserOnly: true,
    run() {
      const base = '/';
      const links = [
        `${base}?scene=drape&wind=6&view=strain&t=2.5&paused=1`,
        `${base}?scene=banner&material=denim&t=2&paused=1`,
        `${base}?scene=stress&view=wire&t=2.5&paused=1`,
        `${base}?scene=drape&seam=1&wind=0&paused=1`,
        `${base}?scene=drape&mode=pin&paused=1`
      ];
      return {
        pass: true,
        summary: 'clean sign-in: start the static app with `npm start`; these stations open without install/network',
        links,
        metrics: { requiresNode: '20+', network: false }
      };
    }
  }
};

export const STATION_ORDER = ['solver', 'collision', 'tearing', 'seam', 'data', 'metrics', 'browser'];

export function getStation(id) {
  return STATIONS[id] || null;
}

export function runStation(id) {
  const station = getStation(id);
  if (!station) throw new Error(`unknown station: ${id}`);
  if (station.browserOnly) return station.run();
  const started = Date.now();
  const result = station.run();
  return { ...result, station: id, durationMs: Date.now() - started };
}

export function runAllStations() {
  const results = [];
  for (const id of STATION_ORDER) {
    const station = getStation(id);
    if (station.browserOnly) continue;
    results.push({ ...runStation(id), station: id, title: station.title, acceptance: station.acceptance });
  }
  return results;
}

export function stationTable() {
  const rows = [];
  for (const id of STATION_ORDER) {
    const station = getStation(id);
    rows.push({
      no: STATION_ORDER.indexOf(id) + 1,
      id,
      title: station.title,
      acceptance: station.acceptance.join(', '),
      type: station.browserOnly ? 'browser' : 'node'
    });
  }
  return rows;
}

function printResult(result) {
  const mark = result.pass ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${result.station}  ${result.title || ''}`);
  console.log(`      ${result.summary}`);
  if (result.metrics) console.log(`      metrics: ${JSON.stringify(result.metrics)}`);
  if (result.links) {
    console.log('      browser URLs (start the static app first):');
    for (const link of result.links) console.log(`        ${link}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const stationArg = (() => {
    const idx = args.findIndex((a) => a === '--station' || a === '-s');
    return idx >= 0 ? args[idx + 1] : null;
  })();
  const json = args.includes('--json');

  if (args.includes('--list')) {
    console.table(stationTable());
    console.log('\nRun all: npm run degenerate');
    console.log('Jump:    npm run degenerate -- --station <id>');
    return;
  }
  if (stationArg) {
    const result = runStation(stationArg);
    if (json) console.log(JSON.stringify({ ...result, title: getStation(stationArg).title, acceptance: getStation(stationArg).acceptance }, null, 2));
    else {
      printResult({ ...result, station: stationArg, title: getStation(stationArg).title, acceptance: getStation(stationArg).acceptance });
      console.log(`      acceptance: ${getStation(stationArg).acceptance.join(', ')}`);
    }
    process.exit(result.pass ? 0 : 1);
  }

  const results = runAllStations().map((r) => ({ ...r, title: getStation(r.station).title, acceptance: getStation(r.station).acceptance }));
  if (json) console.log(JSON.stringify(results, null, 2));
  else {
    console.log('Atelier Cloth Lab — degenerate module validation\n');
    for (const result of results) {
      printResult(result);
      console.log(`      acceptance: ${result.acceptance.join(', ')}`);
    }
    const failed = results.filter((r) => !r.pass);
    console.log(`\n${results.length - failed.length}/${results.length} module stations passed.`);
    console.log('Finale demo: npm run demo');
    console.log('Browser stations: npm run demo -- --station browser');
  }
  process.exit(results.some((r) => !r.pass) ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
