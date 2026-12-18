# design-r99-site-reader

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r99-site-reader
Status: done

Round 99 M295, M296 (Designer parity rd-prod-w8 p1 NOT PASS). M295: the personal site carries no Newsreader, so
the reader's title (`.ps-rd-title`, `italic 17px Newsreader`) and the title page fall back to the system serif
(`Ruby` 44.25 wide at 697.88 against the kit's 36 at 702), and the written site's 102 files hold no Newsreader face.
M296: on an upright phone (390 × 844) the reader stands the page at 203.6, the strip at 586.3, the label at 640.3,
camera scale 1 (kit 211.2 / 686.4 / 740.4 / 0.6685). Cause: the product hands the kit's narrow reader one slot per
phone card as wide as the whole page (`openedSpreads`), so the kit's `zoomsFor` never brings a page whose picture
sits inside margins closer (z 1.04 < 1.06 → 1).

## Scope

- [x] `src/shelf/site.css`: the kit's four Newsreader faces (`uikit/public/fonts/newsreader-*-opsz-{normal,italic}`),
      as `uikit/public/fonts/fonts.css` declares them.
- [x] `scripts/vite-site-viewer-manifest.mjs` `CHROME_FACES`: the Newsreader files and `OFL-Newsreader.txt`, so the
      written site has them under `viewer/fonts/`.
- [x] `src/shelf/reader/bookData.ts` `openedSpreads`: a page's card slot spans its frames clipped to the page.
- [x] Unit: `bookData.test.ts`, `scripts/vite-site-viewer-manifest.test.mjs`.
- [x] e2e: `e2e/polka-site-reader-phone.spec.ts` (390 × 844 and 1440 × 900 against the kit's live `personal-site`).
- **Browser check:** the new e2e spec (Playwright, kit and product measured by one function).

## Done when

- At 1440 × 900 `Ruby` in the reader's bar is 36 ±0.5 wide at x 702 ±0.5, the commands at 750 ±0.5, Newsreader
  italic loaded (`document.fonts`), the same as the kit; the built `site-viewer.json` lists the four Newsreader
  woff2 files and the licence.
- At 390 × 844 a written book with the kit Ruby's margins (21 × 21 cm) stands as the kit's Ruby: page top 211.2,
  strip 686.4, label 740.4, scale 0.6685 (±1 px / ±0.005); the sample shelf's Ruby (0.84-wide photos) is brought
  closer by the same rule (scale 0.892, not 1). 1440 and 1024 readers unchanged (wide geometry ignores slots).
