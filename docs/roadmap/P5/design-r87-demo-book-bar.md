# design-r87-demo-book-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r87-demo-book-bar
Status: done

Round 87 of the redesign program (phase K, kit-only), from Designer parity rd-demo-book p1 (2026-12-13, NOT PASS).
Kit-only, new tree (`uikit/next/src`); no old-kit edits.

## Scope

- [ ] M262: the bar under a spread with no photo frame (pages 1–2, 109–110) equals the Studio's `68` / `69`: the
      pager, a rule, `Shuffle` off, a rule, `All layouts`; no empty layouts box and no third rule.
- [ ] M263: the `book-making` page note carries hand-off 4.9's line: the sample book was chosen and laid out by hand
      in the studio, the making is played over it.
- [ ] M265: `pasteboard-workspace` `Spread`, `Layouts open` and `crop-in-frame` `Photo selected`, `Photo moved`
      open on R1 (hand-off 3: the sample book as it is; crop-in-frame selects 06, Zoom from 100); the pins of the
      existing specs that named the old `Hero + grid` start move with them.
- **Done when:** the bar on 1–2 and 109–110 matches the mock-up boxes within 0.5 px (same children, widths,
  texts); `book-making` shows the 4.9 note; the named scenarios open on R1 with scenario counts unchanged; the new
  checks live in `e2e/kit-next-demo-book-r87-bar.spec.ts`.
- **Browser check:** `/uikit/next/#/full/pasteboard-workspace?scenario=Spread`, turn to 1–2 and 109–110 (bar),
  `#/feature/book-making` (note), `#/full/crop-in-frame` (06 selected, `88 of 91 placed`).
