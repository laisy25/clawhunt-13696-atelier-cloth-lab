/**
 * Atelier Cloth Lab - application shell.
 *
 * Boots the solver from URL parameters, wires the control panel, runs the
 * fixed-step simulation loop, handles pointer interaction and mirrors the
 * current state back into the URL so a paused frame can be reproduced.
 */

import {
  FABRICS,
  SCENES,
  VIEWS,
  MODES,
  LIMITS,
  buildConfig,
  parseParams
} from './config.js';
import { ClothSolver } from './sim/cloth.js';
import { Renderer } from './renderer.js';
import { encodeState, restoreState } from './snapshot.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const cursorEl = $('kbd-cursor');

const params = parseParams(window.location.search);
const overrides = params.overrides || {};
const bootTime = Number.isFinite(overrides.t) ? Math.max(0, overrides.t) : 0;
const searchParams = new URLSearchParams(window.location.search);
const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
const bootState = hashParams.get('state') || searchParams.get('state');

const state = {
  paused: overrides.paused === true,
  view: overrides.view || 'shaded',
  mode: overrides.mode || 'grab',
  grab: null,
  drag: null,
  cutStamp: { x: -999, y: -999 },
  lastCut: 0,
  statusTimer: 0,
  keyboard: { visible: false, x: 0, y: 0, initialized: false }
};

