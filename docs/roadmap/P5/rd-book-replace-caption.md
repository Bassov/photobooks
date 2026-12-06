# rd-book-replace-caption

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-replace-caption
Status: done

## Scope

Redesign program stage `rd-book`, item B9 (Owner 2026-12-05): Replace through the tray and the caption of a photo in Arrange in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.5, `03e`, `03f`) and the Designer spec `rd-book` (§3 row CaptionField, §6 B9, §7 B9). Owner decisions D8 (no interface size), D9 and D10. Uses rd-frame's `PhotoBar` toggles, `Table` status line, `TopBar` history and `ToastRegion`; edits the frame's `Tray` only for the choose mode (hand-off 4.5).

- [ ] Replace: on at rd-frame's 24 % tint, the status line `Click a photo in the tray for this frame. Esc keeps this one`; the tray (now in the book's frame) is where the click goes: a tile under the pointer lifts 3 px in 120 ms and shows no cross; the click puts its photo in the frame (the old one back to the tray), a placed tile swaps, Replace goes off, the photo stays selected; one step of Undo; Esc keeps this one
- [ ] `book/CaptionField/` (`.tsx`, `.css`): the caption typed in place, 13 / 1.35 interface face, ink on `--page`, padding 4 8, radius 4, 1 px ink + `--shadow-object`, 9 px under the photo, its box 8 px left of it; grows with its text up to the photo's width + 16, then scrolls inside; Enter or a click elsewhere keeps it, Esc leaves the old one, an empty field removes the caption (toast `Caption removed` `Undo`); no room under the photo: toast `No room for a caption in this layout. Try Shuffle.`
- [ ] The caption at rest in the book's own type (`SpreadPaper`, engine.css `.pb-caption`), its first letter under the photo's left edge; a double click on it edits it
- [ ] Scenarios DP08 `Replace` (`03e`), PW02 `Caption typed` (`03f`), PW03 `Caption at rest` as files under `book/scenarios/`
- [ ] `e2e/kit-next-book-replace-caption.spec.ts`
- **Browser check:** `/uikit/next/#/full/drag-place-replace?scenario=Replace` at 1440 × 900: the hero photo of pages 7–8 with Replace on; a tile lifts under the pointer, a click puts it in the frame and Replace goes off. `#/full/pasteboard-workspace?scenario=Caption%20typed`: the field under the tall photo; Enter keeps the caption, at rest in the book's type
- **Done when:** `e2e/kit-next-book-replace-caption.spec.ts` green on `#/full/drag-place-replace` (DP08) and `#/full/pasteboard-workspace` (PW02, PW03) at 1440 × 900: Replace on 24 % tint (checked by paint), tile lift 3 px without a cross, a click places and switches Replace off, a placed tile swaps; caption field box 164.75 × 25.55 at (1067.88, 616.52) in `03f` (checked by paint), Enter, Esc, empty → toast with `Undo`; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
