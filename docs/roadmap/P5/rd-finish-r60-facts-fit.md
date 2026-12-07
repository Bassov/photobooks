# rd-finish-r60-facts-fit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-r60-facts-fit
Status: done

## Scope

- [ ] Round 60 of `rd-finish` (Designer parity p3 2026-12-07, NOT PASS), kit only, `uikit/next/` only. M196: the facts line under the book (`.pk-finish-book-facts` in `finish/BookSide/BookSide.css`) when it does not fit its side: it keeps 16 clear to each edge of the side, the last fact (the shop's name) is cut with an ellipsis and carries the whole name as its tooltip only when cut (the settings `CutText`, reused unedited), and the book never moves or changes size for the line (`.pk-finish-book-box` and its child: one `minmax(0, 1fr)` column in every form). Now: 0 clear at window 912, 8 at 928; a long shop name at 1440 moves the book x 50 → 0 and runs past the side; at 1024 the book grows to 300.
- Lanes: `uikit/next/src/finish/**` and the finish e2e specs; `ui/**`, `settings/**`, `frame/**`, `cover/**` are not edited.
- **Done when:** a new scenario `Long shop name` on `finish-sheet` (a ~314 px shop name); `e2e/kit-next-finish-r60.spec.ts` pins at 1440 × 900 and 912 × 768 in `Long shop name`: the book at x 50 in its side and the default scenario's size, the line 16 (±0.5) clear to each side edge, the last span `text-overflow: ellipsis`, cut, with the full name as tooltip (and painted: the book's both edges are the book, the side's last 16 px are not the name); the default scenario at 1440, 1024, 944 keeps its book box and its line's text (≤ 0.5 px), the name whole with no tooltip; at 912 the default line stands 16 / 16. Every `kit-next-finish-*` spec and the finish rows of `kit-next-widths` stay green.
- **Browser check:** `/uikit/next/#/full/finish-sheet?scenario=Long%20shop%20name`: the book at its place, the shop's name ends in `…` 16 before the side's edge; resting on it shows the whole name.
