# demo-book-design

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-design
Status: done

Item B5 of stage `rd-demo-book` (Designer Spec `shared/design/rd-demo-book/spec.md`, hand-off `rd-demo-book.md`, Q-42). Kit only, new tree (`uikit/next/src`). Stacks on B1 `demo-book-data` and B2 `demo-book-flip`.

## Scope

- [x] rd-design's pages (designed-spread, text-frames, frame-selection-handles, frame-context-menu, layout-grids-\*, photos-in-design, inspector) show the Thailand book: pages 7–8 with 05 and 06, the guides on 06's edges (Spec 4, Designer decision)
- [x] Scenarios that need more than the spread's two frames draw them (rule R2): `s2` (88), `tall` (90), the empty `hand-1` and the Title on page 8; sample words are the spread's `note`; no `salt-water` photo in `uikit/next/src/design`
- [x] The 34 `e2e/kit-next-design-*.spec.ts` keep their checks and take the book's values; each left red is named in the PR with its reason
- **Browser check:** `e2e/kit-next-design-*.spec.ts` (34 specs, 1440 × 900)
