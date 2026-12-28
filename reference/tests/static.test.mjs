import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const HAS_PACKAGE = existsSync(resolve(root, '..', 'SOURCES_AND_LICENSES.md')) &&
  existsSync(resolve(root, '..', 'task', 'original-request.md'));

const read = (rel) => readFileSync(resolve(root, rel), 'utf8');

const REQUIRED_IDS = [
  'app', 'scene', 'scene-title', 'scene-note', 'hud-fps', 'hud-time', 'hud-verts', 'hud-hash',
  'legend', 'mode-hint', 'scene-select', 'wind', 'wind-out', 'gravity', 'gravity-out',
  'damping', 'damping-out', 'bend', 'bend-out', 'pause', 'gust', 'seam', 'reset',
  'stat-edges', 'stat-pins', 'stat-tears', 'stat-ke', 'stat-strain', 'stat-maxstrain', 'stat-seam', 'status'
];

test('index.html has the required, unique element ids', () => {
  const html = read('index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
  for (const id of REQUIRED_IDS) assert.ok(ids.includes(id), `missing #${id}`);
});

test('all controls have labels, units and accessible grouping', () => {
  const html = read('index.html');
  for (const id of ['wind', 'gravity', 'damping', 'bend']) {
    assert.match(html, new RegExp(`<label for="${id}"`), `${id} label`);
    assert.match(html, new RegExp(`<output id="${id}-out" for="${id}"`), `${id} output`);
    assert.match(html, new RegExp(`<input id="${id}" type="range"`), `${id} slider`);
  }
  for (const name of ['material', 'view', 'mode']) {
    assert.equal((html.match(new RegExp(`name="${name}"`, 'g')) || []).length >= 2, true, `${name} radio group`);
    assert.match(html, new RegExp(`role="radiogroup" aria-labelledby="${name}-label"`), `${name} radiogroup`);
  }
  assert.match(html, /<canvas id="scene"[^>]*role="img"[^>]*aria-label="[^"]+"/);
  assert.match(html, /<canvas id="scene"[^>]*tabindex="0"[^>]*aria-describedby="kbd-help"/);
  assert.match(html, /id="kbd-help"/);
  assert.match(html, /id="kbd-cursor"/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /aria-pressed="false"/);
});

test('every local script, stylesheet and favicon-free asset referenced by the page exists', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 2, 'expected local css + module script');
  assert.ok(refs.includes('./styles.css'));
  assert.ok(refs.includes('./src/main.js'));
  for (const ref of refs) {
    const full = resolve(root, ref);
    assert.ok(existsSync(full) && statSync(full).isFile(), `missing ${ref}`);
  }
  assert.match(html, /<script type="module" src="\.\/src\/main\.js"><\/script>/);
});

test('the reference has zero runtime dependencies and no network fetches', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, 'module');
  assert.ok(!pkg.dependencies || Object.keys(pkg.dependencies).length === 0);
  assert.ok(!pkg.devDependencies || Object.keys(pkg.devDependencies).length === 0);
  assert.match(pkg.scripts.start, /serve\.mjs/);
  assert.match(pkg.scripts.test, /node --test/);
  assert.match(pkg.scripts.verify, /verify\.mjs/);
  assert.match(pkg.scripts.degenerate, /degenerate\.mjs/);
  assert.match(pkg.scripts.demo, /demo\.mjs/);

  const files = ['index.html', 'styles.css', 'src/main.js', 'src/config.js', 'src/renderer.js', 'src/sim/cloth.js', 'src/snapshot.js'];
  for (const file of files) {
    const text = read(file);
    assert.equal(/\r/.test(text), false, `${file} should use LF`);
    assert.equal(/https?:\/\/(?!www\.w3\.org)/.test(text), false, `${file} should not reference remote URLs`);
    assert.equal(/\bfetch\s*\(|\bXMLHttpRequest\b|importScripts/.test(text), false, `${file} should not fetch at runtime`);
  }
  for (const file of ['src/main.js', 'src/renderer.js', 'src/sim/cloth.js']) {
    const imports = [...read(file).matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const spec of imports) {
      assert.ok(spec.startsWith('./') || spec.startsWith('../'), `${file} has non-local import ${spec}`);
      assert.ok(existsSync(resolve(root, dirname(file), spec)), `${file}: missing import ${spec}`);
    }
  }
});

