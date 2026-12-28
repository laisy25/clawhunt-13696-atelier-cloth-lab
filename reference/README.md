# Atelier Cloth Lab — reference implementation

A zero-dependency, deterministic XPBD cloth lab for the browser. It is the
reference solution for the B1 Visual Coding "布料模拟 · 视觉编程" task described
in [`../task/original-request.md`](../task/original-request.md).

The task is a **Web teaching adaptation** of the real open-source project
[PositionBasedDynamics](https://github.com/InteractiveComputerGraphics/PositionBasedDynamics)
by Jan Bender and contributors (MIT; `Demos/ClothDemo`; PBD/XPBD constraints).
The reference code here is an independent JavaScript/Canvas implementation:
no C++ source, OpenGL/imgui demo, images or dependencies from that project are
bundled or copied. Source facts, commit and mapping: [`../task/inputs/source-project.md`](../task/inputs/source-project.md).

- 841–943 particles, 4,758–5,340 distance constraints, 6 substeps × 4 XPBD iterations per 1/60 s frame.
- Structural (stretch), shear and bending constraints; analytic sphere + floor collisions with friction.
- Seeded wind field, 1.4 s gust pulse, tension-based tearing, local cutting, fixed-patch grabbing, pinning and a live side-seam toggle.
- Canvas 2D software renderer (no WebGL, no textures, no fonts or images from the network).
- Reproducible paused frames through URL parameters and exact `#state=` snapshots; 8-hex state hash.
- Node-only test and verification suites; an optional CDP browser check (Chrome/Edge).

## Quick start

Requirements: **Node.js 20+** for the app, Node tests and `verify`, and a modern
browser (tested with Chrome) for the optional e2e run. `npm run e2e` uses the
global `WebSocket` client and therefore needs Node 22+; if WebSocket or Chrome is
unavailable it writes a `skipped=true` not-run report and exits with code **2**
(never a pass). Nothing to install.

```bash
npm start        # http://127.0.0.1:4173/   (PORT=xxxx node scripts/serve.mjs to change)
npm test         # Node test runner, no browser needed
npm run verify   # quantitative acceptance cases -> evidence/verify-results.json
npm run degenerate  # module degenerate validation (D1–D6) -> console
npm run demo     # finale station menu; `npm run demo -- --station seam` jumps
npm run e2e      # optional: needs Node 22+ and local Chrome/Edge, writes docs/screenshots + evidence/e2e-results.json
```

The page is static; `scripts/serve.mjs` exists only because ES modules cannot be
imported from `file://`. Any static file server works.

The final-exploration stations map to the supplemental acceptance checklist:
`npm run degenerate` runs the module cases (D1–D6), `npm run demo` opens the
jump-to-station menu, and the delivery package root has
[`../docs/FINAL-ACCEPTANCE.md`](../docs/FINAL-ACCEPTANCE.md),
[`../ACCEPTANCE-CHECKLIST.md`](../ACCEPTANCE-CHECKLIST.md) and
[`../PREVIEW.md`](../PREVIEW.md).

## What to look at

Open the page and let it run. The default **Drape Study** shows a 1.5 m silk
square clipped at three points, pushed by a 6 m/s wind onto a 0.55 m sphere.

| Control | Behaviour |
|---|---|
| Study | Drape Study / Wind Banner / Corner Stress. Each loads its grid, pins, material, dynamics, camera and default view; the values mirror `task/inputs/scene-presets.json` (tests assert the two copies stay in sync). |
| Wind (m/s) | 0–16. 0 disables aerodynamic coupling; above 0 the wind is seeded and time-varying. |
| Gravity (m/s²) | 0–20. |
| Damping (/s) | 0–2. Velocity is multiplied by `exp(-damping · Δt)` each tick. |
| Flex (%) | 0–100. Scales bending compliance exponentially: 0% → ×0.25, 50% → ×1, 100% → ×4. |
| Fabric | Silk / Denim. Live switch of mass, shear and bend compliance, drag, break force and palette; particles do not jump. |
| View | Shaded (studio lighting), Strain (0–20% edge-strain colours + legend), Wire (active structural edges only). |
| Pointer | Grab (spring pull on the particle patch selected at pointer-down), Cut (removes constraints near the drag path), Pin (toggles a clip). |
| Pause / Play | Freezes the fixed-step simulation; focus, camera and chips stay interactive. |
| Gust | Adds a 1.4 s smooth +6 m/s pulse. If paused, it resumes playback. |
| Reset | Rebuilds the current scene with the current slider values and returns to t=0. |
| Seam | Toggles the side seam: pairs left/right boundary particles row-by-row into a tube. Off is a no-op; on closes the movable pairs, with `Seam gap` shown in the panel. The two top-row corners are pinned, so that one pair stays at 1.5 m and `Seam gap` (mean over all 29 pairs) includes it; default Drape seam does not tear with the 0.8 m/N compliance. `S` toggles it. |

Keyboard: `Space` pause, `R` reset, `G` gust, `S` seam, `1`/`2`/`3` view, `M` toggle fabric.
Range inputs keep their native arrow-key behaviour. Tab to the canvas (it has
`tabindex="0"` and a focus ring): arrow keys move a keyboard cursor, Enter acts in
the current Pointer mode (Grab starts/releases, Cut cuts at the cursor, Pin toggles
the nearest clip), and Escape releases a grab. The keyboard cursor is shown as a
crosshair. Global Space/Enter are left to a focused button, so Space/Enter activate the
focused button natively (Reset/Gust included); inputs, selects, links and editable
elements keep their native keys; the remaining single-letter shortcuts still work
while a button is focused. The help text is exposed through `aria-describedby`.

## URL parameters

A paused frame can be recreated exactly in two ways. The short `/?t=2.5&paused=1`
form replays from rest with the current parameters; after any control or
interaction change the app additionally serialises the exact live state into the
URL fragment as `#state=<base64url>` and restores it on reload. The full query
parameter set is shown below (the state snapshot is appended as a fragment):

```
/?scene=drape&material=silk&wind=6&gravity=9.81&damping=0.34&bend=50&view=shaded&mode=grab&seed=20260416&t=2.5&paused=1
```

| Parameter | Type / range | Meaning |
|---|---|---|
| `scene` | `drape` \| `banner` \| `stress` | Preset; missing/invalid values fall back to `drape`. |
| `material` | `silk` \| `denim` | Overrides the preset material. |
| `wind`, `gravity`, `damping`, `bend` | numbers in the slider ranges | Override preset values; values outside the range are rejected by the URL validator and ignored (the app reports how many parameters were ignored). |
| `view` | `shaded` \| `strain` \| `wire` | Overrides the preset view. |
| `mode` | `grab` \| `cut` \| `pin` | Initial pointer mode. |
| `seam` | `1` | Enables the side seam (left/right edge pair constraints). Omitted = off. |
| `seed` | integer 0…2,147,483,647 | Wind phase seed. Same seed + same steps = identical state. |
| `t` | 0…12 seconds | Fast-forwards `t` seconds from rest before the first painted frame. Ignored when a valid `state` snapshot is present. |
| `paused` | `1` | Leaves the app paused after fast-forward. `prefers-reduced-motion: reduce` also starts paused when `paused` is absent. |
| `state` | fragment `#state=<base64url>` | Exact snapshot written after control/interaction changes: simulation time, gust timer, torn/cut counters, all positions and velocities (Float64), active constraints and pins. Reloading restores the same hash and readouts. It is written at t=0 as well (needed for `?paused=1` or reduced-motion auto-pause pin/cut), and up to the 12 s endpoint (the condition allows 1e-9 for 720 ticks accumulating 12.000000000000176); it is omitted above that. `seam` is a URL boolean and seam pairs are rebuilt from it. The snapshot is in the fragment so it is not sent to the HTTP server; it can be tens of KB long. |

After any control change the app writes the current state back with
`history.replaceState` (debounced 180 ms). A `?t=...`-only URL is deterministic
replay from zero; a URL with `#state=...` is an exact snapshot of positions,
velocities, pins, cuts, time and gust phase, so a reload reproduces the hash and
readouts rather than replaying the change history. Later than 12 s the URL omits
both `t` and `state`. Invalid numeric params are dropped rather than partially
applied; invalid `scene`/`material`/`view`/`mode` values fall back / are ignored
and counted in the status line. Invalid or topology-mismatched `state` snapshots
are ignored with a status message and the normal `t` replay is used.

## Physics model

All state is in typed arrays inside `src/sim/cloth.js`; the same module runs in
Node and in the browser. `src/config.js` builds validated configs.

- **Mesh**: `cols × rows` cells; `dx = width / cols`, `dy = height / rows`.
  Rest lengths: structural `dx`/`dy`, shear `hypot(dx, dy)`, bending `2dx`/`2dy`.
- **Constraints**: 4,758–5,340 XPBD distance constraints per preset:
  structural (stretch), two shear diagonals per cell, and two-cell bending spans.
  Stretch compliance is 0 (inextensible); shear compliance comes from the fabric
  library (0.8 m/N silk, 0.30 m/N denim); bending compliance is the fabric value ×
  the Flex multiplier.
- **Seam**: a separate list pairs `(0, r)` with `(cols, r)` for every row with
  rest 0.02 m and compliance 0.8 m/N (`task/inputs/seam-params.json`). It is
  not part of the regular constraint list, so turning the seam off leaves the
  base constraint count and hash unchanged; it is solved inside the same XPBD
  iterations when `seam=1`. The top-row corner pair is pinned at both ends and
  cannot close; `seamGapMax` can stay 1.5 m while the 28 movable pairs close.
  Metrics: `seamActive`, `seamPairs`, `seamGapMean`, `seamGapMax`; canonical
  formulas are in [`docs/METRICS.md`](docs/METRICS.md).
- **Step**: fixed `dt = 1/60 s`; 6 substeps per tick; 4 Gauss-Seidel XPBD iterations
  per substep. Semi-implicit prediction: `v ← (v + a·h)·exp(-damping·h)`, then
  `p ← p + v·h`; constraints project positions; `v ← (p - p_prev)/h` at the end.
  A speed clamp of 45 m/s is a numerical guard.
- **Forces**: gravity plus, when wind > 0 or a gust is active, a seeded wind field
  with base direction `(+0.72, 0, -0.69)` and slow modulation of each axis. Drag is
  `a = aero · shape · (wind - v)`, where `shape = 0.35 + 0.65·|n·v_rel|`; at wind 0
  the aerodynamic term is off. A gust adds `6·sin(π·u)` m/s for 1.4 s.
- **Collisions**: analytic sphere projection + tangential friction (only when the
  particle was outside on the previous step) and a floor plane with 0.4 friction.
  Two collision passes per substep; the final state is non-penetrating.
- **Tearing**: after each substep, structural constraints with XPBD tension
  `-λ/h² > breakForce` are deactivated and counted. Cut removes all active
  constraint types whose midpoint lies inside a small world-space ball.
- **Grabbing**: a fixed particle set is collected around the picked vertex at
  pointer-down and pulled by a damped spring (`k = 190 s⁻²`, `c = 24 s⁻¹`,
  per-particle weights). The set does not slide off if the pointer moves beyond the
  pick radius. Toggling a pin sets `invMass = 0` and copies the current position into
  the pin snapshot.
- **Determinism**: no `Math.random`, no wall-clock reads in the solver. The seed only
  chooses the phases of the wind sines; the gust envelope is a function of the tick
  budget. State hash = FNV-1a over positions quantized to 1e-6 m.

Mass per particle is `arealMass · dx · dy` (silk 0.08 kg/m², denim 0.38 kg/m²).
On a material switch the solver recomputes mass/invMass, aero, break force,
shear and bend compliance without touching positions.

## Rendering and application shell

- `src/renderer.js` — Canvas 2D painter's-algorithm renderer. It projects cloth
  particles with a fitted camera, computes smooth vertex normals, sorts quads
  back-to-front, lights them with a two-sided studio light + Blinn specular, skips
  any quad touching a removed structural edge, draws the sphere/floor/contact
  shadow, clip markers and seeded wind streaks, and finishes with a vignette. No
  external images or fonts are used.
- `src/main.js` — boots from URL, wires controls, runs a requestAnimationFrame loop
  with an accumulator (max 4 fixed ticks per frame), pointer interaction, keyboard
  shortcuts, URL sync, DOM readouts and the `window.__clothLab` debug surface used
  by `scripts/e2e.mjs`.
- `styles.css` — 1440×900 grid (stage + 392 px panel) and a 920 px breakpoint that
  stacks the panel below a 56dvh stage. Focus-visible rings, reduced-motion guard,
  and semantic colour tokens are defined here.

## Verification

### Node tests

```bash
npm test
```

Runs the Node test runner over `tests/`: config/input sync, solver invariants,
snapshot codec, seam module, and static/accessibility/task-tree checks. No
browser or network needed. Inside the full package the suite also asserts that
`src/config.js` matches `task/inputs/*.json` and that the task tree exists; when
`reference/` is copied out on its own those two package-level checks are skipped,
so the reference still runs as a standalone app and test suite.

Covered solver invariants: free-fall closed form with substeps = 1, pinned
invariance, 30%→recovered strip, exponential velocity damping, sphere/floor
non-penetration + contact count, wind direction and zero-wind stillness,
determinism/seed/chunking, gust envelope, tension tearing, cut count, fixed-set
grab, pin toggling, bending stiffness vs Flex, material-switch invariants,
five-second stability of all three presets, strain-readout consistency, and an
exact state-snapshot round-trip (positions, velocities, active edges, pins,
time, gust phase, material switch, torn/cut counters, topology rejection). The
seam tests cover off-is-a-no-op, on-closes-gap, live toggle, and that the regular
constraint count remains 4,758.

### Quantitative verification (`npm run verify`)

`scripts/verify.mjs` re-runs the acceptance cases and writes
[`evidence/verify-results.json`](evidence/verify-results.json). Latest run
(Node 20+; the numbers below are from the current code):

| Case | Result |
|---|---|
| Free fall (`wind=0`, `g=9.81`, `dt=1/60`, 60 steps) | displacement −4.98675 m, `vy` −9.81 m/s; expected −4.98675 / −9.81 |
| Pins (3 s, drape) | max shift 0 m, 3 pins |
| Stretched 8×1 strip, 30% | peak strain 0.000298 after 0.25 s (limit 0.05%) |
| Damping 0.4 /s, 2 s | KE ratio 0.201896518 = exp(−1.6) |
| Sphere/floor, drape 3 s | min sphere gap 1e-9 m, min floor gap 0.3807 m, 144 vertices within 2 cm; no penetration |
| Wind 8 vs 0, 2 s | Δmean x +0.2072 m, Δmean z −0.2951 m; wind 0 means ≤2.3e-4 m |
| Determinism | hash `37216e9e` twice and with 1+1 s chunking; seeds 1/2 → `4a86e9dd` / `b5ad7f64` |
| Strain readout | mean 0.4108%, peak 8.073%; independent recomputation identical |
| Tearing strip (breakForce 0.05 N) | 13 torn, 56 active of 69; finite |
| Bending (shear isolated) | tip y 0.48638 vs 0.45447 → 3.19 cm difference; compliance 0.02125 vs 0.34 |
| 5 s stability | drape: max speed 0.419, max strain 8.82%; banner: 1.184, 3.93%; stress: 0.035, 17.95%; no tears/cuts |
| Grab / cut / pin | 22-particle set moved 0.199 m; 26 constraints cut; pins frozen; exact counts |
| Material switch | mass 1.090561e-3 kg, invMass consistent, aero 1.35, breakForce 40, bend alpha 0.012, positions unchanged |
| Gust from wind 0 | mean z −0.23489 m at 0.7 s, timer 0 after a further 1 s |
| Preset counts | 841/4758, 943/5340, 841/4758 (vertices/constraints) |

`npm run verify` exits non-zero if any check fails. It is intentionally
independent of the test runner and the browser.

### Browser checks (`npm run e2e`)

`scripts/e2e.mjs` starts the static server, launches headless Chrome/Edge via the
DevTools Protocol and checks 30 items (layout at 1440×900, strain/wire views,
Banner/Denim grid, mobile 390×844 overflow + reachability, pause/play, sliders,
radio groups, scene + reset, gust, identical URL hash, reduced-motion pause, real
pointer drags for Grab/Cut/Pin, Space on focused Reset/Gust, keyboard canvas
pin/cut/grab with arrows and Enter, exact reloads of material/wind/pin/cut state
snapshots, t=0 paused keyboard/mouse pin and keyboard cut snapshots, the t=12
endpoint after 720 Float64-accumulated ticks, seam button/state/reload, and zero
runtime errors / remote requests).

Latest result: **30/30 PASS** (headless Chrome on Windows, Node 24). Outputs:
`docs/screenshots/desktop.png`, `strain.png`, `wire.png`, `banner.png`,
`mobile.png` and `evidence/e2e-results.json`. Set `CHROME=/path/to/chrome` if the
browser is not in a standard location; when no browser (or no global WebSocket)
is available the script writes a `skipped=true` not-run report and exits with
code **2**, so it cannot be mistaken for a passing browser run. The Node tests
and `verify` only need Node 20+ and remain the primary clean-environment gates.

### What is not verified

- No human design/UX expert review is claimed; visual checks are self-assessed
  against the supplied design mock and fixed-viewport screenshots.
- Firefox and Safari, real mobile devices, and GPUs are not tested in this run.
  The renderer is plain Canvas 2D; the reference uses `roundRect`-free drawing.
- Performance is measured only as Node solver timing (~6–8 ms/frame for the
  28×28 drape on the verification machine). No formal 60 fps guarantee is made
  across devices; the loop caps catch-up at 4 ticks per frame.
- No self-collision, cloth-cloth collision, garment patterns/multi-panel cutting
  or industrial sewing (the basic side seam is included), offline baking, CAD
  accuracy, real fabric parameter fitting, backend or accounts.

## Files

```
index.html          app shell, semantically labelled controls
styles.css          layout, tokens, responsive rules
src/config.js       fabrics, scenes, validation, URL parsing, Flex mapping
src/sim/cloth.js    XPBD solver (Node + browser, no DOM)
src/renderer.js     Canvas 2D renderer
src/snapshot.js     exact state codec for #state= URL snapshots
src/main.js         boot, UI wiring, fixed-step loop, pointer/keyboard, URL sync
tests/              node:test suites (config, solver, snapshot codec, seam, static/task tree)
scripts/serve.mjs   static server (zero deps)
scripts/verify.mjs  quantitative acceptance run -> evidence/verify-results.json
scripts/degenerate.mjs  module degenerate validation (D1–D6) and stations
scripts/demo.mjs    finale station menu / jump-to-station demo
scripts/e2e.mjs     optional Chrome DevTools browser run -> evidence/e2e-results.json
docs/METRICS.md     canonical metric definitions and seam module
evidence/           machine-readable verification output
```

## Source and licence

Source project: PositionBasedDynamics, Jan Bender and contributors, MIT
(`../LICENSE-PBD.txt`; commit and mapping in `../task/inputs/source-project.md`).
This reference implementation, its tests and docs were authored for this order
by an AI coding agent; no source-project code, images, dependencies, fonts or
trademarks are bundled. The source project's authors did not participate in this
order and do not endorse it. Code: MIT (`../LICENSE-CODE.txt`). Documentation,
design mock, data tables and screenshots: CC BY 4.0 (`../LICENSE-DOCS.md`; full
legal text `../LICENSE-CC-BY-4.0.txt`). Both licences are not purpose-limited
and allow use, modification and redistribution
with attribution; the licence texts do not name "AI training" verbatim and no
separate written AI-training authorisation is claimed. The licence texts and
attribution notices are included with the package.

## Scope and limitations

In scope: the interactive lab described above, three presets, Silk/Denim, three
views, Grab/Cut/Pin, a live side seam, seeded wind/gust, analytic sphere/floor
collision, tension tearing, URL reproducibility, Node tests/verify, the
degenerate/finale demo, and the browser e2e check.

Out of scope: self-collision, cloth-cloth collision, garment patterns/multi-panel
cutting or industrial sewing, persistent state, export/import of arbitrary
meshes, backend/accounts, native apps, offline render/bake, production CAD
accuracy, and physically measured fabric parameters. The material values are
authored for the demo and must not be read as textile test data.

Revision boundary: the offer includes up to three acceptance revision rounds;
new physics features, scenes, backends or platforms are re-scoped.
