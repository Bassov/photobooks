# rd-cover-screen

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-screen
Status: done

## Scope

Redesign program stage `rd-cover`, item C2 (Owner 2026-12-05): the Cover screen in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.1) and the Designer spec `rd-cover` (§2 tree, §3 `CoverSet`, `TableNote`, spine text, §4.0, §4.1 and its table, §4.7 the kit's shops, §6 C2, §7 C2), with the addenda `rd-cover-1`, `-2`, `-3` (later items' slots). Owner decisions D8 (no interface size), D9, D10. After C1 `rd-cover-face` and R1 `EditorFrame`.

- [ ] `cover/demo/shops.ts` (Generic, Lulu Photo book, Saal Digital Photo Book, `Your own` Generic copy; numbers copied) and `cover/demo/spine.ts` (the shop's spine rule, the page count held in the shop's range, one decimal; the note's words)
- [ ] `cover/CoverSet/` (back, spine, front 10 px apart on `--shadow-lifted`, sized and placed by the rule of 4.1; the safe frames at the shop's margin; the spine's text) and `cover/TableNote/` (the spine's note and its tick, 14 px under the paper)
- [ ] the `cover` view: opens from the whole book's Cover and Back cover cells (click, Enter on the focused paper), `Whole book` returns; the FlatplanCell hook, no rd-book demo change
- [ ] scenarios CV01 `Cover`, CV04 `120 pages`, CV20 `Window 1024`, CV21 `Short window`
- [ ] `e2e/kit-next-cover-screen.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Cover` at 1440 × 900: back, spine and front 499 high at y 125, the back at x 29, the spine 31.39 wide with `OAHU, FEBRUARY 2026` reading down at 17.3 px, dashed cyan safe frames, `Spine 13.2 mm for 26 pages` 14 px under the spine; `Whole book` returns to the whole book, a click on its Cover cell opens the screen again
- **Done when:** `e2e/kit-next-cover-screen.spec.ts` green (the 4.1 table at its five rows, sizes ≤ 0.5 px; face shadows; safe frames; the note's text and place; spine type sizes; one paint check of the faces; open by a click and by Enter on the Cover and Back cover cells, `Whole book` returns); every other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
