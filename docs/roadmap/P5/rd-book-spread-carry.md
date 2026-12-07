# rd-book-spread-carry

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-spread-carry
Status: done

## Scope

Redesign program stage `rd-book`, item B7 (Owner 2026-12-05): a spread carried by its label row in the whole book, in the new kit only (`uikit/next/`). Design: the Studio hand-off `rd-book` 4.7 _Carried_ and 4.3 (the line), and the Designer spec `rd-book` (§3 `FlatplanCell` lifted / source, `InsertLine`; §4.3; §6 B7; §7 B7: WB06). The label row stays rd-cover-3's (notes group, count box, right end). Owner decisions D8 (no interface size), D9, D10 (D10.11: ordinary behaviour is decided here). `pages/rd-book.ts` is not edited (WB06 turns built through its glob).

- [ ] A spread's label row (not its `Shuffle` / "…") carries the spread after 4 px: in hand its paper has `--shadow-lifted`, 1.03 of its size, turned −0.6°; its own place stays at 32 % with no shadow; the hover row is away meanwhile
- [ ] The line of 4.3 with no word shows where it lands (the cells beside it 5 px aside); no line beside the cover or the endpapers' outer sides, nor beside the spread's own place
- [ ] A drop on a line reorders the spreads (one step, the toast `Pages 19–20 moved before 9–10` with `Undo`); a drop on nothing or Esc flies the paper back in 240 ms and changes nothing
- [ ] Scenario WB06 `Spread carried` (`spread-list-panel`): pages 19–20 held over the gap between 7–8 and 9–10
- **Browser check:** `e2e/kit-next-book-spread-carry.spec.ts` on `#/full/spread-list-panel?scenario=Spread carried` at 1440 × 900: the lifted paper and the 32 % place by paint, the line without a word, no line at the forbidden places, a real drag and a drop reorder with one Undo; `kit-next-book-drop-places` and `kit-next-book-carry` stay green