const renderer = new Renderer(canvas);
let solver = null;
let acc = 0;
let lastFrame = performance.now();
let frameCount = 0;
let statClock = 0;
let hashClock = 0;
let fpsAverage = 60;

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function boot() {
  const sceneId = overrides.scene || 'drape';
  const config = buildConfig(sceneId, overrides);
  state.view = overrides.view || config.view;
  state.paused = overrides.paused === true;
  if (!overrides.paused && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    state.paused = true;
  }
  solver = new ClothSolver(config);
  let restored = false;
  let bootNote = '';
  if (bootState) {
    const result = restoreState(solver, bootState);
    if (result.ok) restored = true;
    else bootNote = `State snapshot ignored: ${result.error}`;
  }
  if (!restored && bootTime > 0) solver.advance(bootTime);
  renderer.setSolver(solver);
  syncControls();
  updateStats();
  updateHash();
  if (bootNote) {
    announce(bootNote, 6000);
    console.warn(bootNote);
  }
  if (params.errors.length) {
    announce(`Some URL parameters were ignored: ${params.errors[0]}`, 6000);
    console.warn('Invalid URL parameters:', params.errors);
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/* UI sync                                                             */
/* ------------------------------------------------------------------ */

function checkedRadio(name, value) {
  const el = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (el) el.checked = true;
}

function setRange(input, output, value, format) {
  input.value = String(value);
  output.textContent = format(value);
}

function syncControls() {
  const cfg = solver.config;
  $('scene-select').value = cfg.scene;
  const scene = SCENES[cfg.scene];
  $('scene-title').textContent = scene.label;
  $('scene-note').textContent = scene.note;
  $('hud-verts').textContent = String(solver.count);

  const wind = Number(cfg.wind.toFixed(1));
  const gravity = Number(cfg.gravity.toFixed(1));
  const damping = Number(cfg.damping.toFixed(2));
  setRange($('wind'), $('wind-out'), wind, (v) => `${Number(v).toFixed(1)} m/s`);
  setRange($('gravity'), $('gravity-out'), gravity, (v) => `${Number(v).toFixed(1)} m/s²`);
  setRange($('damping'), $('damping-out'), damping, (v) => `${Number(v).toFixed(2)} /s`);
  setRange($('bend'), $('bend-out'), cfg.bend, (v) => `${Math.round(v)}%`);

  checkedRadio('material', cfg.material);
  checkedRadio('view', state.view);
  checkedRadio('mode', state.mode);

  $('legend').hidden = state.view !== 'strain';
  $('pause').textContent = state.paused ? 'Play' : 'Pause';
  $('pause').setAttribute('aria-pressed', String(state.paused));
  $('seam').setAttribute('aria-pressed', String(cfg.seam));
  $('seam').textContent = cfg.seam ? 'Seam on' : 'Seam';
  updatePointerMode();
}

function updatePointerMode() {
  canvas.classList.toggle('is-cut', state.mode === 'cut');
  canvas.classList.toggle('is-pin', state.mode === 'pin');
  canvas.classList.toggle('is-grabbing', state.mode === 'grab' && !!state.grab);
  if (cursorEl) cursorEl.classList.toggle('is-grabbing', !!(state.grab && state.grab.keyboard));
  const keyboardHint = state.keyboard.visible ? ' · arrows move · Enter act · Esc release' : '';
  const hint = $('mode-hint');
  if (state.mode === 'cut') hint.textContent = `Cut — drag across the weave to snip constraints${keyboardHint}`;
  else if (state.mode === 'pin') hint.textContent = `Pin — click a particle to add or release a clip${keyboardHint}`;
  else hint.textContent = `Grab — drag the fabric to pull it${keyboardHint}`;
}

function announce(text, ms = 2800) {
  const el = $('status');
  el.textContent = text;
  if (state.statusTimer) clearTimeout(state.statusTimer);
  if (ms > 0) {
    state.statusTimer = setTimeout(() => {
      if (el.textContent === text) el.textContent = '';
    }, ms);
  }
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

function updateStats() {
  if (!solver) return;
  const stats = solver.getStats();
  $('hud-fps').textContent = state.paused ? '—' : String(Math.round(Math.min(240, fpsAverage)));
  $('hud-time').textContent = stats.time.toFixed(2);
  $('stat-edges').textContent = String(stats.active);
  $('stat-pins').textContent = String(stats.pins);
  $('stat-tears').textContent = `${stats.torn} / ${stats.cut}`;
  $('stat-ke').textContent = `${(stats.kineticEnergy * 1000).toFixed(1)} mJ`;
  $('stat-strain').textContent = `${(stats.meanStrain * 100).toFixed(2)}%`;
  $('stat-maxstrain').textContent = `${(stats.maxStrain * 100).toFixed(1)}%`;
  $('stat-seam').textContent = `${stats.seamGapMean.toFixed(3)} m`;
}

function updateHash() {
  if (!solver) return;
  $('hud-hash').textContent = solver.stateHash();
}

/* ------------------------------------------------------------------ */
/* URL reproducibility                                                 */
/* ------------------------------------------------------------------ */

let urlTimer = 0;

function syncUrlNow() {
  if (!solver) return;
  const cfg = solver.config;
  const p = new URLSearchParams();
  p.set('scene', cfg.scene);
  p.set('material', cfg.material);
  p.set('wind', String(Number(cfg.wind.toFixed(2))));
  p.set('gravity', String(Number(cfg.gravity.toFixed(2))));
  p.set('damping', String(Number(cfg.damping.toFixed(3))));
  p.set('bend', String(Math.round(cfg.bend)));
  p.set('view', state.view);
  p.set('mode', state.mode);
  p.set('seed', String(cfg.seed));
  if (cfg.seam) p.set('seam', '1');
  if (state.paused) p.set('paused', '1');
  let hash = '';
  if (solver.time <= LIMITS.t[1] + 1e-9) {
    // Snapshot even at t=0: pin/cut/reduced-motion-paused interactions must
    // survive a reload. The 1e-9 tolerance keeps the documented 12 s endpoint
    // (720 ticks accumulate 12.000000000000176 in Float64) reproducible.
    // The exact state lives in the fragment so it is never sent to the static
    // server (default HTTP header limits stay small).
    if (solver.time > 0.005) p.set('t', String(Math.round(solver.time * 100) / 100));
    hash = `#state=${encodeState(solver)}`;
  }
  const url = `${window.location.pathname}?${p.toString()}${hash}`;
  window.history.replaceState(null, '', url);
}

function syncUrlSoon() {
  if (urlTimer) clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    urlTimer = 0;
    syncUrlNow();
  }, 180);
}

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

function frame(now) {
  const realDt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;
  const cfg = solver.config;

  if (!state.paused) {
    acc += realDt;
    let steps = 0;
    while (acc >= cfg.fixedDt && steps < 4) {
      solver.tick(cfg.fixedDt);
      acc -= cfg.fixedDt;
      steps++;
    }
    if (acc > cfg.fixedDt * 5) acc = 0;
  } else {
    acc = 0;
  }

  renderer.render(realDt, { view: state.view, live: !state.paused });

  frameCount++;
  fpsAverage = fpsAverage * 0.94 + (1 / realDt) * 0.06;
  statClock += realDt;
  hashClock += realDt;
  if (statClock >= 0.2) {
    statClock = 0;
    updateStats();
  }
  if (hashClock >= 0.5) {
    hashClock = 0;
    $('hud-hash').textContent = solver.stateHash();
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/* Events: configuration                                               */
/* ------------------------------------------------------------------ */

function rebuildScene(sceneId) {
  const seed = solver.config.seed;
  const cfg = buildConfig(sceneId, { seed });
  solver = new ClothSolver(cfg);
  renderer.setSolver(solver);
  state.view = cfg.view;
  state.grab = null;
  state.drag = null;
  acc = 0;
  syncControls();
  updateStats();
  updateHash();
  announce(`${SCENES[sceneId].label} loaded`, 1800);
  syncUrlSoon();
}

$('scene-select').addEventListener('change', (event) => {
  rebuildScene(event.target.value);
});

$('wind').addEventListener('input', (event) => {
  solver.config.wind = Number(event.target.value);
  $('wind-out').textContent = `${Number(event.target.value).toFixed(1)} m/s`;
  syncUrlSoon();
});

$('gravity').addEventListener('input', (event) => {
  solver.config.gravity = Number(event.target.value);
  $('gravity-out').textContent = `${Number(event.target.value).toFixed(1)} m/s²`;
  syncUrlSoon();
});

$('damping').addEventListener('input', (event) => {
  solver.config.damping = Number(event.target.value);
  $('damping-out').textContent = `${Number(event.target.value).toFixed(2)} /s`;
  syncUrlSoon();
});

$('bend').addEventListener('input', (event) => {
  solver.setBend(Number(event.target.value));
  $('bend-out').textContent = `${Math.round(Number(event.target.value))}%`;
  syncUrlSoon();
});

document.querySelectorAll('input[name="material"]').forEach((input) => {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    solver.setMaterial(input.value);
    announce(`${FABRICS[input.value].label} active`, 2000);
    syncUrlSoon();
  });
});

document.querySelectorAll('input[name="view"]').forEach((input) => {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    state.view = input.value;
    $('legend').hidden = state.view !== 'strain';
    syncUrlSoon();
  });
});

