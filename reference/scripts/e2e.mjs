#!/usr/bin/env node
/**
 * Optional browser verification for the Atelier Cloth Lab reference.
 *
 *   npm run e2e
 *
 * Starts the zero-dependency static server and a headless Chrome/Edge through
 * the Chrome DevTools Protocol, then:
 *   - captures 1440x900 desktop, strain, wire, banner and 390x844 mobile shots
 *   - checks layout, URL reproducibility, sliders, presets, pause, material,
 *     view switching and reduced-motion behaviour
 *   - drives Grab / Cut / Pin through real pointer events
 *
 * Requires a locally installed Chrome or Edge (and Node 22+ for the built-in
 * WebSocket client). Set CHROME to override the path. Writes
 * docs/screenshots/*.png and evidence/e2e-results.json. Exit code 1 on a failed
 * assertion; exit code 2 with a skipped=true "not run" report when no browser or
 * no global WebSocket is available (a skip is never reported as a pass).
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, '..', 'docs', 'screenshots');
const reportFile = join(root, 'evidence', 'e2e-results.json');

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function findChrome() {
  const explicit = process.env.CHROME;
  const candidates = [
    explicit,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || null;
}

const chromePath = findChrome();
await mkdir(outDir, { recursive: true });
await mkdir(dirname(reportFile), { recursive: true });

if (typeof WebSocket === 'undefined') {
  const report = {
    schema: 'atelier.e2e.v1', ok: false, skipped: true,
    reason: 'Global WebSocket is unavailable. Run npm run e2e with Node 22+.',
    checks: []
  };
  await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log('NOT RUN: Node 22+ is required for the built-in WebSocket client. This is not a pass.');
  process.exit(2);
}

if (!chromePath) {
  const report = {
    schema: 'atelier.e2e.v1', ok: false, skipped: true,
    reason: 'No Chrome/Edge found. Set CHROME to a Chromium executable.',
    checks: []
  };
  await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log('NOT RUN: no Chrome/Edge executable found. Set CHROME to run browser verification. This is not a pass.');
  process.exit(2);
}

const checks = [];
function check(id, name, pass, detail) {
  checks.push({ id, name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id.padEnd(4)} ${name}`);
}

/* ------------------------------------------------------------------ */
/* Processes                                                        */
/* ------------------------------------------------------------------ */

const serverPort = 43100 + (process.pid % 700);
const debugPort = 9400 + (process.pid % 400);
const server = spawn(process.execPath, [join(root, 'scripts', 'serve.mjs'), String(serverPort)], {
  stdio: 'ignore'
});
const profileDir = await mkdtemp(join(tmpdir(), 'cloth-e2e-'));
const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--mute-audio',
  `--user-data-dir=${profileDir}`,
  `--remote-debugging-port=${debugPort}`,
  '--window-size=1440,900',
  'about:blank'
], { stdio: 'ignore' });

let ws = null;
let exitCode = 0;
const base = `http://127.0.0.1:${serverPort}`;

