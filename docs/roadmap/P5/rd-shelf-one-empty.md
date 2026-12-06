# rd-shelf-one-empty

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-one-empty
Status: done

## Scope

Redesign program stage `rd-shelf`, item H5 (after H3 `rd-shelf-phone`, #835, and H4 `rd-shelf-reader`, #832): one book, no books, a lost link and a photo that did not load on the personal site, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` 4.1 and 4.6 (`54`, `54b`, `58` fig 8; shelf-kit.css `.app.sk-one .label`, `.sk-b-empty`; `54b-shelf-one-phone.js`, the demo's `?phone=pile`) and the Designer spec `rd-shelf` (§2 the `ps-` class rule and the box rule, §4.1, §4.6 with both Designer decisions, §5 scenario names, §6 SH02, SH09, SH17, SH18, RD08, RD15, §7 H5). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. The pages' notes, widths and the index's picture are H11's.

- [ ] `shelf/site/shelf.ts` + `shelf.css`: one book on an upright phone takes the pile's form with nothing under it, no strip and no hint line, the label 100 px above the footer (`.is-one`); a shelf with no books is its header without a count, its footer and `No books on this shelf yet.` where the no-script line stands, no row, label or map; a link to a book not on the shelf brings the newest to hand and says `That book is not on this shelf any more` through the site's message
- [ ] `shelf/site/engine.ts`: a photo that fails to load leaves its frame in the empty-frame look (`.ps-pb-slot.is-empty`, the image removed); a cover whose photo fails is drawn in the book's colour; nothing is said or asked again
- [ ] Scenarios SH02 `1 book`, SH09 `Phone, 1 book` (390 × 844), SH17 `Book not on the shelf`, SH18 `No books` in `shelf/scenarios/personal-site/`; RD08 `End card, the only book`, RD15 `A photo that did not load` (a photo's files gone, `Site` `lost`) in `shelf/scenarios/site-lightbox/`
- [ ] `e2e/kit-next-shelf-one-empty.spec.ts`
- **Browser check:** `/uikit/next/#/full/personal-site?scenario=Phone%2C%201%20book` at 390 × 844: Ruby stands alone above its label, no strip of spines, the label 100 px above the footer. `No books`: the header, the line `No books on this shelf yet.` and the footer, no count. `Book not on the shelf`: Ruby in hand and the message at the foot. `site-lightbox` `A photo that did not load`: the left page's frame is the table's ground with a fine line inside its edge
- **Done when:** `e2e/kit-next-shelf-one-empty.spec.ts` green: SH02 and SH09 header, count, label, `Open`, book and footer at ±0.5 px of measure.json `54-shelf-one` and `54b-shelf-one-phone` (label box bottom 693, footer 793 at 390 × 844), SH09 with no strip; SH17 the newest in hand and the 272 × 33 message; SH18 the line and no count; RD08 `Close the book` only; RD15 the failed photo's frame checked by paint (clipped screenshot pixels); the other `kit-next-shelf-*` specs and `kit-next-pages` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