document.querySelectorAll('input[name="mode"]').forEach((input) => {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    state.mode = input.value;
    state.grab = null;
    state.drag = null;
    solver.clearGrab();
    updatePointerMode();
    syncUrlSoon();
  });
});

function setPaused(paused) {
  state.paused = paused;
  acc = 0;
  const button = $('pause');
  button.textContent = paused ? 'Play' : 'Pause';
  button.setAttribute('aria-pressed', String(paused));
  announce(paused ? 'Paused' : 'Playing', 1200);
  syncUrlSoon();
}

$('pause').addEventListener('click', () => setPaused(!state.paused));

$('gust').addEventListener('click', () => {
  solver.triggerGust();
  if (state.paused) setPaused(false);
  announce('Gust released (1.4 s)', 1600);
  syncUrlSoon();
});

$('seam').addEventListener('click', () => {
  const on = solver.setSeam(!solver.config.seam);
  syncControls();
  updateStats();
  updateHash();
  announce(on ? 'Seam closed' : 'Seam opened', 1500);
  syncUrlSoon();
});

$('reset').addEventListener('click', () => {
  solver = new ClothSolver(solver.config);
  renderer.setSolver(solver);
  state.grab = null;
  state.drag = null;
  acc = 0;
  updateStats();
  updateHash();
  updatePointerMode();
  announce('Scene reset', 1400);
  syncUrlSoon();
});

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

