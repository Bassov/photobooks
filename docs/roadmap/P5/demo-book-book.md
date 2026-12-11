# demo-book-book

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-book
Status: done

Item B4 of stage `rd-demo-book` (Designer Spec `shared/design/rd-demo-book/spec.md` 4, 5 and 6 B4; hand-off `rd-demo-book.md`, Q-42). Kit only, new tree (`uikit/next/src`); stacks on `demo-book-flip` (B2). rd-book's pages show the sample book `Thailand, summer 2026`.

## Scope

- [ ] rd-book's pages (book-making, spread-list-panel, pasteboard-workspace, crop-in-frame, drag-place-replace, layouts-shuffle, missing-files) on the Thailand book: the whole book's cells ask the sample's pictures at 640 and load lazily; Arrange's captions start from the spread's own; a spread with no master (109–110) draws no page numbers; a spread with no photo frame has no layout tile and Shuffle off
- [ ] Checks 3 and 4 of Spec 5 in `e2e/kit-next-demo-book-book.spec.ts`: 62 page numbers shown and none on the eight hidden pages, the title frame, the five frames of 109–110 and the seven captions at the table's size, the White and Black grounds; every picture spread `Custom, N frames`, Shuffle off on 1–2 and 109–110
- [ ] The `e2e/kit-next-book-*` specs take the book's values (Spec 4, rules R1, R2, R3); a spec left red names the item that owns it in the PR body
- **Browser check:** `e2e/kit-next-demo-book-book.spec.ts` and `e2e/kit-next-book-*.spec.ts` on `#/full/<slug>`
