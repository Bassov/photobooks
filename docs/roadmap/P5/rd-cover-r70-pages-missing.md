# rd-cover-r70-pages-missing

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r70-pages-missing
Status: done

## Scope

Redesign program stage `rd-cover`, round 70 (Designer parity p2 2026-12-08, NOT PASS; Owner 2026-12-05): kit only, new tree `uikit/next/` only. Musts M230 and M231. Design: Studio hand-offs `rd-cover`, `rd-cover-1`, `rd-cover-2`, `rd-cover-3`; mock-ups `12`, `12b`, `36` (Pages note) and board `42` 1.2 (Cover cell, photo file missing). Owner decisions D8, D9, D10.11.

- [x] M230: Book settings' Pages note draws its range with the digit dash (`ui/NumRange`): `20–120, in twos` 85.28 wide, `24–240, in twos` 88.28 wide; every other number range the cover tree draws checked and listed in the PR body
- [x] M231: cover-editor scenario `Whole book: cover photo missing` (whole book, cover photo file missing): Cover cell `Cover` 31 wide, triangle 11 × 11 at +43, `missing` 40 wide at +58
- [x] `e2e/kit-next-cover-r70-pages-missing.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-settings` at 1440 × 900: the Pages note `20–120, in twos` with the digit dash; `/uikit/next/#/full/cover-editor?scenario=Whole%20book%3A%20cover%20photo%20missing`: the Cover cell reads `Cover ▲ missing`
- **Done when:** `e2e/kit-next-cover-r70-pages-missing.spec.ts` green (notes 85.28 ±0.5 and 88.28 ±0.5; scenario listed; `Cover` 31 ±1, triangle 11 × 11 at +43 ±1, `missing` 40 ±1 at +58 ±1); every changed `kit-next-cover-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
