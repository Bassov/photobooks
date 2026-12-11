# demo-book-flip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-flip
Status: done

## Scope

B2 of stage `rd-demo-book` (Designer Spec `rd-demo-book` 1.4 and 6; kit only, `uikit/next/src`). Stacks on B1
`demo-book-data`; B2–B11 reach main as one train, so the whole e2e suite waits for B11.

- [x] The kit's hand tables of the sample book derive from the `sample/` module (`Thailand, summer 2026`, 110 pages,
      55 spreads, 91 photographs, 88 placed): `frame/demo/sampleBook.ts`, `book/demo/book.ts`, `book/demo/paper.ts`,
      `design/demo/spreads.ts`, `design/demo/inspector.ts`, `masters/demo/masters.ts`, `cover/demo/cover.ts`,
      `start/demo/library.ts`, `finish/demo/words.ts`.
- [x] `Spread.ground` (drawn by `SpreadPaper` as `--page` with `paperTone`'s type), `Spread.captions` (drawn when no
      captions are given), Caption text frames on the paper, every picture spread `Custom, N frames` by its own
      `~designed` layout, `bookOf` past 110 pages, master A without running heads.
- [x] Unit tests of the touched folders.
- **Browser check:** `#/demo` and the stage pages show the Thailand book (title, `110 pages`, pages 7–8: 05 and 06).
