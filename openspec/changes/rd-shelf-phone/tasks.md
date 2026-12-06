## Implementation

- [x] 1. `shelf.ts`: `decideMode` on the root's box, `sizeRack`, the strip and pile branches of `layout` and `applyPoses`, the rack and hand stages in the markup
- [x] 2. `shelf.ts`: the strip's hand objects and swap (`handOf`, `swapHand`, `arrive`, `dropHand`), `scrollFor` / `keepInView`, `slideTo`, the flick, the strip's hit areas, wave and keys; the pile's ↑ ↓
- [x] 3. `shelf.css`: `.ps-rack`, `.ps-rack-hint`, `.is-strip` rules, the 719 × 700 label rule, reduced motion, `.ps-nojs`
- [x] 4. `hold: "noscript"` (shelf.ts, `SiteMount` type)
- [x] 5. `scenarios/boxed.tsx` and the SH10, SH12, SH13, SH19 scenario files
- [x] 6. `e2e/kit-next-shelf-phone.spec.ts`: SH10 / SH12 / SH13 rects, paint of the strip and the pile, the thumb run, SH19

## Manual test scenarios

1. `#/full/personal-site?scenario=Phone%2C%208%20books` at 390 × 844 with touch: run a finger along the strip; the book above and its label follow the spine under it. OK: run from Ruby to the fourth spine, in hand "Dublin, on foot", label and `aria-current` follow.
2. Same page: flick across Ruby to the left; the next book comes to hand. OK: CDP touch flick 120 px left on the book in hand, "Dublin, on foot" → "Japan, in the rain".
3. `Tablet upright, 8 books` at 768 × 1024: tap a book in the pile; it comes up to the top. OK: tap on the sixth hit, "Ruby" → "October" in hand.
4. `No script`: only the header, footer and the no-script line. OK: the line is shown, no `.ps-b3d` in the page.