try {
  // Static server ready
  let serverReady = false;
  for (let i = 0; i < 80 && !serverReady; i++) {
    try {
      const res = await fetch(`${base}/`);
      serverReady = res.ok;
    } catch { /* retry */ }
    if (!serverReady) await sleep(100);
  }
  if (!serverReady) throw new Error('static server did not start');

  // Chrome devtools endpoint
  let targets = null;
  for (let i = 0; i < 80 && !targets; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      targets = await res.json();
    } catch { /* retry */ }
    if (!targets) await sleep(150);
  }
  const target = targets && targets.find((t) => t.type === 'page');
  if (!target) throw new Error('Chrome page target not found');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, reject) => {
    ws.onopen = resolvePromise;
    ws.onerror = () => reject(new Error('CDP websocket failed'));
  });

  let nextId = 0;
  const pending = new Map();
  const runtimeErrors = [];
  const networkRequests = [];
  const consoleErrors = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve: res, reject: rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Log.entryAdded') {
      const entry = msg.params.entry;
      if (entry.level === 'error') consoleErrors.push(entry.text);
    } else if (msg.method === 'Network.requestWillBeSent') {
      networkRequests.push(msg.params.request.url);
    }
  };

  const send = (method, params = {}) => new Promise((resolvePromise, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve: resolvePromise, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result.value;
  };

  const json = async (expression) => JSON.parse(await evaluate(`JSON.stringify(${expression})`));

  const waitFor = async (fn, timeout = 10000, interval = 100) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      try {
        if (await fn()) return true;
      } catch { /* navigation in progress */ }
      await sleep(interval);
    }
    throw new Error('waitFor timed out');
  };

  const setViewport = (width, height, dpr = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: dpr, mobile, screenWidth: width, screenHeight: height
  });

  const navigate = async (url) => {
    runtimeErrors.length = 0;
    consoleErrors.length = 0;
    networkRequests.length = 0;
    await send('Page.navigate', { url });
    await waitFor(async () => (await evaluate('document.readyState')) === 'complete' && (await evaluate('!!window.__clothLab')));
    await evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    await sleep(250);
  };

  const screenshot = async (name) => {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const file = join(outDir, name);
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    return file;
  };

  const externalRequests = () => networkRequests.filter((u) => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:'));

  const pressKey = async (key, code, vk, text) => {
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk,
      ...(text !== undefined ? { text } : {})
    });
    await sleep(30);
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk
    });
    await sleep(80);
  };

  const statsNow = () => json(`(() => {
    const s = window.__clothLab.solver;
    return { hash: s.stateHash(), ...s.getStats(), paused: window.__clothLab.state.paused };
  })()`);

  const snapshot = () => json(`(() => {
    const lab = window.__clothLab;
    const solver = lab.solver;
    const stage = document.querySelector('.stage').getBoundingClientRect();
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const controlIds = ['scene-select','wind','gravity','damping','bend','pause','gust','seam','reset'];
    const readoutIds = ['stat-edges','stat-pins','stat-tears','stat-ke','stat-strain','stat-maxstrain','stat-seam'];
    const boxes = {};
    for (const id of [...controlIds, ...readoutIds]) {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      boxes[id] = { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    }
    return {
      scene: solver.config.scene,
      material: solver.config.material,
      view: lab.state.view,
      mode: lab.state.mode,
      paused: lab.state.paused,
      time: solver.time,
      hash: solver.stateHash(),
      vertices: solver.count,
      constraints: solver.constraintCount,
      pins: solver.pinCount(),
      wind: solver.config.wind,
      gravity: solver.config.gravity,
      damping: solver.config.damping,
      bend: solver.config.bend,
      bendCompliance: solver.config.bendCompliance,
      meanStrain: solver.measureStrain().mean,
      maxStrain: solver.measureStrain().max,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      stage: { w: Math.round(stage.width), h: Math.round(stage.height) },
      panel: { w: Math.round(panel.width), left: Math.round(panel.left), right: Math.round(panel.right), top: Math.round(panel.top), bottom: Math.round(panel.bottom) },
      canvas: { w: document.getElementById('scene').width, h: document.getElementById('scene').height, cw: document.getElementById('scene').clientWidth, ch: document.getElementById('scene').clientHeight },
      fpsText: document.getElementById('hud-fps').textContent,
      timeText: document.getElementById('hud-time').textContent,
      hashText: document.getElementById('hud-hash').textContent,
      legendHidden: document.getElementById('legend').hidden,
      boxes
    };
  })()`);

  const hasErrors = () => runtimeErrors.length === 0 && consoleErrors.length === 0;

  /* ---------------------------------------------------------------- */
  /* Scenario 1: desktop drape                                         */
  /* ---------------------------------------------------------------- */
  await setViewport(1440, 900, 1, false);
  await navigate(`${base}/?t=2.5&paused=1&seed=20260416`);
  let snap = await snapshot();
  const desktopControls = Object.values(snap.boxes);
  const controlsInside = desktopControls.every((b) => b.w > 0 && b.h > 0 && b.left >= 0 && b.right <= 1440 && b.top >= 0 && b.bottom <= 900);
  check('E1', 'desktop layout 1440x900 with all controls visible',
    snap.innerWidth === 1440 && snap.scrollWidth <= 1440 && snap.stage.w === 1048 && snap.panel.w === 392 &&
    controlsInside && snap.timeText === '2.50' && snap.hashText === snap.hash && hasErrors(),
    { innerWidth: snap.innerWidth, scrollWidth: snap.scrollWidth, stage: snap.stage, panel: snap.panel, controlsInside, timeText: snap.timeText, hash: snap.hash, errors: runtimeErrors.concat(consoleErrors) });
  await screenshot('desktop.png');

  check('E2', 'drape state at t=2.5 via URL',
    Math.abs(snap.time - 2.5) < 1e-9 && snap.scene === 'drape' && snap.material === 'silk' && snap.vertices === 841 && snap.constraints === 4758 && snap.pins === 3 && snap.paused === true,
    { time: snap.time, scene: snap.scene, material: snap.material, vertices: snap.vertices, constraints: snap.constraints, pins: snap.pins, paused: snap.paused, maxStrain: snap.maxStrain });

  /* ---------------------------------------------------------------- */
  /* Scenario 2: strain view                                           */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?t=2.5&paused=1&view=strain&seed=20260416`);
  snap = await snapshot();
  check('E3', 'strain view and legend',
    snap.view === 'strain' && snap.legendHidden === false && snap.maxStrain > 0.05 && hasErrors(),
    { view: snap.view, legendHidden: snap.legendHidden, meanStrain: snap.meanStrain, maxStrain: snap.maxStrain, errors: runtimeErrors.concat(consoleErrors) });
  await screenshot('strain.png');

  /* ---------------------------------------------------------------- */
  /* Scenario 3: wire view                                             */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?t=2.5&paused=1&view=wire&seed=20260416`);
  snap = await snapshot();
  check('E4', 'wire view loads',
    snap.view === 'wire' && snap.legendHidden === true && snap.vertices === 841 && hasErrors(),
    { view: snap.view, legendHidden: snap.legendHidden, errors: runtimeErrors.concat(consoleErrors) });
  await screenshot('wire.png');

  /* ---------------------------------------------------------------- */
  /* Scenario 4: banner denim                                          */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?scene=banner&t=2&paused=1&seed=20260416`);
  snap = await snapshot();
  check('E5', 'banner preset uses denim 40x22 grid',
    snap.scene === 'banner' && snap.material === 'denim' && snap.vertices === 943 && snap.constraints === 5340 && snap.pins === 11 && hasErrors(),
    { scene: snap.scene, material: snap.material, vertices: snap.vertices, constraints: snap.constraints, pins: snap.pins, errors: runtimeErrors.concat(consoleErrors) });
  await screenshot('banner.png');

  /* ---------------------------------------------------------------- */
  /* Scenario 5: mobile 390x844                                        */
  /* ---------------------------------------------------------------- */
  await setViewport(390, 844, 2, true);
  await navigate(`${base}/?t=2.5&paused=1&seed=20260416`);
  snap = await snapshot();
  const mobileControls = Object.values(snap.boxes);
  const mobileInside = mobileControls.every((b) => b.w > 0 && b.h > 0 && b.left >= 0 && b.right <= 390.5);
  check('E6', 'mobile 390x844 has no horizontal overflow and keeps controls reachable',
    snap.innerWidth === 390 && snap.scrollWidth <= 390 && snap.stage.h >= 330 && snap.panel.w <= 390 &&
    snap.panel.right <= 390.5 && mobileInside && hasErrors(),
    { innerWidth: snap.innerWidth, scrollWidth: snap.scrollWidth, stage: snap.stage, panel: snap.panel, controlsInsideHorizontally: mobileInside, scrollHeight: snap.scrollHeight, errors: runtimeErrors.concat(consoleErrors) });
  await screenshot('mobile.png');
  await setViewport(1440, 900, 1, false);

  /* ---------------------------------------------------------------- */
  /* Scenario 6: controls, sliders, presets, reproducibility           */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?wind=0&t=0.5&paused=1&scene=drape&seed=11`);
  await evaluate("document.getElementById('pause').click()");
  await sleep(450);
  let run = await snapshot();
  const runningAdvanced = run.paused === false && run.time > 0.6;
  await evaluate("document.getElementById('pause').click()");
  await sleep(250);
  const t1 = (await snapshot()).time;
  await sleep(300);
  const t2 = await snapshot();
  check('E7', 'pause/play freezes and resumes time',
    runningAdvanced && t2.paused === true && Math.abs(t2.time - t1) < 1e-9,
    { runningAdvanced, pausedAfter: t2.paused, frozenDelta: Math.abs(t2.time - t1) });

  await evaluate(`(() => {
    const fire = (id, value) => { const el = document.getElementById(id); el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true })); };
    fire('wind', 10); fire('gravity', 5); fire('damping', 0.5); fire('bend', 80);
  })()`);
  snap = await snapshot();
  check('E8', 'live sliders update config and outputs',
    snap.wind === 10 && snap.gravity === 5 && snap.damping === 0.5 && snap.bend === 80 &&
    snap.bendCompliance > 0.085 && (await evaluate("document.getElementById('wind-out').textContent")) === '10.0 m/s' && hasErrors(),
    { wind: snap.wind, gravity: snap.gravity, damping: snap.damping, bend: snap.bend, bendCompliance: snap.bendCompliance, errors: runtimeErrors.concat(consoleErrors) });

  await evaluate("document.querySelector('input[name=\"view\"][value=\"strain\"]').click()");
  await sleep(120);
  snap = await snapshot();
  const strainPicked = snap.view === 'strain' && snap.legendHidden === false;
  await evaluate("document.querySelector('input[name=\"material\"][value=\"denim\"]').click()");
  await sleep(120);
  snap = await snapshot();
  check('E9', 'view/material radio groups update live',
    strainPicked && snap.material === 'denim' && snap.vertices === 841,
    { strainPicked, material: snap.material, vertices: snap.vertices });

  await evaluate(`(() => { const el = document.getElementById('scene-select'); el.value = 'banner'; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(250);
  snap = await snapshot();
  const bannerLoaded = snap.scene === 'banner' && snap.vertices === 943;
  await evaluate("document.getElementById('reset').click()");
  await sleep(250);
  const reset = await snapshot();
  check('E10', 'scene select and reset restore a clean state',
    bannerLoaded && reset.scene === 'banner' && reset.time < 0.05 && reset.vertices === 943 && reset.material === 'denim',
    { bannerLoaded, afterReset: { scene: reset.scene, time: reset.time, vertices: reset.vertices, material: reset.material } });

  await evaluate("document.getElementById('gust').click()");
  await sleep(250);
  const gust = await json('({ paused: window.__clothLab.state.paused, timer: window.__clothLab.solver.gustTimer })');
  await sleep(1700);
  const gustAfter = await json('({ paused: window.__clothLab.state.paused, timer: window.__clothLab.solver.gustTimer })');
  check('E11', 'gust resumes playback and decays',
    gust.paused === false && gust.timer > 0 && gustAfter.timer === 0,
    { immediately: gust, after1700ms: gustAfter });

  await navigate(`${base}/?scene=drape&wind=8&seed=42&t=2&paused=1`);
  const firstHash = (await snapshot()).hash;
  await navigate(`${base}/?scene=drape&wind=8&seed=42&t=2&paused=1`);
  const secondHash = (await snapshot()).hash;
  check('E12', 'same URL twice reproduces the same hash',
    firstHash === secondHash && firstHash.length === 8,
    { firstHash, secondHash });

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await navigate(`${base}/?t=1&scene=drape`);
  const reduced = await json('({ paused: window.__clothLab.state.paused, time: window.__clothLab.solver.time })');
  await send('Emulation.setEmulatedMedia', { features: [] });
  check('E13', 'reduced-motion preference starts paused',
    reduced.paused === true && Math.abs(reduced.time - 1) < 1e-9,
    reduced);

  /* ---------------------------------------------------------------- */
  /* Scenario 7: pointer modes (grab / cut / pin)                      */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?wind=0&t=1&paused=1&scene=drape&seed=3`);
  const canvasInfo = await evaluate(`(() => { const r = document.getElementById('scene').getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; })()`);

  const pointOf = async (index) => json(`(() => { const lab = window.__clothLab; const r = document.getElementById('scene').getBoundingClientRect(); return { x: r.left + lab.renderer.sx[${index}], y: r.top + lab.renderer.sy[${index}], wx: lab.solver.pos[${index} * 3], wy: lab.solver.pos[${index} * 3 + 1], wz: lab.solver.pos[${index} * 3 + 2] }; })()`);

  // Grab: drag the centre of the cloth 60 px to the right.
  const grabIndex = 28 * 29 + 14;
  const grabBefore = await pointOf(grabIndex);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: grabBefore.x, y: grabBefore.y, button: 'left', clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: grabBefore.x + 60, y: grabBefore.y, button: 'left', buttons: 1 });
  await sleep(650);
  const grabAfter = await json(`({ grab: !!window.__clothLab.state.grab, x: window.__clothLab.solver.pos[${grabIndex} * 3], y: window.__clothLab.solver.pos[${grabIndex} * 3 + 1], pinY: window.__clothLab.solver.pos[1], paused: window.__clothLab.state.paused, target: window.__clothLab.state.grab ? window.__clothLab.state.grab.target : null, list: window.__clothLab.state.grab ? window.__clothLab.state.grab.list.length : 0, pointerId: window.__clothLab.state.grab ? window.__clothLab.state.grab.pointerId : null })`);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: grabBefore.x + 60, y: grabBefore.y, button: 'left', clickCount: 1 });
  await sleep(150);
  check('E14', 'grab holds the picked patch without moving clips',
    grabAfter.grab === true && Math.hypot(grabAfter.x - grabBefore.wx, grabAfter.y - grabBefore.wy) > 0.01 &&
    Math.abs(grabAfter.pinY - 0.9) < 1e-9,
    { before: { x: grabBefore.wx, y: grabBefore.wy }, after: grabAfter });

  // Pause, then cut across the middle of the cloth.
  await evaluate("if (!window.__clothLab.state.paused) document.getElementById('pause').click()");
  await sleep(150);
  await evaluate("document.querySelector('input[name=\"mode\"][value=\"cut\"]').click()");
  await sleep(120);
  const cutA = await pointOf(14 * 29 + 10);
  const cutB = await pointOf(14 * 29 + 16);
  const cutBefore = await evaluate('window.__clothLab.solver.cut');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cutA.x, y: cutA.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: (cutA.x + cutB.x) / 2, y: (cutA.y + cutB.y) / 2, button: 'left', buttons: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cutB.x, y: cutB.y, button: 'left', buttons: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cutB.x, y: cutB.y, button: 'left', clickCount: 1 });
  await sleep(250);
  const cutAfter = await evaluate('window.__clothLab.solver.cut');
  check('E15', 'cut mode removes constraints with a real drag',
    cutAfter > cutBefore,
    { cutBefore, cutAfter });

  // Pause again if the cut handler resumed playback, then toggle a pin.
  await evaluate("if (!window.__clothLab.state.paused) document.getElementById('pause').click()");
  await sleep(150);
  await evaluate("document.querySelector('input[name=\"mode\"][value=\"pin\"]').click()");
  await sleep(120);
  const pinIndex = 18 * 29 + 14;
  const pinPoint = await pointOf(pinIndex);
  const pinsBefore = await evaluate('window.__clothLab.solver.pinCount()');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pinPoint.x, y: pinPoint.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pinPoint.x, y: pinPoint.y, button: 'left', clickCount: 1 });
  await sleep(200);
  const pinsAfter = await evaluate('window.__clothLab.solver.pinCount()');
  check('E16', 'pin mode adds a clip on a free particle',
    pinsAfter === pinsBefore + 1,
    { pinsBefore, pinsAfter, pinPoint });

  check('E17', 'no runtime errors and no remote requests during the run',
    hasErrors() && externalRequests().length === 0,
    { runtimeErrors, consoleErrors, externalRequests: externalRequests() });

  /* ---------------------------------------------------------------- */
  /* Scenario 8: keyboard activation and state snapshots                */
  /* ---------------------------------------------------------------- */
  await navigate(`${base}/?wind=0&t=1.5&paused=1&scene=drape&seed=11`);
  await evaluate("document.getElementById('reset').focus()");
  const focusedReset = await evaluate('document.activeElement.id');
  await pressKey(' ', 'Space', 32, ' ');
  await sleep(350);
  const afterResetSpace = await statsNow();
  check('E18', 'Space on focused Reset activates reset, not global pause',
    focusedReset === 'reset' && afterResetSpace.time < 0.05 && afterResetSpace.paused === true && hasErrors(),
    { focusedReset, time: afterResetSpace.time, paused: afterResetSpace.paused, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?wind=0&t=1.5&paused=1&scene=drape&seed=11`);
  await evaluate("document.getElementById('gust').focus()");
  const focusedGust = await evaluate('document.activeElement.id');
  await pressKey(' ', 'Space', 32, ' ');
  await sleep(350);
  const afterGustSpace = await json('({ paused: window.__clothLab.state.paused, timer: window.__clothLab.solver.gustTimer, time: window.__clothLab.solver.time })');
  check('E19', 'Space on focused Gust triggers Gust instead of global pause',
    focusedGust === 'gust' && afterGustSpace.paused === false && afterGustSpace.timer > 0 && hasErrors(),
    { focusedGust, ...afterGustSpace, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?wind=0&t=1&paused=1&scene=drape&seed=3&mode=pin`);
  const pinsKeyboardBefore = await evaluate('window.__clothLab.solver.pinCount()');
  await evaluate("document.getElementById('scene').focus()");
  const focusedScene = await evaluate('document.activeElement.id');
  await pressKey('Enter', 'Enter', 13);
  await sleep(300);
  const pinsKeyboardAfter = await evaluate('window.__clothLab.solver.pinCount()');
  await evaluate("document.querySelector('input[name=\"mode\"][value=\"cut\"]').click()");
  await sleep(150);
  await evaluate("document.getElementById('scene').focus()");
  const cutKeyboardBefore = await evaluate('window.__clothLab.solver.cut');
  await pressKey('Enter', 'Enter', 13);
  await sleep(300);
  const cutKeyboardAfter = await evaluate('window.__clothLab.solver.cut');
  check('E20', 'keyboard Enter pins and cuts on the focused canvas',
    focusedScene === 'scene' && pinsKeyboardAfter > pinsKeyboardBefore && cutKeyboardAfter > cutKeyboardBefore && hasErrors(),
    { focusedScene, pinsKeyboardBefore, pinsKeyboardAfter, cutKeyboardBefore, cutKeyboardAfter, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?wind=0&t=1&paused=1&scene=drape&seed=3&mode=grab`);
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(300);
  const grabKeyboardStart = await json('({ grab: !!window.__clothLab.state.grab, keyboard: !!(window.__clothLab.state.grab && window.__clothLab.state.grab.keyboard), paused: window.__clothLab.state.paused, tx: window.__clothLab.state.grab ? window.__clothLab.state.grab.target[0] : null })');
  await pressKey('ArrowRight', 'ArrowRight', 39);
  await pressKey('ArrowRight', 'ArrowRight', 39);
  await pressKey('ArrowUp', 'ArrowUp', 38);
  await sleep(450);
  const grabKeyboardMoved = await json('({ tx: window.__clothLab.state.grab ? window.__clothLab.state.grab.target[0] : null, ty: window.__clothLab.state.grab ? window.__clothLab.state.grab.target[1] : null })');
  await pressKey('Enter', 'Enter', 13);
  await sleep(200);
  const grabKeyboardEnd = await evaluate('!!window.__clothLab.state.grab');
  check('E21', 'keyboard grab uses arrows and Enter releases',
    grabKeyboardStart.grab === true && grabKeyboardStart.keyboard === true && grabKeyboardStart.paused === false &&
    grabKeyboardMoved.tx !== null && grabKeyboardStart.tx !== null &&
    (Math.abs(grabKeyboardMoved.tx - grabKeyboardStart.tx) > 0.001 || Math.abs(grabKeyboardMoved.ty - grabKeyboardStart.ty) > 0.001) &&
    grabKeyboardEnd === false && hasErrors(),
    { start: grabKeyboardStart, moved: grabKeyboardMoved, stillGrabbing: grabKeyboardEnd, errors: runtimeErrors.concat(consoleErrors) });

  const stateKeys = ['hash', 'time', 'active', 'torn', 'cut', 'pins', 'meanStrain', 'maxStrain', 'kineticEnergy'];
  await navigate(`${base}/?t=2.5&paused=1&wind=6&seed=20260416&scene=drape`);
  await evaluate("document.querySelector('input[name=\"material\"][value=\"denim\"]').click()");
  await sleep(500);
  const materialUrl = await evaluate('location.href');
  const materialBefore = await statsNow();
  await navigate(materialUrl);
  const materialAfter = await statsNow();
  const materialExact = stateKeys.every((key) => materialBefore[key] === materialAfter[key]);
  check('E22', 'URL state snapshot reproduces a material change exactly',
    materialUrl.includes('state=') && materialUrl.includes('material=denim') && materialExact && materialAfter.paused === true && hasErrors(),
    { urlHasState: materialUrl.includes('state='), urlLength: materialUrl.length, exact: materialExact, before: materialBefore, after: materialAfter, errors: runtimeErrors.concat(consoleErrors) });

  await evaluate("(() => { const el = document.getElementById('wind'); el.value = '12'; el.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await sleep(500);
  const windUrl = await evaluate('location.href');
  const windBefore = await statsNow();
  await navigate(windUrl);
  const windAfter = await statsNow();
  const windExact = stateKeys.every((key) => windBefore[key] === windAfter[key]);
  check('E23', 'URL state snapshot reproduces a wind slider change exactly',
    windUrl.includes('state=') && windUrl.includes('wind=12') && windExact && windAfter.paused === true && hasErrors(),
    { urlHasState: windUrl.includes('state='), urlLength: windUrl.length, exact: windExact, before: windBefore, after: windAfter, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?wind=0&t=2&paused=1&scene=drape&seed=7&mode=pin`);
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(300);
  await evaluate("document.querySelector('input[name=\"mode\"][value=\"cut\"]').click()");
  await sleep(150);
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(500);
  const pinCutUrl = await evaluate('location.href');
  const pinCutBefore = await statsNow();
  await navigate(pinCutUrl);
  const pinCutAfter = await statsNow();
  const pinCutExact = stateKeys.every((key) => pinCutBefore[key] === pinCutAfter[key]);
  check('E24', 'URL state snapshot preserves pin and cut state exactly',
    pinCutUrl.includes('state=') && pinCutExact && pinCutAfter.pins > 3 && pinCutAfter.cut > 0 && hasErrors(),
    { urlHasState: pinCutUrl.includes('state='), urlLength: pinCutUrl.length, exact: pinCutExact, before: pinCutBefore, after: pinCutAfter, errors: runtimeErrors.concat(consoleErrors) });

  // t=0 paused interactions must still write a snapshot: the old condition
  // only wrote #state when solver.time > 0.005 and lost pin/cut on reload.
  await navigate(`${base}/?paused=1&scene=drape&mode=pin&seed=5`);
  const pinsT0Before = await evaluate('window.__clothLab.solver.pinCount()');
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(400);
  const pinsT0Keyboard = await evaluate('window.__clothLab.solver.pinCount()');
  const t0PinUrl = await evaluate('location.href');
  const t0PinBefore = await statsNow();
  await navigate(t0PinUrl);
  const t0PinAfter = await statsNow();
  check('E25', 't=0 keyboard pin writes and reloads #state',
    pinsT0Keyboard > pinsT0Before && t0PinUrl.includes('state=') &&
    t0PinAfter.pins === pinsT0Keyboard && t0PinAfter.time === 0 &&
    stateKeys.every((key) => t0PinBefore[key] === t0PinAfter[key]) && hasErrors(),
    { pinsBefore: pinsT0Before, pinsAfter: pinsT0Keyboard, urlHasState: t0PinUrl.includes('state='), urlLength: t0PinUrl.length, before: t0PinBefore, after: t0PinAfter, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?paused=1&scene=drape&mode=pin&seed=5`);
  const pinT0Index = 18 * 29 + 14;
  const pinT0Point = await pointOf(pinT0Index);
  const pinsT0MouseBefore = await evaluate('window.__clothLab.solver.pinCount()');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pinT0Point.x, y: pinT0Point.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pinT0Point.x, y: pinT0Point.y, button: 'left', clickCount: 1 });
  await sleep(400);
  const pinsT0Mouse = await evaluate('window.__clothLab.solver.pinCount()');
  const t0MouseUrl = await evaluate('location.href');
  const t0MouseBefore = await statsNow();
  await navigate(t0MouseUrl);
  const t0MouseAfter = await statsNow();
  check('E26', 't=0 mouse pin writes and reloads #state',
    pinsT0Mouse > pinsT0MouseBefore && t0MouseUrl.includes('state=') &&
    t0MouseAfter.pins === pinsT0Mouse && t0MouseAfter.time === 0 &&
    stateKeys.every((key) => t0MouseBefore[key] === t0MouseAfter[key]) && hasErrors(),
    { pinsBefore: pinsT0MouseBefore, pinsAfter: pinsT0Mouse, urlHasState: t0MouseUrl.includes('state='), urlLength: t0MouseUrl.length, before: t0MouseBefore, after: t0MouseAfter, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?paused=1&scene=drape&mode=cut&seed=5`);
  const cutsT0Before = await evaluate('window.__clothLab.solver.cut');
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(400);
  const cutsT0Keyboard = await evaluate('window.__clothLab.solver.cut');
  const t0CutUrl = await evaluate('location.href');
  const t0CutBefore = await statsNow();
  await navigate(t0CutUrl);
  const t0CutAfter = await statsNow();
  check('E27', 't=0 keyboard cut writes and reloads #state',
    cutsT0Keyboard > cutsT0Before && t0CutUrl.includes('state=') &&
    t0CutAfter.cut === cutsT0Keyboard && t0CutAfter.time === 0 &&
    t0CutAfter.active === t0CutBefore.active &&
    stateKeys.every((key) => t0CutBefore[key] === t0CutAfter[key]) && hasErrors(),
    { cutBefore: cutsT0Before, cutAfter: cutsT0Keyboard, urlHasState: t0CutUrl.includes('state='), urlLength: t0CutUrl.length, before: t0CutBefore, after: t0CutAfter, errors: runtimeErrors.concat(consoleErrors) });

  // 720 ticks of 1/60 s accumulate to 12.000000000000176, just above the
  // documented 12 s endpoint. The snapshot condition must include it.
  await navigate(`${base}/?t=12&paused=1&scene=drape&seed=5&mode=pin`);
  const t12PinsBefore = await evaluate('window.__clothLab.solver.pinCount()');
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(300);
  const t12Pins = await evaluate('window.__clothLab.solver.pinCount()');
  await evaluate("document.querySelector('input[name=\"mode\"][value=\"cut\"]').click()");
  await sleep(150);
  await evaluate("document.getElementById('scene').focus()");
  await pressKey('Enter', 'Enter', 13);
  await sleep(500);
  const t12Url = await evaluate('location.href');
  const t12Before = await statsNow();
  await navigate(t12Url);
  const t12After = await statsNow();
  check('E28', 't=12 boundary pin/cut writes and reloads #state',
    t12Pins > t12PinsBefore && t12Before.cut > 0 && t12Url.includes('state=') &&
    t12After.pins === t12Pins && t12After.cut === t12Before.cut &&
    t12After.time === t12Before.time &&
    stateKeys.every((key) => t12Before[key] === t12After[key]) && hasErrors(),
    { pinsBefore: t12PinsBefore, pinsAfter: t12Pins, urlHasState: t12Url.includes('state='), urlLength: t12Url.length, before: t12Before, after: t12After, errors: runtimeErrors.concat(consoleErrors) });

  await navigate(`${base}/?wind=0&t=0.5&paused=1&scene=drape&seed=5`);
  const seamBefore = await statsNow();
  await evaluate("document.getElementById('seam').click()");
  await sleep(250);
  const seamOn = await json('({ pressed: document.getElementById("seam").getAttribute("aria-pressed"), active: window.__clothLab.solver.seamActiveCount(), readout: document.getElementById("stat-seam").textContent, gap: window.__clothLab.solver.getStats().seamGapMean })');
  await evaluate("document.getElementById('pause').click()");
  await sleep(900);
  await evaluate("document.getElementById('pause').click()");
  await sleep(300);
  const seamAfter = await statsNow();
  const seamUrl = await evaluate('location.href');
  check('E29', 'Seam button closes the side seam and writes seam URL state',
    seamBefore.seamActive === 0 && seamOn.pressed === 'true' && seamOn.active === 29 &&
    seamAfter.seamActive === 29 && seamAfter.seamGapMean < seamBefore.seamGapMean * 0.8 &&
    seamUrl.includes('seam=1') && seamUrl.includes('state=') &&
    /Seam/.test(seamOn.readout) === false && /m$/.test(seamOn.readout) && hasErrors(),
    { before: { gap: seamBefore.seamGapMean, active: seamBefore.seamActive }, on: seamOn, after: { gap: seamAfter.seamGapMean, active: seamAfter.seamActive }, urlHasSeam: seamUrl.includes('seam=1'), urlLength: seamUrl.length, errors: runtimeErrors.concat(consoleErrors) });

  const seamReloadUrl = await evaluate('location.href');
  const seamReloadBefore = await statsNow();
  await navigate(seamReloadUrl);
  const seamReloadAfter = await statsNow();
  check('E30', 'Seam state snapshot reloads with the same seam module metrics',
    seamReloadUrl.includes('seam=1') && seamReloadUrl.includes('state=') &&
    seamReloadAfter.seamActive === seamReloadBefore.seamActive &&
    seamReloadAfter.seamGapMean === seamReloadBefore.seamGapMean &&
    seamReloadAfter.seamGapMax === seamReloadBefore.seamGapMax &&
    seamReloadAfter.hash === seamReloadBefore.hash &&
    seamReloadAfter.time === seamReloadBefore.time && hasErrors(),
    { urlHasSeam: seamReloadUrl.includes('seam=1'), urlHasState: seamReloadUrl.includes('state='), before: { hash: seamReloadBefore.hash, gap: seamReloadBefore.seamGapMean, active: seamReloadBefore.seamActive }, after: { hash: seamReloadAfter.hash, gap: seamReloadAfter.seamGapMean, active: seamReloadAfter.seamActive }, errors: runtimeErrors.concat(consoleErrors) });

  const failed = checks.filter((c) => !c.pass);
  exitCode = failed.length ? 1 : 0;
  const report = {
    schema: 'atelier.e2e.v1',
    ok: failed.length === 0,
    skipped: false,
    chrome: chromePath,
    viewport: { desktop: '1440x900', mobile: '390x844 @2x' },
    screenshots: ['desktop.png', 'strain.png', 'wire.png', 'banner.png', 'mobile.png'].map((name) => `docs/screenshots/${name}`),
    checks
  };
  await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`\n${checks.length - failed.length}/${checks.length} browser checks passed. Evidence: evidence/e2e-results.json`);
} catch (error) {
  console.error(`E2E error: ${error.message}`);
  const report = {
    schema: 'atelier.e2e.v1', ok: false, skipped: false, chrome: chromePath,
    error: error.message, checks
  };
  await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  exitCode = 1;
} finally {
  try { ws && ws.close(); } catch { /* ignore */ }
  try { chrome.kill(); } catch { /* ignore */ }
  try { server.kill(); } catch { /* ignore */ }
  await sleep(300);
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
}
process.exit(exitCode);
