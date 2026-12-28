/**
 * Finale demo script — one menu, seven stations, jump in and out.
 *
 *   npm run demo                 manuscript menu (interactive in a terminal)
 *   npm run demo -- --station seam
 *   npm run demo -- --all
 *   npm run demo -- --list
 *
 * Each station maps to the final-acceptance checklist: D1 solver, D2 collision,
 * D3 tearing, D4 seam, D5 data linkage, D6 metrics, D7/D8 browser + clean open.
 * The underlying checks live in scripts/degenerate.mjs so the demo and the
 * non-interactive validation cannot drift apart.
 */

import { createInterface } from 'node:readline/promises';

import {
  STATION_ORDER,
  getStation,
  runStation,
  stationTable
} from './degenerate.mjs';

const BASE = process.env.DEMO_BASE || 'http://127.0.0.1:4173';

const DEEP_DIVE = {
  solver: 'npm run verify  (Q1 freefall, Q2 pins, Q7 determinism)',
  collision: 'npm run verify  (Q5 sphere/floor contact)',
  tearing: 'npm run verify  (Q9 tear threshold)',
  seam: 'npm run demo -- --station seam  +  open /?scene=drape&seam=1&wind=0&paused=1',
  data: 'npm test  (config + JSON mirror)  +  npm run verify Q12/Q13',
  metrics: 'docs/METRICS.md  (canonical formulas and units)',
  browser: 'npm start  ->  open the printed URLs; npm run e2e for the full 30-check browser tour'
};

function printMenu() {
  console.log('\nAtelier Cloth Lab — finale stations');
  console.log('Pick a station number or id; Enter with no selection to list again, q to quit.\n');
  for (const row of stationTable()) {
    console.log(`  ${row.no}. ${row.id.padEnd(9)} ${row.title}  [${row.acceptance}]`);
  }
  console.log('\n  browser URLs are on http://127.0.0.1:4173 after `npm start`; set DEMO_BASE to override.');
  console.log('  Non-interactive: npm run demo -- --station <id> | --all | --list\n');
}

function printResult(result) {
  const mark = result.pass ? 'PASS' : 'FAIL';
  console.log(`\n${mark}  ${result.station} — ${result.title || getStation(result.station)?.title || ''}`);
  console.log(`  ${result.summary}`);
  if (result.acceptance) console.log(`  acceptance: ${result.acceptance.join(', ')}`);
  if (result.metrics) console.log(`  metrics: ${JSON.stringify(result.metrics)}`);
  if (result.links) {
    console.log('  browser stations (start `npm start` in reference/):');
    for (const link of result.links) {
      const href = link.startsWith('http') ? link : `${BASE}${link.startsWith('/') ? '' : '/'}${link}`;
      console.log(`    ${href}`);
    }
  }
  const dive = DEEP_DIVE[result.station];
  if (dive) console.log(`  deep dive: ${dive}`);
}

function runOne(id) {
  const station = getStation(id);
  if (!station) {
    console.log(`Unknown station "${id}". Use --list or a number 1–${STATION_ORDER.length}.`);
    return false;
  }
  const result = runStation(id);
  printResult({ ...result, station: id, title: station.title, acceptance: station.acceptance });
  return result.pass;
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--list')) {
    printMenu();
    return;
  }
  if (args.includes('--all')) {
    console.log('All finale stations\n');
    let ok = true;
    for (const id of STATION_ORDER) {
      if (!runOne(id)) ok = false;
    }
    process.exit(ok ? 0 : 1);
  }
  const stationIdx = args.findIndex((a) => a === '--station' || a === '-s');
  if (stationIdx >= 0) {
    const ok = runOne(args[stationIdx + 1]);
    process.exit(ok ? 0 : 1);
  }

  printMenu();
  if (!process.stdin.isTTY) {
    console.log('No TTY: use `npm run demo -- --station <id>` or `--all`.');
    return;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  for (;;) {
    const answer = (await rl.question('station> ')).trim().toLowerCase();
    if (answer === 'q' || answer === 'quit' || answer === 'exit') break;
    if (!answer) {
      printMenu();
      continue;
    }
    const byNumber = stationTable().find((row) => String(row.no) === answer);
    const id = byNumber ? byNumber.id : answer;
    if (!getStation(id)) {
      console.log(`Unknown station "${answer}".`);
      continue;
    }
    runOne(id);
    console.log('  choose another station, or q to leave.');
  }
  rl.close();
}

main().catch((error) => {
  console.error(`demo error: ${error.message}`);
  process.exit(1);
});
