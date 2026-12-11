# demo-book-masters

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-masters
Status: done

## Scope

B6 of stage `rd-demo-book` (Designer Spec `rd-demo-book` 4 and 6; kit only, `uikit/next/src/masters`), stacked on B2
(`demo-book-flip`).

- [x] rd-masters' pages show the Thailand book: counts `A Default` `used on 53 spreads`, `B Chapter opener`
      `used on 1 spread`, the pager `7–8 / 110`, the running head's words the book's title.
- [x] `masters/demo/longBook.ts` builds from the sample book (Designer decision: `LONG_BOOK` is the book): pages
      101–102 (pictures 83 and 84) with their two files gone.
- [x] R2 in the scenarios: the running heads typed on master A in the masters' scenarios (`masters/demo/heads.ts`);
      the label's scenarios on pages 7–8 with `06.webp` gone and 05 taken out (`1 missing, 1 empty`).
- [ ] The 27 `e2e/kit-next-masters-*.spec.ts` keep their checks with the book's values.
- **Browser check:** `#/full/masters-row` reads `used on 53 spreads`; `#/full/missing-files` `Three digits` shows
  pages 101–102 with `2 missing`.
