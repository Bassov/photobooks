# rd-finish-grow

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-grow
Status: done

## Scope

Redesign program stage `rd-finish`, item N4 (Owner 2026-12-05): the Finish sheet's growth in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.1 and the Designer spec `rd-finish` (§4.1 the growth table, §5 finish-sheet FS02–FS05, §6 N4, §7 N4), numbers from `out/measure.json`. Owner decisions D8 (no interface size), D9 and D10 (D10.11: scrolling inside and folding to one column are ordinary behaviour). Uploads (N6) and the Finish button (N7) are later items.

- [ ] `FinishSheet` watches the frame's box and the right side's content (one `ResizeObserver`) and sets the height `clamp(min(620, room), content, room)` with `top = max(16, H / 2 − 310)`, `room = H − top − 16`, and the form (`data-form`: `alone` under 912 wide or 400 tall, `narrow` under 1072, else `full`); the first frame stands on the static CSS
- [ ] The height moves in 240 ms (`--t-move`, `--ease-out`), at once under reduced motion; the right side is `overflow: hidden` while it moves, then scrolls as one (title included, `overscroll-behavior: contain`, the thin scroll bar) and takes focus (`tabindex="0"`, the ring inside) only while it scrolls; the cross does not scroll and has `--surface` under it
- [ ] Scenarios FS02 Grows down, FS03 Short window (1440 × 560), FS04 Window 1024 (1024 × 768), FS05 No book's side (880 × 700); `e2e/kit-next-finish-grow.spec.ts`
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=Grows%20down` at 1440 × 900: the sheet 200, 140, 1040 × 676.94, the book 250, 314.75; `Short window`: the sheet 1040 × 528 in the 560 tall window, the right side scrolls and takes Tab; `No book's side`: 640 wide, no book
- **Done when:** `e2e/kit-next-finish-grow.spec.ts` green: the rows of spec 4.1 that the merged cards draw (sheet box, seen of all, form; at 640 × 700 the box only), the 240 ms move and none under reduced motion, `--surface` under the cross, the right side focusable only while it scrolls, sizes ≤ 0.5 px from `measure.json`, one paint check of the cross's ground over scrolled content; the other `e2e/kit-next-finish-*.spec.ts` and `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