window.addEventListener('keydown', (event) => {
  const target = event.target;
  const tag = target && target.tagName ? target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' ||
      tag === 'A' || tag === 'SUMMARY' || (target && target.isContentEditable) ||
      event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const key = event.key.toLowerCase();
  if (tag === 'BUTTON' && (key === ' ' || key === 'spacebar' || key === 'enter')) {
    // Let the focused button activate natively instead of stealing Space/Enter.
    return;
  }
  if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    setPaused(!state.paused);
  } else if (key === 'r') {
    event.preventDefault();
    $('reset').click();
  } else if (key === 'g') {
    event.preventDefault();
    $('gust').click();
  } else if (key === 's') {
    event.preventDefault();
    $('seam').click();
  } else if (key === '1' || key === '2' || key === '3') {
    const view = VIEWS[Number(key) - 1];
    state.view = view;
    checkedRadio('view', view);
    $('legend').hidden = view !== 'strain';
    syncUrlSoon();
  } else if (key === 'm') {
    const next = solver.config.material === 'silk' ? 'denim' : 'silk';
    solver.setMaterial(next);
    checkedRadio('material', next);
    announce(`${FABRICS[next].label} active`, 1600);
    syncUrlSoon();
  }
});

/* ------------------------------------------------------------------ */
/* Pointer interaction                                                 */
/* ------------------------------------------------------------------ */

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, rect };
}

