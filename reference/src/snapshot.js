/**
 * Exact solver snapshot codec for reproducible URLs.
 *
 * The short ?t=...&paused=1 form replays from t=0 with the current parameters.
 * Once a user changes a control, pin, cut or grabs the cloth, parameters alone
 * are no longer enough to recreate the frame. This module serialises the whole
 * dynamic state (positions, velocities, active constraints, pins, time, gust
 * timer, tear/cut counters) to a URL-safe base64 string.
 *
 * Binary layout (little endian):
 *   0  "ACL1"                         4 bytes
 *   4  vertex count                   uint32
 *   8  constraint count               uint32
 *  12  simulation time                 float64
 *  20  gust timer                      float64
 *  28  torn counter                    uint32
 *  32  cut counter                     uint32
 *  36  positions (count*3)             float64
 *      velocities (count*3)            float64
 *      active constraints              bitset (ceil(constraintCount/8))
 *      pinned particles                bitset (ceil(count/8))
 */

const MAGIC = [0x41, 0x43, 0x4c, 0x31]; // ACL1
const HEADER_BYTES = 36;

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text) {
  if (typeof text !== 'string' || text.length === 0) throw new Error('empty state');
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('invalid base64url characters');
  let b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function encodeState(solver) {
  const count = solver.count;
  const constraintCount = solver.constraintCount;
  const activeBytes = Math.ceil(constraintCount / 8);
  const pinnedBytes = Math.ceil(count / 8);
  const bytes = new Uint8Array(
    HEADER_BYTES + count * 3 * 8 * 2 + activeBytes + pinnedBytes
  );
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < 4; i++) bytes[i] = MAGIC[i];
  view.setUint32(4, count, true);
  view.setUint32(8, constraintCount, true);
  view.setFloat64(12, solver.time, true);
  view.setFloat64(20, solver.gustTimer, true);
  view.setUint32(28, solver.torn, true);
  view.setUint32(32, solver.cut, true);

  let offset = HEADER_BYTES;
  for (let i = 0; i < solver.pos.length; i++, offset += 8) view.setFloat64(offset, solver.pos[i], true);
  for (let i = 0; i < solver.vel.length; i++, offset += 8) view.setFloat64(offset, solver.vel[i], true);

  for (let k = 0; k < constraintCount; k++) {
    if (solver.active[k]) bytes[offset + (k >> 3)] |= 1 << (k & 7);
  }
  offset += activeBytes;
  for (let i = 0; i < count; i++) {
    if (solver.pinned[i]) bytes[offset + (i >> 3)] |= 1 << (i & 7);
  }
  return bytesToBase64Url(bytes);
}

export function restoreState(solver, text) {
  try {
    const bytes = base64UrlToBytes(text);
    if (bytes.length < HEADER_BYTES) throw new Error('state too short');
    for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) throw new Error('bad magic');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = view.getUint32(4, true);
    const constraintCount = view.getUint32(8, true);
    if (count !== solver.count || constraintCount !== solver.constraintCount) {
      throw new Error('state topology does not match the scene');
    }
    const time = view.getFloat64(12, true);
    const gustTimer = view.getFloat64(20, true);
    const torn = view.getUint32(28, true);
    const cut = view.getUint32(32, true);
    if (!Number.isFinite(time) || time < 0 || !Number.isFinite(gustTimer) || gustTimer < 0) {
      throw new Error('invalid time');
    }
    const activeBytes = Math.ceil(constraintCount / 8);
    const pinnedBytes = Math.ceil(count / 8);
    const expected = HEADER_BYTES + count * 3 * 8 * 2 + activeBytes + pinnedBytes;
    if (bytes.length !== expected) throw new Error('state length mismatch');

    const pos = new Float64Array(solver.pos.length);
    const vel = new Float64Array(solver.vel.length);
    let offset = HEADER_BYTES;
    for (let i = 0; i < pos.length; i++, offset += 8) pos[i] = view.getFloat64(offset, true);
    for (let i = 0; i < vel.length; i++, offset += 8) vel[i] = view.getFloat64(offset, true);
    const active = new Uint8Array(constraintCount);
    for (let k = 0; k < constraintCount; k++) active[k] = (bytes[offset + (k >> 3)] >> (k & 7)) & 1;
    offset += activeBytes;
    const pinned = new Uint8Array(count);
    for (let i = 0; i < count; i++) pinned[i] = (bytes[offset + (i >> 3)] >> (i & 7)) & 1;

    // Validation is complete; apply in one pass.
    solver.pos.set(pos);
    solver.vel.set(vel);
    solver.prev.set(pos);
    solver.active.set(active);
    solver.pinned.set(pinned);
    solver.pinSnapshot.set(pos);
    solver.torn = torn;
    solver.cut = cut;
    solver.time = time;
    solver.gustTimer = gustTimer;
    solver.lambda.fill(0);
    solver.grab = null;
    for (let i = 0; i < count; i++) {
      solver.invMass[i] = pinned[i] ? 0 : solver.invMassBase;
    }
    solver._computeNormals();
    return { ok: true, time, gustTimer, torn, cut };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export function snapshotBytesLength(solver) {
  return HEADER_BYTES + solver.count * 3 * 8 * 2 +
    Math.ceil(solver.constraintCount / 8) + Math.ceil(solver.count / 8);
}
