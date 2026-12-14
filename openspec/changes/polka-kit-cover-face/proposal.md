## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-cover-face.md` (scope / Done when). UI ref: `uikit#/feature/cover-editor`.

### Scope out

- No door lines: `COVER_MODULES` lives in `scripts/check-polka-tree.mjs` (off limits, #1177); the lines go in the PR body.
- KC3 (CoverBar, FontList, FontButton), KC4 (Endpaper, BookSettings); no product caller.

### Delta / Risk

- One paint change: the safe frame's spine-side edge moves 3 mm inward (hinge 8 mm vs safe 5 mm); CV01's pin is renewed. Else unchanged.
