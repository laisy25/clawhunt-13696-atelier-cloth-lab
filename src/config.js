/**
 * Atelier Cloth Lab - shared configuration.
 *
 * All material/scene data here is mirrored in task/inputs/*.json.
 * tests/config.test.mjs asserts the two copies stay in sync.
 */

export const FABRICS = Object.freeze({
  silk: Object.freeze({
    id: 'silk',
    label: 'Mulberry Silk',
    arealMass: 0.08, // kg / m^2
    shearCompliance: 0.8, // m / N
    bendCompliance: 0.085, // m / N at the default bend slider position
    aero: 2.4, // linear wind coupling, 1/s
    breakForce: 9.0, // N per structural edge
    color: [242, 211, 158],
    sheen: 0.9,
    fault: 'Tension tears at 9 N; soft, high-sheen folds.'
  }),
  denim: Object.freeze({
    id: 'denim',
    label: 'Raw Denim',
    arealMass: 0.38,
    shearCompliance: 0.3,
    bendCompliance: 0.012,
    aero: 1.35,
    breakForce: 40.0,
    color: [92, 121, 174],
    sheen: 0.22,
    fault: 'Heavy twill: 40 N tear threshold, low sheen.'
  })
});

const bannerPins = Object.freeze(
  Array.from({ length: 11 }, (_, k) => Object.freeze([k * 4, 0]))
);

export const SCENES = Object.freeze({
  drape: Object.freeze({
    id: 'drape',
    label: 'Drape Study',
    note: 'Silk scarf held by three clips, pushed onto a dress form by a 6 m/s wind.',
    cols: 28,
    rows: 28,
    width: 1.5,
    height: 1.5,
    topY: 0.9,
    pins: Object.freeze([[0, 0], [14, 0], [28, 0]]),
    material: 'silk',
    wind: 6,
    gravity: 9.81,
    damping: 0.34,
    bend: 50,
    sphere: Object.freeze({ center: Object.freeze([0.88, -0.25, -0.62]), radius: 0.55, friction: 0.35 }),
    floor: -0.95,
    view: 'shaded',
    camera: Object.freeze({ position: Object.freeze([1.15, 0.35, 3.45]), target: Object.freeze([0.3, 0.05, 0]), fov: 35 })
  }),
  banner: Object.freeze({
    id: 'banner',
    label: 'Wind Banner',
    note: 'Denim banner clipped along its top edge, free to billow in a 9 m/s crosswind.',
    cols: 40,
    rows: 22,
    width: 2.0,
    height: 1.1,
    topY: 0.86,
    pins: bannerPins,
    material: 'denim',
    wind: 9,
    gravity: 9.81,
    damping: 0.46,
    bend: 62,
    sphere: null,
    floor: -0.95,
    view: 'shaded',
    camera: Object.freeze({ position: Object.freeze([1.0, 0.35, 4.1]), target: Object.freeze([0.15, 0.2, 0]), fov: 34 })
  }),
  stress: Object.freeze({
    id: 'stress',
    label: 'Corner Stress',
    note: 'Silk sheet held at four corners, 11 m/s2 gravity and a 10 m/s gusting wind; strain view.',
    cols: 28,
    rows: 28,
    width: 1.5,
    height: 1.5,
    topY: 0.9,
    pins: Object.freeze([[0, 0], [28, 0], [0, 28], [28, 28]]),
    material: 'silk',
    wind: 10,
    gravity: 11,
    damping: 0.28,
    bend: 38,
    sphere: Object.freeze({ center: Object.freeze([0.88, -0.25, -0.62]), radius: 0.55, friction: 0.35 }),
    floor: -0.95,
    view: 'strain',
    camera: Object.freeze({ position: Object.freeze([1.15, 0.35, 3.45]), target: Object.freeze([0.3, 0.05, 0]), fov: 35 })
  })
});

export const VIEWS = Object.freeze(['shaded', 'strain', 'wire']);
export const MODES = Object.freeze(['grab', 'cut', 'pin']);
export const SEAM = Object.freeze({
  id: 'side-seam',
  label: 'Side seam',
  restLength: 0.02, // m; a small seam allowance between left/right edge particles
  compliance: 0.8, // m / N; soft enough that default Drape seam does not tear
  pairs: 'left and right boundary columns at every row'
});
export const DEFAULT_SEED = 20260416;
export const GUST_STRENGTH = 6.0; // m/s added on top of the base wind
export const GUST_DURATION = 1.4; // s
export const SIM_DT = 1 / 60;
export const SIM_SUBSTEPS = 6;
export const SIM_ITERATIONS = 4;
export const BEND_RANGE = Object.freeze({ softMultiplier: 4, stiffMultiplier: 0.25 });
export const LIMITS = Object.freeze({
  wind: [0, 16],
  gravity: [0, 20],
  damping: [0, 2],
  bend: [0, 100],
  seed: [0, 2147483647],
  t: [0, 12],
  cols: [6, 64],
  rows: [6, 64],
  sphereRadius: [0.05, 3],
  floor: [-3, 2]
});

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));

export function bendMultiplier(bend) {
  const t = clamp(Number(bend), LIMITS.bend) / 100;
  return BEND_RANGE.stiffMultiplier *
    Math.pow(BEND_RANGE.softMultiplier / BEND_RANGE.stiffMultiplier, t);
}

