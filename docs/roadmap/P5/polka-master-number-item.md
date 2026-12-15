# polka-master-number-item

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-number-item
Status: done

P30c (Spec `rd-prod-w4` §4, lane `masters-core`, after P30b and w3 P27a): a master's page number can be hidden, reset and copied onto a spread as a live `{page}` text frame. Engine prep, no caller and no UI (P31/P33 wire it).

## Scope

- [x] `src/core/parentSpreads.ts`: `hideParentItem` and `resetParentItem` accept a page-number item's id (`<parentId>-pn-l|r`).
- [x] `src/core/pageNumbers.ts`: `spreadFolios` draws no folio whose id the spread hides or has copied.
- [x] `overrideParentFrame` on a page-number item makes the spread's copy: a text frame at the folio's box and alignment, caption style, content the live template `{page}`; a folio on no page of the spread leaves the book.
- [x] `src/core/text/resolveText.ts`: `{page}` = the number of the page the frame's middle stands on, in the book's page-number format (start, decimal / roman).
- [x] Proposal check (stop rule): a test proves whether the copy prints equal to the folio it replaces (≤0.1 mm, same glyphs) through the PDF text path; if not, ship only Hide and Reset and say so in the PR body.
- [x] Tests: C5 (hidden page number absent from `spreadFolios` and the PDF; Reset brings it back), C6 (copied number on page 7 resolves `7`, then `8` after a spread is inserted before it), books without hidden / copied page numbers byte-identical.
- Nothing added for the folio place (w5 §4: the master keeps only its switch). Site painter off limits (#1201): a gap there is a follow-up, not an edit.
- **Browser check:** N/A (engine prep, no caller until P31/P33).

## Done when

C5, C6 and the byte-identical test green; the equal-print result stated with numbers in the PR body; typecheck, unit, deps, knip green; stryker-diff on the changed core files holds its threshold.

## Done

Copy ships: in the PDF it sets the same glyph, font subset and size as the folio, origin Δ 0 mm (x) / 3e-14 mm (y) for outer, centre and inner (`paintPdf.folioCopy.test.ts`). C6 as built: a spread adds two pages, so the copy reads what the folio of its page reads (left 6 → 8, right 7 → 9).
