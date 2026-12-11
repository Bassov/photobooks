# demo-book-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-site
Status: done

## Scope

Item B9 of stage `rd-demo-book` (Designer Spec `rd-demo-book` 4 `Site`, 5 checks 6 and 7, 6 B9; hand-off
`rd-demo-book` 3). Kit only, new tree (`uikit/next/src/shelf/**`); stacks on `fix/demo-talk` (#1054) and the B2–B11
train (#1049).

- [ ] The site's hero (`sets.hero()`) is the sample book `Thailand, summer 2026` from `sample/`: its 55 spreads each
      drawn from the kit's paper through `siteSpreadOf` (frames, ground, captions, text frames, shown page numbers),
      cover `72` (design A, picture 91); no engine plan of its photographs.
- [ ] The scenarios `A spread made in Design` (site-lightbox RD16, site-preview-mode PV06) read the R2 state:
      the book with pages 7–8 after a visit to Design.
- [ ] The reader's zoom asks the open pages' pictures at 3840 where the file is there (Spec 2).
- [ ] The shelf hero-photo assertion in `shelf/demo/designed.test.ts` holds strictly (every printed photo in the
      library at the host's four widths).
- [ ] Spec checks 6 (the reader's spread `-1600`, zoom `-3840`) and 7 (7–8 by the table of Spec 4, 107–108 Black,
      109–110 no picture) in `e2e/kit-next-demo-book-site.spec.ts`; every `e2e/kit-next-shelf-*.spec.ts` keeps its
      checks, only the book's values change.
- **Browser check:** `#/full/site-preview-mode?scenario=Spread%202`: the reader shows Thailand pages 3–4 / 110; turn to
  7–8, `+` zooms and the pictures sharpen; End, Left: 109–110 text only.

## Done when

Typecheck and kit unit tests green (incl. `shelf/**/*.test.ts`); the shelf specs pass locally against the Thailand
book; checks 6, 7 hold.
