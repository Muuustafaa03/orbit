# `changes.md` — Phase 15 mirror



On Windows, `Changes.md` and `changes.md` in the **repo root** refer to the same path; the **full append-only ledger** (pre–Phase 15 tables + Phase 15) lives in [../Changes.md](../Changes.md).



---



## Phase 15 — Radiant Restoration & Archive Protocol (2026-05-03)



See [../Changes.md](../Changes.md) § **Phase 15** for the authoritative row-level table (kept in one file so history is never split across case-aliases).



**Code touchpoints:** `ConstellationScene.tsx` (Bloom `0.1` / `2.0`, `PLANET_BASE_EMISSIVE`, spokes ×1.5, `PlanetSphere` gray overdue + hover `lerp(·,4,h)`), `SunDisc.tsx` (halo `0.32` / `0.16`, no breath), `jointedPath.ts` (`ringScale` lock), `SolarSystem.tsx` (supernova-only completion paths, removed `finaleBloom` state), `ProjectSwitcher.tsx`, `App.tsx`, `PROJECT_STATUS_15.md`.

---

## Phase 16 — Volumetric glow & kinetic interaction (2026-05-03)

Full row-level table: [../Changes.md](../Changes.md) § **Phase 16**. Summary: overdue **`#4a4e52`**, volumetric aura sprites (**opacity** **0.15**, **1.3×** core diameter), workflow markers **3×** scale, **`strictNearestWorkflowStatus`** + **`workflowStrictSnapRadiusWorld`**, **5s** **`cleanArchive`** supernova hold before **`archiveWorkspace`**, planet snap via **`useLayoutEffect`** (no **`damp3`** float).

See [PROJECT_STATUS_16.md](../PROJECT_STATUS_16.md).

---

## Phase 17 — Slay the Spire star & layered radiance (2026-05-05)

Authoritative table: [../Changes.md](../Changes.md) § **Phase 17**. Summary: concave 4-point **`ExtrudeGeometry`** markers (−25 % scale), star-clipped dual glow sprites (**0.4** / **0.08**), planet inner/outer halo envelopes (**1.1×** / **2.5×** diameter), overdue **`#2c3e50`**, **`emissiveBloomFromBase`**, warm **`SunDisc`** nebula spill, **`flushSync`** status updates, last-task empty orbit **5s** clean archive.

See [PROJECT_STATUS_17.md](../PROJECT_STATUS_17.md).

---

## Phase 18 — Radiant Light Burst (2026-05-03)

Authoritative table: [../Changes.md](../Changes.md) § **Phase 18**. Summary: distinct workflow hexes (`#00d4ff` / `#ffcc00` / `#ff4d4d`, overdue `#2c3e50`), planet emissive **12** & sun **15**, absorb **light burst** (50 emissive, **2×** halo, **500 ms**) + **`Shining SFX.mp3`**, sun swell **1.2×** / **0.3 s**, removed worm + plasma flare, Genesis radial sprites **`opacity` 0.6**, Bloom **0.01** / **2.5**.

See [PROJECT_STATUS_18.md](../PROJECT_STATUS_18.md).

---

## Phase 19 — Chromatic radiance & constellation-locked snap (2026-05-03)

Authoritative table: [../Changes.md](../Changes.md) § **Phase 19**. Summary: tinted genesis sprites (workflow + slate overdue), **`PLANET_BASE_EMISSIVE`** **6**, sun dual genesis layers (1.5× / 3× diameter), pointer-up snap from **`getPlanetWorldXY`** + **`nearestWorkflowStatusFromWorld`** on **per-task `controls`** only.

See [PROJECT_STATUS_19.md](../PROJECT_STATUS_19.md).

---

## Phase 20 — Deadline visuals & matte reset (2026-05-03)

Authoritative table: [../Changes.md](../Changes.md) § **Phase 20**. Summary: planet **`color`** from **`getTaskDeadlineVisuals`** only (not **`task.status`**); red-alert **shake** when **<3** calendar days to due; **`MeshStandardMaterial`** **emissive 0**; Bloom stack removed; sun/markers matte; snap = cursor projection + **`strictNearestWorkflowStatus`** on own spoke.

See [PROJECT_STATUS_20.md](../PROJECT_STATUS_20.md).

---

## Phase 21 — Radiance restoration & kinetic polish (2026-05-03)

Authoritative table: [../Changes.md](../Changes.md) § **Phase 21**. Summary: Bloom **0.01** / **2.5** + Vignette; **`SunDisc`** corona/core additive stack; planet genesis + **`PLANET_BASE_EMISSIVE`** **6** driven by **`getTaskDeadlineVisuals`**; wider **`workflowStrictSnapRadiusWorld`**.

See [PROJECT_STATUS_21.md](../PROJECT_STATUS_21.md).

---

