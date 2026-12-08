# rd-demo-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-widths
Status: done

## Scope

Redesign program stage `rd-demo`, item X13 (last; after X1–X12): the widths sweep of `#/demo` in the new kit, kit
only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.3 (the window's equality rule), 6 X13, 7 X13.
Owner decisions D8 (no interface size), D9, D10.11. Findings in files owned by other live lanes are listed in the PR
body, not fixed here.

- [x] New `e2e/kit-next-demo-widths.spec.ts`: at 1440 × 900, 1024 × 768, 880 × 900 and 390 × 844, each of the eleven
      places under the strip equals the demo's Full view at W × (H − 36), its landmarks 36 lower, ±0.5 px; the page
      does not scroll sideways; along y 18 only the strip is hit, at rest and with a modal question, the frame menu,
      a toast and the tray open (paint: the strip's pixels unchanged with the overlay open)
- [x] What the sweep finds is fixed in `uikit/next/src/demo/**` or listed in the PR body with its file and owner lane
- **Browser check:** `/uikit/next/#/demo?scenario=Spread` at 390 × 844 and 880 × 900: no sideways scroll, the
  strip stays whole over the product with the tray, a toast or the frame menu open.
- **Done when:** `e2e/kit-next-demo-widths.spec.ts` green; `e2e/kit-next-demo-*.spec.ts` and
  `e2e/kit-next-pages.spec.ts` green; the old kit untouched.