/**
 * Build a complete solver config from a scene preset plus optional overrides.
 * Only whitelisted, validated keys are taken from `overrides`.
 */
export function buildConfig(sceneId = 'drape', overrides = {}) {
  const scene = SCENES[sceneId] || SCENES.drape;
  const requestedMaterial = typeof overrides.material === 'string' && FABRICS[overrides.material]
    ? overrides.material
    : scene.material;
  const fabric = FABRICS[requestedMaterial];

  const num = (key, source, range) => clamp(
    Number.isFinite(Number(source?.[key])) ? Number(source[key]) : source,
    range
  );

  const wind = num('wind', overrides.wind ?? scene.wind, LIMITS.wind);
  const gravity = num('gravity', overrides.gravity ?? scene.gravity, LIMITS.gravity);
  const damping = num('damping', overrides.damping ?? scene.damping, LIMITS.damping);
  const bend = num('bend', overrides.bend ?? scene.bend, LIMITS.bend);
  const seed = Math.round(num('seed', overrides.seed ?? DEFAULT_SEED, LIMITS.seed));
  const view = VIEWS.includes(overrides.view) ? overrides.view : scene.view;
  const seam = overrides.seam === true || overrides.seam === 1 || overrides.seam === '1' || overrides.seam === 'true';

  return {
    scene: scene.id,
    material: fabric.id,
    cols: scene.cols,
    rows: scene.rows,
    width: scene.width,
    height: scene.height,
    topY: scene.topY,
    pins: scene.pins.map((p) => [p[0], p[1]]),
    wind,
    gravity,
    damping,
    bend,
    seed,
    view,
    seam,
    seamRest: SEAM.restLength,
    seamCompliance: SEAM.compliance,
    sphere: scene.sphere ? {
      center: [...scene.sphere.center],
      radius: scene.sphere.radius,
      friction: scene.sphere.friction
    } : null,
    floor: scene.floor,
    camera: {
      position: [...scene.camera.position],
      target: [...scene.camera.target],
      fov: scene.camera.fov
    },
    fixedDt: SIM_DT,
    substeps: SIM_SUBSTEPS,
    iterations: SIM_ITERATIONS,
    tear: true,
    maxSpeed: 45,
    // material-derived solver values
    arealMass: fabric.arealMass,
    shearCompliance: fabric.shearCompliance,
    aero: fabric.aero,
    breakForce: fabric.breakForce,
    bendCompliance: fabric.bendCompliance * bendMultiplier(bend)
  };
}

/**
 * Validate an untrusted partial config. Returns { ok, errors, value }.
 * Used by the URL parser tests and by import paths.
 */
export function validateConfig(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['config must be an object'], value: null };
  }
  const value = {};
  const numeric = (key, [min, max]) => {
    const v = input[key];
    if (v === undefined) return;
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      errors.push(`${key} must be a finite number`);
      return;
    }
    if (v < min || v > max) {
      errors.push(`${key} must be between ${min} and ${max}`);
      return;
    }
    value[key] = v;
  };
  numeric('wind', LIMITS.wind);
  numeric('gravity', LIMITS.gravity);
  numeric('damping', LIMITS.damping);
  numeric('bend', LIMITS.bend);
  numeric('seed', LIMITS.seed);
  numeric('t', LIMITS.t);
  if (input.scene !== undefined) {
    if (!SCENES[input.scene]) errors.push('scene must be drape, banner or stress');
    else value.scene = input.scene;
  }
  if (input.material !== undefined) {
    if (!FABRICS[input.material]) errors.push('material must be silk or denim');
    else value.material = input.material;
  }
  if (input.view !== undefined) {
    if (!VIEWS.includes(input.view)) errors.push(`view must be one of ${VIEWS.join(', ')}`);
    else value.view = input.view;
  }
  if (input.mode !== undefined) {
    if (!MODES.includes(input.mode)) errors.push(`mode must be one of ${MODES.join(', ')}`);
    else value.mode = input.mode;
  }
  if (input.paused !== undefined) value.paused = input.paused === true || input.paused === '1' || input.paused === 1;
  if (input.seam !== undefined) {
    if (!(input.seam === true || input.seam === false || input.seam === '1' || input.seam === '0' || input.seam === 1 || input.seam === 0)) {
      errors.push('seam must be a boolean');
    } else {
      value.seam = input.seam === true || input.seam === '1' || input.seam === 1;
    }
  }
  return { ok: errors.length === 0, errors, value };
}

/** Parse URLSearchParams (or a plain string) into validated overrides. */
export function parseParams(source) {
  const params = source instanceof URLSearchParams
    ? source
    : new URLSearchParams(String(source || '').replace(/^\?/, ''));
  const raw = {};
  for (const [key, text] of params) {
    if (key === 'seed' || key === 't') raw[key] = Number(text);
    else if (key === 'wind' || key === 'gravity' || key === 'damping' || key === 'bend') {
      raw[key] = text === '' ? NaN : Number(text);
    } else if (key === 'paused') raw.paused = text === '1' || text === 'true';
    else if (key === 'seam') {
      if (text === '1' || text === 'true') raw.seam = true;
      else if (text === '0' || text === 'false') raw.seam = false;
      else raw.seam = text;
    } else raw[key] = text;
  }
  const { value, errors, ok } = validateConfig(raw);
  return { overrides: value, errors, ok };
}
