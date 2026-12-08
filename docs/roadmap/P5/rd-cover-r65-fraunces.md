# rd-cover-r65-fraunces

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r65-fraunces
Status: done

## Scope

Redesign program stage `rd-cover`, round 65 (Designer parity 2026-12-08, NOT PASS; Owner 2026-12-05): kit only, new tree `uikit/next/` only. Follow-up of rd-cover-r65-lists: the Fraunces row of M207 (Designer M204), added the way Lora and Inter were. Owner decision Q-39 (2026-12-08): one download of `fraunces-latin-wght-normal.woff2` and its OFL from jsdelivr's `@fontsource-variable/fraunces`. Owner decisions D8, D9, D10.11.

- [x] M207: Fraunces self-hosted in the new kit at 400 (SIL OFL 1.1 with its licence file, `LICENCES.md` row, Credits Typefaces row); the `More fonts` row `Fraunces` set in its own face (74 wide at 17 px; the serif fallback was ≈80.27)
- [x] `e2e/kit-next-cover-r65-lists.spec.ts` gains the Fraunces case; the kit's font-file and Credits pins follow
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Title%20font%20list` at 1440 × 900: `Fraunces` under `More fonts` in its own face
- **Done when:** `e2e/kit-next-cover-r65-lists.spec.ts` green (Fraunces 74 ±1 and loaded; Lora 36 ±1, Inter 37 ±1 unchanged); the cover font specs (font-file, font-adding, font-missing) green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