test('application module wires the solver, renderer and all controls', () => {
  const main = read('src/main.js');
  for (const token of [
    'new ClothSolver', 'new Renderer', 'buildConfig', 'parseParams', 'requestAnimationFrame',
    'pointerdown', 'pointermove', 'pointerup', 'stateHash', 'setMaterial', 'setBend',
    'togglePin', 'setGrab', 'collectGrab', 'cutAt', 'triggerGust', 'setSeam', 'matchMedia',
    'restoreState', 'encodeState', "tag === 'BUTTON'", 'keyboardActivate'
  ]) {
    assert.ok(main.includes(token), `main.js should use ${token}`);
  }
  assert.match(main, /Math\.min\(0\.05, Math\.max\(0\.0001/);
  assert.match(main, /prefers-reduced-motion/);
  assert.match(main, /history\.replaceState/);
});

test('styles define a desktop grid, a mobile breakpoint and focus states', () => {
  const css = read('styles.css');
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+392px/);
  assert.match(css, /@media\s*\(max-width:\s*920px\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /touch-action:\s*none/);
  assert.match(css, /prefers-reduced-motion/);
});

test('package documentation and verification scripts are present', () => {
  for (const file of ['README.md', 'scripts/verify.mjs', 'scripts/serve.mjs', 'scripts/degenerate.mjs', 'scripts/demo.mjs']) {
    assert.ok(existsSync(resolve(root, file)), `missing ${file}`);
  }
  if (HAS_PACKAGE) {
    for (const file of ['../SOURCES_AND_LICENSES.md', '../LICENSE-CODE.txt', '../LICENSE-DOCS.md', '../LICENSE-CC-BY-4.0.txt', '../LICENSE-PBD.txt']) {
      assert.ok(existsSync(resolve(root, file)), `missing ${file}`);
    }
  }
  const readme = read('README.md');
  assert.match(readme, /npm start/);
  assert.match(readme, /npm test/);
  assert.match(readme, /npm run verify/);
  assert.match(readme, /\?t=/);
});

test('task package inputs, rubric and request live in the expected tree', {
  skip: HAS_PACKAGE ? false : 'task/ tree not present (reference copied standalone)'
}, () => {
  const taskRoot = resolve(root, '..', 'task');
  for (const file of [
    'original-request.md', 'rubric.md', 'rubric.json',
    'inputs/README.md', 'inputs/design-mock.svg', 'inputs/fabric-library.json',
    'inputs/scene-presets.json', 'inputs/seam-params.json', 'inputs/acceptance-cases.md',
    'inputs/source-project.md', 'inputs/final-acceptance.md'
  ]) {
    const full = resolve(taskRoot, file);
    assert.ok(existsSync(full) && statSync(full).isFile(), `missing task/${file}`);
  }
  const rubric = JSON.parse(readFileSync(resolve(taskRoot, 'rubric.json'), 'utf8'));
  assert.equal(rubric.schema, 'atelier.rubric.v1');
  assert.ok(Array.isArray(rubric.items) && rubric.items.length === 34, `rubric items ${rubric.items?.length}`);
  const ids = rubric.items.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate rubric ids');
  for (const item of rubric.items) {
    assert.match(item.id, /^[VFQS]\d+$/);
    assert.match(item.group, /^(visual|functional|quantitative|submission)$/);
    assert.equal(typeof item.criterion, 'string');
    assert.ok(item.criterion.length > 15);
    assert.equal(typeof item.check, 'string');
    assert.ok(item.check.length > 10);
    assert.equal(typeof item.critical, 'boolean');
  }
});
