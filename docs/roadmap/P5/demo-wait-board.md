# demo-wait-board

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-board
Status: done

## Scope

- [ ] Item L6 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md` §7 last row, §8 check 10,
      §9 L6): one new components-page section `A picture on its way` in `uikit/next/src/components-page/sections/`
      with the static specimens of mock-up `78`, drawn with the real components: a Whole-book cell waiting, arriving
      (`data-force="mid"`), there, on Black, the Cover cell; tiles waiting, mid, there, placed; the Books tile; a
      picture with no colour (`--table`, no shadow); a spread; the cover's front; the toast (the L4 toast object,
      static). No network wait, no timers.
- [ ] Count pins the new section moves in `e2e/kit-next-*` are updated in the same PR.
- [ ] New `e2e/kit-next-demo-wait-board.spec.ts` (1440 × 900): the section once; each specimen with the Spec's values
      (waiting slot `rgb(181, 158, 128)` and `data-pic="wait"`; mid opacity strictly between 0 and 1; placed tile
      0.38 + tick 14 px; no-colour tile `--table` with `box-shadow: none`; cover front `rgb(30, 37, 38)` with the
      title; toast 380 wide with its three texts); `background-image: none` on every ground; a paint check of the
      waiting cell ground and the toast; no sideways scroll at 1440 and 1280.
- [ ] Check 10: `git grep -n "pictureFade" e2e` lists only `e2e/fixtures/**` and `kit-next-demo-wait-*` specs.
- **Browser check:** `/uikit/next/` components page, section `A picture on its way`, at 1440 × 900.
