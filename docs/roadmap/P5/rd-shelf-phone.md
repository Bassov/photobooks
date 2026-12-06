# rd-shelf-phone

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-phone
Status: done

## Scope

Redesign program stage `rd-shelf`, item H3 (after H2 `rd-shelf-row`, #820): the phone and tablet forms of the personal site's shelf, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` and the demo it points to (`shelf/app.js` `decideMode`, `sizeRack`, the strip and pile branches of `layout`, `applyPoses`, `select`, the hand swap, `slideTo`, `keepInView`; `shelf/shelf.css` `.rack`, `.is-strip` and the phone queries; `shelf/index.html` the rack and the no-script line) and the Designer spec `rd-shelf` (§2 the `ps-` class rule and the box rule, §4, §5 scenario names, §6 SH10, §7 H3). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. The reader (H4), the long row (H6), the map (H7) and the sentences of one book and no books (H5) are other items with clean slots here.

- [ ] `shelf/site/shelf.ts` + `shelf.css`: the demo's form decision on the root's box (strip under 720 wide, pile under 1000 wide when the box is taller than 1.15 × its width, else the row), the strip (spines in thumb slots, the rack's height, the book in hand as an object of its own above the label with its swap, the thumb run along the row, keeping the chosen spine in view, the flick across the book in hand, `Run your thumb along the spines`), the pile (the book in hand on the others lying flat, ↑ ↓), every number unchanged; `ps-` classes under `.pk-site`, `@container pk-site` for the demo's window queries
- [ ] `hold: "noscript"`: the markup and the demo's no-script line, the scene not started
- [ ] Scenarios SH10 `Phone, 8 books` (390 × 844), SH12 `Phone on its side` (844 × 390), SH13 `Tablet upright, 8 books` (768 × 1024), SH19 `No script` in `shelf/scenarios/personal-site/`; a box that does not fit its frame is drawn scaled down to fit
- [ ] `e2e/kit-next-shelf-phone.spec.ts`
- **Browser check:** `/uikit/next/#/full/personal-site?scenario=Phone%2C%208%20books` at 390 × 844 with touch: Ruby faces you above its label `Ruby` and `Open`, eight spines stand in a strip under it with Ruby's raised, `Run your thumb along the spines` under the strip; a thumb run along the strip brings the spine under it to hand. `Tablet upright, 8 books` at 768 × 1024: the book in hand stands on a pile of the other seven
- **Done when:** `e2e/kit-next-shelf-phone.spec.ts` green: SH10 header, count, label, `Open`, rack, hint and footer at ±0.5 px of measure.json `demo-390`; SH12 and SH13 the same rects at ±0.5 px of the Studio demo measured at 844 × 390 and 768 × 1024 (the forms measure.json does not hold); SH19 the no-script line and no book; the books in the strip and the pile checked by paint; a thumb run on the strip changes the label; `kit-next-shelf-row`, `kit-next-shelf-book`, `kit-next-pages` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
