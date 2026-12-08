# rd-masters-r75-master-return

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r75-master-return
Status: done

## Scope

- [ ] M238 (Designer parity rd-masters p3, round 75; hand-off 4.4, Spec 4.4): on `master-items` a master opened
      from the Spread panel's `Edit master` is the book's own state, as when opened from a tag. On
      `The list, a row under the pointer`: `Edit master` → name `Base`, `Show on this master` off → `Done`: the
      spread's Master select reads `A Base`; after `Whole book` the row reads `A Base` with 0 `#` chips and the tag
      menu `A Base`. The band's `Changes appear on 11 spreads` counts the book's spreads. Kit only
      (`uikit/next/src/masters/**`).
- [ ] M239: back from a master opened from a tag (`Done`, Esc, by keyboard) the whole book keeps its grid scroll and
      the tag has focus, in view: `missing-files` / `Three digits` pages 109–110 (scroll 977 stays 977) and the sample
      book at 1440 × 600, pages 25–26 (scroll 75 stays 75). `Whole book` from a master opened from a spread keeps its
      behaviour (no focus).
- [ ] M240: the master's table (`role="application"`) is named `Master A` (the open master's letter), not
      `Spread, pages Master A`.
- [ ] Done when: `e2e/kit-next-masters-r75-master-return.spec.ts` (M238 sequence; M239 both cases with `Done`, Esc
      and keyboard: scroll ±1 px, tag focused, `elementsFromPoint` at its centre hits the tag; M240 on every scenario
      with a master open) and the existing masters and missing-files specs are green; the PR body lists every master
      opener as fixed or left out with a reason.
- **Browser check:** kit `#/full/master-items?scenario=The list, a row under the pointer` at 1440 × 900,
  `#/full/missing-files?scenario=Three digits, narrow cell` at 1280 × 800, `#/full/master-tag` at 1440 × 600.
