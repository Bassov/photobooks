# rd-book-missing-frames

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-missing-frames
Status: done

## Scope

Redesign program stage `rd-book`, item B13 (Owner 2026-12-05): missing files in the book in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.8 (`02h`, `33` rows 1 and 2) and the Designer spec `rd-book` (§3 `SpreadPaper` `Slot` `missing`, §4.8, §5 MF01 and MF06, §6 B13, §7 B13), with rd-cover-3 3.3 and its B13 lines (the warning right after the page numbers, before the quiet count). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). The review (`MissingReview`) is B14; B21 and C22 are not built here. `pages/rd-book.ts` is not edited (the feature is built through its glob).

- [x] `book/SpreadPaper/`: the `missing` slot: `rgb(238,240,236)`, inset 1 px ink 18 %, the ink triangle centred, 18 px on a spread and 11 px in the whole book, no words
- [x] `book/FlatplanCell/`, `book/Flatplan/`: the label's warning `1 missing` with the 11 px triangle (4 px before its word, ink), in the notes group right after the page numbers and before the quiet count, 12 px each; the cell's name reads it
- [x] `book/demo/`: photos whose files are missing (rd-frame's two, `SAMPLE_MISSING`), the tray's tiles from the same book, the opening toast (triangle, `2 photos are not in 2026-02 Oahu` / `Their frames are empty until the files are found.`, `Review`; Review closes it, the review is B14's)
- [x] A selected missing photo: the 2 px ink ring and the photo bar with `Replace` and `Remove` only (`PhotoBar` gains a `missing` prop, ≤10 lines); nothing to move
- [x] Scenarios MF01 `Book opens, two files gone` and MF06 `Missing photo on a spread, selected` (`book/scenarios/missing-files/`)
- [x] `e2e/kit-next-book-missing-frames.spec.ts`; pins moved: `e2e/kit-next-book-paper.spec.ts` (Missing files built), `e2e/kit-next-pages.spec.ts` (the not-built example is now `parent-spreads`)
- **Browser check:** `/uikit/next/#/full/missing-files?scenario=Book%20opens%2C%20two%20files%20gone` at 1440 × 900: pages 1–2 and 5–6 show the triangle frame and `1–2 ▲ 1 missing`; the toast with `Review`; the tray's two missing tiles; MF06: the missing frame on pages 1–2 ringed, its bar `Replace` `Remove`
- **Done when:** `e2e/kit-next-book-missing-frames.spec.ts` green at 1440 × 900: the slot's colour, inset and triangle at both sizes (≤ 0.5 px, colours exact) and painted (clipped screenshot pixels); the label's text, 11 px triangle and order (numbers → warning → count); the toast's words and `Review`; two buttons on the selected missing photo; the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
