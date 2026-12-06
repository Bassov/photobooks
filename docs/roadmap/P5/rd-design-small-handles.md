# rd-design-small-handles

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-small-handles
Status: done

## Scope

Redesign program stage `rd-design`, item D24 (Owner 2026-12-05): a small frame selected in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters-1` (board `53`) and the Designer spec `rd-masters-1` (§3.1–3.3 the three handle sets and their places, §4.1 when the set is taken, §4.2 what the pointer meets, §5 FH16, FH17 and the two page notes, §6 D24 and D4 check lines, §7 D24 and D4). It replaces rd-design-1 4.1's hit-square decision and its D3 check (withdrawn). Owner decisions D8 (no interface size), D9, D10.11. Not here: the card `152-small-frame` (D25), `LockMark`, `GroupBox`, `TextFrame`, `turnCorner`, masters.

- [ ] `demo/selection.ts`: `SMALL`, `HandleMode`, `HandleAt`, `HANDLE_SETS`, `handleSet(w, h)` (a side is long at 48 px or more); `SMALL_SIDE`, `HIT_HALF`, `handleHits`, `HandleHit` go
- [ ] `Handles`: the set by the box on the screen or a held `set?`; `data-handles`; `sides` and `corners` 6.5 px outside the line; every hit 15 × 15 on its handle, the body free
- [ ] A sizing drag holds the set it began with; on release the box's own set shows (`useDrag` → `DesignSurface` → `Handles`)
- [ ] Scenarios FH16 `Small frame, four corners` and FH17 `One short side` (`16-small-frames.ts`); nn 16 leaves `01-select.ts`; the page's `what` and `edges` notes
- [ ] `e2e/kit-next-design-small-frames.spec.ts`; the `rd-design-1 D3: the smallest frame` block of `kit-next-design-select.spec.ts` goes; `kit-next-design-move-size.spec.ts` opens the renamed scenario
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Small frame, four corners` at 1440 × 900: a 9.4 px frame with four handles outside its corners; `One short side`: four handles outside the middles of the sides; Ctrl + until the photo is 48 px tall: eight on the line; Ctrl 0: four again. On `Frame selected`, drag `se` until the hero is tiny: eight while held, four corners after release.
- **Done when:** `e2e/kit-next-design-small-frames.spec.ts` green at 1440 × 900 for every §6 D24 check line and D4's hold-during-drag line (≤ 0.5 px, colours exact, the body by `elementFromPoint`); `SMALL_SIDE`, `handleHits`, `HandleHit` removed with no dead imports; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