function nearestVertex(x, y, maxDist) {
  const sx = renderer.sx;
  const sy = renderer.sy;
  let best = -1;
  let bestD2 = maxDist * maxDist;
  for (let i = 0; i < solver.count; i++) {
    const dx = sx[i] - x;
    const dy = sy[i] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

function worldOfVertex(i) {
  const j = i * 3;
  return [solver.pos[j], solver.pos[j + 1], solver.pos[j + 2]];
}

/* ------------------------------------------------------------------ */
/* Keyboard stage cursor                                              */
/* ------------------------------------------------------------------ */

function ensureKeyboardCursor() {
  const rect = canvas.getBoundingClientRect();
  if (!state.keyboard.initialized || !Number.isFinite(state.keyboard.x) || !Number.isFinite(state.keyboard.y)) {
    state.keyboard.x = rect.width / 2;
    state.keyboard.y = rect.height / 2;
    state.keyboard.initialized = true;
  }
  state.keyboard.x = Math.min(Math.max(1, rect.width - 1), Math.max(1, state.keyboard.x));
  state.keyboard.y = Math.min(Math.max(1, rect.height - 1), Math.max(1, state.keyboard.y));
}

function positionKeyboardCursor() {
  if (!cursorEl) return;
  cursorEl.style.left = `${state.keyboard.x}px`;
  cursorEl.style.top = `${state.keyboard.y}px`;
  cursorEl.classList.toggle('is-grabbing', !!(state.grab && state.grab.keyboard));
}

function setKeyboardCursorVisible(show) {
  state.keyboard.visible = show;
  if (cursorEl) cursorEl.hidden = !show;
  if (show) {
    ensureKeyboardCursor();
    positionKeyboardCursor();
  }
  updatePointerMode();
}

function snapKeyboardToVertex(index) {
  const x = renderer.sx[index];
  const y = renderer.sy[index];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  state.keyboard.x = x;
  state.keyboard.y = y;
  state.keyboard.initialized = true;
  positionKeyboardCursor();
}

function nearestKeyboardVertex() {
  return nearestVertex(state.keyboard.x, state.keyboard.y, 1e9);
}

function releaseKeyboardGrab(silent = false) {
  if (!state.grab || !state.grab.keyboard) return false;
  state.grab = null;
  solver.clearGrab();
  canvas.classList.remove('is-grabbing');
  if (cursorEl) cursorEl.classList.remove('is-grabbing');
  updatePointerMode();
  if (!silent) announce('Grab released', 900);
  syncUrlSoon();
  return true;
}

function startKeyboardGrab() {
  if (state.grab) return;
  const pick = nearestKeyboardVertex();
  if (pick < 0) return;
  snapKeyboardToVertex(pick);
  const start = worldOfVertex(pick);
  const ray = renderer.unproject(state.keyboard.x, state.keyboard.y, start[2]);
  state.grab = {
    target: start.slice(),
    strength: 0.34,
    list: solver.collectGrab(start, 0.17),
    offset: [start[0] - ray[0], start[1] - ray[1], start[2] - ray[2]],
    zPlane: start[2],
    pointerId: 'keyboard',
    keyboard: true
  };
  solver.setGrab(state.grab.target, state.grab.list, 190, 24);
  if (state.paused) setPaused(false);
  canvas.classList.add('is-grabbing');
  if (cursorEl) cursorEl.classList.add('is-grabbing');
  updatePointerMode();
  announce('Keyboard grab — arrows move, Enter releases', 1800);
}

function keyboardCut() {
  const pick = nearestKeyboardVertex();
  if (pick < 0) return;
  snapKeyboardToVertex(pick);
  const removed = solver.cutAt(worldOfVertex(pick), 0.06);
  if (removed > 0) {
    state.lastCut = solver.cut;
    updateStats();
    updateHash();
    announce(`${solver.cut} edges cut`, 1400);
    syncUrlSoon();
  }
}

function keyboardPin() {
  const pick = nearestKeyboardVertex();
  if (pick < 0) return;
  snapKeyboardToVertex(pick);
  const pinned = solver.togglePin(pick);
  updateStats();
  updateHash();
  announce(pinned ? 'Clip added' : 'Clip released', 1200);
  syncUrlSoon();
}

function keyboardActivate() {
  if (state.mode === 'grab') {
    if (state.grab && state.grab.keyboard) releaseKeyboardGrab();
    else startKeyboardGrab();
  } else if (state.mode === 'cut') {
    keyboardCut();
  } else {
    keyboardPin();
  }
}

function moveKeyboardCursor(dx, dy) {
  ensureKeyboardCursor();
  const rect = canvas.getBoundingClientRect();
  state.keyboard.x = Math.min(Math.max(1, rect.width - 1), state.keyboard.x + dx);
  state.keyboard.y = Math.min(Math.max(1, rect.height - 1), state.keyboard.y + dy);
  if (state.grab && state.grab.keyboard) {
    const target = renderer.unproject(state.keyboard.x, state.keyboard.y, state.grab.zPlane);
    state.grab.target[0] = target[0] + state.grab.offset[0];
    state.grab.target[1] = target[1] + state.grab.offset[1];
    state.grab.target[2] = target[2] + state.grab.offset[2];
  }
  positionKeyboardCursor();
}

function doCut(x, y, touch) {
  const pick = nearestVertex(x, y, touch ? 56 : 44);
  let point;
  if (pick >= 0) point = worldOfVertex(pick);
  else point = renderer.unproject(x, y, 0);
  const removed = solver.cutAt(point, touch ? 0.065 : 0.05);
  if (removed > 0) {
    state.lastCut = solver.cut;
    updateStats();
    updateHash();
    announce(`${solver.cut} edges cut`, 1400);
  }
  return pick;
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  if (state.keyboard.visible) setKeyboardCursorVisible(false);
  if (state.grab && state.grab.keyboard) releaseKeyboardGrab(true);
  const { x, y, rect } = canvasPoint(event);
  const touch = event.pointerType === 'touch';

  if (state.mode === 'grab') {
    const pick = nearestVertex(x, y, touch ? 54 : 42);
    if (pick < 0) return;
    event.preventDefault();
    const start = worldOfVertex(pick);
    const ray = renderer.unproject(x, y, start[2]);
    state.grab = {
      target: start.slice(),
      strength: 0.34,
      list: solver.collectGrab(start, touch ? 0.22 : 0.17),
      offset: [start[0] - ray[0], start[1] - ray[1], start[2] - ray[2]],
      zPlane: start[2],
      pointerId: event.pointerId
    };
    solver.setGrab(state.grab.target, state.grab.list, 190, 24);
    if (state.paused) setPaused(false);
    canvas.classList.add('is-grabbing');
    canvas.setPointerCapture(event.pointerId);
    announce('Pulling fabric', 900);
  } else if (state.mode === 'cut') {
    event.preventDefault();
    if (state.paused) setPaused(false);
    state.drag = { pointerId: event.pointerId, touch, down: true };
    state.cutStamp = { x: -999, y: -999 };
    doCut(x, y, touch);
    canvas.setPointerCapture(event.pointerId);
  } else if (state.mode === 'pin') {
    const pick = nearestVertex(x, y, touch ? 52 : 38);
    if (pick < 0) return;
    event.preventDefault();
    const pinned = solver.togglePin(pick);
    updateStats();
    updateHash();
    announce(pinned ? 'Clip added' : 'Clip released', 1200);
    syncUrlSoon();
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (state.grab && state.grab.pointerId === event.pointerId) {
    const { x, y } = canvasPoint(event);
    const target = renderer.unproject(x, y, state.grab.zPlane);
    state.grab.target[0] = target[0] + state.grab.offset[0];
    state.grab.target[1] = target[1] + state.grab.offset[1];
    state.grab.target[2] = target[2] + state.grab.offset[2];
    event.preventDefault();
    return;
  }
  if (state.drag && state.drag.pointerId === event.pointerId) {
    const { x, y } = canvasPoint(event);
    const dx = x - state.cutStamp.x;
    const dy = y - state.cutStamp.y;
    if (dx * dx + dy * dy > 49) {
      state.cutStamp.x = x;
      state.cutStamp.y = y;
      doCut(x, y, state.drag.touch);
    }
    event.preventDefault();
  }
});

function endPointer(event) {
  if (state.grab && state.grab.pointerId === event.pointerId) {
    state.grab = null;
    solver.clearGrab();
    canvas.classList.remove('is-grabbing');
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    updatePointerMode();
    syncUrlSoon();
  }
  if (state.drag && state.drag.pointerId === event.pointerId) {
    state.drag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    syncUrlSoon();
  }
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);

canvas.addEventListener('focus', () => {
  if (!state.keyboard.visible && canvas.matches(':focus-visible')) setKeyboardCursorVisible(true);
});

canvas.addEventListener('blur', () => {
  releaseKeyboardGrab(true);
  if (state.keyboard.visible) setKeyboardCursorVisible(false);
});

canvas.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
    event.preventDefault();
    if (!state.keyboard.visible) setKeyboardCursorVisible(true);
    const step = event.shiftKey ? 24 : 6;
    const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
    const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
    moveKeyboardCursor(dx, dy);
    return;
  }
  if (key === 'Enter') {
    event.preventDefault();
    if (!state.keyboard.visible) setKeyboardCursorVisible(true);
    keyboardActivate();
    return;
  }
  if (key === 'Escape') {
    if (releaseKeyboardGrab()) event.preventDefault();
  }
});

/* ------------------------------------------------------------------ */
/* Housekeeping                                                        */
/* ------------------------------------------------------------------ */

document.addEventListener('visibilitychange', () => {
  lastFrame = performance.now();
  acc = 0;
});

if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(() => {
    renderer.resize();
  });
  observer.observe(canvas);
} else {
  window.addEventListener('resize', () => renderer.resize());
}

window.addEventListener('beforeunload', () => {
  if (urlTimer) clearTimeout(urlTimer);
});

// Small read-only debug surface for automated verification (scripts/e2e.mjs).
window.__clothLab = {
  get solver() { return solver; },
  get state() { return state; },
  renderer,
  snapshot() { renderer.render(0, { view: state.view, live: false }); },
  hash() { return solver.stateHash(); }
};

window.addEventListener('error', (event) => {
  const el = $('status');
  if (el) el.textContent = `Runtime error: ${event.message || 'see console for details'}`;
});

window.addEventListener('unhandledrejection', (event) => {
  const el = $('status');
  if (el) el.textContent = `Runtime error: ${event.reason && event.reason.message ? event.reason.message : 'see console for details'}`;
});

boot();
