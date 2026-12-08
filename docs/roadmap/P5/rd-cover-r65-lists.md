# rd-cover-r65-lists

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r65-lists
Status: done

## Scope

Redesign program stage `rd-cover`, round 65 (Designer parity 2026-12-08, NOT PASS; Owner 2026-12-05): kit only, new tree `uikit/next/` only. Musts M207 (Designer M204) and M208 (Designer M205). Design: Studio hand-offs `rd-cover`, `rd-cover-1`, `rd-cover-2`; mock-ups `11`, `11e`–`11h` (Title font list) and `36` (Page size list). Owner decisions D8, D9, D10.11. The Fraunces row of M207 is not in this item: the kit has no Fraunces file yet, it waits for one (orchestrator decision 2026-12-08).

- [x] M207: Lora and Inter self-hosted in the new kit at 400 (files copied from the repo's `public/fonts/`, SIL OFL 1.1 with their licence files, `LICENCES.md` rows and Credits Typefaces rows); the `More fonts` rows `Lora` and `Inter` set in their own faces (36 and 37 wide at 17 px)
- [x] M208: Book settings' Page size measures at weight 400 (`14.8 × 10.5 cm` 76, `29.7 × 21 cm` 67 wide)
- [x] `e2e/kit-next-cover-r65-lists.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Title%20font%20list` at 1440 × 900: `Lora` and `Inter` under `More fonts` in their own faces; `/uikit/next/#/full/book-settings?scenario=Page%20size%20list`: the measures at the right at weight 400
- **Done when:** `e2e/kit-next-cover-r65-lists.spec.ts` green (Lora 36 ±1, Inter 37 ±1, both loaded; measures 400, 76 ±1 and 67 ±1); the cover font specs (font-file, font-adding, font-missing) green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
