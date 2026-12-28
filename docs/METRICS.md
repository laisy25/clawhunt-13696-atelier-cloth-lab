# Metrics — single definition, used by code, tests and demo

All five final-exploration modules expose their metrics through
`ClothSolver.getModuleMetrics()` in `src/sim/cloth.js`. `getStats()` is the
backwards-compatible flat view and must equal the same fields. `npm run
degenerate -- --station metrics` checks this equality and the snapshot
round-trip.

## Definitions

| Module | Field | Definition | Unit |
|---|---|---|---|
| solver | `time` | Sum of fixed `1/60 s` ticks; Float64 accumulation at t=12 is 12.000000000000176 and is treated as the 12 s endpoint by a `1e-9` snapshot tolerance. | s |
| solver | `meanStrain` / `maxStrain` | Signed strain `(|p_a-p_b|-rest)/rest` over **active structural** constraints only; arithmetic mean and maximum. | 1 (shown as % in UI) |
| solver | `kineticEnergy` | `0.5 · mass · Σ|v_i|²` over free particles; pinned particles contribute 0. | J (mJ in UI) |
| solver | `pins` | Number of pinned particles. | count |
| solver | `active` | Number of active regular constraints (structural + shear + bending); seam pairs are separate. | count |
| solver | `stateHash` | FNV-1a of positions quantised to `1e-6 m` (rarely used as a metric, shown as 8 hex digits). | — |
| collision | `sphereGap` / `floorGap` | Minimum signed distance `|p-center|-radius` and `y-floor`; negative means penetration; no sphere gives `Infinity`. | m |
| tearing | `torn` | Structural edges deactivated by tension above `breakForce`. | count |
| tearing | `cut` | Regular constraints removed by the Cut tool. | count |
| seam | `active` | Number of left/right seam pairs currently active (0 when `seam=0`). | count |
| seam | `pairs` | Total left/right boundary pairs for the current grid (29 for 28×28 Drape). | count |
| seam | `gapMean` / `gapMax` | Euclidean distance between each paired left/right particle; mean and maximum over all pairs. | m |
| data | `mass` | `arealMass · (width/cols) · (height/rows)`; `invMass=1/mass`. | kg |
| data | `arealMass`, `shearCompliance`, `bendCompliance`, `aero`, `breakForce` | Values copied from `src/config.js` and mirrored in `task/inputs/*.json`. | kg/m², m/N, m/N, 1/s, N |

## Seam module

The side seam pairs `(0, r)` with `(cols, r)` for every row. It is switched by
the **Seam** button, `S`, or `?seam=1`. Default rest length is `0.02 m` and
compliance is `0.8 m/N` (`task/inputs/seam-params.json`). The pair list is kept
separate from the regular constraint list so `constraints`, `active` and
`stateHash` of the base cloth are unchanged when the seam is off. Seam
constraints are not torn by the structural tearing threshold; the degenerate
case isolates them with `tear=false`. The top-row corner pair is pinned at both
ends and therefore never closes: `seamGapMax` can remain `1.5 m` while the 28
movable pairs close; `seamGapMean` is defined over all 29 pairs and includes
that pinned pair. With the 0.8 m/N compliance the default Drape seam does not
tear (`torn=0`).

## State snapshots

`#state` codec (`src/snapshot.js`) stores Float64 positions/velocities, active
regular constraints, pins, time, gust timer and torn/cut counters. `seam` is a
URL boolean (`seam=1`) and the seam pairs are rebuilt from it; `getModuleMetrics`
after reload is checked by e2e E30 and the `metrics` station. The Floats are
full precision; state URLs are in the fragment and can be tens of KB.

## Degenerate expectations

- zero wind + zero gravity + no initial velocity → solver hash unchanged;
- no sphere → `sphereGap = Infinity`; enabled colliders never go below zero;
- `tear=false` → `torn=0` and active count unchanged; low threshold + tension → torn > 0;
- `seam=false` → `seamActive=0` and base hash matches the no-seam cloth; `seam=true` closes the movable gap while regular constraint count stays the same; the pinned top pair stays at 1.5 m and is included in gapMean/gapMax (D4 documents this); default Drape seam does not tear;
- data JSON and runtime config match; invalid `scene`/`seam`/URL values are rejected;
- metric view and flat stats agree, and an exact snapshot restores the same values.
