# rd-book-paper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-paper
Status: done

## Scope

Redesign program stage `rd-book`, item B1 (Owner 2026-12-05): the book's paper on the table in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` and the Designer spec `rd-book` (§1, §2 tree, §3 rows SpreadPaper and SpreadOnTable, §4, §5, §6 B1, §7 B1). Owner decisions D8 (no interface size), D9 and D10. Uses rd-frame's `EditorFrame`, `TopBar`, `SpreadBar` and sample book read-only.

- [x] `uikit/next/src/book/demo/book.ts` (the sample book's pages 7–8) and `book/demo/layouts.ts` (the ten layouts of the Layouts sheet, `layoutsFor`)
- [x] `SpreadPaper` (paper, gutter, slots `photo` / `empty`; `missing` comes with B13) and `SpreadOnTable` (the spread placed on the table as the Studio's canvas places it)
- [x] Scenarios as files `book/scenarios/<slug>/<nn>-<item>.ts` collected by `book/scenarios.ts` (`import.meta.glob`, ordered by `nn`, `hasScenarios`); `pages/rd-book.ts` written once with the eight features of spec §5, built from their scenario files; scenario PW01 `Spread`
- [x] `e2e/kit-next-book-paper.spec.ts`
- **Browser check:** `/uikit/next/#/full/pasteboard-workspace?scenario=Spread` at 1440 × 900: pages 7–8 on the table above the bar, four photos and an empty frame; `#/screen/book` lists eight features
- **Done when:** `e2e/kit-next-book-paper.spec.ts` green on `#/full/pasteboard-workspace?scenario=Spread` at 1440 × 900: paper 1384 × 519 at x 28, y 133 (77 under the table's top), `--page`, radius 2, `--shadow-lifted`; the gutter's gradient; the ten layouts' frames by `layoutsFor` as the Studio's `04-layouts.js`; a slot of each kind PW01 holds with its values (photo filling its frame; empty `#eef0ec` / inset ink 18 % / `Drop a photo`; the missing kind is B13's, spec §7); the manifest lists 8 features; the spread checked by paint once; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green (the index's rd-book count 4 → 8); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
